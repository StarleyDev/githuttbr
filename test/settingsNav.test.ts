import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS_PAGE,
  SETTINGS_AREAS,
  SETTINGS_PAGE_ORDER,
  countAccountProblems,
  countAreaMatches,
  getSettingsArea,
  resolveSettingsPage
} from '../src/renderer/src/lib/settingsNav'
import { SETTINGS_PAGE_KEYS, type SettingsPageId } from '../src/renderer/src/lib/settingsSearch'

describe('settings areas', () => {
  it('has the six approved areas, in order', () => {
    expect(SETTINGS_AREAS.map((a) => a.id)).toEqual(['profile', 'ai', 'access', 'appearance', 'git', 'system'])
    expect(SETTINGS_AREAS.map((a) => a.pages)).toEqual([
      ['profile', 'signing', 'integrations'],
      ['ai', 'usage', 'ai-models', 'ai-writing', 'ai-review', 'ai-chat'],
      ['ssh', 'secrets', 'security', 'privacy'],
      ['themes', 'layout', 'code', 'graph', 'terminal', 'fonts'],
      ['git', 'merge', 'review', 'tools'],
      ['general', 'workspaces', 'shortcuts', 'environment', 'analyzers', 'data', 'about']
    ])
  })

  it('lists every page exactly once', () => {
    const all = Object.keys(SETTINGS_PAGE_KEYS) as SettingsPageId[]
    expect([...SETTINGS_PAGE_ORDER].sort()).toEqual([...all].sort())
    expect(new Set(SETTINGS_PAGE_ORDER).size).toBe(SETTINGS_PAGE_ORDER.length)
  })

  it('knows the area of each page', () => {
    expect(getSettingsArea('integrations').id).toBe('profile')
    expect(getSettingsArea('usage').id).toBe('ai')
    expect(getSettingsArea('graph').id).toBe('appearance')
    expect(getSettingsArea('data').id).toBe('system')
  })

  it('adds up the search matches of an area from its pages', () => {
    const access = getSettingsArea('ssh')
    expect(countAreaMatches(access, { ssh: 2, privacy: 1, git: 5 })).toBe(3)
    expect(countAreaMatches(access, {})).toBe(0)
  })
})

describe('settings page ids', () => {
  // Everything that opened a page before the regrouping still has to land somewhere sensible.
  it.each([
    'profile',
    'layout',
    'workspaces',
    'integrations',
    'ai',
    'themes',
    'general',
    'security',
    'shortcuts',
    'data',
    'environment',
    'about'
  ])('keeps the old id %s on its own page', (id) => {
    expect(resolveSettingsPage(id)).toBe(id)
  })

  it('opens the new pages by id and by alias', () => {
    expect(resolveSettingsPage('graph')).toBe('graph')
    expect(resolveSettingsPage('git')).toBe('git')
    expect(resolveSettingsPage('analyzers')).toBe('analyzers')
    expect(resolveSettingsPage('connected-accounts')).toBe('integrations')
    expect(resolveSettingsPage('accounts')).toBe('integrations')
    expect(resolveSettingsPage('git-sync')).toBe('git')
    expect(resolveSettingsPage('code-analyzers')).toBe('analyzers')
    expect(resolveSettingsPage('backup')).toBe('data')
    expect(resolveSettingsPage('ssh-keys')).toBe('ssh')
    expect(resolveSettingsPage('keychain')).toBe('secrets')
  })

  it('leaves an unknown or empty id to the caller', () => {
    expect(resolveSettingsPage('nonsense')).toBeUndefined()
    expect(resolveSettingsPage(undefined)).toBeUndefined()
    expect(resolveSettingsPage(null)).toBeUndefined()
    expect(resolveSettingsPage('')).toBeUndefined()
    expect(SETTINGS_PAGE_ORDER).toContain(DEFAULT_SETTINGS_PAGE)
  })
})

describe('connected accounts warning count', () => {
  it('counts refused tokens and errors, not an unreachable host', () => {
    expect(countAccountProblems(undefined)).toBe(0)
    expect(countAccountProblems({})).toBe(0)
    expect(countAccountProblems({ github: 'refused', gitlab: 'unreachable', azure: 'error' })).toBe(2)
    expect(countAccountProblems({ forgejo: 'unreachable' })).toBe(0)
  })
})
