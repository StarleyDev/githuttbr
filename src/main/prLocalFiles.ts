import type { PrConflictReport, PrDiffCommits, PrFile, PrFilesFetchMode, RemoteInfo } from '../shared/types'
import { fetchCommitsByIdQuietly, gitService, readRemoteBranchTipQuietly, withRepoLock, withRepoLockWithin } from './git'
import { holdRepoWatches } from './watcher'

/**
 * A pull request's Files tab, read from this clone when it can be. `git diff`
 * between the merge base and the head is exact, has no file cap, no throttle
 * and no "too large for the API" — what every host's API falls short on in its
 * own way (Azure DevOps sends no patch at all; GitHub stops at 3000 files and
 * drops large patches; GitLab marks big diffs `too_large`). The host is only
 * asked for the two commits; the diff is computed here.
 *
 * The same pattern as the Updates tab's PrUpdateDiff: here first, then the two
 * commits fetched by id from the pull request's remote, then — the caller's
 * part — the host's API.
 */

/**
 * When the Files tab may fetch the pull request's commits it does not have:
 * - `none` — never (a reload after a comment, a review, a merge);
 * - `once` — the page's first load: at most one attempt per commits, per session;
 *   a failed one is not tried again;
 * - `refresh` — the Refresh button: a failed attempt is tried again.
 */
export type PrFetchMode = PrFilesFetchMode

/** The commits a local read compared, and the files. */
export interface PrLocalFiles {
  files: PrFile[]
  mergeBase: string
}

const isFullSha = (s: string | null | undefined): s is string => !!s && /^[0-9a-f]{40}([0-9a-f]{24})?$/i.test(s)

/**
 * A remote URL as a pull request names it, without user, password, query or
 * `.git` — so `https://user@host/x.git` and `https://host/x` match. The same
 * comparison as the renderer's remoteForPrUrl (lib/prBranchGo.ts).
 */
export function comparableRemoteUrl(raw: string): string {
  let id = ''
  if (/^[\w.-]+@[\w.-]+:[^/]/.test(raw)) id = raw
  else {
    try {
      const url = new URL(raw)
      if (['https:', 'http:', 'ssh:', 'git:'].includes(url.protocol)) {
        url.username = ''
        url.password = ''
        url.search = ''
        url.hash = ''
        id = url.href
      }
    } catch {
      id = ''
    }
  }
  return id.replace(/\.git$/, '').replace(/\/+$/, '')
}

export function findRemoteForUrl(remotes: readonly RemoteInfo[], remoteUrl: string): string | null {
  const target = comparableRemoteUrl(remoteUrl)
  if (!target) return null
  return remotes.find((r) => comparableRemoteUrl(r.url) === target)?.name ?? null
}

/** Which of `shas` this clone has, under the repository's read lock. */
const getHereCommits = (repoPath: string, shas: string[]): Promise<string[]> =>
  withRepoLock(repoPath, 'getLocalCommits', () => gitService.getLocalCommits(repoPath, shas)).catch(() => [] as string[])

/** Whether both commits are here. */
export async function hasPrCommits(repoPath: string, shas: string[]): Promise<boolean> {
  const wanted = [...new Set(shas)]
  return wanted.every(isFullSha) && (await getHereCommits(repoPath, wanted)).length === wanted.length
}

/** One attempt per (repository, commits) this session: in flight, or done with its result. */
const fetchAttempts = new Map<string, FetchAttempt>()

/** Forget every attempt — for the tests; the app keeps them for the session. */
export function clearPrFetchAttempts(): void {
  fetchAttempts.clear()
}

/**
 * Make sure both commits are here: fetched by id from the remote whose URL is
 * the pull request's when they are not, as `mode` allows. A quiet write —
 * objects only (fetchCommitsByIdQuietly), the watcher held for it. Two calls
 * for the same commits share one fetch. `onFetching` is told when a fetch
 * starts and ends, for the tab's hint. False when they still are not here.
 */
export async function ensurePrCommits(
  repoPath: string,
  remoteUrl: string,
  shas: string[],
  mode: PrFetchMode,
  onFetching?: (fetching: boolean) => void
): Promise<boolean> {
  const remoteOf = async (): Promise<string | null> => {
    const remotes = await withRepoLock(repoPath, 'remotes', () => gitService.remotes(repoPath)).catch(() => [] as RemoteInfo[])
    return findRemoteForUrl(remotes, remoteUrl)
  }
  return ensureCommitsFrom(repoPath, remoteOf, shas, mode, onFetching)
}

/** ensurePrCommits with the remote resolved by `remoteOf` — asked only when a commit is missing. */
export async function ensureCommitsFrom(
  repoPath: string,
  remoteOf: () => Promise<string | null>,
  shas: string[],
  mode: PrFetchMode,
  onFetching?: (fetching: boolean) => void
): Promise<boolean> {
  const wanted = [...new Set(shas)]
  if (!wanted.length || !wanted.every(isFullSha)) return false
  const here = await getHereCommits(repoPath, wanted)
  if (here.length === wanted.length) return true
  if (mode === 'none') return false
  const key = [repoPath, ...wanted.map((s) => s.toLowerCase()).sort()].join('\0')
  const prior = fetchAttempts.get(key)
  // In flight: join it, hint included. Done and this is not a Refresh: its answer stands.
  if (prior && (!prior.done || mode === 'once')) return joinFetchAttempt(prior, onFetching)
  const missing = wanted.filter((s) => !here.some((h) => h.toLowerCase() === s.toLowerCase()))
  const entry: FetchAttempt = { done: false, fetching: false, listeners: new Set(), run: Promise.resolve(false) }
  if (onFetching) entry.listeners.add(onFetching)
  const tell = (fetching: boolean): void => {
    entry.fetching = fetching
    for (const l of entry.listeners) l(fetching)
  }
  entry.run = (async (): Promise<boolean> => {
    const remote = await remoteOf()
    if (!remote) return false
    tell(true)
    try {
      // The lock first, at most PR_FETCH_LOCK_WAIT_MS: behind a long push the list goes to the API instead.
      const res = await withRepoLockWithin(repoPath, 'fetchCommitsById', PR_FETCH_LOCK_WAIT_MS, async () => {
        // Held only while the fetch runs, from inside the lock; what changes meanwhile is sent after.
        const release = holdRepoWatches(repoPath)
        try {
          return await fetchCommitsByIdQuietly(repoPath, remote, missing)
        } finally {
          release()
        }
      })
      if (!res.ran) {
        // Not an attempt: the next load may try again.
        fetchAttempts.delete(key)
        return false
      }
      return res.value
    } catch {
      return false
    } finally {
      tell(false)
    }
  })().finally(() => {
    entry.done = true
    entry.listeners.clear()
  })
  fetchAttempts.set(key, entry)
  return entry.run
}

/** How long the quiet fetch waits for the repository's lock before the list uses the API. */
export const PR_FETCH_LOCK_WAIT_MS = 5_000

interface FetchAttempt {
  done: boolean
  /** The fetch itself is running (the remote found, the lock awaited or held). */
  fetching: boolean
  /** Every caller's hint, the joiners' too. */
  listeners: Set<(fetching: boolean) => void>
  run: Promise<boolean>
}

/** A caller sharing an attempt in flight: told it is fetching now, and when it ends. */
function joinFetchAttempt(entry: FetchAttempt, onFetching?: (fetching: boolean) => void): Promise<boolean> {
  if (onFetching && !entry.done) {
    entry.listeners.add(onFetching)
    if (entry.fetching) onFetching(true)
  }
  return entry.run
}

/** The merge base of two commits, from this clone — null when either is not here. */
export async function getLocalMergeBase(repoPath: string, base: string, head: string): Promise<string | null> {
  if (!(await hasPrCommits(repoPath, [base, head]))) return null
  return withRepoLock(repoPath, 'getMergeBase', () => gitService.getMergeBase(repoPath, base, head)).catch(() => null)
}

/**
 * The pull request's files from this clone, from its merge base to its head —
 * or null when that cannot be had here (no merge base named, a commit or an
 * object missing). Never fetches (ensurePrCommits does), never throws: null
 * sends the caller to the host.
 */
export async function readPrFilesFromClone(repoPath: string, commits: PrDiffCommits): Promise<PrLocalFiles | null> {
  const base = commits.baseSha
  if (commits.baseKind !== 'mergeBase' || !isFullSha(base) || !isFullSha(commits.headSha)) return null
  if (!(await hasPrCommits(repoPath, [base, commits.headSha]))) return null
  // A merge base is an ancestor of the head. One that is not (Data Center's `fromHash` read
  // the wrong way round, a host's stale answer) would diff the wrong thing: ask the API instead.
  const ancestor = await withRepoLock(repoPath, 'isAncestor', () => gitService.isAncestor(repoPath, base, commits.headSha)).catch(
    () => false
  )
  if (!ancestor) return null
  try {
    const files = await withRepoLock(repoPath, 'getCommitRangeFiles', () =>
      gitService.getCommitRangeFiles(repoPath, base, commits.headSha)
    )
    return { files, mergeBase: base }
  } catch {
    return null
  }
}

/**
 * One file between two commits, from this clone — a file opened on demand, or
 * read again after the host's API failed it. From the two commits' merge base,
 * as the Files tab, unless `straight` (an update: previous head → head). Null
 * when it cannot be had here. Never fetches: the notice's button does that.
 */
export async function readPrFileFromClone(
  repoPath: string,
  ends: { base: string; head: string; straight: boolean },
  paths: string[]
): Promise<PrFile | null> {
  if (!(await hasPrCommits(repoPath, [ends.base, ends.head]))) return null
  try {
    const from = ends.straight ? ends.base : await getLocalMergeBase(repoPath, ends.base, ends.head)
    if (!from) return null
    const files = await withRepoLock(repoPath, 'getCommitRangeFiles', () =>
      gitService.getCommitRangeFiles(repoPath, from, ends.head, paths)
    )
    return files.find((f) => f.filename === paths[0]) ?? files[0] ?? null
  } catch {
    return null
  }
}

/**
 * What conflicts between a pull request's head and its target branch, from
 * this clone: the target's tip asked of the remote now (the host's answers name
 * the merge base, or a tip that can be old), both commits brought here as
 * `mode` allows, then an in-memory merge. Never throws for something missing —
 * the report says what it was.
 */
export async function readPrConflicts(
  repoPath: string,
  remoteUrl: string,
  headSha: string | null,
  target: string,
  mode: PrFetchMode
): Promise<PrConflictReport> {
  const remotes = await withRepoLock(repoPath, 'remotes', () => gitService.remotes(repoPath)).catch(() => [] as RemoteInfo[])
  const remote = findRemoteForUrl(remotes, remoteUrl)
  return remote ? readConflictsFrom(repoPath, remote, headSha, target, mode) : { status: 'unavailable', reason: 'noRemote' }
}

/** readPrConflicts with the remote already known. */
export async function readConflictsFrom(
  repoPath: string,
  remote: string,
  headSha: string | null,
  target: string,
  mode: PrFetchMode
): Promise<PrConflictReport> {
  if (!isFullSha(headSha)) return { status: 'unavailable', reason: 'noHead' }
  const targetSha = await readRemoteBranchTipQuietly(repoPath, remote, target).catch(() => null)
  if (!targetSha) return { status: 'unavailable', reason: 'noTarget' }
  if (!(await ensureCommitsFrom(repoPath, () => Promise.resolve(remote), [headSha, targetSha], mode))) {
    return { status: 'unavailable', reason: 'noCommits' }
  }
  try {
    const found = await withRepoLock(repoPath, 'getMergeConflicts', () => gitService.getMergeConflicts(repoPath, headSha, targetSha))
    if ('error' in found) return { status: 'unavailable', reason: 'gitFailed', message: found.error }
    if (!found.files.length) return { status: 'clean', headSha, targetSha }
    return { status: 'conflicts', headSha, targetSha, files: found.files }
  } catch (err) {
    return { status: 'unavailable', reason: 'gitFailed', message: err instanceof Error ? err.message : String(err) }
  }
}
