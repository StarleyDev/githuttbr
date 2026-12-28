import { useMemo } from 'react'
import type { RepoRef } from '../../../shared/types'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { findSettingsRepo } from './settingsRepo'

/** The repository Settings speaks of, following the tabs. */
export function useSettingsRepo(): RepoRef | null {
  const tabs = useSettingsStore((s) => s.settings.tabs)
  const activeTabId = useSettingsStore((s) => s.settings.activeTabId)
  const mru = useUIStore((s) => s.repoMru)
  return useMemo(() => findSettingsRepo(tabs, activeTabId, mru), [tabs, activeTabId, mru])
}
