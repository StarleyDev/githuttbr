import { buildNotificationFeed, getFeedItemPr, getFeedRepos, getRemoteHost, getWorkspaceFeedRepos, hasInbox } from '../lib/notificationFeed'
import { getPrVisitKey } from '../lib/prVisitKey'
import { getReviewKey, getReviewMarks, withReviewsSeen } from '../lib/reviewSeen'
import { usePrEventsStore } from './prEvents'
import { useRepoStore } from './repo'
import { useSettingsStore } from './settings'
import { useWorkspacePrsStore } from './workspacePrs'

/** One pull request looked at. `headSha` is the commit its page showed: a list read before a push still says the older one. */
export interface SeenPr {
  repoPath: string
  remoteUrl: string
  number: number
  headSha?: string
}

/**
 * Marks as seen what the notifications page lists about pull requests on the
 * hosts without an inbox: the review requests and the news about your own.
 * `only` is one pull request, marked even before its repository's list is read;
 * without it, every one listed.
 */
export function markPrNotificationsSeen(only?: SeenPr): void {
  const { settings, update } = useSettingsStore.getState()
  const { getAccount } = getReviewMarks(settings)
  const wanted = only && getPrVisitKey(only.remoteUrl, only.number)
  const repos = [
    ...getFeedRepos(useRepoStore.getState().repos),
    ...getWorkspaceFeedRepos(useWorkspacePrsStore.getState().byPath)
  ]
  const reviews: { key: string; heads: string[] }[] = []
  const events: string[] = []
  for (const item of buildNotificationFeed([], repos, usePrEventsStore.getState().events)) {
    if (item.kind === 'inbox') continue
    const pr = getFeedItemPr(item)
    if (wanted && getPrVisitKey(pr.remoteUrl, pr.number) !== wanted) continue
    if (item.kind === 'event') events.push(item.e.key)
    else {
      const heads = [item.pr.headSha, only?.headSha].filter((sha): sha is string => !!sha)
      reviews.push({ key: getReviewKey(getAccount(item.repoPath, item.remoteUrl), item.remoteUrl, item.pr.id), heads })
    }
  }
  // Once the list is there, a pull request it does not show as waiting on you is no request to mark.
  const remote = only && getPrVisitKey(only.remoteUrl, 0)
  const isListRead = repos.some((r) => r.prs.length > 0 && !!r.remoteUrl && getPrVisitKey(r.remoteUrl, 0) === remote)
  if (only && !reviews.length && !isListRead) {
    const host = getRemoteHost(only.remoteUrl, settings.profiles)
    if (host && !hasInbox(host)) {
      const key = getReviewKey(getAccount(only.repoPath, only.remoteUrl), only.remoteUrl, only.number)
      reviews.push({ key, heads: only.headSha ? [only.headSha] : [] })
    }
  }
  const at = Date.now()
  if (reviews.length) update((s) => ({ ...s, reviewsSeen: withReviewsSeen(s.reviewsSeen, reviews, at) }))
  if (events.length) usePrEventsStore.getState().markPrEventsSeen(events)
}
