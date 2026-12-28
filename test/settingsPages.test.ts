import { describe, expect, it } from 'vitest'
import { findSettingsRepo } from '../src/renderer/src/lib/settingsRepo'
import { getReposBySshHost, isSshRemote } from '../src/renderer/src/lib/sshHosts'
import type { TabState } from '../src/shared/types'

const repo = (path: string): { path: string; name: string } => ({ path, name: path.slice(1) })
const tabs = [
  { id: 'p', kind: 'page', page: { type: 'settings' } },
  { id: 'g', kind: 'group', name: 'G', repos: [repo('/a'), repo('/b')], activeRepoPath: '/b' },
  { id: 'r', kind: 'repo', repos: [repo('/c')], activeRepoPath: '/c' }
] as unknown as TabState[]

describe('the repository Settings speaks of', () => {
  it('is the one last looked at while the Settings tab is in front', () => {
    expect(findSettingsRepo(tabs, 'p', ['/closed', '/c', '/a'])?.path).toBe('/c')
  })
  it('is the active one when a repository tab is in front', () => {
    expect(findSettingsRepo(tabs, 'g', ['/c'])?.path).toBe('/b')
  })
  it('falls back to the first open tab, and to none', () => {
    expect(findSettingsRepo(tabs, 'p', [])?.path).toBe('/b')
    expect(findSettingsRepo([tabs[0]], 'p', ['/a'])).toBeNull()
  })
})

describe('repositories behind each SSH host', () => {
  it('tells an SSH remote from an https one and a local path', () => {
    expect(['git@github.com:a/b.git', 'ssh://git@github.com/a/b'].every(isSshRemote)).toBe(true)
    expect(['https://github.com/a/b', '/srv/git/b.git', '../b', ''].some(isSshRemote)).toBe(false)
  })
  it('lists each repository once, and leaves self-managed servers out', () => {
    const remotes = (...urls: string[]): { url: string }[] => urls.map((url) => ({ url }))
    expect(
      getReposBySshHost([
        { name: 'api', remotes: remotes('git@github.com:a/api.git', 'git@github.com:fork/api.git') },
        { name: 'web', remotes: remotes('https://github.com/a/web.git') },
        { name: 'corp', remotes: remotes('git@gitlab.corp.test:a/corp.git') },
        { name: 'az', remotes: remotes('git@ssh.dev.azure.com:v3/o/p/r') }
      ])
    ).toEqual({ github: ['api'], azure: ['az'] })
  })
})
