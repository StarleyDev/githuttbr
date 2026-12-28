import { flushSync } from 'react-dom'
import type { AppSettings } from '../../../shared/types'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'

/** The tab that was active before the notifications took its place, however they were reached. */
let previousTabId: string | null = null
/** The screen without a tab that the notifications were opened over. */
let previousDetour: 'mission' | 'launcher' | null = null

/** The active tab's id when it is the notifications. */
function getActiveNotificationsTabId({ tabs, activeTabId }: AppSettings): string | null {
  const active = tabs.find((tab) => tab.id === activeTabId)
  return active?.kind === 'page' && active.page.type === 'notifications' ? active.id : null
}

useSettingsStore.subscribe(({ settings }, { settings: before }) => {
  // Another workspace brings its own tabs: that is not a move away from this one's.
  if (settings.activeWorkspaceId !== before.activeWorkspaceId) {
    previousDetour = null
    return
  }
  if (settings.activeTabId === before.activeTabId) return
  if (getActiveNotificationsTabId(settings)) previousTabId = before.activeTabId
  else previousDetour = null
})

/** The notifications tab when it is the thing on screen, not covered by Mission control or the launcher. */
export function getVisibleNotificationsTabId(): string | null {
  const { missionOpen, launcherOpen } = useUIStore.getState()
  if (missionOpen || launcherOpen) return null
  return getActiveNotificationsTabId(useSettingsStore.getState().settings)
}

/** Open the notifications, or bring their tab to the front, remembering what was on screen. */
export function openNotifications(): void {
  if (!getVisibleNotificationsTabId()) {
    const { missionOpen, launcherOpen } = useUIStore.getState()
    previousDetour = missionOpen ? 'mission' : launcherOpen ? 'launcher' : null
  }
  useSettingsStore.getState().openPageTab({ type: 'notifications' })
}

/** The bell: one click shows the notifications, the next closes them and goes back. */
export function toggleNotifications(): void {
  const visibleId = getVisibleNotificationsTabId()
  if (!visibleId) return openNotifications()
  const backTo = previousTabId
  const detour = previousDetour
  // App closes Mission control and the launcher in an effect of the tab change, so that
  // effect has to be over before either is opened again.
  flushSync(() => {
    const store = useSettingsStore.getState()
    // A peek is not worth a place among the tabs ⌘⇧T brings back.
    store.closeTab(visibleId, { reopenable: false })
    // The tab it came from may have been closed since; then the neighbour closeTab picked stays.
    if (backTo && store.settings.tabs.some((tab) => tab.id === backTo && tab.id !== visibleId)) {
      store.setActiveTab(backTo)
    }
  })
  if (detour === 'mission') useUIStore.getState().setMissionOpen(true)
  else if (detour === 'launcher') useUIStore.getState().setLauncherOpen(true)
}
