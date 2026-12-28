/**
 * Settings' routes: six areas in the side menu, each with its pages as tabs,
 * and how an id from anywhere else — a deep link, `openSettings('ssh')`, the
 * command palette, a page remembered from an older version — lands on one.
 *
 * Pure, so the grouping and the id mapping are pinned by tests rather than by
 * whoever last edited the page.
 */
import type { TranslationKey } from '../i18n'
import type { SettingsPageId } from './settingsSearch'

export type SettingsAreaId = 'profile' | 'ai' | 'access' | 'appearance' | 'git' | 'system'

export interface SettingsArea {
  id: SettingsAreaId
  labelKey: TranslationKey
  /** The area's tabs, first one the area opens on. */
  pages: readonly SettingsPageId[]
}

/** The menu, top to bottom. Every page sits in exactly one area. */
export const SETTINGS_AREAS: readonly SettingsArea[] = [
  { id: 'profile', labelKey: 'settings.areaProfile', pages: ['profile', 'signing', 'integrations'] },
  { id: 'ai', labelKey: 'settings.ai', pages: ['ai', 'usage', 'ai-models', 'ai-writing', 'ai-review', 'ai-chat'] },
  { id: 'access', labelKey: 'settings.areaAccess', pages: ['ssh', 'secrets', 'security', 'privacy'] },
  { id: 'appearance', labelKey: 'settings.appearance', pages: ['themes', 'layout', 'code', 'graph', 'terminal', 'fonts'] },
  { id: 'git', labelKey: 'settings.pageGit', pages: ['git', 'merge', 'review', 'tools'] },
  {
    id: 'system',
    labelKey: 'settings.areaSystem',
    pages: ['general', 'workspaces', 'shortcuts', 'environment', 'analyzers', 'data', 'about']
  }
]

/** Every page, in menu order. */
export const SETTINGS_PAGE_ORDER: readonly SettingsPageId[] = SETTINGS_AREAS.flatMap((a) => a.pages)

/** Where Settings opens when nothing says otherwise. */
export const DEFAULT_SETTINGS_PAGE: SettingsPageId = 'general'

/**
 * Names a page went by, or could reasonably be linked by, that are not its id.
 * The ids themselves never changed — `integrations` is still Connected accounts
 * — so this only widens what a link may say.
 */
const PAGE_ALIASES: Record<string, SettingsPageId> = {
  accounts: 'integrations',
  'connected-accounts': 'integrations',
  identity: 'profile',
  appearance: 'themes',
  'git-sync': 'git',
  sync: 'git',
  confirmations: 'security',
  'ssh-keys': 'ssh',
  vault: 'secrets',
  keychain: 'secrets',
  'ai-usage': 'usage',
  icons: 'fonts',
  'code-analyzers': 'analyzers',
  backup: 'data'
}

/** The page an id opens. Unknown ids give `undefined`, so the caller decides the fallback. */
export function resolveSettingsPage(page: string | undefined | null): SettingsPageId | undefined {
  if (!page) return undefined
  if ((SETTINGS_PAGE_ORDER as readonly string[]).includes(page)) return page as SettingsPageId
  return Object.hasOwn(PAGE_ALIASES, page) ? PAGE_ALIASES[page] : undefined
}

/** The area a page sits in. */
export function getSettingsArea(page: SettingsPageId): SettingsArea {
  return SETTINGS_AREAS.find((a) => a.pages.includes(page)) ?? SETTINGS_AREAS[0]
}

/** How many search matches an area holds, over all its pages. */
export function countAreaMatches(area: SettingsArea, counts: Partial<Record<SettingsPageId, number>>): number {
  return area.pages.reduce((sum, page) => sum + (counts[page] ?? 0), 0)
}

/**
 * How many of a profile's accounts the menu flags. A refused token (expired,
 * revoked, missing a scope) or another error needs the user; an unreachable
 * host does not — the token may be fine, the network is not.
 */
export function countAccountProblems(failures: Partial<Record<string, string>> | undefined): number {
  return Object.values(failures ?? {}).filter((kind) => kind === 'refused' || kind === 'error').length
}
