import type { AppSettings, ReleaseNoteTiers, RepoRef } from '../../../shared/types'
import { getGroupPrefix, getGroupTabStyle, getGroupVisibleLimit, getShortLabel, getVisibleGroupRepos } from './groupTabs'
import { worktreeLeafLabel } from './worktrees'

/**
 * What the live preview's sample workspace holds, run through the app's own
 * rules — so an option moves the sample the way it moves the real window.
 */

/** A situation an option only shows in: a crowded tab strip, a commit being split, the Mission control list. */
export type PreviewScene = 'manyTabs' | 'editing' | 'release'

/** The sample group: names with a shared start, a worktree, and more repositories than a group shows. */
const SAMPLE_GROUP: RepoRef[] = [
  { path: '/shop-api', name: 'shop-api' },
  { path: '/shop-login', name: 'shop-api · shop-login', worktreeRoot: '/shop-api' },
  { path: '/shop-web', name: 'shop-web' },
  { path: '/shop-docs', name: 'shop-docs' },
  { path: '/shop-admin', name: 'shop-admin' }
]

export interface PreviewGroup {
  tabs: { path: string; label: string }[]
  /** How many repositories only the group's picker lists. */
  hidden: number
}

/** The sample group's tabs under the current tab options. */
export function getPreviewGroup(
  settings: Pick<AppSettings, 'groupTabStyle' | 'groupVisibleRepos' | 'worktreeShortLabels'>
): PreviewGroup {
  const style = getGroupTabStyle(settings.groupTabStyle)
  const tabs = SAMPLE_GROUP.map((repo) => ({
    path: repo.path,
    label: (settings.worktreeShortLabels === false ? null : worktreeLeafLabel(repo, SAMPLE_GROUP)) ?? repo.name
  }))
  if (style === 'short') {
    const prefix = getGroupPrefix(tabs.map((tab) => tab.label))
    return { tabs: tabs.map((tab) => ({ ...tab, label: getShortLabel(tab.label, prefix) })), hidden: 0 }
  }
  if (style === 'default') return { tabs, hidden: 0 }
  const { visible, hidden } = getVisibleGroupRepos(
    tabs.map((tab) => tab.path),
    SAMPLE_GROUP[0].path,
    getGroupVisibleLimit(settings.groupVisibleRepos)
  )
  return { tabs: tabs.filter((tab) => visible.includes(tab.path)), hidden }
}

export interface PreviewBranch {
  name: string
  kind: 'branch' | 'folder' | 'nested'
}

/** The sample branches: a flat list, or folded by their "/" prefix. */
export function getPreviewBranches(groupBranches: boolean): PreviewBranch[] {
  if (!groupBranches) return ['main', 'feature/login', 'feature/cart', 'spike'].map((name) => ({ name, kind: 'branch' }))
  return [
    { name: 'main', kind: 'branch' },
    { name: 'feature', kind: 'folder' },
    { name: 'login', kind: 'nested' },
    { name: 'cart', kind: 'nested' },
    { name: 'spike', kind: 'branch' }
  ]
}

/** One commit count per release range: the last of each limited range, and one well past them. */
export function getReleaseSamples(tiers: ReleaseNoteTiers): number[] {
  return [...tiers.limits, tiers.limits[tiers.limits.length - 1] + 10]
}
