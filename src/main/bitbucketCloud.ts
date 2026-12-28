import type {
  PrCheck,
  PrComment,
  PrDetail,
  PrDiffCommits,
  PrDiffRevision,
  PrFile,
  PrMergeMethod,
  PrPerson,
  PrReview,
  PrReviewComment,
  PrReviewEvent,
  PrReviewThread
} from '../shared/types'
import { HttpStatusError } from './httpStatusError'
import { splitUnifiedDiff } from './forgejo'

// bitbucket.org's pull request page: the REST 2.0 calls behind the detail,
// its files, checks, comments, verdicts, merge and state. Data Center is a
// different API (bitbucketServer.ts); only the name is shared.

const API = 'https://api.bitbucket.org/'

/** A repository on bitbucket.org and the Authorization header its calls carry. */
export interface BbCloudRepo {
  owner: string
  repo: string
  /** `Bearer …` or `Basic …`, as the credential calls for. */
  authorization: string
}

const repoApi = (r: BbCloudRepo): string =>
  `${API}2.0/repositories/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.repo)}`
const pullApi = (r: BbCloudRepo, id: number): string => `${repoApi(r)}/pullrequests/${id}`

/**
 * One call. A redirect is followed only while it stays on the API — the diff
 * endpoint answers with one to the repository's `/diff` — and never with
 * `redirect: 'follow'`, which would carry the credential wherever it points.
 */
async function bbcFetch(r: BbCloudRepo, url: string, init: RequestInit = {}, hops = 0): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    redirect: 'manual',
    headers: { Authorization: r.authorization, Accept: 'application/json', ...(init.headers as Record<string, string> | undefined) }
  })
  if (res.status >= 300 && res.status < 400) {
    const to = res.headers.get('location')
    const next = to ? new URL(to, url).toString() : ''
    if (hops < 2 && next.startsWith(API) && (init.method ?? 'GET') === 'GET') return bbcFetch(r, next, init, hops + 1)
    throw new HttpStatusError(`Bitbucket API error (${res.status})`, res.status)
  }
  if (!res.ok) {
    const e = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
    throw new HttpStatusError(e?.error?.message ? `Bitbucket: ${e.error.message}` : `Bitbucket API error (${res.status})`, res.status)
  }
  return res
}

async function bbcJson<T>(r: BbCloudRepo, url: string, init?: RequestInit): Promise<T> {
  const res = await bbcFetch(r, url, init)
  const text = await res.text()
  return (text ? JSON.parse(text) : {}) as T
}

const send = (r: BbCloudRepo, url: string, method: string, body?: unknown): Promise<unknown> =>
  bbcJson(r, url, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })
  })

/** Every page of a paged list, up to `max` pages; a `next` off the API ends it. */
async function bbcPages<T>(r: BbCloudRepo, first: string, max = 10): Promise<T[]> {
  const out: T[] = []
  let url: string | undefined = first
  for (let page = 0; url && page < max; page++) {
    const d: { values?: T[]; next?: string } = await bbcJson(r, url)
    out.push(...(d.values ?? []))
    url = typeof d.next === 'string' && d.next.startsWith(API) ? d.next : undefined
  }
  return out
}

interface BbcUser {
  display_name?: string
  uuid?: string
  nickname?: string
  account_id?: string
  links?: { avatar?: { href?: string } }
}

interface BbcParticipant {
  user?: BbcUser
  role?: 'REVIEWER' | 'PARTICIPANT'
  approved?: boolean
  /** `approved`, `changes_requested`, or null for no verdict. */
  state?: string | null
  participated_on?: string | null
}

export interface BbcPull {
  id: number
  title: string
  description?: string
  summary?: { raw?: string; html?: string }
  state?: 'OPEN' | 'MERGED' | 'DECLINED' | 'SUPERSEDED'
  draft?: boolean
  author?: BbcUser
  source?: { branch?: { name?: string }; commit?: { hash?: string }; repository?: { full_name?: string } }
  destination?: { branch?: { name?: string }; commit?: { hash?: string }; repository?: { full_name?: string } }
  closed_by?: BbcUser | null
  created_on?: string
  updated_on?: string
  reviewers?: BbcUser[]
  participants?: BbcParticipant[]
  links?: { html?: { href?: string } }
}

export interface BbcComment {
  id: number
  content?: { raw?: string; html?: string }
  user?: BbcUser
  created_on?: string
  updated_on?: string
  deleted?: boolean
  /** Still a draft of its author's (a pending review on the site): not shown to anyone else. */
  pending?: boolean
  parent?: { id?: number }
  /** `to` a line of the new file, `from` one of the old. */
  inline?: { path?: string; from?: number | null; to?: number | null; outdated?: boolean }
}

const who = (u: BbcUser | null | undefined): string => u?.display_name || u?.nickname || 'unknown'
const httpsOnly = (url: string | undefined): string | undefined => (url && /^https:\/\//i.test(url) ? url : undefined)

/** More than a second between written and changed: the text was edited. */
const isEdited = (c: BbcComment): boolean => {
  const a = Date.parse(c.created_on ?? '')
  const b = Date.parse(c.updated_on ?? '')
  return Number.isFinite(a) && Number.isFinite(b) && b - a > 1000
}

const commentOf = (c: BbcComment, kind: 'conversation' | 'review'): PrComment => ({
  author: who(c.user),
  body: c.content?.raw ?? '',
  createdAt: c.created_on ?? '',
  handle: { id: c.id, kind },
  ...(c.user?.uuid ? { authorId: c.user.uuid } : {}),
  ...(isEdited(c) ? { edited: true } : {})
})

/**
 * The comment list → the conversation and the line threads. A reply names its
 * parent, so each comment is filed under the root it hangs from: inline roots
 * make threads, the others the conversation (replies to them in time order,
 * as Data Center's are). Deleted comments and other people's drafts are left out.
 */
export function mapBbCloudComments(list: readonly BbcComment[]): { comments: PrComment[]; reviewThreads: PrReviewThread[] } {
  const live = list.filter((c) => !c.deleted && !c.pending)
  const byId = new Map(live.map((c) => [c.id, c]))
  const rootOf = (c: BbcComment): BbcComment => {
    let at = c
    // A cycle cannot come from the host, but a bound costs nothing.
    for (let i = 0; i < 100 && at.parent?.id !== undefined && byId.has(at.parent.id); i++) at = byId.get(at.parent.id)!
    return at
  }
  const ordered = [...live].sort((a, b) => Date.parse(a.created_on ?? '') - Date.parse(b.created_on ?? '') || a.id - b.id)
  const threads = new Map<number, PrReviewThread>()
  const comments: PrComment[] = []
  const answered = new Set(live.flatMap((c) => (c.parent?.id !== undefined ? [c.parent.id] : [])))
  for (const c of ordered) {
    const root = rootOf(c)
    if (root.inline?.path) {
      let th = threads.get(root.id)
      if (!th) {
        const { path, from, to, outdated } = root.inline
        const line = typeof to === 'number' ? to : typeof from === 'number' ? from : null
        th = {
          path,
          line,
          diffHunk: '',
          rootId: root.id,
          comments: [],
          // An outdated comment no longer sits on this diff: Conversation only.
          ...(outdated || line === null ? {} : { side: typeof to === 'number' ? ('new' as const) : ('old' as const) })
        }
        threads.set(root.id, th)
      }
      const rc: PrReviewComment = { id: c.id, ...commentOf(c, 'review') }
      th.comments.push(rc)
    } else {
      comments.push({ ...commentOf(c, 'conversation'), ...(answered.has(c.id) ? { hasReplies: true } : {}) })
    }
  }
  return { comments, reviewThreads: [...threads.values()] }
}

/** Approvals and change requests; a participant with neither said nothing yet. */
export function mapBbCloudReviews(participants: readonly BbcParticipant[]): PrReview[] {
  const out: PrReview[] = []
  for (const p of participants) {
    const at = p.participated_on ? { submittedAt: p.participated_on } : {}
    if (p.state === 'changes_requested') out.push({ author: who(p.user), state: 'CHANGES_REQUESTED', ...at })
    else if (p.approved || p.state === 'approved') out.push({ author: who(p.user), state: 'APPROVED', ...at })
  }
  return out
}

export function mapBbCloudPullDetail(pr: BbcPull, list: readonly BbcComment[]): PrDetail {
  const participants = pr.participants ?? []
  const answered = new Set(
    participants.filter((p) => p.approved || p.state === 'approved' || p.state === 'changes_requested').map((p) => p.user?.uuid)
  )
  const requestedReviewers: PrPerson[] = (pr.reviewers ?? [])
    .filter((u) => !answered.has(u.uuid))
    .map((u) => ({ login: who(u) }))
  const avatars: Record<string, string> = {}
  for (const u of [pr.author, ...(pr.reviewers ?? []), ...participants.map((p) => p.user), ...list.map((c) => c.user)]) {
    const href = httpsOnly(u?.links?.avatar?.href)
    if (u && href) avatars[who(u)] = href
  }
  const { comments, reviewThreads } = mapBbCloudComments(list)
  const merged = pr.state === 'MERGED'
  const closed = merged || pr.state === 'DECLINED' || pr.state === 'SUPERSEDED'
  const sourceRepo = pr.source?.repository?.full_name
  const baseRepo = pr.destination?.repository?.full_name
  return {
    number: pr.id,
    title: pr.title,
    body: pr.description ?? pr.summary?.raw ?? '',
    author: who(pr.author),
    ...(pr.author?.uuid ? { authorId: pr.author.uuid } : {}),
    ...(pr.author?.account_id ? { authorMention: `@{${pr.author.account_id}}` } : {}),
    source: pr.source?.branch?.name ?? '',
    target: pr.destination?.branch?.name ?? '',
    draft: !!pr.draft,
    state: closed ? 'closed' : 'open',
    merged,
    // bitbucket.org does not say before a merge whether the branches conflict.
    mergeable: null,
    url: pr.links?.html?.href ?? '',
    comments,
    reviews: mapBbCloudReviews(participants),
    reviewThreads,
    ...(pr.created_on ? { createdAt: pr.created_on } : {}),
    ...(pr.updated_on ? { updatedAt: pr.updated_on } : {}),
    // The API has no close time; the last update is when a merged or declined PR stopped moving.
    ...(closed ? { closedAt: pr.updated_on ?? null } : {}),
    ...(merged ? { mergedAt: pr.updated_on ?? null, mergedBy: pr.closed_by ? who(pr.closed_by) : null } : {}),
    requestedReviewers,
    ...(sourceRepo && baseRepo && sourceRepo !== baseRepo ? { sourceRepo } : {}),
    avatars
  }
}

export async function bbCloudPullDetail(r: BbCloudRepo, id: number): Promise<PrDetail> {
  const [pr, list] = await Promise.all([
    bbcJson<BbcPull>(r, pullApi(r, id)),
    bbcPages<BbcComment>(r, `${pullApi(r, id)}/comments?pagelen=100`)
  ])
  return mapBbCloudPullDetail(pr, list)
}

/** bitbucket.org's file status → the one the Files tab reads. */
const STATUS: Record<string, string> = { added: 'added', removed: 'removed', modified: 'modified', renamed: 'renamed' }

/**
 * The diffstat (every file, with its counts) joined to the PR's unified diff
 * (the patches). A file the diff leaves out — binary, or past the host's size
 * limit — keeps its row with no patch, and the page says why.
 */
export async function bbCloudPullFiles(r: BbCloudRepo, id: number): Promise<PrFile[]> {
  type Stat = { status?: string; lines_added?: number; lines_removed?: number; old?: { path?: string } | null; new?: { path?: string } | null }
  const [stats, diff] = await Promise.all([
    // 100 a page, the size every list endpoint takes; up to 3,000 files.
    bbcPages<Stat>(r, `${pullApi(r, id)}/diffstat?pagelen=100`, 30),
    bbcFetch(r, `${pullApi(r, id)}/diff`, { headers: { Accept: 'text/plain' } })
      .then((res) => res.text())
      .catch(() => '')
  ])
  const patches = new Map(splitUnifiedDiff(diff).map((f) => [f.filename, f]))
  return stats.flatMap((s): PrFile[] => {
    const filename = s.new?.path ?? s.old?.path
    if (!filename) return []
    const patch = patches.get(filename)?.patch
    const previous = s.old?.path && s.new?.path && s.old.path !== s.new.path ? s.old.path : undefined
    return [
      {
        filename,
        status: STATUS[s.status ?? ''] ?? 'modified',
        additions: s.lines_added ?? 0,
        deletions: s.lines_removed ?? 0,
        ...(patch ? { patch } : {}),
        ...(previous ? { previousFilename: previous } : {})
      }
    ]
  })
}

/** Build statuses reported on the PR's commits — Pipelines and external CI both report there. */
export async function bbCloudPullChecks(r: BbCloudRepo, id: number): Promise<PrCheck[]> {
  type Status = { key?: string; name?: string; state?: string; url?: string; created_on?: string; updated_on?: string; commit?: { hash?: string } }
  const list = await bbcPages<Status>(r, `${pullApi(r, id)}/statuses?pagelen=100`, 3)
  return list.map((s) => {
    const done = s.state !== 'INPROGRESS'
    const started = Date.parse(s.created_on ?? '')
    const finished = Date.parse(s.updated_on ?? '')
    return {
      name: s.name || s.key || 'build',
      status: done ? 'completed' : 'in_progress',
      conclusion: !done ? null : s.state === 'SUCCESSFUL' ? 'success' : s.state === 'STOPPED' ? 'cancelled' : 'failure',
      url: httpsOnly(s.url) ?? '',
      ...(Number.isFinite(started) ? { startedAt: started } : {}),
      ...(done && Number.isFinite(finished) ? { finishedAt: finished } : {}),
      ...(s.commit?.hash ? { sha: s.commit.hash } : {})
    }
  })
}

/**
 * A commit's full id. A pull request names its commits by a 12-character
 * prefix, which neither the clone's checks nor a file read accept; the commit
 * resource has the whole one. Null when it cannot be read (a deleted fork).
 */
async function fullHash(r: BbCloudRepo, short: string | undefined): Promise<string | null> {
  if (!short || !/^[0-9a-f]{7,40}$/i.test(short)) return null
  if (short.length === 40) return short
  // A commit's id never changes: one read per prefix and repository is enough.
  const key = `${r.owner}/${r.repo}/${short}`.toLowerCase()
  const hit = fullHashes.get(key)
  if (hit) return hit
  const c = await bbcJson<{ hash?: string }>(r, `${repoApi(r)}/commit/${short}`).catch(() => null)
  const full = c?.hash && c.hash.length === 40 && c.hash.startsWith(short) ? c.hash : null
  if (full) {
    if (fullHashes.size >= FULL_HASHES_KEPT) fullHashes.delete(fullHashes.keys().next().value!)
    fullHashes.set(key, full)
  }
  return full
}

/** Prefix → full id, oldest out first. Only successful reads are kept: a failed one is asked again. */
const fullHashes = new Map<string, string>()
const FULL_HASHES_KEPT = 500

/** The head the diff is read at: a push changes it, so a stale line comment is caught. */
export async function bbCloudPullRevision(r: BbCloudRepo, id: number): Promise<PrDiffRevision | null> {
  const pr = await bbcJson<BbcPull>(r, pullApi(r, id))
  const head = await fullHash(r, pr.source?.commit?.hash)
  return head ? { headSha: head } : null
}

/**
 * The two ends of the diff: the head, and the target's commit as the PR last
 * saw it — a tip, which the clone turns into the merge base (resolvePrMergeBase).
 */
export async function bbCloudPullDiffCommits(r: BbCloudRepo, id: number): Promise<PrDiffCommits | null> {
  const pr = await bbcJson<BbcPull>(r, pullApi(r, id))
  const [head, base] = await Promise.all([fullHash(r, pr.source?.commit?.hash), fullHash(r, pr.destination?.commit?.hash)])
  return head ? { headSha: head, baseSha: base, baseKind: 'targetTip' } : null
}

/** A conversation comment, or a reply under `parentId` (a thread's root). */
export async function bbCloudComment(r: BbCloudRepo, id: number, text: string, parentId?: number): Promise<void> {
  await send(r, `${pullApi(r, id)}/comments`, 'POST', {
    content: { raw: text },
    ...(parentId !== undefined ? { parent: { id: parentId } } : {})
  })
}

/**
 * A verdict. bitbucket.org keeps approval and "request changes" as two marks
 * of their own: setting one clears the other first, so the page never shows
 * both. The summary, when there is one, goes as a conversation comment.
 */
export async function bbCloudReview(r: BbCloudRepo, id: number, event: PrReviewEvent, body: string): Promise<void> {
  const base = pullApi(r, id)
  // A mark that is not there answers 404 when removed: nothing to undo.
  const clear = (what: 'approve' | 'request-changes'): Promise<unknown> =>
    send(r, `${base}/${what}`, 'DELETE').catch((e: unknown) => {
      if (e instanceof HttpStatusError && (e.status === 404 || e.status === 400)) return
      throw e
    })
  if (event === 'APPROVE') {
    await clear('request-changes')
    await send(r, `${base}/approve`, 'POST')
  } else if (event === 'REQUEST_CHANGES') {
    await clear('approve')
    await send(r, `${base}/request-changes`, 'POST')
  }
  if (body.trim()) await bbCloudComment(r, id, body.trim())
}

/** The app's merge methods in bitbucket.org's words. A rebase is its fast-forward. */
const STRATEGY: Record<PrMergeMethod, string> = { merge: 'merge_commit', squash: 'squash', rebase: 'fast_forward' }

/**
 * A merge that takes long is accepted with 202 and finished in the
 * background. The page reads the pull request right after, so it waits —
 * briefly — until the host says MERGED, rather than showing it still open.
 * Past the wait the next refresh shows it; a merge the host then refuses is
 * the host's to report on its site.
 */
export async function bbCloudMerge(r: BbCloudRepo, id: number, method: PrMergeMethod, wait = MERGE_WAIT): Promise<void> {
  const res = await bbcFetch(r, `${pullApi(r, id)}/merge`, {
    method: 'POST',
    body: JSON.stringify({ type: 'pullrequest', merge_strategy: STRATEGY[method] }),
    headers: { 'Content-Type': 'application/json' }
  })
  if (res.status !== 202) return
  for (let i = 0; i < wait.tries; i++) {
    await new Promise((done) => setTimeout(done, wait.ms))
    const pr = await bbcJson<BbcPull>(r, pullApi(r, id)).catch(() => null)
    if (pr?.state && pr.state !== 'OPEN') return
  }
}

/** How long a background merge is waited for: ten reads a second apart. */
const MERGE_WAIT = { tries: 10, ms: 1000 }

/** Decline. bitbucket.org cannot reopen a declined pull request: the page says so rather than trying. */
export async function bbCloudSetPullState(r: BbCloudRepo, id: number, state: 'open' | 'closed'): Promise<void> {
  if (state === 'open') throw new Error('bitbucket.org cannot reopen a declined pull request — open a new one from the same branch.')
  await send(r, `${pullApi(r, id)}/decline`, 'POST')
}

export async function bbCloudSetPullDraft(r: BbCloudRepo, id: number, draft: boolean): Promise<void> {
  await send(r, pullApi(r, id), 'PUT', { draft })
}

export async function bbCloudSetPullTarget(r: BbCloudRepo, id: number, target: string): Promise<void> {
  await send(r, pullApi(r, id), 'PUT', { destination: { branch: { name: target } } })
}

/** Where one file's bytes are read at a commit (the image preview). */
export function bbCloudRawUrl(r: BbCloudRepo, sha: string, path: string): string {
  return `${repoApi(r)}/src/${encodeURIComponent(sha)}/${path.split('/').map(encodeURIComponent).join('/')}`
}
