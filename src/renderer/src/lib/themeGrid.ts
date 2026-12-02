/** How many themes a grid shows before "Show more". */
export const THEMES_SHOWN = 6

/**
 * The themes a collapsed grid shows: the first few, plus the one in use when it
 * sits past the cut — the selection never hides behind "Show more".
 */
export function getThemesShown<T extends { id: string }>(themes: readonly T[], activeId: string | undefined): T[] {
  const first = themes.slice(0, THEMES_SHOWN)
  const active = themes.find((th) => th.id === activeId)
  return active && !first.includes(active) ? [...first, active] : first
}
