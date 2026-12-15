import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RepoData } from '../src/renderer/src/stores/repo'

// "Resolve here" on a pull request in conflict: it gets the user to the merge
// dialog on the right branch, and stops wherever going on would be wrong.

const gitApi = vi.hoisted(() => ({
  fetchRemoteBranch: vi.fn(async (_p: string, _r: string, _b: string) => true),
  compareBranches: vi.fn(async (_p: string, _a: string, _b: string) => ({ behindCommits: [] as unknown[] }))
}))
const ui = vi.hoisted(() => ({ setBusy: vi.fn(), toast: vi.fn(), openModal: vi.fn(), beginInflight: vi.fn(), endInflight: vi.fn(), requestScrollTo: vi.fn(), tabs: [] }))
vi.mock('../src/renderer/src/infrastructure/api', () => ({ gitApi, hostingApi: {} }))
vi.mock('../src/renderer/src/stores/ui', () => ({ useUIStore: { getState: () => ui } }))
vi.mock('../src/renderer/src/stores/settings', () => ({
  useSettingsStore: { getState: () => ({ settings: { tabs: [] }, showRepoView: vi.fn() }), subscribe: vi.fn() }
}))
vi.mock('../src/renderer/src/i18n', () => ({ t: (key: string) => key, interp: (value: string) => value }))

import { repoActions, useRepoStore } from '../src/renderer/src/stores/repo'

const PATH = '/work/app'
const install = (current: string, behind: number): void => {
  gitApi.compareBranches.mockReset().mockResolvedValue({ behindCommits: Array(behind).fill({}) })
  // No upstream: the store's own `behind` cannot tell.
  const local = { name: 'feature', sha: 'a'.repeat(40), upstream: null, ahead: 0, behind: 0, isCurrent: true, mergedIntoCurrent: false }
  useRepoStore.setState({
    repos: {
      [PATH]: { path: PATH, loading: false, commits: [], worktrees: [], remotes: [], branches: { current, locals: [local], remotes: [], tags: [] } } as unknown as RepoData
    },
    refresh: async () => undefined,
    select: () => undefined
  })
}
const start = (): Promise<void> => repoActions.startPrConflictMerge(PATH, 'origin', 'feature', 'main')

describe('startPrConflictMerge', () => {
  beforeEach(() => {
    gitApi.fetchRemoteBranch.mockReset().mockResolvedValue(true)
    ui.openModal.mockClear()
    ui.toast.mockClear()
  })
  it('fetches both branches, then opens the merge dialog on the target', async () => {
    install('feature', 0)
    await start()
    expect(gitApi.fetchRemoteBranch.mock.calls.map((c) => c[2])).toEqual(['main', 'feature'])
    expect(ui.openModal).toHaveBeenCalledWith({ kind: 'merge-options', repoPath: PATH, source: 'origin/main', resolvingPr: true })
  })
  it('stops when the local branch is behind: the merge could not be pushed', async () => {
    install('feature', 2)
    await start()
    expect(ui.openModal).not.toHaveBeenCalled()
    expect(ui.toast).toHaveBeenCalledWith('info', 'act.prSourceBehind', { repoPath: PATH })
    expect(gitApi.compareBranches).toHaveBeenCalledWith(PATH, 'refs/heads/feature', 'refs/remotes/origin/feature')
  })
  it('stops, and says so, when the two could not be compared', async () => {
    install('feature', 0)
    gitApi.compareBranches.mockRejectedValue(new Error('bad ref'))
    await start()
    expect(ui.openModal).not.toHaveBeenCalled()
    expect(ui.toast).toHaveBeenCalledWith('error', 'bad ref', { repoPath: PATH })
  })
  it('stops when a branch is gone from the remote', async () => {
    install('feature', 0)
    gitApi.fetchRemoteBranch.mockResolvedValue(false)
    await start()
    expect(ui.openModal).not.toHaveBeenCalled()
  })
  it('stops when the checkout did not land on the source', async () => {
    install('main', 0)
    vi.spyOn(repoActions, 'checkoutPrBranch').mockResolvedValueOnce(undefined)
    await start()
    expect(ui.openModal).not.toHaveBeenCalled()
  })
})
