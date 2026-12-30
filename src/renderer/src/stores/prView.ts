import type { PageContent } from '../../../shared/types'
import { useSettingsStore } from './settings'
import { useUIStore } from './ui'
import {
  getClosedPrViewKeys,
  getOpenPrPages,
  getPrViewKey,
  hasUnsentDrafts,
  prViewStates,
  type PrLineToReveal
} from '../lib/prViewState'
import { t, interp } from '../i18n'

// The pull request pages' remembered places (lib/prViewState.ts) follow the
// tab list: closing a PR page forgets its place, ‹ › and the list's replace
// keep each PR's own. Watching the tabs here funnels every close path — the
// tab's ✕, the chip's ✕, close others, close all — through one rule.

type PrPage = Extract<PageContent, { type: 'pr' }>

let open = getOpenPrPages(useSettingsStore.getState().settings.tabs)
useSettingsStore.subscribe((s) => {
  const next = getOpenPrPages(s.settings.tabs)
  const closed = getClosedPrViewKeys(open, next, (key) => {
    // A peek: watching the tabs must not count as a use and reorder the LRU.
    const state = prViewStates.peekViewState(key)
    return !!state && hasUnsentDrafts(state)
  })
  open = next
  for (const key of closed) prViewStates.removeViewState(key)
})

/** Opens a pull request on a line of its Files tab. The page is not on screen: it reads this as it opens. */
export function openPrLine(page: PrPage, place: PrLineToReveal): void {
  const view = prViewStates.getOrCreateViewState(getPrViewKey(page.repoPath, page.remoteUrl, page.number))
  view.section = 'files'
  view.selectedFile = place.file
  view.diffScroll = null
  view.updateView = null
  view.lineToReveal = place
  useSettingsStore.getState().openPageTab(page)
}

/** Opens a pull request on one of its tabs. Its page is not on screen either. */
export function openPrSection(page: PrPage, section: string): void {
  prViewStates.getOrCreateViewState(getPrViewKey(page.repoPath, page.remoteUrl, page.number)).section = section
  useSettingsStore.getState().openPageTab(page)
}

/**
 * Close a pull request page — its tab or its chip — asking first when it holds
 * text nobody sent. Confirmed, its place and its drafts are discarded with it.
 */
export function requestClosePrPage(page: PrPage, close: () => void): void {
  const key = getPrViewKey(page.repoPath, page.remoteUrl, page.number)
  const state = prViewStates.peekViewState(key)
  if (!state || !hasUnsentDrafts(state)) {
    prViewStates.removeViewState(key)
    close()
    return
  }
  useUIStore.getState().openModal({
    kind: 'confirm',
    title: t('prView.closeDraftTitle'),
    message: interp(t('prView.closeDraftMessage'), { n: page.number }),
    danger: true,
    confirmLabel: t('common.close'),
    onConfirm: () => {
      prViewStates.removeViewState(key)
      close()
    }
  })
}
