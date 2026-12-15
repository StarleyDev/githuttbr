import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GitHubNotification } from '../src/shared/types'

const env = vi.hoisted(() => ({
  repos: {} as Record<string, { remotes: { name: string; url: string }[] }>,
  onDisk: {} as Record<string, { name: string; url: string }[]>,
  settings: { tabs: [] as unknown[], workspaces: [] as unknown[], recentRepos: [] as { path: string }[] },
  openPageTab: vi.fn(),
  openExternal: vi.fn(async () => undefined),
  toast: vi.fn(),
  remotes: vi.fn()
}))
vi.mock('../src/renderer/src/infrastructure/api', () => ({ gitApi: { remotes: env.remotes }, shellApi: { openExternal: env.openExternal } }))
vi.mock('../src/renderer/src/stores/repo', () => ({ useRepoStore: { getState: () => ({ repos: env.repos }) } }))
vi.mock('../src/renderer/src/stores/settings', () => ({
  useSettingsStore: { getState: () => ({ settings: env.settings, openPageTab: env.openPageTab }) }
}))
vi.mock('../src/renderer/src/stores/ui', () => ({ useUIStore: { getState: () => ({ toast: env.toast }) } }))
vi.mock('../src/renderer/src/i18n', () => ({ t: (k: string) => k, interp: (s: string) => s }))
vi.stubGlobal('window', { focus: vi.fn() })

import { openNotification } from '../src/renderer/src/stores/notificationPr'
import { isRemoteOfRepository } from '../src/renderer/src/lib/notificationPr'

const WEB = 'https://github.com/Acme/App'
const note = (over: Partial<GitHubNotification> = {}): GitHubNotification => ({
  id: '1', reason: 'mention', title: 'Fix it', type: 'PullRequest', repoFullName: 'Acme/App', repoUrl: WEB, number: 7,
  unread: true, updatedAt: 0, url: `${WEB}/pull/7`, host: 'github', ...over
})
const repoTab = (path: string): unknown => ({ kind: 'repo', repos: [{ path }] })

describe('isRemoteOfRepository', () => {
  it('matches however the remote is written', () => {
    for (const url of ['https://github.com/acme/app.git', 'https://user@github.com/Acme/App/', 'git@github.com:Acme/App.git', 'ssh://git@github.com/acme/app', 'ssh://git@ssh.github.com:443/acme/app.git'])
      expect(isRemoteOfRepository(url, WEB), url).toBe(true)
  })
  it('refuses another repository, host or port', () => {
    for (const url of ['https://github.com/acme/app2', 'https://github.com/other/app', 'https://github.com.evil.test/acme/app', 'git@gitlab.com:acme/app.git', '/srv/acme/app', ''])
      expect(isRemoteOfRepository(url, WEB), url).toBe(false)
    expect(isRemoteOfRepository('https://code.test:3001/a/b', 'https://code.test:3000/a/b')).toBe(false)
  })
  it('knows a server under a sub-path by SSH, whatever the port', () => {
    expect(isRemoteOfRepository('ssh://git@code.test:2222/a/b.git', 'https://code.test:3000/git/a/b')).toBe(true)
    expect(isRemoteOfRepository('https://code.test/a/b.git', 'https://code.test/git/a/b')).toBe(false)
  })
})

describe('openNotification', () => {
  beforeEach(() => {
    env.repos = {}
    env.onDisk = {}
    env.settings = { tabs: [], workspaces: [], recentRepos: [] }
    for (const f of [env.openPageTab, env.openExternal, env.toast]) f.mockClear()
    env.remotes.mockReset().mockImplementation(async (p: string) => {
      if (!env.onDisk[p]) throw new Error('gone')
      return env.onDisk[p]
    })
  })

  it('opens the pull request here from an open repository, asking git nothing', async () => {
    env.repos = { '/app': { remotes: [{ name: 'origin', url: 'git@github.com:me/app.git' }, { name: 'upstream', url: 'git@github.com:acme/app.git' }] } }
    await openNotification(note())
    expect(env.openPageTab).toHaveBeenCalledWith({ type: 'pr', repoPath: '/app', remoteUrl: 'git@github.com:acme/app.git', number: 7, title: 'Fix it' })
    expect(env.remotes).not.toHaveBeenCalled()
    expect(env.openExternal).not.toHaveBeenCalled()
  })
  it('finds it in an unopened tab, another workspace or the recents, past a folder that is gone', async () => {
    const where: (() => void)[] = [
      () => (env.settings.tabs = [repoTab('/gone'), repoTab('/app')]),
      () => (env.settings.workspaces = [{ tabs: [repoTab('/app')] }]),
      () => (env.settings.recentRepos = [{ path: '/gone' }, { path: '/app' }])
    ]
    for (const place of where) {
      env.settings = { tabs: [], workspaces: [], recentRepos: [] }
      env.onDisk = { '/app': [{ name: 'origin', url: WEB }] }
      env.openPageTab.mockClear()
      place()
      await openNotification(note())
      expect(env.openPageTab).toHaveBeenCalledWith(expect.objectContaining({ repoPath: '/app', number: 7 }))
    }
  })
  it('goes to the browser when the repository is not cloned, saying why', async () => {
    env.repos = { '/other': { remotes: [{ name: 'origin', url: 'https://github.com/acme/other' }] } }
    await openNotification(note())
    expect(env.openPageTab).not.toHaveBeenCalled()
    expect(env.toast).toHaveBeenCalledWith('info', 'notif.notCloned')
    expect(env.openExternal).toHaveBeenCalledWith(`${WEB}/pull/7`)
  })
  it('sends everything else to the host, with nothing to explain', async () => {
    env.repos = { '/app': { remotes: [{ name: 'origin', url: WEB }] } }
    await openNotification(note({ type: 'Issue', url: `${WEB}/issues/7` }))
    expect(env.openExternal).toHaveBeenCalledWith(`${WEB}/issues/7`)
    expect(env.openPageTab).not.toHaveBeenCalled()
    expect(env.toast).not.toHaveBeenCalled()
  })
})
