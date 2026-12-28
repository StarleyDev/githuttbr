import { useUIStore } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import type { SettingsPageId } from './settingsSearch'

/**
 * Open Settings, on `page` when one is named. A page tab rather than a dialog,
 * so what it changes shows in the app beside it and it can stay open.
 */
export function openSettings(page?: SettingsPageId): void {
  // Opened from a menu or from another dialog: that one is done.
  useUIStore.getState().closeModal()
  if (page) useUIStore.getState().countSettingsVisit()
  useSettingsStore.getState().openPageTab(page ? { type: 'settings', page } : { type: 'settings' })
}
