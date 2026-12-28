import type { PullRequest, ReviewSeen } from '../../../shared/types'
import { getPrVisitKey, getVisitFrom } from './prVisitKey'
import { effectiveProfileId, type RepoProfileSettings } from './repoProfile'

/**
 * Review requests already looked at, for the hosts without an inbox to mark
 * them read in (GitLab, Azure DevOps, Bitbucket). A mark is about what was
 * there: new commits make the request unread again, and so does being asked
 * again after answering. They live in the settings file (`reviewsSeen`), so a
 * restart does not bring every request back.
 */

/** How many review requests are remembered. */
export const REVIEWS_SEEN_KEPT = 300

/** How many head commits one request remembers. */
const HEADS_KEPT = 5

type SeenMap = Readonly<Record<string, ReviewSeen>>

/** The key of one request in `reviewsSeen`: another account's request for the same pull request is its own. */
export function getReviewKey(account: string, remoteUrl: string, number: number): string {
  return `${account} ${getPrVisitKey(remoteUrl, number)}`
}

/** What tells a request already looked at from a new one. */
export interface ReviewMarks {
  reviewsSeen?: Record<string, ReviewSeen>
  prVisits?: Record<string, number>
  /** The profile a repository is read as. */
  getAccount: (repoPath: string, remoteUrl: string) => string
}

export function getReviewMarks(settings: RepoProfileSettings & Pick<ReviewMarks, 'reviewsSeen' | 'prVisits'>): ReviewMarks {
  return {
    reviewsSeen: settings.reviewsSeen,
    prVisits: settings.prVisits,
    getAccount: (repoPath, remoteUrl) => effectiveProfileId(settings, repoPath, remoteUrl)
  }
}

/**
 * Whether the request was seen as it stands. A list that names no head commit
 * (bitbucket.org) is judged by its last activity instead, up to the last time
 * the pull request's page was left: your own comment there is not news.
 */
export function isReviewSeen(pr: PullRequest, repoPath: string, remoteUrl: string, marks: ReviewMarks): boolean {
  const mark = marks.reviewsSeen?.[getReviewKey(marks.getAccount(repoPath, remoteUrl), remoteUrl, pr.id)]
  if (!mark) return false
  if (pr.headSha) return !!mark.heads?.includes(pr.headSha)
  const movedAt = pr.updatedAt ? Date.parse(pr.updatedAt) || 0 : 0
  return movedAt <= Math.max(mark.at, getVisitFrom(marks.prVisits, getPrVisitKey(remoteUrl, pr.id)) ?? 0)
}

/** The map with these pull requests seen at `at`, the oldest marks dropped past `kept`. */
export function withReviewsSeen(
  seen: SeenMap | undefined,
  prs: readonly { key: string; heads: readonly string[] }[],
  at: number,
  kept = REVIEWS_SEEN_KEPT
): Record<string, ReviewSeen> {
  const next: Record<string, ReviewSeen> = { ...seen }
  for (const { key, heads } of prs) {
    // Added to, not replaced: a list still behind the page must not undo what the page showed.
    const all = [...new Set([...(next[key]?.heads ?? []), ...heads])].slice(-HEADS_KEPT)
    next[key] = { at, ...(all.length ? { heads: all } : {}) }
  }
  return Object.fromEntries(Object.entries(next).sort((a, b) => b[1].at - a[1].at).slice(0, kept))
}

/**
 * The marks without the requests of this account's list that no longer wait on you:
 * asked again, they are new. The same map when there are none.
 */
export function withoutAnsweredReviews<T extends SeenMap | undefined>(
  seen: T,
  account: string,
  remoteUrl: string,
  prs: readonly PullRequest[]
): T {
  if (!seen) return seen
  const answered = new Set(
    prs.filter((p) => !p.awaitingYou).map((p) => getReviewKey(account, remoteUrl, p.id)).filter((k) => k in seen)
  )
  return answered.size ? (Object.fromEntries(Object.entries(seen).filter(([k]) => !answered.has(k))) as T) : seen
}
