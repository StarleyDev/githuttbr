import { titleForDraft } from './prDraftTitle'
import type {
  PrUpdateList,
  ConnectedAccount,
  CreatePrOpts,
  CreatePrResult,
  CreateRepoOpts,
  GitHubNotification,
  IssueDetail,
  IssueInfo,
  MilestoneInfo,
  PrCheck,
  PrComment,
  PrCommentHandle,
  PrCommitList,
  PrDetail,
  PrFile,
  PrNoPatchReason,
  PrDiffCommits,
  PrDiffRevision,
  PrLineAnchor,
  PrMergeMethod,
  PrMergeOptions,
  PrMetaField,
  PrPickerOptions,
  PrPickerPerson,
  PrReview,
  PrReviewEvent,
  PrReviewThread,
  PullRequest,
  ReleaseInfo,
  RemoteOwner,
  RemoteRepo
} from '../shared/types'
import { HttpStatusError } from './httpStatusError'
import { collectPickerOptions, PICKER_MAX_PAGES, splitViewer } from './prMeta'
import { forgejoLabel, forgejoPrMeta } from './prMetaEdit'
import { PR_META_FIELDS, prMetaSupport, sortLabels, uniqueById } from '../shared/prMeta'
import { isoToMs } from './ciRuns'
import { getAnchorLine, getAnchorSide } from '../shared/prLineAnchor'
import { finishPrCommits, orderOldestFirst, PR_COMMITS_MAX, type RawPrCommit } from '../shared/prCommits'
import { finishPrUpdates, groupForgejoPushes, singleUpdate, type ForgejoPush } from '../shared/prUpdates'
import { isEditedAfter } from '../shared/prCommentHandle'
import { getAllowedMergeMethods } from '../shared/prMergeMethods'

/**
 * Forgejo (and Gitea, whose API it shares) — `/api/v1` on the instance's own
 * address. Every function takes the instance base explicitly: the caller has
 * already checked that the token belongs to it (settings.profileAuth).
 */

const api = (base: string): string => `${base}/api/v1`

/** One place for the auth header and Forgejo's `{ message }` errors. */
async function fjResponse(url: string, token: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    redirect: 'error',
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/json',
      // JSON only for a JSON body: an upload's FormData sets its own multipart type.
      ...(typeof init?.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers as Record<string, string>)
    }
  })
  if (!res.ok) {
    const d = (await res.json().catch(() => null)) as { message?: unknown } | null
    const msg = typeof d?.message === 'string' ? d.message.trim() : ''
    throw new HttpStatusError(msg ? `Forgejo: ${msg}` : `Forgejo API error (${res.status})`, res.status)
  }
  return res
}

export async function fjJson<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const text = await (await fjResponse(url, token, init)).text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** One page of a Forgejo list, with the total the server reports, if it does. */
export interface FjPage<T> {
  items: T[]
  total?: number
}

/**
 * Walk a Forgejo list to its end. The server caps a page at its own
 * MAX_RESPONSE_ITEMS (50 by default, lower if its admin chose) whatever `limit`
 * asks for, so a page shorter than the limit does not prove the end. The
 * X-Total-Count header does; without it, the first page's length is taken as
 * the real page size and a shorter or empty page ends the walk.
 */
export async function forgejoPages<T>(
  fetchPage: (page: number) => Promise<FjPage<T>>,
  maxPages = 20,
  partial?: () => void
): Promise<T[]> {
  const out: T[] = []
  let size = 0
  for (let page = 1; page <= maxPages; page++) {
    const { items, total } = await fetchPage(page)
    out.push(...items)
    if (page === 1) size = items.length
    if (items.length === 0) return out
    if (total !== undefined ? out.length >= total : items.length < size) return out
  }
  // The cap ended the walk, not the server.
  partial?.()
  return out
}

/** Every item of a Forgejo list endpoint (up to `maxPages` pages). */
async function fjList<T>(url: string, token: string, maxPages?: number, partial?: () => void): Promise<T[]> {
  const sep = url.includes('?') ? '&' : '?'
  return forgejoPages(async (page) => {
    const res = await fjResponse(`${url}${sep}limit=50&page=${page}`, token)
    const text = await res.text()
    const header = res.headers.get('x-total-count')
    const total = header === null ? NaN : Number(header)
    return { items: (text ? JSON.parse(text) : []) as T[], ...(Number.isFinite(total) ? { total } : {}) }
  }, maxPages, partial)
}

interface FjPull {
  number: number
  title: string
  draft?: boolean
  html_url: string
  head?: { ref?: string; sha?: string; repo?: { full_name?: string } | null }
  base?: { ref?: string }
  merge_base?: string
  requested_reviewers?: Array<{ login?: string }> | null
  state?: string
  merged?: boolean
  updated_at?: string
  body?: string | null
  user?: { login?: string; avatar_url?: string }
  /** Newer servers fill these in the list too; older ones leave them out. */
  additions?: number
  deletions?: number
  changed_files?: number
  comments?: number
}

/** Forgejo marks a draft with a title prefix on older versions, `draft` on newer ones. */
const WIP = /^\s*(?:\[wip\]|wip:|draft:)\s*/i

export function mapForgejoPull(p: FjPull): PullRequest {
  return {
    id: p.number,
    title: p.title,
    author: p.user?.login ?? 'unknown',
    sourceBranch: p.head?.ref ?? '',
    targetBranch: p.base?.ref ?? '',
    url: p.html_url,
    isDraft: !!p.draft || WIP.test(p.title),
    ...(p.head?.sha ? { headSha: p.head.sha } : {}),
    ...(p.head?.repo?.full_name ? { headRepo: p.head.repo.full_name } : {}),
    requestedReviewers: (p.requested_reviewers ?? []).map((u) => u.login ?? '').filter(Boolean),
    ...(p.state === 'closed' ? { state: p.merged ? 'merged' : 'closed' } : {}),
    ...(p.updated_at ? { updatedAt: p.updated_at } : {}),
    ...(p.body ? { body: p.body } : {}),
    ...(p.user?.avatar_url && /^https:\/\//i.test(p.user.avatar_url) ? { authorAvatar: p.user.avatar_url } : {}),
    // A size of all zeroes is what a server that does not compute it sends: unknown, not empty.
    ...(typeof p.additions === 'number' && typeof p.deletions === 'number' && p.changed_files
      ? { additions: p.additions, deletions: p.deletions, changedFiles: p.changed_files }
      : {}),
    ...(typeof p.comments === 'number' ? { commentCount: p.comments } : {})
  }
}

export async function listForgejoPulls(base: string, owner: string, repo: string, token: string): Promise<PullRequest[]> {
  const data = await fjList<FjPull>(
    `${api(base)}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?state=open`,
    token
  )
  return data.map(mapForgejoPull)
}

/** Merged and closed pull requests, most recently active first, up to `limit` (pages of 50). */
export async function listForgejoClosedPulls(
  base: string,
  owner: string,
  repo: string,
  token: string,
  limit: number
): Promise<PullRequest[]> {
  const data = await fjList<FjPull>(
    `${api(base)}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?state=closed&sort=recentupdate`,
    token,
    Math.ceil(limit / 50)
  )
  return data.slice(0, limit).map(mapForgejoPull)
}

export async function createForgejoPull(
  base: string,
  owner: string,
  repo: string,
  token: string,
  opts: CreatePrOpts
): Promise<CreatePrResult> {
  const d = await fjJson<{ number: number; html_url: string }>(
    `${api(base)}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`,
    token,
    {
      method: 'POST',
      // Forgejo's API has no draft flag; the WIP prefix is how its UI marks one.
      body: JSON.stringify({ head: opts.source, base: opts.target, title: opts.draft ? `WIP: ${opts.title}` : opts.title, body: opts.body })
    }
  )
  // The pull exists from here on: a pick Forgejo refuses is reported, never thrown.
  const meta = forgejoPrMeta(repoApi(base, owner, repo), d.number, (url, init) => fjJson(url, token, init))
  const metaFailed: PrMetaField[] = []
  for (const field of PR_META_FIELDS) {
    const add = opts[field]
    if (!add?.length) continue
    const missing = await meta.applyChange({ field, add, remove: [] }).catch(() => add)
    if (missing.length) metaFailed.push(field)
  }
  return { url: d.html_url, number: d.number, ...(metaFailed.length ? { metaFailed } : {}) }
}

/**
 * Reviewers, assignees and labels this repository takes. The server lists who
 * can be asked for each; labels are the repository's and its organization's
 * (an owner that is a user has none, and answers 404).
 */
export async function forgejoPickerOptions(base: string, owner: string, repo: string, token: string): Promise<PrPickerOptions> {
  const r = repoApi(base, owner, repo)
  const people = async (kind: 'reviewers' | 'assignees'): Promise<PrPickerPerson[]> =>
    uniqueById(
      ((await fjJson<FjUser[] | null>(`${r}/${kind}`, token)) ?? []).map((u) => ({
        id: u.login,
        login: u.login,
        ...(u.avatar_url ? { avatarUrl: u.avatar_url } : {})
      }))
    )
  let viewer: PrPickerPerson | undefined
  const options = await collectPickerOptions(
    prMetaSupport('forgejo'),
    {
      reviewers: async () => {
        const [all, me] = await Promise.all([
          people('reviewers'),
          fjJson<FjUser>(`${api(base)}/user`, token).catch(() => null)
        ])
        return splitViewer(all, me?.login, (p) => (viewer = p))
      },
      assignees: () => people('assignees'),
      labels: async (partial) => {
        const [own, shared] = await Promise.all([
          fjList<{ id: number; name: string; color?: string }>(`${r}/labels`, token, PICKER_MAX_PAGES, partial),
          fjList<{ id: number; name: string; color?: string }>(
            `${api(base)}/orgs/${encodeURIComponent(owner)}/labels`,
            token,
            PICKER_MAX_PAGES,
            partial
          ).catch((err: unknown) => {
            // 404: the owner is a user. Anything else hid labels that exist, so the list says so.
            if (!(err instanceof HttpStatusError) || err.status !== 404) partial()
            return []
          })
        ])
        return sortLabels(uniqueById([...own, ...shared].map(forgejoLabel)))
      }
    },
    // A person's id is their login. Labels go by id, so a new name cannot be typed.
    { people: true }
  )
  return { ...options, ...(viewer ? { viewer } : {}) }
}

/** The page that opens a new pull request in the browser. */
export function forgejoCompareUrl(base: string, owner: string, repo: string, target: string, source: string): string {
  // Branch names keep their slashes (`feat/x`), like the GitHub compare link;
  // only each segment is escaped.
  const ref = (name: string): string => name.split('/').map(encodeURIComponent).join('/')
  return `${base}/${owner}/${repo}/compare/${ref(target)}...${ref(source)}`
}

interface FjRepo {
  full_name: string
  clone_url: string
  private: boolean
  description?: string
  owner?: { avatar_url?: string }
}

export async function listForgejoRepos(base: string, token: string): Promise<RemoteRepo[]> {
  const data = await fjList<FjRepo>(`${api(base)}/user/repos`, token)
  return data.map((r) => ({
    name: r.full_name,
    url: r.clone_url,
    private: r.private,
    description: r.description || undefined,
    avatarUrl: r.owner?.avatar_url
  }))
}

interface FjUser {
  id: number
  login: string
  full_name?: string
  avatar_url?: string
  html_url?: string
}

interface FjOrg {
  username?: string
  name?: string
  avatar_url?: string
}

const orgLogin = (o: FjOrg): string => o.username ?? o.name ?? ''

export async function listForgejoOwners(base: string, token: string): Promise<RemoteOwner[]> {
  const user = await fjJson<FjUser>(`${api(base)}/user`, token)
  const orgs = await fjList<FjOrg>(`${api(base)}/user/orgs`, token).catch(() => [])
  return [
    { id: user.login, login: user.login, avatarUrl: user.avatar_url, type: 'user' },
    ...orgs.filter(orgLogin).map((o) => ({ id: orgLogin(o), login: orgLogin(o), avatarUrl: o.avatar_url, type: 'org' as const }))
  ]
}

export async function createForgejoRepo(base: string, token: string, opts: CreateRepoOpts): Promise<RemoteRepo> {
  const url =
    opts.ownerType === 'org' ? `${api(base)}/orgs/${encodeURIComponent(opts.owner)}/repos` : `${api(base)}/user/repos`
  const r = await fjJson<FjRepo>(url, token, {
    method: 'POST',
    body: JSON.stringify({ name: opts.name, description: opts.description || undefined, private: opts.private })
  })
  return { name: r.full_name, url: r.clone_url, private: r.private }
}

export async function describeForgejoAccount(base: string, token: string): Promise<ConnectedAccount> {
  const user = await fjJson<FjUser>(`${api(base)}/user`, token)
  const orgs = await fjList<FjOrg>(`${api(base)}/user/orgs`, token).catch(() => [])
  return {
    login: user.login,
    name: user.full_name || undefined,
    avatarUrl: user.avatar_url,
    profileUrl: user.html_url ?? `${base}/${user.login}`,
    orgs: orgs.filter(orgLogin).map((o) => ({ login: orgLogin(o), avatarUrl: o.avatar_url, url: `${base}/${orgLogin(o)}` }))
  }
}

// ─── Pull request review ────────────────────────────────────────────────────
// The PR page's GitHub/GitLab surface, for Forgejo. One gap: Forgejo has no
// API to reply inside an existing line thread, so threads are read-only here.

/** GET a non-JSON body (the PR's .diff). */
async function fjText(url: string, token: string): Promise<string> {
  const res = await fetch(url, { headers: { Authorization: `token ${token}` } })
  if (!res.ok) throw new Error(`Forgejo API error (${res.status})`)
  return res.text()
}

const repoApi = (base: string, owner: string, repo: string): string =>
  `${api(base)}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`

/** A repository's REST root on a Forgejo instance — what a raw file URL hangs off. */
export const forgejoRepoApi = repoApi

// git's default `a/`·`b/` prefixes, or the `src://`·`dst://` ones Bitbucket Data Center
// runs `git diff` with (its KB, "Understanding diff view in Bitbucket Server"). Always
// as a pair: a `src://` path may itself contain " b/".
const DIFF_PREFIXES: ReadonlyArray<readonly [string, string]> = [
  ['a/', 'b/'],
  ['src://', 'dst://']
]

const C_ESCAPES: Record<string, number> = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, '\\': 92 }

/**
 * A path as git prints it: plain, or — when it holds a quote, a backslash, a
 * control or a non-ASCII byte — C-quoted, `"caf\303\251.md"`, one octal escape
 * per UTF-8 byte.
 */
export function unquoteGitPath(raw: string): string {
  if (!(raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"'))) return raw
  const body = raw.slice(1, -1)
  const bytes: number[] = []
  for (let i = 0; i < body.length; i++) {
    if (body[i] !== '\\') {
      // The whole run up to the next escape at once: one UTF-16 unit at a time
      // would split an emoji's surrogate pair into two replacement characters.
      const next = body.indexOf('\\', i)
      const end = next < 0 ? body.length : next
      bytes.push(...Buffer.from(body.slice(i, end), 'utf8'))
      i = end - 1
      continue
    }
    const oct = /^[0-7]{3}/.exec(body.slice(i + 1))
    if (oct) {
      bytes.push(parseInt(oct[0], 8))
      i += 3
    } else if (body[i + 1] in C_ESCAPES) {
      bytes.push(C_ESCAPES[body[i + 1]])
      i += 1
    } else {
      bytes.push(92)
    }
  }
  return Buffer.from(bytes).toString('utf8')
}

/** A ---/+++ path without its side's prefix; null for /dev/null or an unknown prefix. */
function stripDiffPrefix(path: string, side: 'old' | 'new'): string | null {
  if (path === '/dev/null') return null
  for (const [src, dst] of DIFF_PREFIXES) {
    const prefix = side === 'old' ? src : dst
    if (path.startsWith(prefix)) return path.slice(prefix.length)
  }
  return null
}

const QUOTED_PATH = String.raw`"(?:[^"\\]|\\.)*"`

/**
 * Both paths of a `diff --git` line. A quoted path is unambiguous; for plain
 * ones with a space the split is guessed as git guesses it — equal halves
 * first (any change but a rename), else the first separator. The ---/+++ lines
 * correct the guess whenever the file has hunks.
 */
function diffHeaderPaths(line: string): [string, string] | null {
  const rest = line.replace(/^diff --git /, '')
  for (const [src, dst] of DIFF_PREFIXES) {
    const quoted = new RegExp(`^(${QUOTED_PATH}|\\S.*?) (${QUOTED_PATH}|\\S.*)$`).exec(rest)
    if (quoted && (quoted[1].startsWith('"') || quoted[2].startsWith('"'))) {
      const a = unquoteGitPath(quoted[1])
      const b = unquoteGitPath(quoted[2])
      if (a.startsWith(src) && b.startsWith(dst)) return [a.slice(src.length), b.slice(dst.length)]
      continue
    }
    if (!rest.startsWith(src)) continue
    const body = rest.slice(src.length)
    const sep = ` ${dst}`
    const half = (body.length - sep.length) / 2
    if (Number.isInteger(half) && body.slice(half, half + sep.length) === sep && body.slice(0, half) === body.slice(half + sep.length)) {
      return [body.slice(0, half), body.slice(0, half)]
    }
    const at = body.indexOf(sep)
    if (at > 0) return [body.slice(0, at), body.slice(at + sep.length)]
  }
  return null
}

/**
 * One unified diff for the whole PR, split into a file each — Forgejo's file
 * list endpoint carries no patch, but `/pulls/:n.diff` has them all.
 */
export function splitUnifiedDiff(diff: string): PrFile[] {
  const files: PrFile[] = []
  const chunks = diff.split(/^(?=diff --git )/m).filter((c) => c.startsWith('diff --git '))
  for (const chunk of chunks) {
    const eol = chunk.indexOf('\n')
    // A header that does not split (one path quoted, the other plain, with a
    // space) is not the end of the file: the ---/+++ and rename lines below
    // name each path on a line of its own.
    const header = diffHeaderPaths(eol < 0 ? chunk : chunk.slice(0, eol))
    let [oldPath, newPath]: [string | null, string | null] = header ?? [null, null]
    // The extended header, up to the first hunk — a removed line `-- x` inside a
    // hunk reads as `--- x` and must not be taken for a path.
    const hunkStart = chunk.search(/^@@ /m)
    const head = hunkStart < 0 ? chunk : chunk.slice(0, hunkStart)
    // The ---/+++ lines name one path each, so a space in a name cannot make
    // them ambiguous the way the header can; /dev/null is the missing side.
    const minus = /^--- (.+)$/m.exec(head)?.[1]
    const plus = /^\+\+\+ (.+)$/m.exec(head)?.[1]
    const fromMinus = minus ? stripDiffPrefix(unquoteGitPath(minus.replace(/\t$/, '')), 'old') : null
    const fromPlus = plus ? stripDiffPrefix(unquoteGitPath(plus.replace(/\t$/, '')), 'new') : null
    if (fromMinus) oldPath = fromMinus
    if (fromPlus) newPath = fromPlus
    const renameFrom = /^rename from (.+)$/m.exec(head)?.[1]
    const renameTo = /^rename to (.+)$/m.exec(head)?.[1]
    if (renameFrom && renameTo) [oldPath, newPath] = [unquoteGitPath(renameFrom), unquoteGitPath(renameTo)]
    // An added or deleted file names only one side; with no header, that side is both.
    oldPath ??= newPath
    newPath ??= oldPath
    if (oldPath === null || newPath === null) continue
    const status = /^new file mode/m.test(chunk)
      ? 'added'
      : /^deleted file mode/m.test(chunk)
        ? 'removed'
        : renameFrom
          ? 'renamed'
          : 'modified'
    const hunkAt = chunk.search(/^@@ /m)
    const patch = hunkAt >= 0 ? chunk.slice(hunkAt).replace(/\n$/, '') : ''
    let additions = 0
    let deletions = 0
    for (const line of patch.split('\n')) {
      if (line.startsWith('+')) additions++
      else if (line.startsWith('-')) deletions++
    }
    files.push({
      filename: status === 'removed' ? oldPath : newPath,
      status,
      additions,
      deletions,
      ...(patch ? { patch } : { noPatchReason: noHunkReason(head) }),
      ...(status === 'renamed' ? { previousFilename: oldPath } : {})
    })
  }
  return files
}

/** Why a file of a unified diff has no hunk: git said binary, or only its name or mode changed. */
function noHunkReason(header: string): PrNoPatchReason {
  return /^(Binary files .* differ|GIT binary patch)$/m.test(header) ? 'binary' : 'noChanges'
}

interface FjDetail extends FjPull {
  body?: string
  state: string
  merged: boolean
  mergeable: boolean
  created_at: string
  updated_at: string
  closed_at: string | null
  merged_at: string | null
  merged_by: FjUser | null
  assignees?: FjUser[] | null
  requested_reviewers?: FjUser[] | null
  labels?: Array<{ name: string; color?: string }> | null
  milestone: { title: string } | null
  additions?: number
  deletions?: number
  changed_files?: number
  base?: { ref?: string; repo?: { full_name?: string } | null }
  user?: FjUser
}

interface FjReview {
  id: number
  state: string
  dismissed?: boolean
  user: FjUser | null
  body?: string
  submitted_at?: string
}

/** A conversation comment on an issue or pull request. */
interface FjIssueComment {
  id: number
  user?: FjUser | null
  body?: string
  created_at?: string
  updated_at?: string
}

/**
 * A conversation comment, with what edits and deletes it. Review (line)
 * comments get no handle: the API has no call to edit one, and only some
 * Forgejo versions can delete one, so the page offers neither.
 */
export function mapForgejoComment(c: FjIssueComment): PrComment {
  return {
    author: c.user?.login ?? 'unknown',
    body: c.body ?? '',
    createdAt: c.created_at ?? '',
    handle: { id: c.id, kind: 'conversation' },
    ...(isEditedAfter(c.created_at, c.updated_at) ? { edited: true } : {})
  }
}

interface FjReviewComment {
  id: number
  body: string
  user: FjUser | null
  path: string
  line?: number
  original_position?: number
  position?: number
  diff_hunk?: string
  created_at: string
}

/** Forgejo review states → the ones the PR page understands. A pending review
 *  or a review request is not a decision, so it is left out. */
export function mapForgejoReviewState(r: Pick<FjReview, 'state' | 'dismissed'>): PrReview['state'] | null {
  if (r.dismissed) return 'DISMISSED'
  switch (r.state) {
    case 'APPROVED':
      return 'APPROVED'
    case 'REQUEST_CHANGES':
      return 'CHANGES_REQUESTED'
    case 'COMMENT':
      return 'COMMENTED'
    default:
      return null
  }
}

export async function forgejoPullDetail(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number
): Promise<PrDetail> {
  const r = repoApi(base, owner, repo)
  const [pr, comments, reviews, repoInfo] = await Promise.all([
    fjJson<FjDetail>(`${r}/pulls/${number}`, token),
    fjJson<FjIssueComment[]>(
      `${r}/issues/${number}/comments?limit=50`,
      token
    ).catch(() => []),
    fjJson<FjReview[]>(`${r}/pulls/${number}/reviews?limit=50`, token).catch(() => [] as FjReview[]),
    // Only a repository admin may force a merge past the branch protection;
    // the settings also say which merge methods are allowed.
    fjJson<{
      permissions?: { admin?: boolean }
      allow_merge_commits?: boolean
      allow_squash_merge?: boolean
      allow_rebase?: boolean
    }>(r, token).catch(() => null)
  ])
  // Line comments hang off each review; one request per review that has any.
  const reviewThreads: PrReviewThread[] = []
  for (const rv of reviews) {
    const lineComments = await fjJson<FjReviewComment[]>(`${r}/pulls/${number}/reviews/${rv.id}/comments`, token).catch(
      () => [] as FjReviewComment[]
    )
    for (const c of lineComments) {
      reviewThreads.push({
        path: c.path,
        // Gitea sends both, the unused one as 0 (an unsigned field, never omitted):
        // `||`, not `??`, or an old-side comment reads as line 0.
        line: c.line || c.position || c.original_position || null,
        diffHunk: c.diff_hunk ?? '',
        rootId: c.id,
        comments: [{ id: c.id, author: c.user?.login ?? 'unknown', body: c.body, createdAt: c.created_at }],
        // `position` counts in the new file, `original_position` in the old; one is set.
        ...(c.position ? { side: 'new' as const } : c.original_position ? { side: 'old' as const } : {})
      })
    }
  }

  const avatars: Record<string, string> = {}
  const seen = (u: FjUser | null | undefined): void => {
    if (u?.login && u.avatar_url) avatars[u.login] = u.avatar_url
  }
  ;[pr.user, pr.merged_by, ...(pr.assignees ?? []), ...(pr.requested_reviewers ?? [])].forEach(seen)
  comments.forEach((c) => seen(c.user))
  reviews.forEach((rv) => seen(rv.user))

  const headRepo = pr.head?.repo?.full_name
  const baseRepo = pr.base?.repo?.full_name
  const mergeMethods = getAllowedMergeMethods({
    merge: repoInfo?.allow_merge_commits,
    squash: repoInfo?.allow_squash_merge,
    rebase: repoInfo?.allow_rebase
  })
  return {
    number: pr.number,
    title: pr.title,
    body: pr.body ?? '',
    author: pr.user?.login ?? 'unknown',
    source: pr.head?.ref ?? '',
    target: pr.base?.ref ?? '',
    draft: !!pr.draft || /^\s*(?:\[wip\]|wip:|draft:)/i.test(pr.title),
    state: pr.state === 'closed' ? 'closed' : 'open',
    merged: !!pr.merged,
    mergeable: pr.state === 'open' ? !!pr.mergeable : null,
    // Forgejo does not say whether the protection's requirements are met, so
    // the force merge is offered to an admin whenever the PR is open.
    ...(pr.state === 'open' && !pr.merged && repoInfo?.permissions?.admin ? { canBypassRules: true } : {}),
    ...(mergeMethods ? { mergeMethods } : {}),
    url: pr.html_url,
    comments: comments.map(mapForgejoComment),
    reviews: reviews.flatMap((rv) => {
      const state = mapForgejoReviewState(rv)
      return state
        ? [
            {
              author: rv.user?.login ?? 'unknown',
              state,
              ...(rv.submitted_at ? { submittedAt: rv.submitted_at } : {}),
              ...(rv.body?.trim() ? { body: rv.body } : {})
            }
          ]
        : []
    }),
    reviewThreads,
    createdAt: pr.created_at,
    updatedAt: pr.updated_at,
    closedAt: pr.closed_at,
    mergedAt: pr.merged_at,
    mergedBy: pr.merged_by?.login ?? null,
    assignees: (pr.assignees ?? []).map((u) => ({ login: u.login })),
    requestedReviewers: (pr.requested_reviewers ?? []).map((u) => ({ login: u.login })),
    labels: (pr.labels ?? []).map((l) => ({ name: l.name, ...(l.color ? { color: l.color } : {}) })),
    milestone: pr.milestone?.title ?? null,
    ...(pr.additions !== undefined ? { additions: pr.additions } : {}),
    ...(pr.deletions !== undefined ? { deletions: pr.deletions } : {}),
    ...(pr.changed_files !== undefined ? { changedFiles: pr.changed_files } : {}),
    sourceRepo: headRepo && baseRepo && headRepo !== baseRepo ? headRepo : null,
    avatars
  }
}

export async function forgejoPullFiles(base: string, owner: string, repo: string, token: string, number: number): Promise<PrFile[]> {
  return splitUnifiedDiff(await fjText(`${repoApi(base, owner, repo)}/pulls/${number}.diff`, token))
}

/** Commit statuses on the PR head — Forgejo Actions and external CI both report there. */
export async function forgejoPullChecks(base: string, owner: string, repo: string, token: string, number: number): Promise<PrCheck[]> {
  const r = repoApi(base, owner, repo)
  const pr = await fjJson<FjPull>(`${r}/pulls/${number}`, token)
  const sha = pr.head?.sha
  if (!sha) return []
  const st = await fjJson<{
    statuses?: Array<{ context: string; status: string; target_url?: string; created_at?: string; updated_at?: string }>
  }>(`${r}/commits/${sha}/status`, token).catch(() => ({ statuses: [] }))
  return (st.statuses ?? []).map((s) => {
    const done = s.status !== 'pending'
    // A status has no run times of its own: posted when the job was queued,
    // updated when it ended — so its span counts the wait in the queue too.
    const startedAt = isoToMs(s.created_at)
    const finishedAt = done ? isoToMs(s.updated_at) : undefined
    return {
      name: s.context,
      status: done ? 'completed' : 'in_progress',
      conclusion: !done ? null : s.status === 'success' ? 'success' : s.status === 'warning' ? 'neutral' : 'failure',
      url: s.target_url ?? '',
      ...(forgejoJobLogUrl(base, s.target_url ?? '') ? { hasLog: true } : {}),
      ...(startedAt ? { startedAt } : {}),
      ...(finishedAt ? { finishedAt } : {}),
      sha
    }
  })
}

/**
 * The log of a Forgejo Actions job, when `target` is one: a status whose link is
 * `<this instance>/<owner>/<repo>/actions/runs/<run>/jobs/<job>`. Anything else —
 * an external CI, another host, a look-alike path — is null, and the token is
 * never sent to it. Forgejo has no API for job logs; this is the web route its
 * own log viewer downloads.
 */
export function forgejoJobLogUrl(base: string, target: string): string | null {
  const prefix = `${base.replace(/\/+$/, '')}/`
  if (!target.startsWith(prefix)) return null
  const m = /^([^/?#]+)\/([^/?#]+)\/actions\/runs\/(\d+)\/jobs\/(\d+)\/?$/.exec(target.slice(prefix.length))
  if (!m || !isPlainSegment(m[1]) || !isPlainSegment(m[2])) return null
  const url = `${prefix}${m[1]}/${m[2]}/actions/runs/${m[3]}/jobs/${m[4]}/logs`
  // The string check above is not what fetch sends: it normalises the URL
  // first. Check the normalised one is still on this instance, under its path.
  return stillUnder(prefix, url) ? url : null
}

/** An owner or repository name as Forgejo allows it — not `.`/`..`, and no
 *  `%`, so neither `..` nor `%2e%2e` can walk out of the instance's path. */
function isPlainSegment(s: string): boolean {
  return /^[A-Za-z0-9_.-]+$/.test(s) && s !== '.' && s !== '..'
}

/** Whether `url`, as fetch would normalise it, is on `prefix`'s origin and under its path. */
function stillUnder(prefix: string, url: string): boolean {
  try {
    const p = new URL(prefix)
    const u = new URL(url)
    return u.origin === p.origin && u.pathname.startsWith(p.pathname)
  } catch {
    return false
  }
}

/** How much of a log the page shows: the end, where a failure is. */
const LOG_TAIL_BYTES = 512 * 1024

/**
 * A Forgejo Actions job log, or null when the server will not give it to the
 * token (the route is a web one: some servers only serve it to a signed-in
 * browser). Only the last LOG_TAIL_BYTES are kept.
 */
export async function forgejoJobLog(
  base: string,
  token: string,
  target: string,
  max = LOG_TAIL_BYTES
): Promise<string | null> {
  const url = forgejoJobLogUrl(base, target)
  if (!url) return null
  const res = await fetch(url, { redirect: 'error', headers: { Authorization: `token ${token}`, Accept: 'text/plain' } }).catch(
    () => null
  )
  // A redirect to the sign-in page throws (redirect: 'error'); an HTML answer is that page served directly.
  if (!res || !res.ok || (res.headers.get('content-type') ?? '').includes('text/html')) return null
  return readTail(res, max)
}

/**
 * The last `max` bytes of a response body, read as it streams: a job that
 * printed hundreds of megabytes never sits in memory whole — only the tail,
 * where a failure is, is kept. A cut through a multi-byte character or a line
 * is trimmed back to the first full line.
 */
export async function readTail(res: Response, max: number): Promise<string> {
  if (!res.body) return ''
  const chunks: Uint8Array[] = []
  let kept = 0
  let cut = false
  const reader = res.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    kept += value.byteLength
    // Drop whole chunks from the front while the rest still covers `max`.
    while (chunks.length > 1 && kept - chunks[0].byteLength >= max) {
      kept -= chunks.shift()!.byteLength
      cut = true
    }
  }
  let bytes = Buffer.concat(chunks)
  if (bytes.byteLength > max) {
    bytes = bytes.subarray(bytes.byteLength - max)
    cut = true
  }
  const text = bytes.toString('utf8')
  if (!cut) return text
  const nl = text.indexOf('\n')
  return nl >= 0 ? text.slice(nl + 1) : text
}

/**
 * Upload a file for a comment (issueCreateIssueAttachment). Forgejo's API has
 * no free-standing upload: the file is attached to the pull request itself, so
 * it also shows in the PR's attachment list — the comment links to it. The
 * instance's ALLOWED_TYPES and MAX_SIZE decide what it takes.
 */
export async function forgejoUploadAttachment(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number,
  name: string,
  bytes: Uint8Array
): Promise<string> {
  const form = new FormData()
  form.append('attachment', new Blob([bytes]), name)
  const url = `${repoApi(base, owner, repo)}/issues/${number}/assets?name=${encodeURIComponent(name)}`
  const res = await fjJson<{ browser_download_url?: unknown }>(url, token, { method: 'POST', body: form })
  if (typeof res?.browser_download_url !== 'string') throw new Error('Forgejo: the upload returned no address.')
  return res.browser_download_url
}

export async function forgejoComment(base: string, owner: string, repo: string, token: string, number: number, body: string): Promise<void> {
  await fjJson(`${repoApi(base, owner, repo)}/issues/${number}/comments`, token, { method: 'POST', body: JSON.stringify({ body }) })
}

function issueCommentUrl(base: string, owner: string, repo: string, handle: PrCommentHandle): string {
  // Refused here rather than sent: /issues/comments/{id} would act on some other comment type.
  if (handle.kind !== 'conversation') throw new Error('Forgejo cannot edit or delete a review comment through its API.')
  return `${repoApi(base, owner, repo)}/issues/comments/${handle.id}`
}

/** Replace a conversation comment's text (issueEditComment). */
export async function forgejoEditComment(
  base: string,
  owner: string,
  repo: string,
  token: string,
  handle: PrCommentHandle,
  body: string
): Promise<void> {
  await fjJson(issueCommentUrl(base, owner, repo, handle), token, { method: 'PATCH', body: JSON.stringify({ body }) })
}

/** Delete a conversation comment (issueDeleteComment). */
export async function forgejoDeleteComment(base: string, owner: string, repo: string, token: string, handle: PrCommentHandle): Promise<void> {
  await fjJson(issueCommentUrl(base, owner, repo, handle), token, { method: 'DELETE' })
}

const REVIEW_EVENT: Record<PrReviewEvent, string> = { APPROVE: 'APPROVED', REQUEST_CHANGES: 'REQUEST_CHANGES', COMMENT: 'COMMENT' }

export async function forgejoReview(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number,
  event: PrReviewEvent,
  body: string
): Promise<void> {
  await fjJson(`${repoApi(base, owner, repo)}/pulls/${number}/reviews`, token, {
    method: 'POST',
    body: JSON.stringify({ event: REVIEW_EVENT[event], body })
  })
}

/**
 * A comment on one line of the diff. Forgejo has no single-comment endpoint:
 * a line comment is a review holding one comment, submitted at once (COMMENT,
 * not PENDING) so it is not left as a draft only its author sees. A deleted
 * line is `old_position`; added and unchanged lines are `new_position`.
 */
export async function forgejoCommentOnLine(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number,
  anchor: PrLineAnchor,
  body: string,
  read: PrDiffRevision | null
): Promise<void> {
  const position = getAnchorSide(anchor) === 'old' ? 'old_position' : 'new_position'
  await fjJson(`${repoApi(base, owner, repo)}/pulls/${number}/reviews`, token, {
    method: 'POST',
    body: JSON.stringify({
      event: 'COMMENT',
      body: '',
      // The commit the diff was read at, so the comment is placed against it.
      ...(read ? { commit_id: read.headSha } : {}),
      comments: [{ path: anchor.path, body, [position]: getAnchorLine(anchor) }]
    })
  })
}

/** The two commits a pull request's diff is between: its merge base (or, unnamed, the target's tip) and its head. */
export async function forgejoPullDiffCommits(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number
): Promise<PrDiffCommits | null> {
  const pr = await fjJson<FjPull & { base?: { sha?: string } }>(`${repoApi(base, owner, repo)}/pulls/${number}`, token)
  const head = pr.head?.sha
  if (!head) return null
  if (pr.merge_base) return { headSha: head, baseSha: pr.merge_base, baseKind: 'mergeBase' }
  return { headSha: head, baseSha: pr.base?.sha ?? null, baseKind: 'targetTip' }
}

/** The pull's head commit and merge base, as the Files tab's diff was read at. */
export async function forgejoPullRevision(base: string, owner: string, repo: string, token: string, number: number): Promise<PrDiffRevision | null> {
  const pr = await fjJson<FjPull>(`${repoApi(base, owner, repo)}/pulls/${number}`, token)
  if (!pr.head?.sha) return null
  return { headSha: pr.head.sha, ...(pr.merge_base ? { baseSha: pr.merge_base } : {}) }
}

export async function forgejoMerge(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number,
  method: PrMergeMethod,
  options: PrMergeOptions = {}
): Promise<void> {
  // Forgejo spells the method "Do"; rebase is a real per-request option here.
  // `force_merge` skips the branch protection's checks, for a repository admin only.
  await fjJson(`${repoApi(base, owner, repo)}/pulls/${number}/merge`, token, {
    method: 'POST',
    body: JSON.stringify({ Do: method, ...(options.bypassRules ? { force_merge: true } : {}) })
  })
}

/** Closes or reopens a pull request; its branch and commits stay as they are. */
export async function forgejoSetPullState(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number,
  state: 'open' | 'closed'
): Promise<void> {
  await fjJson(`${repoApi(base, owner, repo)}/pulls/${number}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ state })
  })
}

/** Moves a pull request to draft or back: Forgejo reads a "WIP:" title as a draft. */
export async function forgejoSetPullDraft(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number,
  draft: boolean
): Promise<void> {
  const url = `${repoApi(base, owner, repo)}/pulls/${number}`
  const pr = await fjJson<{ title: string; state?: string }>(url, token)
  // A title can be edited after the merge: a stale list must not rename what already went.
  if (pr.state && pr.state !== 'open') throw new Error('The pull request is no longer open.')
  await fjJson(url, token, { method: 'PATCH', body: JSON.stringify({ title: titleForDraft(pr.title, draft, 'WIP:') }) })
}

/** Points a pull request at another base branch (Forgejo/Gitea 1.17+ take `base` on an edit). */
export async function forgejoSetPullTarget(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number,
  target: string
): Promise<void> {
  await fjJson(`${repoApi(base, owner, repo)}/pulls/${number}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ base: target })
  })
}

// ── Issues, milestones, releases, notifications ─────────────────────────────

const repoPath = (owner: string, repo: string): string => `${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`

interface FjIssue {
  number: number
  title: string
  body?: string | null
  user?: { login?: string } | null
  state: string
  html_url: string
  comments?: number
  created_at?: string
  labels?: Array<{ name?: string }> | null
  assignees?: Array<{ login?: string }> | null
  milestone?: { title?: string } | null
  /** Set when the "issue" is a pull request (Forgejo lists both under /issues). */
  pull_request?: unknown
}

export function mapForgejoIssue(i: FjIssue): IssueInfo {
  return {
    number: i.number,
    title: i.title,
    author: i.user?.login ?? 'unknown',
    state: i.state === 'closed' ? 'closed' : 'open',
    url: i.html_url,
    comments: i.comments ?? 0
  }
}

/** Open issues — `type=issues` keeps pull requests out, as GitHub's list filters them. */
export async function listForgejoIssues(base: string, owner: string, repo: string, token: string): Promise<IssueInfo[]> {
  const data = await fjList<FjIssue>(`${api(base)}/repos/${repoPath(owner, repo)}/issues?state=open&type=issues`, token)
  return data.filter((i) => !i.pull_request).map(mapForgejoIssue)
}

export async function forgejoIssueDetail(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number
): Promise<IssueDetail> {
  const at = `${api(base)}/repos/${repoPath(owner, repo)}/issues/${number}`
  const [i, comments] = await Promise.all([
    fjJson<FjIssue>(at, token),
    fjList<FjIssueComment>(`${at}/comments`, token)
  ])
  return {
    ...mapForgejoIssue(i),
    body: i.body ?? '',
    labels: (i.labels ?? []).map((l) => l.name ?? '').filter(Boolean),
    assignees: (i.assignees ?? []).map((a) => a.login ?? '').filter(Boolean),
    milestone: i.milestone?.title ?? null,
    createdAt: i.created_at ?? '',
    comments: comments.map(mapForgejoComment),
    // GitHub-only: closing pull requests and Projects v2 fields. Forgejo's API has no
    // issue → closing-PR lookup, so the page hides the section rather than claim "none".
    linkedPrs: [],
    linkedPrsStatus: 'unsupported',
    projectFields: []
  }
}

export async function setForgejoIssueState(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number,
  state: 'open' | 'closed'
): Promise<void> {
  await fjJson(`${api(base)}/repos/${repoPath(owner, repo)}/issues/${number}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ state })
  })
}

export async function createForgejoIssue(
  base: string,
  owner: string,
  repo: string,
  token: string,
  opts: { title: string; body?: string }
): Promise<{ number: number; url: string }> {
  const d = await fjJson<{ number: number; html_url: string }>(`${api(base)}/repos/${repoPath(owner, repo)}/issues`, token, {
    method: 'POST',
    body: JSON.stringify({ title: opts.title, body: opts.body || '' })
  })
  return { number: d.number, url: d.html_url }
}

interface FjMilestone {
  id: number
  title: string
  description?: string | null
  state: string
  due_on?: string | null
  open_issues?: number
  closed_issues?: number
}

/** A milestone has no html_url in Forgejo's API; its page is /owner/repo/milestone/<id>. */
export function mapForgejoMilestone(base: string, owner: string, repo: string, m: FjMilestone): MilestoneInfo {
  return {
    number: m.id,
    title: m.title,
    description: m.description ?? '',
    state: m.state === 'closed' ? 'closed' : 'open',
    dueOn: m.due_on ?? null,
    openIssues: m.open_issues ?? 0,
    closedIssues: m.closed_issues ?? 0,
    url: `${base}/${repoPath(owner, repo)}/milestone/${m.id}`
  }
}

export async function listForgejoMilestones(base: string, owner: string, repo: string, token: string): Promise<MilestoneInfo[]> {
  const data = await fjList<FjMilestone>(`${api(base)}/repos/${repoPath(owner, repo)}/milestones?state=all`, token)
  return data.map((m) => mapForgejoMilestone(base, owner, repo, m))
}

export async function forgejoMilestoneIssues(
  base: string,
  owner: string,
  repo: string,
  token: string,
  id: number
): Promise<IssueInfo[]> {
  const data = await fjList<FjIssue>(
    `${api(base)}/repos/${repoPath(owner, repo)}/issues?state=all&type=issues&milestones=${id}`,
    token
  )
  return data.filter((i) => !i.pull_request).map(mapForgejoIssue)
}

interface FjRelease {
  id: number
  tag_name?: string | null
  name?: string | null
  body?: string | null
  draft?: boolean
  prerelease?: boolean
  published_at?: string | null
  html_url: string
}

export function mapForgejoRelease(r: FjRelease): ReleaseInfo {
  return {
    id: r.id,
    tag: r.tag_name || null,
    name: r.name || null,
    body: r.body ?? null,
    publishedAt: r.draft ? null : (r.published_at ?? null),
    url: r.html_url,
    prerelease: !!r.prerelease,
    draft: !!r.draft
  }
}

export async function listForgejoReleases(base: string, owner: string, repo: string, token: string): Promise<ReleaseInfo[]> {
  // Releases are many and old ones rarely matter: two requests' worth is plenty.
  const data = await fjList<FjRelease>(`${api(base)}/repos/${repoPath(owner, repo)}/releases`, token, 2)
  return data.map(mapForgejoRelease)
}

interface FjNotification {
  id: number
  unread: boolean
  updated_at: string
  subject?: { title?: string; type?: string; html_url?: string; url?: string } | null
  repository?: { full_name?: string; html_url?: string } | null
}

/** The id prefix that routes a notification back to Forgejo when it is marked read. */
export const FORGEJO_NOTIFICATION = 'fj:'

/** Forgejo's subject types, in the vocabulary of the notifications page. */
const SUBJECT: Record<string, string> = { Pull: 'PullRequest', Issue: 'Issue', Commit: 'Commit', Repository: 'Repository' }

export function mapForgejoNotification(n: FjNotification): GitHubNotification {
  const htmlUrl = n.subject?.html_url ?? ''
  const tail = htmlUrl.split('/').pop() ?? ''
  return {
    id: `${FORGEJO_NOTIFICATION}${n.id}`,
    // Forgejo gives no reason (mention, review request…), only the subject.
    reason: '',
    title: n.subject?.title ?? '',
    type: SUBJECT[n.subject?.type ?? ''] ?? (n.subject?.type || ''),
    repoFullName: n.repository?.full_name ?? '',
    repoUrl: n.repository?.html_url ?? '',
    number: /^\d+$/.test(tail) ? Number(tail) : null,
    unread: n.unread,
    updatedAt: Math.floor(new Date(n.updated_at).getTime() / 1000),
    url: htmlUrl || n.repository?.html_url || '',
    host: 'forgejo'
  }
}

export async function listForgejoNotifications(base: string, token: string, all: boolean): Promise<GitHubNotification[]> {
  const data = await fjList<FjNotification>(`${api(base)}/notifications?all=${all ? 'true' : 'false'}`, token, 2)
  return data.map(mapForgejoNotification)
}

export async function markForgejoNotificationRead(base: string, token: string, id: string): Promise<void> {
  const n = id.startsWith(FORGEJO_NOTIFICATION) ? id.slice(FORGEJO_NOTIFICATION.length) : id
  if (!/^\d+$/.test(n)) return
  await fjJson(`${api(base)}/notifications/threads/${n}`, token, { method: 'PATCH' })
}

export async function markAllForgejoNotificationsRead(base: string, token: string): Promise<void> {
  await fjJson(`${api(base)}/notifications`, token, { method: 'PUT' })
}

interface FjCommit {
  sha?: string
  commit?: { message?: string; author?: { name?: string; date?: string } }
  author?: { login?: string; avatar_url?: string } | null
  parents?: Array<{ sha?: string }> | null
}

/**
 * A pull request's commits. `verification` and `files` are turned off: both
 * default to on and cost the server a signature check and a diff per commit.
 * The page size is the server's (MAX_RESPONSE_ITEMS may be under 50), and its
 * X-Total-Count says when the list ends — paging stops past the cap.
 */
export async function forgejoPullCommits(base: string, owner: string, repo: string, token: string, number: number): Promise<PrCommitList> {
  const { raws, ended } = await forgejoPullCommitRaws(base, owner, repo, token, number)
  // The order is not documented; the parents settle it, this is the fallback.
  return finishPrCommits(raws, false, !ended)
}

/** The pull request's commits as the server lists them, and whether the list ended before the cap. */
async function forgejoPullCommitRaws(
  base: string,
  owner: string,
  repo: string,
  token: string,
  number: number
): Promise<{ raws: RawPrCommit[]; ended: boolean }> {
  const url = `${repoApi(base, owner, repo)}/pulls/${number}/commits?verification=false&files=false`
  const out: FjCommit[] = []
  let size = 0
  let ended = false
  for (let page = 1; page <= 20 && out.length <= PR_COMMITS_MAX; page++) {
    const res = await fjResponse(`${url}&limit=50&page=${page}`, token)
    const text = await res.text()
    const items = (text ? JSON.parse(text) : []) as FjCommit[]
    const header = res.headers.get('x-total-count')
    const total = header === null ? NaN : Number(header)
    out.push(...items)
    if (page === 1) size = items.length
    if (!items.length || (Number.isFinite(total) ? out.length >= total : items.length < size)) {
      ended = true
      break
    }
  }
  const raws = out
    .filter((c) => typeof c.sha === 'string')
    .map((c) => ({
      sha: c.sha!,
      message: c.commit?.message,
      authorName: c.commit?.author?.name,
      authorLogin: c.author?.login,
      authorAvatar: c.author?.avatar_url,
      authoredAt: c.commit?.author?.date,
      parentShas: c.parents ? c.parents.flatMap((p) => (p.sha ? [p.sha] : [])) : null
    }))
  return { raws, ended }
}

/** A timeline entry; only `pull_push` ones are read. */
interface FjTimelineComment {
  id?: number
  type?: string
  body?: string
  created_at?: string
  user?: { login?: string } | null
}

/** A `pull_push` comment's body: the commits a push added, or a force push's [old, new] heads. */
export function parseForgejoPushBody(body: string | undefined): { force: boolean; commitIds: string[] } | null {
  try {
    const d = JSON.parse(body ?? '') as { is_force_push?: unknown; commit_ids?: unknown }
    if (!d || typeof d !== 'object' || !Array.isArray(d.commit_ids)) return null
    const ids = d.commit_ids.filter((x): x is string => typeof x === 'string' && /^[0-9a-f]{40}([0-9a-f]{24})?$/i.test(x))
    return { force: d.is_force_push === true, commitIds: ids }
  } catch {
    return null
  }
}

/**
 * A pull request's updates from its timeline: Forgejo (and Gitea) record each
 * push as a `pull_push` comment naming the commits it added, or a force push's
 * old and new heads. A server without the timeline endpoint (404) gets every
 * commit in one update, and the tab says why.
 */
export async function forgejoPullUpdates(base: string, owner: string, repo: string, token: string, number: number): Promise<PrUpdateList> {
  const r = repoApi(base, owner, repo)
  const [pr, commits, read] = await Promise.all([
    fjJson<{ created_at?: string; user?: { login?: string } }>(`${r}/pulls/${number}`, token),
    forgejoPullCommitRaws(base, owner, repo, token, number),
    readTimelineNewest(`${r}/issues/${number}/timeline`, token, TIMELINE_PAGES).catch((err: unknown) => {
      if (err instanceof HttpStatusError && err.status === 404) return null
      throw err
    })
  ])
  const timeline = read?.items ?? null
  const oldestFirst = orderOldestFirst(commits.raws, false)
  const opened = { at: pr?.created_at ?? '', ...(pr?.user?.login ? { author: pr.user.login } : {}) }
  if (!timeline) {
    const { updates } = finishPrUpdates(singleUpdate(oldestFirst, opened))
    return { updates, truncated: !commits.ended, grouping: 'single', startCut: false }
  }
  const pushes: ForgejoPush[] = timeline.flatMap((c) => {
    if (c.type !== 'pull_push') return []
    const body = parseForgejoPushBody(c.body)
    if (!body) return []
    return [
      {
        id: `comment:${c.id ?? c.created_at ?? ''}`,
        at: c.created_at ?? '',
        ...(c.user?.login ? { pusher: c.user.login } : {}),
        ...body
      }
    ]
  })
  const startCut = !!read?.startCut
  const done = finishPrUpdates(groupForgejoPushes(pushes, opened, oldestFirst, startCut), startCut)
  return { updates: done.updates, truncated: done.truncated || !!read?.partial || !commits.ended, grouping: 'native', startCut }
}

/** How many pages of the timeline are read, at most. */
const TIMELINE_PAGES = 10

/**
 * A timeline, its newest end first when it is longer than `maxPages`: the
 * first page's X-Total-Count says how many pages there are, and the last
 * `maxPages` are read — the latest pushes matter more than the oldest.
 * `startCut` then; `partial` when the server sent no total and the walk from
 * the start stopped at the cap.
 */
async function readTimelineNewest(
  url: string,
  token: string,
  maxPages: number
): Promise<{ items: FjTimelineComment[]; startCut: boolean; partial: boolean }> {
  const page = async (n: number): Promise<{ items: FjTimelineComment[]; total: number }> => {
    const res = await fjResponse(`${url}?limit=50&page=${n}`, token)
    const text = await res.text()
    const header = res.headers.get('x-total-count')
    return { items: (text ? JSON.parse(text) : []) as FjTimelineComment[], total: header === null ? NaN : Number(header) }
  }
  const first = await page(1)
  const size = first.items.length
  if (!Number.isFinite(first.total) || !size) {
    let partial = false
    const items = await fjList<FjTimelineComment>(url, token, maxPages, () => {
      partial = true
    })
    return { items, startCut: false, partial }
  }
  const pages = Math.ceil(first.total / size)
  const from = pages > maxPages ? pages - maxPages + 1 : 2
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - from + 1) }, (_, i) => page(from + i)))
  const items = [...(pages > maxPages ? [] : first.items), ...rest.flatMap((p) => p.items)]
  return { items, startCut: pages > maxPages, partial: false }
}
