import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TabState } from '../src/shared/types'

vi.mock('../src/renderer/src/infrastructure/api', () => ({
  settingsApi: { set: vi.fn(async () => undefined) },
  reposApi: {}
}))

import { openNotifications, toggleNotifications } from '../src/renderer/src/lib/notificationsTab'
import { useSettingsStore } from '../src/renderer/src/stores/settings'
import { useUIStore } from '../src/renderer/src/stores/ui'

const repo = (id: string): TabState =>
  ({ id, kind: 'repo', repos: [{ path: `/repos/${id}` }], activeRepoPath: `/repos/${id}` }) as unknown as TabState

const getActiveTab = (): TabState | undefined => {
  const { tabs, activeTabId } = useSettingsStore.getState().settings
  return tabs.find((tab) => tab.id === activeTabId)
}
const isNotifications = (tab?: TabState): boolean => tab?.kind === 'page' && tab.page.type === 'notifications'
const countNotifications = (): number => useSettingsStore.getState().settings.tabs.filter(isNotifications).length

describe('toggleNotifications', () => {
  // A store that never loaded ignores every change (it would be saving defaults).
  beforeAll(() => useSettingsStore.setState({ loaded: true }))
  beforeEach(() => {
    useUIStore.setState({ missionOpen: false, launcherOpen: false })
    useSettingsStore
      .getState()
      .update((s) => ({ ...s, workspaces: [], tabs: ['a', 'b', 'c'].map(repo), activeTabId: 'a' }))
  })

  it('opens on the first click, and closes on the second back to the tab it came from', () => {
    toggleNotifications()
    expect(isNotifications(getActiveTab())).toBe(true)
    toggleNotifications()
    expect(countNotifications()).toBe(0)
    expect(getActiveTab()?.id).toBe('a')
  })

  it('brings an open tab to the front instead of closing it out of sight', () => {
    toggleNotifications()
    useSettingsStore.getState().setActiveTab('b')
    toggleNotifications()
    expect(isNotifications(getActiveTab())).toBe(true)
    expect(countNotifications()).toBe(1)
    toggleNotifications()
    expect(getActiveTab()?.id).toBe('b')
  })

  it('goes back to the last tab when the notifications were reached from the strip', () => {
    toggleNotifications()
    const id = getActiveTab()!.id
    useSettingsStore.getState().setActiveTab('c')
    useSettingsStore.getState().setActiveTab(id)
    toggleNotifications()
    expect(getActiveTab()?.id).toBe('c')
  })

  it('still knows where it came from after a visit to another workspace', () => {
    toggleNotifications()
    const here = useSettingsStore.getState().settings
    const update = useSettingsStore.getState().update
    update((s) => ({ ...s, activeWorkspaceId: 'other', tabs: [repo('x')], activeTabId: 'x' }))
    update((s) => ({ ...s, activeWorkspaceId: here.activeWorkspaceId, tabs: here.tabs, activeTabId: here.activeTabId }))
    toggleNotifications()
    expect(getActiveTab()?.id).toBe('a')
  })

  it('leaves ⌘⇧T for the tabs that were really closed', () => {
    useSettingsStore.getState().closeTab('b')
    toggleNotifications()
    toggleNotifications()
    useSettingsStore.getState().reopenClosedTab()
    expect(getActiveTab()?.id).toBe('b')
    expect(countNotifications()).toBe(0)
  })

  it('goes back to Mission control when it was opened from there', () => {
    useUIStore.getState().setMissionOpen(true)
    toggleNotifications()
    expect(useUIStore.getState().missionOpen).toBe(false)
    toggleNotifications()
    expect(useUIStore.getState().missionOpen).toBe(true)
    expect(countNotifications()).toBe(0)
  })

  it('falls back to a neighbour when the tab it came from is gone', () => {
    openNotifications()
    useSettingsStore.getState().closeTab('a')
    toggleNotifications()
    expect(['b', 'c']).toContain(getActiveTab()?.id)
  })
})
