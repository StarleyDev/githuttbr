/**
 * How the repositories of a tab group are shown in the tab strip — pure, so the
 * naming and the overflow rules are testable without a window.
 *
 * - `default`: every repository a full-name tab, as it always was.
 * - `short`: the name the group's repositories share is left out of each tab
 *   (`shop-api`, `shop-web` read `api`, `web` inside the group "Shop"), a
 *   "+N" button lists the tabs scrolled out of sight, and the active tab is
 *   kept in view.
 * - `hover`: resting the pointer on the group's chip opens a picker with every
 *   repository of the group.
 */
export type GroupTabStyle = 'default' | 'short' | 'hover'

export const GROUP_TAB_STYLES: GroupTabStyle[] = ['default', 'short', 'hover']

/**
 * The style until someone picks one: a few repositories per group and the rest
 * in its picker. Every repository at once made a new group hard to use, and a
 * large one pushed the other tabs out of sight.
 */
export const DEFAULT_GROUP_TAB_STYLE: GroupTabStyle = 'hover'

/** The stored choice, or the default when none was made. */
export function getGroupTabStyle(stored: unknown): GroupTabStyle {
  return GROUP_TAB_STYLES.includes(stored as GroupTabStyle) ? (stored as GroupTabStyle) : DEFAULT_GROUP_TAB_STYLE
}

/** How long the pointer rests on a group's chip before its picker opens: long enough that crossing it does not. */
export const GROUP_PICKER_DELAY_MS = 800

const SEPARATOR = /[-_. /]/
const LOWER = /[a-z0-9]/
const UPPER = /[A-Z]/

/** A capital right after a lowercase letter or digit: where `camelCase` starts its next word. */
function isWordStart(label: string, i: number): boolean {
  return i > 0 && i < label.length && UPPER.test(label[i]) && LOWER.test(label[i - 1])
}

/**
 * The start every label shares, cut right after a separator — `shop-` for
 * `shop-api` and `shop-web` — or '' when there is none worth dropping: fewer
 * than two labels, no separator, or a label that would be left with less than
 * two characters.
 */
export function getGroupPrefix(labels: string[]): string {
  if (labels.length < 2) return ''
  let common = labels[0]
  for (const label of labels.slice(1)) {
    let i = 0
    while (i < common.length && i < label.length && common[i] === label[i]) i++
    common = common.slice(0, i)
    if (!common) return ''
  }
  // Only whole words go: cut after the last separator inside the shared part,
  // or where a capital starts a new word (`XipouApi` → `Xipou` | `Api`).
  let cut = -1
  for (let i = common.length - 1; i > 0; i--) {
    if (SEPARATOR.test(common[i])) {
      cut = i + 1
      break
    }
    if (isWordStart(labels[0], i)) {
      cut = i
      break
    }
  }
  // The shared part may end exactly where every label starts a new word (`XipouA…` shares the `A`).
  if (cut < 0 || cut < common.length) {
    if (labels.every((l) => isWordStart(l, common.length))) cut = Math.max(cut, common.length)
  }
  // A one-letter word (`x-`) is not worth dropping: the tab would lose its context for nothing.
  if (cut < 3) return ''
  const prefix = common.slice(0, cut)
  return labels.every((l) => l.length - prefix.length >= 2) ? prefix : ''
}

/** `label` without the group's shared start; the label itself when it does not start with it. */
export function getShortLabel(label: string, prefix: string): string {
  return prefix && label.startsWith(prefix) ? label.slice(prefix.length) : label
}

export interface StripItemBox {
  key: string
  left: number
  right: number
}

/** A tab cut by more than this at the strip's edge counts as out of sight: its name no longer reads. */
const CUT_TOLERANCE = 8

/**
 * The strip items scrolled out of sight, wholly or cut at an edge: those
 * reaching past the visible part of the strip, `viewLeft`…`viewRight` in the
 * same coordinates, by more than a few pixels.
 */
export function getHiddenStripItems<T extends StripItemBox>(items: T[], viewLeft: number, viewRight: number): T[] {
  return items.filter((item) => item.left < viewLeft - CUT_TOLERANCE || item.right > viewRight + CUT_TOLERANCE)
}

/** Entries whose label or full name contains `query`, ignoring case; all of them for an empty query. */
export function filterGroupEntries<T extends { label: string; name: string }>(entries: T[], query: string): T[] {
  const q = query.trim().toLowerCase()
  if (!q) return entries
  return entries.filter((e) => e.label.toLowerCase().includes(q) || e.name.toLowerCase().includes(q))
}

/** How many repositories a group shows in the strip under "Picker on hover" by default; the rest are in its picker. */
export const GROUP_VISIBLE_LIMIT = 3
export const GROUP_VISIBLE_MIN = 1
export const GROUP_VISIBLE_MAX = 12

/** The setting as a usable count: a whole number within bounds, the default when unset or not a number. */
export function getGroupVisibleLimit(stored: unknown): number {
  if (typeof stored !== 'number' || !Number.isFinite(stored)) return GROUP_VISIBLE_LIMIT
  return Math.min(GROUP_VISIBLE_MAX, Math.max(GROUP_VISIBLE_MIN, Math.round(stored)))
}

/**
 * The repositories a group shows in the strip under "Picker on hover": the
 * first `limit` in the group's order, with the one in use always among them —
 * it takes the last place when it sits further down — and how many are left
 * for the picker.
 */
export function getVisibleGroupRepos(
  paths: string[],
  activePath: string | null,
  limit = GROUP_VISIBLE_LIMIT
): { visible: string[]; hidden: number } {
  if (paths.length <= limit) return { visible: paths, hidden: 0 }
  let visible = paths.slice(0, limit)
  if (activePath && paths.includes(activePath) && !visible.includes(activePath)) {
    visible = [...visible.slice(0, limit - 1), activePath]
  }
  return { visible, hidden: paths.length - visible.length }
}
