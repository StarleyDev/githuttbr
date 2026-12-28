import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PullRequest, RemoteInfo } from '../src/shared/types'

const listPRs = vi.hoisted(() => vi.fn())
const ui = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('../src/renderer/src/infrastructure/api', () => ({ gitApi: {}, hostingApi: { listPRs } }))
vi.mock('../src/renderer/src/stores/ui', () => ({ useUIStore: { getState: () => ui } }))
vi.mock('../src/renderer/src/stores/settings', () => {
  const profile = { id: 'p', azureToken: 'demo' }
  const settings = { profiles: [profile], activeProfileId: 'p', tabs: [] }
  return { useSettingsStore: { getState: () => ({ settings, activeProfile: () => profile }), subscribe: vi.fn() } }
})
vi.mock('../src/renderer/src/lib/repoProfile', () => ({ effectiveProfileId: () => 'p' }))
vi.mock('../src/renderer/src/i18n', () => ({ t: (key: string) => key, interp: (value: string) => value }))

import { useRepoStore, type RepoData } from '../src/renderer/src/stores/repo'

const pr = (id: number, over: Partial<PullRequest> = {}): PullRequest =>
  ({ id, title: `#${id}`, author: 'Bob', ...over }) as PullRequest
const repo = (): RepoData => useRepoStore.getState().repos['/r']
const refresh = (): Promise<void> => useRepoStore.getState().refreshPRs('/r', { silent: true })

describe('an open repository reading its pull requests', () => {
  beforeEach(() => {
    listPRs.mockReset()
    const remotes = [{ name: 'origin', url: 'https://dev.azure.com/acme/proj/_git/app' }] as RemoteInfo[]
    useRepoStore.setState({ repos: { '/r': { path: '/r', remotes, prs: [], upstreamPrs: [], prFailure: null } as unknown as RepoData } })
  })

  it('a read that fails after a later one landed does not call the list stale', async () => {
    let fail = (_: Error): void => {}
    listPRs.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)))
    listPRs.mockResolvedValueOnce({ provider: 'azure', prs: [pr(1)], me: 'Ana' })
    const slow = refresh()
    await refresh()
    fail(new Error('timeout'))
    await slow
    expect(repo().prs).toHaveLength(1)
    expect(repo().prFailure).toBeNull()
  })

  it('says which host failed, and keeps the marks when it will not say who you are', async () => {
    listPRs.mockResolvedValueOnce({ provider: 'azure', prs: [pr(2, { awaitingYou: true })], me: 'Ana' })
    await refresh()
    listPRs.mockRejectedValueOnce(new Error('503'))
    await refresh()
    expect(repo().prFailure).toEqual({ host: 'azure', kind: 'list', reason: '503' })
    expect(repo().prs).toHaveLength(1)
    listPRs.mockResolvedValueOnce({ provider: 'azure', prs: [pr(2)], me: null, meUnread: true })
    await refresh()
    expect(repo().prFailure?.kind).toBe('identity')
    expect(repo().prs[0].awaitingYou).toBe(true)
    expect(ui.toast).not.toHaveBeenCalled()
  })
})
