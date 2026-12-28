import { useUIStore } from '../stores/ui'

/**
 * Whether a dialog is over the app. It holds what the user is typing or
 * confirming, and changing tabs unmounts the page under it. Read from the DOM
 * too: a page may open its own (the theme editor in Settings), which the UI
 * store does not know about.
 */
export function isDialogOpen(): boolean {
  const { modal, dialog } = useUIStore.getState()
  return !!modal || !!dialog || (typeof document !== 'undefined' && document.querySelector('.modal-backdrop') !== null)
}
