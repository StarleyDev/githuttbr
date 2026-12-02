import { useUIStore, type CompareViewState } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import type { TabState } from '../../../shared/types'

type CompareTarget = Pick<CompareViewState, 'repoPath' | 'branchA' | 'branchB'>

/**
 * Open the branch comparison as a page of its repository — in the repository's
 * page bar, beside the graph, rather than laid over it. The page keeps the two
 * refs (they survive leaving it and a restart); the mode, the commit and the
 * file picked live for the session in `compareView`.
 */
export function openBranchCompare(target: CompareTarget): void {
  const ui = useUIStore.getState()
  // Opened from a menu or from another dialog (the radars): that one is done.
  ui.closeModal()
  ui.setCompareView({ ...target, mode: 'all', commit: '', file: '' })
  useSettingsStore.getState().openPageTab({ type: 'compare', ...target })
}

/** The tab and page index of `repoPath`'s comparison page, when one is open. */
function findComparePage(repoPath: string): { tabId: string; index: number } | null {
  for (const tab of useSettingsStore.getState().settings.tabs as TabState[]) {
    if (tab.kind !== 'repo' && tab.kind !== 'group') continue
    const index = (tab.pages ?? []).findIndex((p) => p.type === 'compare' && p.repoPath === repoPath)
    if (index >= 0) return { tabId: tab.id, index }
  }
  return null
}

/**
 * Leave the comparison for the repository's own view — Escape, or something
 * the page asked for there (a commit to show in the graph, a file to open).
 * The page stays in the page bar; `close` takes it away.
 */
export function leaveComparePage(repoPath: string, close = false): void {
  const found = findComparePage(repoPath)
  const settings = useSettingsStore.getState()
  if (!found) {
    useUIStore.getState().setCompareView(null)
    return
  }
  if (close) {
    settings.closeRepoPage(found.tabId, found.index)
    useUIStore.getState().setCompareView(null)
  } else {
    settings.setRepoPage(found.tabId, null)
  }
}

/** Keep the page's refs in step when they change inside it, so they are the ones restored. */
export function saveCompareRefs(repoPath: string, branchA: string, branchB: string): void {
  const settings = useSettingsStore.getState()
  const found = findComparePage(repoPath)
  if (!found) return
  const tab = settings.settings.tabs.find((t) => t.id === found.tabId)
  const page = tab && tab.kind !== 'page' ? tab.pages?.[found.index] : undefined
  if (!page || page.type !== 'compare' || (page.branchA === branchA && page.branchB === branchB)) return
  settings.replaceOpenPage(page, { ...page, branchA, branchB })
}
