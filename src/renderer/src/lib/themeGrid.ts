/** How many built-in themes a grid shows before "Show more". */
export const THEMES_SHOWN = 6

/**
 * The themes a collapsed grid shows. The user's own themes always show, first:
 * a theme someone made and then switched away from must not look lost behind
 * "Show more". After them the first few built-ins, plus the one in use when it
 * sits past the cut — the selection never hides either.
 */
export function getThemesShown<T extends { id: string; builtin?: boolean }>(
  themes: readonly T[],
  activeId: string | undefined
): T[] {
  const custom = themes.filter((th) => !th.builtin)
  const builtins = themes.filter((th) => th.builtin)
  const first = builtins.slice(0, THEMES_SHOWN)
  const active = builtins.find((th) => th.id === activeId)
  return [...custom, ...first, ...(active && !first.includes(active) ? [active] : [])]
}

/** What "Show more" still hides: the count on its button, 0 when nothing is hidden. */
export function getHiddenThemeCount<T extends { id: string; builtin?: boolean }>(
  themes: readonly T[],
  activeId: string | undefined
): number {
  return themes.length - getThemesShown(themes, activeId).length
}
