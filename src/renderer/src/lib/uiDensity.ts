import type { UiDensity } from '../../../shared/types'

/**
 * The one-time move to Compact. 4.102.0 opened every install in 'comfortable'
 * and saved it with the other settings, so a stored 'comfortable' is that old
 * default and not a choice. Afterwards the marker keeps whatever the user picks.
 */
export function applyCompactDensityDefault<T extends { uiDensity?: UiDensity; compactDensityApplied?: boolean }>(
  settings: T
): T {
  if (settings.compactDensityApplied) return settings
  return { ...settings, uiDensity: 'compact', compactDensityApplied: true }
}
