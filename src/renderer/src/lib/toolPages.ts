import { useUIStore } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import type { TabState } from '../../../shared/types'
import type { ToolPage, ToolPageType } from './toolPageTypes'

/**
 * Open one of the repository's tools (bisect, todos, the object explorer, code
 * search, snapshots, the teammate radar) as a page of the repository, in its
 * page bar beside the graph.
 */
export function openToolPage(page: ToolPage): void {
  // Opened from a menu or from another dialog: that one is done.
  useUIStore.getState().closeModal()
  useSettingsStore.getState().openPageTab(page)
}

function findToolPage(type: ToolPageType, repoPath: string): { tabId: string; index: number; page: ToolPage } | null {
  for (const tab of useSettingsStore.getState().settings.tabs as TabState[]) {
    if (tab.kind !== 'repo' && tab.kind !== 'group') continue
    const index = (tab.pages ?? []).findIndex((p) => p.type === type && 'repoPath' in p && p.repoPath === repoPath)
    const page = tab.pages?.[index]
    if (index >= 0 && page) return { tabId: tab.id, index, page: page as ToolPage }
  }
  return null
}

/**
 * Back to the repository's own view — something on the page asked for it (a
 * commit to show in the graph, a file to open). The page stays in the bar;
 * `close` takes it away (a bisect that ended, say).
 */
export function leaveToolPage(type: ToolPageType, repoPath: string, close = false): void {
  const found = findToolPage(type, repoPath)
  if (!found) return
  const settings = useSettingsStore.getState()
  if (close) settings.closeRepoPage(found.tabId, found.index)
  else settings.setRepoPage(found.tabId, null)
}

/** Keep what the page shows in the page itself, so leaving it or a restart brings it back. */
export function saveToolPage(next: ToolPage): void {
  const found = findToolPage(next.type, next.repoPath)
  if (!found || JSON.stringify(found.page) === JSON.stringify(next)) return
  useSettingsStore.getState().replaceOpenPage(found.page, next)
}
