import type { RepoRef, TabState } from '../../../shared/types'

/**
 * The repository Settings speaks of. Settings is a tab of its own, so while it
 * is open no repository is active: it means the one last looked at (`mru`, most
 * recent first), and failing that the first one open.
 */
export function findSettingsRepo(
  tabs: readonly TabState[],
  activeTabId: string | null,
  mru: readonly string[]
): RepoRef | null {
  const open = tabs.filter((t) => t.kind !== 'page')
  const active = open.find((t) => t.id === activeTabId)
  const shown = active?.repos.find((r) => r.path === active.activeRepoPath)
  if (shown) return shown
  const repos = open.flatMap((t) => t.repos)
  for (const path of mru) {
    const repo = repos.find((r) => r.path === path)
    if (repo) return repo
  }
  const first = open[0]
  return first?.repos.find((r) => r.path === first.activeRepoPath) ?? first?.repos[0] ?? null
}
