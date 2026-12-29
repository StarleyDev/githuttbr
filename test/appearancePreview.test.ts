import { describe, expect, it } from 'vitest'
import { getPreviewBranches, getPreviewGroup, getReleaseSamples } from '../src/renderer/src/lib/appearancePreview'
import { toggleSection } from '../src/renderer/src/lib/sidebarSections'
import { releaseTone } from '../src/renderer/src/lib/missionControl'
import { DEFAULT_RELEASE_TIERS } from '../src/shared/types'

const labels = (settings: Parameters<typeof getPreviewGroup>[0]): string[] => getPreviewGroup(settings).tabs.map((t) => t.label)

describe('the live preview sample', () => {
  it('has a group every tab option changes', () => {
    expect(getPreviewGroup({ groupTabStyle: 'default' })).toMatchObject({ hidden: 0, tabs: { length: 5 } })
    expect(labels({ groupTabStyle: 'short' })).toEqual(['api', 'login', 'web', 'docs', 'admin'])
    expect(getPreviewGroup({ groupTabStyle: 'hover', groupVisibleRepos: 2 })).toMatchObject({ hidden: 3, tabs: { length: 2 } })
    expect(labels({ groupTabStyle: 'default' })[1]).toBe('shop-login')
    expect(labels({ groupTabStyle: 'default', worktreeShortLabels: false })[1]).toBe('shop-api · shop-login')
  })

  it('folds the branches that share a prefix', () => {
    expect(getPreviewBranches(false).map((b) => b.name)).toContain('feature/login')
    expect(getPreviewBranches(true).filter((b) => b.kind === 'nested').map((b) => b.name)).toEqual(['login', 'cart'])
  })

  it('turns a sidebar section the other way, and back', () => {
    expect(toggleSection(undefined, 'tags')).toEqual(['tags'])
    expect(toggleSection(['tags', 'issues'], 'tags')).toEqual(['issues'])
  })

  it('has one repository in each release range', () => {
    const tones = getReleaseSamples(DEFAULT_RELEASE_TIERS).map((since) => releaseTone({ tag: 'v1', since }, DEFAULT_RELEASE_TIERS))
    expect(tones).toEqual(DEFAULT_RELEASE_TIERS.tones)
  })
})
