import { useSettingsStore } from './stores/settings'
import { useUIStore } from './stores/ui'

/**
 * Open repository, as a screen. Without a group, the launcher screen over the
 * main area; with one, that group's own page — which is the same screen with
 * the group's repositories — so every "+" in the app leads to one flow.
 */
export function openLauncher(groupId?: string): void {
  const ui = useUIStore.getState()
  if (ui.modal) ui.closeModal()
  if (!groupId) {
    ui.setLauncherOpen(true)
    return
  }
  const st = useSettingsStore.getState()
  st.setActiveTab(groupId)
  st.setGroupActiveRepo(groupId, null)
  ui.setLauncherOpen(false)
  ui.setMissionOpen(false)
}
