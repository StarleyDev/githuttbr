import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppSettings, PullRequest } from '../src/shared/types'

const store = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }))
const REMOTE = 'https://dev.azure.com/acme/proj/_git/app'
const lists = vi.hoisted(() => ({ repos: {} as Record<string, unknown>, byPath: {} as Record<string, unknown> }))
vi.mock('../src/renderer/src/stores/settings', () => ({
  useSettingsStore: {
    getState: () => ({
      settings: store.settings,
      update: (change: (s: Record<string, unknown>) => Record<string, unknown>) => (store.settings = change(store.settings))
    })
  }
}))
vi.mock('../src/renderer/src/stores/repo', () => ({ useRepoStore: { getState: () => ({ repos: lists.repos }) } }))
vi.mock('../src/renderer/src/stores/workspacePrs', () => ({ useWorkspacePrsStore: { getState: () => ({ byPath: lists.byPath }) } }))

import { buildNotificationFeed, countPendingReviews, getFeedRepos, getWorkspaceFeedRepos } from '../src/renderer/src/lib/notificationFeed'
import { getPrVisitKey } from '../src/renderer/src/lib/prVisitKey'
import { getReviewKey, getReviewMarks, isReviewSeen, withoutAnsweredReviews, withReviewsSeen } from '../src/renderer/src/lib/reviewSeen'
import { usePrEventsStore } from '../src/renderer/src/stores/prEvents'
import { markPrNotificationsSeen } from '../src/renderer/src/stores/prSeen'

const pr = (id: number, over: Partial<PullRequest> = {}): PullRequest =>
  ({ id, title: `#${id}`, awaitingYou: true, headSha: `head${id}`, ...over }) as PullRequest
const setOpenPrs = (...prs: PullRequest[]): void => {
  lists.repos = { '/r': { remotes: [{ name: 'origin', url: REMOTE }], prProvider: 'azure', prs } }
}
const feedRepos = (): ReturnType<typeof getFeedRepos> => [
  ...getFeedRepos(lists.repos as never),
  ...getWorkspaceFeedRepos(lists.byPath as never)
]
const settings = (): AppSettings => store.settings as unknown as AppSettings
const countUnread = (): number => countPendingReviews(feedRepos(), usePrEventsStore.getState().events, getReviewMarks(settings()))

describe('review requests seen on a host without an inbox', () => {
  beforeEach(() => {
    store.settings = { profiles: [{ id: 'me' }, { id: 'other' }], activeProfileId: 'me' }
    lists.byPath = {}
    usePrEventsStore.getState().clearPrEvents()
  })

  it('an opened one leaves the count and stays in the list as read', () => {
    setOpenPrs(pr(1), pr(2))
    expect(countUnread()).toBe(2)
    markPrNotificationsSeen({ repoPath: '/r', remoteUrl: REMOTE, number: 1 })
    expect(countUnread()).toBe(1)
    const rows = buildNotificationFeed([], feedRepos(), [], getReviewMarks(settings()))
    expect(rows.map((r) => r.unread)).toEqual([false, true])
  })

  it('new commits make it unread again', () => {
    setOpenPrs(pr(1))
    markPrNotificationsSeen({ repoPath: '/r', remoteUrl: REMOTE, number: 1 })
    setOpenPrs(pr(1, { headSha: 'pushed' }))
    expect(countUnread()).toBe(1)
  })

  it('being asked again after answering makes it unread again', () => {
    setOpenPrs(pr(1), pr(2))
    markPrNotificationsSeen()
    expect(countUnread()).toBe(0)
    const marks = settings().reviewsSeen
    expect(withoutAnsweredReviews(marks, 'me', REMOTE, [pr(1), pr(2)])).toBe(marks)
    // Another account's list says nothing about this one's requests.
    expect(withoutAnsweredReviews(marks, 'other', REMOTE, [pr(1, { awaitingYou: undefined })])).toBe(marks)
    store.settings = { ...store.settings, reviewsSeen: withoutAnsweredReviews(marks, 'me', REMOTE, [pr(1, { awaitingYou: undefined }), pr(2)]) }
    expect(countUnread()).toBe(1)
  })

  it('covers the repositories read without a tab, and the news about your own', () => {
    setOpenPrs()
    lists.byPath = { '/w': { remoteUrl: REMOTE, provider: 'azure', prs: [pr(3)] } }
    usePrEventsStore.getState().addPrEvents([
      { key: 'e', repoPath: '/w', remoteUrl: REMOTE, host: 'azure', number: 4, title: '', url: '', kind: 'merged', at: 1 }
    ])
    expect(countUnread()).toBe(2)
    markPrNotificationsSeen({ repoPath: '/r', remoteUrl: REMOTE, number: 4 })
    expect(countUnread()).toBe(1)
    markPrNotificationsSeen()
    expect(countUnread()).toBe(0)
  })

  it('the page read a newer push than the list: neither makes it unread', () => {
    setOpenPrs(pr(1, { headSha: 'old' }))
    markPrNotificationsSeen({ repoPath: '/r', remoteUrl: REMOTE, number: 1, headSha: 'new' })
    expect(countUnread()).toBe(0)
    // Marking again while the list is still behind keeps what the page showed.
    markPrNotificationsSeen()
    setOpenPrs(pr(1, { headSha: 'new' }))
    expect(countUnread()).toBe(0)
  })

  it('opening one that does not wait on you leaves no mark for a request to come', () => {
    setOpenPrs(pr(1, { awaitingYou: undefined }))
    markPrNotificationsSeen({ repoPath: '/r', remoteUrl: REMOTE, number: 1, headSha: 'head1' })
    setOpenPrs(pr(1))
    expect(countUnread()).toBe(1)
  })

  it('a page open before the lists are read still leaves its mark, for its account only', () => {
    lists.repos = {}
    markPrNotificationsSeen({ repoPath: '/r', remoteUrl: REMOTE, number: 1, headSha: 'head1' })
    setOpenPrs(pr(1))
    expect(countUnread()).toBe(0)
    store.settings = { ...store.settings, activeProfileId: 'other' }
    expect(countUnread()).toBe(1)
  })

  it('writes nothing for a host that keeps its own inbox', () => {
    lists.repos = {}
    markPrNotificationsSeen({ repoPath: '/g', remoteUrl: 'https://github.com/acme/app.git', number: 1 })
    expect(settings().reviewsSeen).toBeUndefined()
  })

  it('without a head commit, later activity counts, up to when its page was left', () => {
    const reviewsSeen = withReviewsSeen({}, [{ key: getReviewKey('me', REMOTE, 5), heads: [] }], 1000)
    const moved = pr(5, { headSha: undefined, updatedAt: new Date(2000).toISOString() })
    const marks = { reviewsSeen, getAccount: () => 'me' }
    expect(isReviewSeen(moved, '/r', REMOTE, marks)).toBe(false)
    expect(isReviewSeen(moved, '/r', REMOTE, { ...marks, prVisits: { [getPrVisitKey(REMOTE, 5)]: 2500 } })).toBe(true)
  })

  it('keeps only the most recent marks', () => {
    const seen = withReviewsSeen({ old: { at: 1 }, mid: { at: 2 } }, [{ key: 'new', heads: ['x'] }], 3, 2)
    expect(seen).toEqual({ new: { at: 3, heads: ['x'] }, mid: { at: 2 } })
  })
})
