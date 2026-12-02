import { useUIStore } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import type { PageContent, TabState } from '../../../shared/types'

type PrPreviewPage = Extract<PageContent, { type: 'pr-preview' }>
type PrPreviewTarget = Omit<PrPreviewPage, 'type'>

/**
 * Open "Preview locally" as a page of its repository, beside the graph. A
 * number, remote or branch pre-selects what to preview; opening it again with
 * another one moves the open page there rather than stacking a second page.
 */
export function openPrPreview(target: PrPreviewTarget): void {
  // Opened from a menu or another dialog: that one is done.
  useUIStore.getState().closeModal()
  useSettingsStore.getState().openPageTab({ type: 'pr-preview', ...target })
}

function findPrPreviewPage(repoPath: string): { tabId: string; index: number; page: PrPreviewPage } | null {
  for (const tab of useSettingsStore.getState().settings.tabs as TabState[]) {
    if (tab.kind !== 'repo' && tab.kind !== 'group') continue
    const index = (tab.pages ?? []).findIndex((p) => p.type === 'pr-preview' && p.repoPath === repoPath)
    const page = tab.pages?.[index]
    if (index >= 0 && page?.type === 'pr-preview') return { tabId: tab.id, index, page }
  }
  return null
}

/** Back to the repository's own view once a preview is applied; the page stays in the bar. */
export function leavePrPreviewPage(repoPath: string): void {
  const found = findPrPreviewPage(repoPath)
  if (found) useSettingsStore.getState().setRepoPage(found.tabId, null)
}

/** Keep what is selected on the page, so leaving it or a restart brings it back. */
export function savePrPreviewTarget(target: PrPreviewTarget): void {
  const found = findPrPreviewPage(target.repoPath)
  if (!found) return
  const { page } = found
  if (page.number === target.number && page.remote === target.remote && page.branch === target.branch) return
  useSettingsStore.getState().replaceOpenPage(page, { type: 'pr-preview', ...target })
}
