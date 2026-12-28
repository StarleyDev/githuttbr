import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GitHubNotification, PullRequest } from '../src/shared/types'
import {
  buildNotificationFeed,
  getFeedFailures,
  getFeedGroups,
  getFeedItemKey,
  getRemoteHost,
  keepReviewMarks,
  mergeInboxReading,
  type PrReadFailure
} from '../src/renderer/src/lib/notificationFeed'

const AZURE = 'https://dev.azure.com/acme/proj/_git/app'
const pr = (id: number, over: Partial<PullRequest> = {}): PullRequest => ({ id, title: `#${id}`, ...over }) as PullRequest

const listPRs = vi.fn()
const listNotifications = vi.fn()
const markNotificationRead = vi.fn(async (): Promise<void> => undefined)
let githubToken = 'one'
const announceReviewRequests = vi.fn()
const announceMyPrChanges = vi.fn(async () => undefined)
let account = 'p'
let origin = AZURE
vi.mock('../src/renderer/src/infrastructure/api', () => ({
  gitApi: { remotes: async () => [{ name: 'origin', url: origin }] },
  hostingApi: { listPRs: (...args: unknown[]) => listPRs(...args), listNotifications: () => listNotifications(), markNotificationRead: () => markNotificationRead() }
}))
vi.mock('../src/renderer/src/lib/repoProfile', () => ({ effectiveProfileId: () => account }))
vi.mock('../src/renderer/src/stores/settings', () => {
  const profile = { id: 'p', azureToken: 'demo' }
  const settings = { profiles: [profile], tabs: [{ id: 't', kind: 'repo', path: '/r/app', name: 'app' }] }
  return { useSettingsStore: { getState: () => ({ settings, activeProfile: () => ({ ...profile, id: account, githubToken }) }) } }
})
vi.mock('../src/renderer/src/stores/repo', () => ({
  announceReviewRequests: (...args: unknown[]) => announceReviewRequests(...args),
  announceMyPrChanges: () => announceMyPrChanges(),
  useRepoStore: { getState: () => ({ repos: {} }) }
}))
vi.mock('../src/shared/types', async (original) => ({
  ...(await original<object>()),
  tabRepos: () => [{ path: '/r/app', name: 'app' }]
}))
const { useWorkspacePrsStore } = await import('../src/renderer/src/stores/workspacePrs')
const { useInboxStore } = await import('../src/renderer/src/stores/inbox')

describe('refreshing the repositories not opened yet', () => {
  beforeEach(() => {
    listPRs.mockReset()
    announceReviewRequests.mockReset()
    announceMyPrChanges.mockClear()
    account = 'p'
    origin = AZURE
    useWorkspacePrsStore.setState({ byPath: {}, failures: {} })
  })
  const readGoodList = async (): Promise<void> => {
    listPRs.mockResolvedValueOnce({ provider: 'azure', prs: [pr(1), pr(2, { awaitingYou: true })], me: 'Ana' })
    await refresh(true)
    announceReviewRequests.mockClear()
    announceMyPrChanges.mockClear()
  }
  const refresh = (force?: boolean): Promise<void> => useWorkspacePrsStore.getState().refreshWorkspacePrs(force)

  it('reads again after the read in flight instead of dropping a forced one', async () => {
    let answer = (_: unknown): void => {}
    listPRs.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    listPRs.mockResolvedValueOnce({ provider: 'azure', prs: [pr(1), pr(2, { awaitingYou: true })], me: 'Ana' })
    const first = refresh()
    await vi.waitFor(() => expect(listPRs).toHaveBeenCalledTimes(1))
    const forced = Promise.all([refresh(true), refresh(true)])
    answer({ provider: 'azure', prs: [pr(1)], me: 'Ana' })
    await forced
    await first
    expect(listPRs).toHaveBeenCalledTimes(2)
    expect(useWorkspacePrsStore.getState().byPath['/r/app'].prs).toHaveLength(2)
    expect(useWorkspacePrsStore.getState().refreshing).toBe(false)
  })

  it('names a host that failed and keeps its rows, until it answers', async () => {
    await readGoodList()
    listPRs.mockRejectedValueOnce(new Error('503'))
    await refresh(true)
    const { byPath, failures } = useWorkspacePrsStore.getState()
    expect(byPath['/r/app'].prs).toHaveLength(2)
    expect(failures['/r/app']).toEqual({ host: 'azure', kind: 'list', reason: '503' })

    listPRs.mockResolvedValueOnce({ provider: 'azure', prs: [pr(2)], me: null, meUnread: true })
    await refresh(true)
    expect(useWorkspacePrsStore.getState().failures['/r/app'].kind).toBe('identity')
    expect(useWorkspacePrsStore.getState().byPath['/r/app'].prs[0].awaitingYou).toBe(true)
    // An unmarked list would make every request look new at the next good read.
    expect(announceReviewRequests).not.toHaveBeenCalled()
    expect(announceMyPrChanges).not.toHaveBeenCalled()

    listPRs.mockResolvedValueOnce({ provider: 'azure', prs: [], me: 'Ana' })
    await refresh(true)
    expect(useWorkspacePrsStore.getState().failures).toEqual({})
  })

  it('keeps no marks read as another account or from another remote', async () => {
    const unread = { provider: 'azure', prs: [pr(2)], me: null, meUnread: true }
    const isMarked = (): boolean => !!useWorkspacePrsStore.getState().byPath['/r/app'].prs[0].awaitingYou
    await readGoodList()
    account = 'other'
    listPRs.mockResolvedValueOnce(unread)
    await refresh(true)
    expect(isMarked()).toBe(false)

    account = 'p'
    await readGoodList()
    origin = AZURE.replace('app', 'moved')
    listPRs.mockResolvedValueOnce(unread)
    await refresh(true)
    expect(isMarked()).toBe(false)
  })

  it('forgets a failure once the repository moves to a host with an inbox', async () => {
    listPRs.mockRejectedValueOnce(new Error('503'))
    await refresh(true)
    origin = 'https://github.com/acme/app.git'
    await refresh(true)
    expect(useWorkspacePrsStore.getState().failures).toEqual({})
  })
})

describe('what a partial answer leaves on the page', () => {
  it('knows the host of a remote that did not answer', () => {
    expect(getRemoteHost(AZURE, [])).toBe('azure')
    expect(getRemoteHost('https://unknown.example/x.git', [])).toBeNull()
  })

  it('keeps marks only for rows that had them', () => {
    expect(keepReviewMarks([pr(1), pr(2)], [pr(2, { awaitingYou: true }), pr(3, { byYou: true })])).toEqual([
      pr(1),
      pr(2, { awaitingYou: true })
    ])
  })

  it('names each repository once per reason, and skips hosts nobody connected', () => {
    const fail = (host: PrReadFailure['host'], repoPath: string, reason: string): PrReadFailure & { repoPath: string } => ({
      host,
      kind: 'list',
      reason,
      repoPath
    })
    const lines = getFeedFailures(
      [{ host: 'github', reason: 'x' }],
      [fail('azure', '/r/a', '503'), fail('azure', 'C:\\r\\b', '503'), fail('azure', '/r/c', '404'), fail('gitlab', '/r/d', '503')],
      (h) => h !== 'gitlab'
    )
    expect(lines.map((f) => [f.host, f.reason, f.repos])).toEqual([
      ['github', 'x', []],
      ['azure', '503', ['a', 'b']],
      ['azure', '404', ['c']]
    ])
  })
})

describe('the inboxes the bell and the page share', () => {
  const row = (id: string, host: 'github' | 'forgejo', unread = true, updatedAt = 0): GitHubNotification =>
    ({ id, host, unread, updatedAt }) as GitHubNotification
  const failed = [{ host: 'github' as const, reason: 'x' }]
  const shown = (): string[] => useInboxStore.getState().items.map((n) => `${n.id}${n.unread ? '' : ' read'}`)
  const read = (all = false): Promise<unknown> => useInboxStore.getState().refreshInbox(all)

  beforeEach(() => {
    account = 'p'
    listNotifications.mockReset()
    useInboxStore.setState({ profileId: null, items: [], failed: [] })
  })

  it('keeps the rows of a host that failed, and only those', () => {
    const before = [row('1', 'github'), row('2', 'forgejo')]
    const merged = mergeInboxReading(before, { items: [row('3', 'forgejo', true, 9)], failed }, true)
    expect(merged.map((n) => n.id)).toEqual(['3', '1'])
  })

  it('an unread-only answer turns the rest into read rows, a full one replaces them', async () => {
    listNotifications.mockResolvedValueOnce({ items: [row('1', 'github'), row('2', 'github')], failed: [] })
    await read(true)
    listNotifications.mockResolvedValueOnce({ items: [row('2', 'github')], failed: [] })
    await read()
    expect(shown().sort()).toEqual(['1 read', '2'])
    listNotifications.mockResolvedValueOnce({ items: [], failed })
    await read()
    expect(shown().sort()).toEqual(['1 read', '2'])
    listNotifications.mockResolvedValueOnce({ items: [], failed: [] })
    await read(true)
    expect(shown()).toEqual([])
  })

  it('drops an answer that a later read overtook, and one for a profile since left', async () => {
    const answers: ((r: unknown) => void)[] = []
    listNotifications.mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
    const slow = read()
    const fast = read()
    answers[1]({ items: [row('new', 'github')], failed: [] })
    await fast
    answers[0]({ items: [row('old', 'github')], failed: [] })
    await slow
    expect(shown()).toEqual(['new'])

    const left = read()
    account = 'other'
    answers[2]({ items: [row('theirs', 'github')], failed: [] })
    expect(await left).toBeNull()
    expect(shown()).toEqual(['new'])
  })
  it('a row marked during a read stays read, and the rest of that answer still lands', async () => {
    listNotifications.mockResolvedValueOnce({ items: [row('1', 'github')], failed: [] })
    await read()
    let answer = (_: unknown): void => {}
    listNotifications.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const crossing = read()
    // Even one the host refused: the next read says what is true there.
    markNotificationRead.mockRejectedValueOnce(new Error('offline'))
    await useInboxStore.getState().markInboxRead('1')
    answer({ items: [row('2', 'github', true, 9), row('1', 'github')], failed: [] })
    await crossing
    expect(shown()).toEqual(['2', '1 read'])

    listNotifications.mockResolvedValueOnce({ items: [row('1', 'github')], failed: [] })
    await read()
    expect(shown()).toContain('1')
  })

  it('a full answer overtaken by an unread-only one still brings its read rows', async () => {
    const answers: ((r: unknown) => void)[] = []
    listNotifications.mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
    const full = read(true)
    const unread = read()
    answers[1]({ items: [row('1', 'github', true, 9)], failed: [] })
    await unread
    answers[0]({ items: [row('1', 'github', true, 9), row('2', 'github', true, 5)], failed: [] })
    await full
    expect(shown()).toEqual(['1', '2 read'])
  })

  it('keeps no rows of the token before, when the new one cannot read', async () => {
    githubToken = 'one'
    listNotifications.mockResolvedValueOnce({ items: [row('1', 'github')], failed: [] })
    await read()
    githubToken = 'two'
    listNotifications.mockResolvedValueOnce({ items: [], failed })
    await read()
    expect(shown()).toEqual([])
  })
})

describe('notification groups', () => {
  const inbox = (id: string, reason: string, type = 'PullRequest'): GitHubNotification => ({
    id, reason, type, title: id, repoFullName: 'a/b', repoUrl: '', number: 1, unread: true, updatedAt: 1, url: '', host: 'github'
  })

  it('puts what waits for an answer first, and leaves empty groups out', () => {
    const feed = buildNotificationFeed(
      [inbox('m', 'mention'), inbox('r', 'review_requested'), inbox('a', 'author'), inbox('i', 'author', 'Issue')],
      []
    )
    expect(getFeedGroups(feed).map((g) => [g.group, g.items.map(getFeedItemKey)])).toEqual([
      ['review', ['r']],
      ['mine', ['a']],
      ['other', ['m', 'i']]
    ])
    expect(getFeedGroups(feed.slice(0, 1)).map((g) => g.group)).toEqual(['other'])
  })
})
