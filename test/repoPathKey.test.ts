import { describe, it, expect } from 'vitest'
import {
  getBoundProfileId,
  mergeRepoEntriesByPath,
  trimRepoPath,
  trimRepoProfileKeys
} from '../src/shared/repoPathKey'

describe('repository path key', () => {
  it('drops a trailing separator, and nothing else', () => {
    expect(trimRepoPath('/work/app/')).toBe('/work/app')
    expect(trimRepoPath('/work/app//')).toBe('/work/app')
    expect(trimRepoPath('/work/app')).toBe('/work/app')
    expect(trimRepoPath('C:\\work\\app\\')).toBe('C:\\work\\app')
  })

  it('keeps the root a root', () => {
    expect(trimRepoPath('/')).toBe('/')
    expect(trimRepoPath('C:\\')).toBe('C:\\')
    expect(trimRepoPath('C:/')).toBe('C:/')
    expect(trimRepoPath('')).toBe('')
  })
})

describe('profile binding lookup', () => {
  // The reported case: bound while open as `app/`, then opened as `app`.
  it('finds a binding stored under the other spelling', () => {
    expect(getBoundProfileId({ '/work/app/': 'acme' }, '/work/app')).toBe('acme')
    expect(getBoundProfileId({ '/work/app': 'acme' }, '/work/app/')).toBe('acme')
    expect(getBoundProfileId({ '/work/app': 'acme' }, '/work/app')).toBe('acme')
  })

  it('does not match another folder that only shares a prefix', () => {
    expect(getBoundProfileId({ '/work/app/': 'acme' }, '/work/app2')).toBeUndefined()
    expect(getBoundProfileId(undefined, '/work/app')).toBeUndefined()
  })

  it('collapses both spellings on load, the trimmed one winning', () => {
    expect(trimRepoProfileKeys({ '/a/': 'old', '/a': 'new', '/b/': 'x' })).toEqual({ '/a': 'new', '/b': 'x' })
    expect(trimRepoProfileKeys({ '/a': 'new', '/a/': 'old' })).toEqual({ '/a': 'new' })
  })
})

describe('registry entries', () => {
  it('merges one folder listed twice into its latest opening', () => {
    const merged = mergeRepoEntriesByPath([
      { path: '/work/app', lastOpenedAt: 10, source: 'scanned' as const, branch: 'main' },
      { path: '/work/app/', lastOpenedAt: 20, source: 'opened' as const, branch: 'dev' },
      { path: '/work/other', lastOpenedAt: 5, source: 'opened' as const, branch: null }
    ])
    expect(merged).toEqual([
      { path: '/work/app', lastOpenedAt: 20, source: 'opened', branch: 'dev' },
      { path: '/work/other', lastOpenedAt: 5, source: 'opened', branch: null }
    ])
  })
})
