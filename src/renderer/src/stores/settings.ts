import { create } from 'zustand'
import { GROUP_COLORS, pickGroupColor } from '../lib/groupColors'
import { migrateGitlabProfile } from '../../../shared/gitlabInstance'
import { migrateAIConfig, needsAccountsNotice, resolveAI } from '../../../shared/aiAccounts'
import {
  effectiveAI,
  ensureGeneralAI,
  withAIPatch,
  withGeneralAI,
  withProfileOwnAI
} from '../../../shared/aiScope'
import {
  defaultAIConfig,
  defaultProfile,
  defaultSettings,
  ICON_COLOR_MODES,
  ICON_PALETTES,
  defaultGraphStyle,
  type AIConfig,
  type AIFeature,
  type AppSettings,
  type GroupTab,
  type PageContent,
  type Profile,
  type RepoFolder,
  type RepoLayout,
  type RepoRef,
  type RepoTab,
  type RepoBookmark,
  type RepoTodo,
  type TodoStatus,
  type TabState,
  type Workspace
} from '../../../shared/types'
import {
  deleteFolder,
  detachPath,
  flattenFolders,
  insertFolder,
  movePathToFolder,
  moveFolder,
  pruneFolders,
  updateFolder
} from '../lib/repoFolders'
import { gitApi, keychainApi, reposApi, settingsApi, SettingsSaveRefused, shellApi } from '../infrastructure/api'
import { getHelpUrl } from '../lib/helpUrl'
import { t } from '../i18n'
import { repathRepoSettings, repathRepoTabs } from '../lib/repoRepath'
import { applyTerminalCenterDefault } from '../lib/terminalAutoOpen'
import type { WorkspaceCandidate } from '../lib/workspacePlan'
import type { RepoIdentity } from '../../../shared/types'
import { useUIStore } from './ui'
import { useProfileAvatarsStore } from './profileAvatars'
import { focusOpenRepo } from '../lib/tabLookup'
import { planWorktreeGroup, shouldResolveWorktreeFamily, worktreeOpening } from '../lib/worktrees'
import { applyRepoAlias, canonicalRepoPath, migrateRepoAliases, repoDisplayName } from '../lib/repoAlias'
import { sortBookmarks } from '../lib/bookmarks'
import { prRemoteIdentity } from '../lib/hosting'
import { isRetiredPage, migrateSavedPage, migrateSavedPages, planAttach, planClose, planReplace, samePage } from '../lib/tabPages'
import {
  clearDoneTodos,
  createTodo,
  moveTodo,
  patchTodo,
  removeTodo,
  reorderTodos,
  setTodoStatus,
  sortTodos,
  toggleTodo,
  type TodoScope
} from '../lib/todos'
import { PRODUCT_NAME } from '../../../shared/brand'
import { loadLocale } from '../i18n/loader'
import {
  dropMissingRepos,
  IMPORT_PARTS,
  keepMachineAIPaths,
  mergeProfilePart,
  mergeRepoPart,
  pickParts,
  planProfileMerge,
  remapProfileIds,
  remapRepoPaths,
  takeMachineAIPaths,
  type ImportPart,
  type ProfileImportMode
} from '../lib/settingsImport'
import { trimRepoPath, trimRepoProfileKeys } from '../../../shared/repoPathKey'
import { applyCoAuthorOffDefault } from '../lib/aiBehaviour'
import { applyCompactDensityDefault } from '../lib/uiDensity'
import { isToolPage, hasToolTarget } from '../lib/toolPageTypes'

const uid = (): string => Math.random().toString(36).slice(2, 10)

// Mission control and the Open repository screen are full-body overlays, not
// tabs: anything that focuses a tab has to dismiss them, including re-focusing
// the tab that is already active (an unchanged `activeTabId` renders no
// effect, so the click looks dead).
const leaveDetours = (): void => {
  const ui = useUIStore.getState()
  if (ui.missionOpen) ui.setMissionOpen(false)
  if (ui.launcherOpen) ui.setLauncherOpen(false)
}

/** Canonical paths proven not to be linked worktrees — see openRepoTab. */
const resolvedNonWorktrees = new Set<string>()

export { GROUP_COLORS }

const groupColors = (tabs: TabState[]): (string | undefined)[] =>
  tabs.map((t) => (t.kind === 'group' ? t.color : undefined))

// Map pre-dynamic-theme ids onto the new merged light/dark theme ids. The
// built-in theme kept its inherited id until 4.58: that id sits in this app's
// own settings file, and is carried to `githuttbr` here rather than reset.
const LEGACY_APP_THEME_IDS: Record<string, string> = {
  gitcito: 'githuttbr', // upstream-name: this app's own old theme id
  'gitcito-light': 'githuttbr', // upstream-name: this app's own old theme id
  'gitcito-contrast': 'contrast', // upstream-name: this app's own old theme id
  'solarized-dark': 'solarized',
  'github-light': 'github'
}
const LEGACY_CODE_THEME_IDS: Record<string, string> = {
  gitcito: 'githuttbr', // upstream-name: this app's own old theme id
  'gitcito-dark': 'githuttbr', // upstream-name: this app's own old theme id
  'gitcito-light-code': 'githuttbr', // upstream-name: this app's own old theme id
  'dracula-code': 'dracula',
  'github-code': 'github',
  'monokai-code': 'monokai',
  'nord-code': 'nord'
}

/** Edit one group tab's folder tree, then prune it against that group's repo
 *  list so a folder can never claim a repo the group no longer holds. */
function withGroupFolders(
  s: AppSettings,
  tabId: string,
  fn: (folders: RepoFolder[], tab: GroupTab) => RepoFolder[]
): AppSettings {
  return {
    ...s,
    tabs: s.tabs.map((t) => {
      if (t.id !== tabId || t.kind !== 'group') return t
      return { ...t, folders: pruneFolders(fn(t.folders ?? [], t), t.repos) }
    })
  }
}

/** Edit one repository's todo list by canonical path, dropping the entry once
 *  the list empties so settings do not grow a key per repo ever visited. */
function withTodos(
  update: (mut: (s: AppSettings) => AppSettings) => void,
  path: string,
  fn: (list: RepoTodo[]) => RepoTodo[]
): void {
  const key = canonicalRepoPath(path)
  update((s) => {
    const all = { ...(s.repoTodos ?? {}) }
    const next = fn(all[key] ?? [])
    if (next.length) all[key] = next
    else delete all[key]
    return { ...s, repoTodos: all }
  })
}

/** Same shape as `withTodos`: keyed by canonical path, and an empty list is
 *  removed rather than stored as an empty array. */
function withBookmarks(
  update: (mut: (s: AppSettings) => AppSettings) => void,
  path: string,
  fn: (list: RepoBookmark[]) => RepoBookmark[]
): void {
  const key = canonicalRepoPath(path)
  update((s) => {
    const all = { ...(s.repoBookmarks ?? {}) }
    const next = fn(all[key] ?? [])
    if (next.length) all[key] = next
    else delete all[key]
    return { ...s, repoBookmarks: all }
  })
}

/** Reorder helper. A drag or an arrow press is also the moment the list stops
 *  sorting itself, so the order currently on screen is frozen into storage and
 *  `todosManualOrder` flips in the same write — otherwise the first nudge would
 *  be undone by the next re-sort. */
function withTodoOrder(
  update: (mut: (s: AppSettings) => AppSettings) => void,
  path: string,
  fn: (list: RepoTodo[]) => RepoTodo[]
): void {
  const key = canonicalRepoPath(path)
  update((s) => {
    const cur = s.repoTodos?.[key] ?? []
    if (!cur.length) return s
    const next = fn(s.todosManualOrder ? cur : sortTodos(cur))
    return { ...s, repoTodos: { ...(s.repoTodos ?? {}), [key]: next }, todosManualOrder: true }
  })
}

let saveTimer: ReturnType<typeof setTimeout> | null = null

let damagedNoticeShown = false

/** Says the settings file is damaged — once, until a save or a load succeeds again. */
function noticeDamaged(): void {
  if (damagedNoticeShown) return
  damagedNoticeShown = true
  useUIStore.getState().toast('error', t('settings.saveRefusedDamaged'))
}

/**
 * A save that failed. Main refuses every save once a read has found the file
 * unparseable (hand-edited while the app runs): logged only, each edit after
 * that vanished silently. Said once — every later save fails the same way —
 * and again only after the file was readable in between.
 */
function reportSaveFailure(err: unknown): void {
  console.warn('[settings] save failed:', err)
  if (err instanceof SettingsSaveRefused && err.reason === 'not-loaded') noticeDamaged()
  else if (!(err instanceof SettingsSaveRefused)) noticeWriteFailed()
}

let writeFailedNoticeShown = false

/**
 * Main could not write the file (a disk error, a symlink whose target folder is
 * gone): said once, until a save lands again — every later save fails the same way.
 */
function noticeWriteFailed(): void {
  if (writeFailedNoticeShown) return
  writeFailedNoticeShown = true
  useUIStore.getState().toast('error', t('settings.saveFailed'))
}

/**
 * A re-read that failed after start-up (opening Settings, turning the
 * keychain on, a retry). The state on screen stays as it was; left unhandled,
 * the user saw nothing happen. Only a file that does not parse is called damaged.
 */
export function reportLoadFailure(err: unknown): void {
  console.warn('[settings] load failed:', err)
  if (settingsErrorKind(err) === 'parse') noticeDamaged()
  else useUIStore.getState().toast('error', t('settings.reloadFailed'))
}

/** `SettingsLoadError`'s kind, read off the error: 'other' for anything else. */
function settingsErrorKind(err: unknown): string {
  const kind = err instanceof Error ? (err as Error & { kind?: unknown }).kind : undefined
  return typeof kind === 'string' ? kind : 'other'
}
/**
 * Debounced save. What goes out is the state when the timer *fires*, with the
 * generation it was built from: a state captured when the save was scheduled
 * could be one a newer reply (an unlock) has since replaced, and main would
 * read its blank tokens as clears.
 */
function persist(): void {
  // Before a successful load the state is defaults: saving it would replace
  // the user's file (main refuses too — this is the first of two locks).
  if (!useSettingsStore.getState().loaded) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void send().catch(reportSaveFailure)
  }, 250)
}

/**
 * Every save still on its way to main. A reload waits for them: an unlock
 * answered while a clear is in flight would hand the cleared token back.
 */
let inFlight: Promise<unknown> = Promise.resolve()

function track<T>(save: Promise<T>): Promise<T> {
  const settled = save.then(
    () => undefined,
    () => undefined
  )
  // Chained flat: `Promise.all([inFlight, settled])` nested one array deeper per save.
  inFlight = Promise.all([inFlight, settled]).then(() => undefined)
  return save
}

function send(options?: { import?: 'merge' | 'replace' }): Promise<void> {
  const { settings, secretsGeneration } = useSettingsStore.getState()
  return track(
    settingsApi.set(settings, secretsGeneration, options).then(() => {
      // Written: a damaged file seen earlier is fixed, and a new one is worth saying.
      damagedNoticeShown = false
      writeFailedNoticeShown = false
    })
  )
}

/** Sends a pending debounced save now, if there is one, and waits for every save in flight. */
async function flushPending(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
    await send().catch(reportSaveFailure)
  }
  await inFlight
}

/**
 * Sends a pending debounced save at once, without waiting for it: what a page
 * that is going away can still do. Quitting or reloading inside the 250ms lost
 * the last change — a pull request's visit, recorded as its page is left. The
 * IPC message leaves before the page is torn down, and main waits for the
 * write before it quits (`waitForSettingsWrites`).
 */
/**
 * Decrypt the tokens, once per session, when the user already granted and was
 * told about keychain access. Tokens stay encrypted at start-up, so until then
 * a profile reads as having none — the screens that show which hosts a profile
 * is linked to (Settings, the clone and add-remote dialogs) call this when they
 * open. Without that consent nothing happens: the consent dialog is Security's.
 */
export function unlockSecretsIfAllowed(): void {
  if (useSettingsStore.getState().unlocked) return
  void keychainApi
    .status()
    .then((st) => {
      if (st.consent === 'granted' && st.explained) {
        void useSettingsStore.getState().load({ unlock: true }).catch(reportLoadFailure)
      }
    })
    .catch(() => {})
}

export function sendPendingSettingsSave(): void {
  if (!saveTimer) return
  void flushPending()
}

// Guarded on the function: tests stub a `window` without it.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('beforeunload', sendPendingSettingsSave)
}

/** Mirror the live `tabs`/`activeTabId` into the active workspace record so a
 *  workspace switch (or the next app launch) restores the exact tab strip.
 *  Runs on every settings mutation — cheap, and keeps the two in lockstep
 *  without every tab action needing to know about workspaces. */
function syncActiveWorkspace(s: AppSettings): AppSettings {
  if (!s.workspaces?.length) return s
  return {
    ...s,
    workspaces: s.workspaces.map((w) =>
      w.id === s.activeWorkspaceId ? { ...w, tabs: s.tabs, activeTabId: s.activeTabId } : w
    )
  }
}

interface SettingsState {
  settings: AppSettings
  loaded: boolean
  /** The generation of the main-process reply `settings` was built from (see `SettingsReply`). */
  secretsGeneration: number
  /** Whether `settings` carries the decrypted credentials (`load({ unlock: true })`). */
  unlocked: boolean

  load(opts?: { unlock?: boolean }): Promise<void>
  update(mut: (s: AppSettings) => AppSettings): void
  /** Write the pending settings now instead of after the debounce — for a change
   *  main must see before the next call (a repository's binding before a push). */
  flush(): Promise<void>
  /**
   * Apply an imported settings file over the current ones and save it at once.
   * Credentials merge — the file's are added, none is cleared — unless
   * `replaceSecrets` (the user confirmed it, and the file carries some).
   *
   * `parts` picks which slices go in (default: all four — the whole file, as
   * before); keys of the other parts keep their current values. `remap`
   * translates the 'repos' part onto this machine and keeps only the
   * repositories in `existing` (see lib/settingsImport.ts).
   *
   * `profiles` says how the 'profiles' part lands: 'merge' adds the file's
   * profiles to ours (matched by id, then by name, keeping our id), 'replace'
   * (the default, what onboarding's restore wants) makes the file's list the
   * whole list. Under 'merge' credentials always merge too: replacing them
   * wholesale would clear the keys of the profiles the merge just kept.
   */
  importSettings(
    incoming: Partial<AppSettings>,
    opts?: {
      replaceSecrets?: boolean
      parts?: readonly ImportPart[]
      remap?: { from: string; to: string; existing: string[] }
      profiles?: ProfileImportMode
    }
  ): Promise<void>

  activeProfile(): Profile
  /**
   * The active profile's effective AI: the general AI, or its own when it has
   * one (`effectiveAI`). Read this, never `activeProfile().ai`, which is not
   * read at all on a profile that uses the general AI. Memoized per config, so a selector returning it is stable.
   */
  activeAI(): AIConfig
  /** `activeAI` for any profile; the active one's for an unknown id. */
  aiOfProfile(id: string): AIConfig
  /**
   * The active profile's effective AI with the connection for `feature`
   * resolved onto it. Every AI call site uses this, so pointing one feature at
   * a different account is a settings change and not a code change.
   */
  aiFor(feature?: AIFeature): AIConfig
  /** Write the general AI (`AppSettings.ai`) — engine and behaviour. */
  saveGeneralAI(ai: AIConfig): void
  /**
   * Give a profile its own AI (starting from a copy of the whole general AI) or
   * hand it back to the general one (its own config is reset, so its keys leave
   * the store) — see `withProfileOwnAI`. Turning it on needs the general AI's
   * keys in hand (`unlocked`): copied while still encrypted they would arrive
   * blank. Refused then, and `false` says so; disable the control on `!unlocked`.
   */
  setProfileOwnAI(profileId: string, own: boolean): boolean
  /**
   * Change a profile's AI where it reads it: every field to the general AI when
   * the profile uses it, or to its own when it has one (`withAIPatch`). Every
   * surface that edits AI settings writes through this.
   */
  saveAIFor(profileId: string, partial: Partial<AIConfig>): void
  setActiveProfile(id: string): void
  saveProfile(profile: Profile): void
  /** Create a profile and return its id. It becomes the one in use unless
   *  `activate` is false — Settings creates one to edit, not to switch to. */
  addProfile(name: string, opts?: { activate?: boolean }): string
  deleteProfile(id: string): void
  /** Bind a repo path to a profile (or clear with null). Drives auto-switch
   *  when that repo becomes active. */
  setRepoProfile(path: string, profileId: string | null): void
  /** The repository's own commit signature: in use, kept but off (`active`
   *  false — the profile's signs), or null to delete it. */
  setRepoIdentity(path: string, identity: { name: string; email: string } | null, active?: boolean): void
  /** The branch the branch cleanup measures against for this repository; null = the default branch. */
  setRepoCleanupBase(path: string, base: string | null): void
  /** The comment a new pull request leaves on what it links: a repository's own, or everyone's (null path). Null text = back to the default. */
  setItemCommentTemplate(path: string | null, template: string | null): void
  /** Patch a repo's per-repo layout override (graph columns + sidebar sections),
   *  keyed by repo path. */
  updateRepoLayout(path: string, mut: (layout: RepoLayout) => RepoLayout): void

  /** This repository's bookmarks — remembered places in the code, newest first. */
  bookmarksFor(path: string): RepoBookmark[]
  /** Mark a line. `snippet` is what makes it findable after the file changes. */
  addBookmark(path: string, entry: { file: string; line: number; snippet: string; note?: string; branch?: string }): void
  patchBookmark(path: string, id: string, patch: Partial<Omit<RepoBookmark, 'id'>>): void
  deleteBookmark(path: string, id: string): void

  /** This repository's todo list, in storage order. Empty for a repo nobody has
   *  written one for; never undefined, so callers can map straight away. */
  todosFor(path: string): RepoTodo[]
  /** Append a todo. No-op on an empty title, so an accidental Enter is free. */
  addTodo(
    path: string,
    title: string,
    opts?: { notes?: string; priority?: RepoTodo['priority']; branch?: string; parentId?: string }
  ): void
  patchTodo(path: string, id: string, patch: Partial<Omit<RepoTodo, 'id'>>): void
  /** Tick / untick, stamping `doneAt` on the way in. */
  toggleTodo(path: string, id: string): void
  deleteTodo(path: string, id: string): void
  clearDoneTodos(path: string): void
  /** Move a todo to a board column, keeping its checkbox in step. */
  setTodoStatus(path: string, id: string, status: TodoStatus): void
  /** Nudge an open todo one slot (-1 up, 1 down), switching the list to manual
   *  order if it was still sorting itself. `scope` picks the run: sibling
   *  todos, or one board column. */
  moveTodo(path: string, id: string, dir: -1 | 1, scope?: TodoScope): void
  /** Drop one open todo in front of another, or at the end when `toId` is
   *  null. Same manual-order switch as moveTodo. */
  reorderTodos(path: string, fromId: string, toId: string | null, scope?: TodoScope): void
  /** Turn hand ordering on or off. Turning it on freezes the order currently
   *  displayed for `path`, so nothing jumps as the switch flips. */
  setTodosManualOrder(path: string, on: boolean): void

  openRepoTab(repo: RepoRef): void
  /** Open a linked worktree. When `worktreeAutoGroup` is on and its family
   *  (the root repo or a sibling worktree) is already open, this prompts to
   *  group instead of landing as a standalone tab — see `planWorktreeGroup`. */
  openWorktreeRepo(repo: RepoRef, rootPath: string, groupName?: string): void
  /** Open (or focus) a repo requested by the `githuttbr` CLI shim. Unlike
   *  openRepoTab, this can target/create a named group and inserts brand-new
   *  standalone tabs at the front (leftmost) since a CLI-opened repo is the
   *  thing the user just asked for. */
  openFromCli(payload: { path: string; name?: string; group?: string }): void
  /** Open (or focus the existing) non-repo page tab, e.g. the changelog. */
  /** Open a page. A repo-scoped page rides on its repository's tab unless
   *  `ownTab` asks for a tab of its own. */
  openPageTab(page: PageContent, opts?: { ownTab?: boolean }): void
  /** Open a handbook page (`conflict-radar`) on the website, in the app's language. */
  openHelpPage(page?: string): void
  /** Show one of a repo tab's attached pages, or the repository itself (null). */
  setRepoPage(tabId: string, index: number | null): void
  /** Bring a repository's own view (the graph) to the front, opening its tab
   *  if none holds it. Attached pages stay open behind it. */
  showRepoView(path: string): void
  /** Detach a page from a repo tab. */
  closeRepoPage(tabId: string, index: number): void
  /** Replace an existing page tab's content in place (e.g. prev/next release). */
  navigatePageTab(tabId: string, page: PageContent): void
  /** Swap an open page for another wherever it is — attached to a repository's
   *  tab or a tab of its own — keeping it the one shown (the PR detail's ‹ ›). */
  replaceOpenPage(from: PageContent, to: PageContent): void
  createGroupTab(name: string, color?: string): void
  addRepoToGroup(tabId: string, repo: RepoRef): void
  removeRepoFromGroup(tabId: string, path: string): void
  renameRepoInGroup(tabId: string, path: string, newName: string): void
  /** Set or clear a path-keyed display alias. Empty / canonical name removes it. */
  setRepoAlias(path: string, alias: string | null): void
  toggleFavouriteRepo(path: string): void
  /** Tint one Repositories-page section, or clear it with `null`. Cleared
   *  colours are deleted rather than stored as empty, so `in` is enough to ask
   *  whether a section has one. */
  setRepoSectionColor(key: string, color: string | null): void
  /** A repo that moved keeps its tabs, alias, profile binding and star: all are
   *  keyed by path, so re-pointing the registry has to re-key them too. */
  repathRepo(oldPath: string, newPath: string): void
  reorderReposInGroup(tabId: string, fromPath: string, toPath: string | null): void
  setGroupActiveRepo(tabId: string, path: string | null): void
  /** Close a tab. ⌘⇧T brings it back, unless `reopenable` is false. */
  closeTab(tabId: string, opts?: { reopenable?: boolean }): void
  /** Close every tab holding repositories. Page tabs are left alone — the
   *  Repositories page is one, and closing the surface the button sits on
   *  would be a surprise. */
  closeAllRepoTabs(): void
  /** Close every tab but this one, pages and groups included, and make it active. */
  closeOtherTabs(keepTabId: string): void
  reopenClosedTab(): void
  setActiveTab(tabId: string): void
  renameTab(tabId: string, name: string): void
  setTabColor(tabId: string, color: string): void
  reorderTabs(fromId: string, toId: string, before: boolean): void
  moveTabIntoGroup(fromTabId: string, toGroupTabId: string): void
  /** Turn a standalone repo tab into a new group holding it, in place. */
  groupRepoTab(tabId: string, name: string, color?: string): void
  ejectRepoFromGroup(tabId: string, repoPath: string, insertBeforeTabId: string | null): void
  /** Dissolve a group where it stands into one repo tab per repository. */
  ungroupTab(tabId: string): void
  moveRepoBetweenGroups(fromTabId: string, repoPath: string, toTabId: string, insertBeforeRepoPath: string | null): void
  toggleTabCollapsed(tabId: string): void

  /** Create a folder inside a group. `parentFolderId` null puts it at the
   *  group root; any folder id nests it, to any depth. */
  createFolder(tabId: string, name: string, parentFolderId: string | null): void
  renameFolder(tabId: string, folderId: string, name: string): void
  setFolderColor(tabId: string, folderId: string, color: string): void
  /** Delete a folder — its repos and subfolders move up to its parent, so no
   *  repository leaves the group. */
  removeFolder(tabId: string, folderId: string): void
  toggleFolderCollapsed(tabId: string, folderId: string): void
  /** File a repo into a folder (null = group root), optionally before another
   *  repo already in that folder. */
  moveRepoToFolder(tabId: string, repoPath: string, folderId: string | null, beforePath?: string | null): void
  /** Re-parent a folder. Moving into its own subtree is a no-op. */
  moveFolderToFolder(tabId: string, folderId: string, parentFolderId: string | null, beforeFolderId?: string | null): void

  /** Create a fresh, empty workspace and switch to it. */
  createWorkspace(name: string): void
  /** Create or extend workspaces from a scan plan. Appends without switching:
   *  the active workspace and its live tab strip are left exactly as they are,
   *  which `createWorkspace` cannot do — it switches and clears. */
  applyWorkspacePlan(candidates: WorkspaceCandidate[]): { created: number; merged: number; repos: number }
  renameWorkspace(id: string, name: string): void
  /** Reorder the workspace list (drag & drop in the switcher menu). */
  reorderWorkspaces(fromId: string, toId: string, before: boolean): void
  /** Delete a workspace; no-op on the last one. If it was active, falls back
   *  to a neighbour and loads its tabs. */
  deleteWorkspace(id: string): void
  /** Swap the whole tab strip to another saved workspace. */
  switchWorkspace(id: string): void
  /** Move a tab/group out of the live strip and into another workspace's tabs. */
  moveTabToWorkspace(tabId: string, workspaceId: string): void

  activeTab(): TabState | null
  activeRepo(): RepoRef | null
}

/**
 * Set during `load` when a pre-accounts AI config was migrated and the user has
 * not been told yet. App reads it once after loading and opens the notice —
 * kept out of the store's state so it cannot re-trigger on an unrelated update.
 */
let pendingAccountsNotice = false

export function takeAccountsNotice(): boolean {
  const pending = pendingAccountsNotice
  pendingAccountsNotice = false
  return pending
}

/** Bring a settings object from disk or an import file up to this build's shape:
 *  fill fields added since it was written, migrate legacy ids and AI keys, and
 *  rebuild the workspace/tab mirror. Imports must go through it too — skipping it
 *  is why an imported file used to apply only after a restart. */
function normalizeSettings(settings: AppSettings): { settings: AppSettings; noticeAccounts: boolean } {
  let noticeAccounts = false
  if (!settings.profiles?.length) settings.profiles = [defaultProfile()]
  // Backwards compatibility: merge in newly added fields. `migrateAIConfig`
  // also folds a pre-accounts provider/key into the first AI account, so a
  // settings file written by an older build keeps working untouched.
  const defaults = defaultProfile()
  // Checked before migrating, since migration is what makes the old shape
  // disappear — this is the only moment the upgrade is still visible.
  const upgraded = settings.profiles.some((p) => needsAccountsNotice(p.ai))
  settings.profiles = settings.profiles.map((p) => ({
    // A one-instance GitLab profile (an old file or export) becomes a server list.
    ...migrateGitlabProfile({ ...defaults, ...p }),
    ai: migrateAIConfig({ ...defaults.ai, ...p.ai, accounts: p.ai?.accounts })
  }))
  if (upgraded && !settings.aiAccountsNoticeSeen) noticeAccounts = true
  // Main has normally done this already; an import of an older export has not.
  // After the profiles, so the general AI is built from migrated configs.
  settings = ensureGeneralAI(settings)
  const sd = defaultSettings()
  settings.appThemeId = settings.appThemeId ?? sd.appThemeId
  settings.codeThemeId = settings.codeThemeId ?? sd.codeThemeId
  settings.themeMode = settings.themeMode ?? sd.themeMode
  // Migrate legacy single-mode theme ids to the new dynamic theme ids.
  settings.appThemeId = LEGACY_APP_THEME_IDS[settings.appThemeId] ?? settings.appThemeId
  settings.codeThemeId = LEGACY_CODE_THEME_IDS[settings.codeThemeId] ?? settings.codeThemeId
  settings.codeFontSize = settings.codeFontSize ?? sd.codeFontSize
  settings.uiFont = settings.uiFont ?? sd.uiFont
  settings.codeFont = settings.codeFont ?? sd.codeFont
  settings.uiFontInstalled = typeof settings.uiFontInstalled === 'string' ? settings.uiFontInstalled : sd.uiFontInstalled
  settings.codeFontInstalled =
    typeof settings.codeFontInstalled === 'string' ? settings.codeFontInstalled : sd.codeFontInstalled
  settings.uiFontWeight = settings.uiFontWeight === 'light' ? 'light' : 'regular'
  settings.codeFontWeight = settings.codeFontWeight === 'light' ? 'light' : 'regular'
  // An unknown value (a hand-edited file, a newer build's mode) falls back to the default.
  settings.iconColors = ICON_COLOR_MODES.includes(settings.iconColors) ? settings.iconColors : sd.iconColors
  settings.iconPalette = ICON_PALETTES.includes(settings.iconPalette) ? settings.iconPalette : sd.iconPalette
  settings.terminalThemeId = settings.terminalThemeId ?? sd.terminalThemeId
  if (settings.terminalThemeId === 'gitcito') settings.terminalThemeId = 'githuttbr' // upstream-name: own old id
  settings.terminalFontSize = settings.terminalFontSize ?? sd.terminalFontSize
  settings.terminalFontFamily = settings.terminalFontFamily ?? sd.terminalFontFamily
  settings.terminalShell = settings.terminalShell ?? sd.terminalShell
  settings.customAppThemes = settings.customAppThemes ?? []
  settings.customCodeThemes = settings.customCodeThemes ?? []
  settings.language = settings.language ?? sd.language
  // Only English and Portuguese (Brazil) ship since 4.68; a saved other language reads as English.
  if ((settings.language as string) !== 'pt-BR') settings.language = 'en'
  settings.initialCommitCount = settings.initialCommitCount ?? sd.initialCommitCount
  settings.loadMoreCount = settings.loadMoreCount ?? sd.loadMoreCount
  settings.autoLoadOnScroll = settings.autoLoadOnScroll ?? sd.autoLoadOnScroll
  settings.relativeDates = settings.relativeDates ?? sd.relativeDates
  settings.commitAvatars = settings.commitAvatars ?? sd.commitAvatars
  settings.githubAvatars = settings.githubAvatars ?? sd.githubAvatars
  settings.avatarMotion = settings.avatarMotion ?? sd.avatarMotion
  settings.fileListView = settings.fileListView ?? sd.fileListView
  settings.groupBranches = settings.groupBranches ?? sd.groupBranches
  settings.graphColumns = { ...sd.graphColumns, ...(settings.graphColumns ?? {}) }
  settings.graphStyle = { ...defaultGraphStyle(), ...(settings.graphStyle ?? {}) }
  // Keep the order list complete: drop unknown ids, append any newly-added
  // columns (e.g. `deployment`) that an older saved order is missing.
  {
    const valid = new Set(sd.graphColumnOrder)
    const saved = (settings.graphColumnOrder ?? []).filter((id) => valid.has(id))
    const seen = new Set(saved)
    settings.graphColumnOrder = [...saved, ...sd.graphColumnOrder.filter((id) => !seen.has(id))]
  }
  settings.autoFetchMinutes = settings.autoFetchMinutes ?? sd.autoFetchMinutes
  settings.confirmForcePush = settings.confirmForcePush ?? sd.confirmForcePush
  settings.mergeCommit = settings.mergeCommit ?? sd.mergeCommit
  settings.sidebarOrder =
    settings.sidebarOrder && settings.sidebarOrder.length ? settings.sidebarOrder : sd.sidebarOrder
  settings.sidebarHidden = settings.sidebarHidden ?? sd.sidebarHidden
  settings.autoOpenChangelog = settings.autoOpenChangelog ?? sd.autoOpenChangelog
  settings.wipSnapshotMinutes = settings.wipSnapshotMinutes ?? sd.wipSnapshotMinutes
  settings.maskSecrets = settings.maskSecrets ?? sd.maskSecrets
  settings.commentImagesFromOtherSites = settings.commentImagesFromOtherSites ?? sd.commentImagesFromOtherSites
  settings.shortcuts = settings.shortcuts ?? sd.shortcuts
  settings.largeFileKb = settings.largeFileKb ?? sd.largeFileKb
  settings.warnOnClose = settings.warnOnClose ?? sd.warnOnClose
  settings.terminalPlacement = settings.terminalPlacement ?? sd.terminalPlacement
  settings.openTerminalOnRepoOpen = settings.openTerminalOnRepoOpen ?? sd.openTerminalOnRepoOpen
  {
    const moved = applyTerminalCenterDefault(settings)
    settings.terminalPlacement = moved.terminalPlacement
    settings.terminalCenterApplied = moved.terminalCenterApplied
  }
  // The co-author trailer is off by default now; turn off the stored old default once.
  settings = applyCoAuthorOffDefault(settings)
  // Compact is the default; undo the comfortable one 4.102.0 stored, once.
  settings = applyCompactDensityDefault(settings)
  settings.uiDensity = settings.uiDensity === 'comfortable' ? 'comfortable' : sd.uiDensity
  settings.sidebarSide = settings.sidebarSide ?? sd.sidebarSide
  settings.rightPanelFullHeight = settings.rightPanelFullHeight ?? sd.rightPanelFullHeight
  // One binding per folder, keyed without a trailing slash (shared/repoPathKey.ts).
  settings.repoProfiles = trimRepoProfileKeys(settings.repoProfiles ?? sd.repoProfiles)
  settings.repoAliases = settings.repoAliases ?? sd.repoAliases
  settings.repoLayouts = settings.repoLayouts ?? {}
  // Workspaces: wrap a pre-workspaces install's existing tabs into a default
  // workspace, then load the active workspace's tabs into the live view.
  // `defaultSettings()` (merged in by the main process on read) seeds an empty
  // `default` workspace, so a genuinely un-migrated file — one with live `tabs`
  // but no real workspace — shows up here as that pristine empty default. Treat
  // it the same as a missing `workspaces` and wrap the live tabs, or they'd be
  // discarded at the `settings.tabs = aw.tabs` step below.
  const pristineDefaultWs =
    settings.workspaces?.length === 1 &&
    settings.workspaces[0].id === 'default' &&
    !settings.workspaces[0].tabs?.length
  if (!settings.workspaces?.length || (pristineDefaultWs && settings.tabs?.length)) {
    settings.workspaces = [{ id: 'default', name: PRODUCT_NAME, tabs: settings.tabs, activeTabId: settings.activeTabId }]
  } else if (
    settings.workspaces.length === 1 &&
    settings.workspaces[0].id === 'default' &&
    settings.workspaces[0].name === 'Default'
  ) {
    // Legacy auto-created workspace was named "Default". The logo now doubles
    // as the workspace switcher, so rebrand the lone default to the app name.
    settings.workspaces[0].name = PRODUCT_NAME
  }
  settings.activeWorkspaceId =
    settings.activeWorkspaceId && settings.workspaces.some((w) => w.id === settings.activeWorkspaceId)
      ? settings.activeWorkspaceId
      : settings.workspaces[0].id
  {
    const aw = settings.workspaces.find((w) => w.id === settings.activeWorkspaceId)!
    settings.tabs = aw.tabs
    settings.activeTabId = aw.activeTabId
  }
  // Group folders are organisation-only, so reconcile every tree with its
  // group's repo list on load: a repo removed by another build (or a
  // hand-edited settings file) must not leave a dangling folder entry.
  // Pages saved by an older version load as this one opens them (`migrateSavedPage`).
  const normalizeTabs = (tabs: TabState[]): TabState[] =>
    tabs
      .filter((t) => t.kind !== 'page' || !isRetiredPage(t.page))
      .map((t) => (t.kind === 'group' && t.folders?.length ? { ...t, folders: pruneFolders(t.folders, t.repos) } : t))
      .map((t): TabState => {
        if (t.kind === 'page') return { ...t, page: migrateSavedPage(t.page) }
        if ((t.kind === 'repo' || t.kind === 'group') && t.pages?.length) return { ...t, ...migrateSavedPages(t.pages, t.activePage) }
        return t
      })
  // A dropped tab that was the active one leaves the welcome screen on show,
  // as any missing active tab does.
  settings.workspaces = settings.workspaces.map((w) => ({ ...w, tabs: normalizeTabs(w.tabs ?? []) }))
  settings.tabs = normalizeTabs(settings.tabs)
  return { settings: migrateRepoAliases(settings), noticeAccounts }
}

/**
 * `effectiveAI` memoized on the objects it reads. Components select it straight
 * from the store, and a fresh object on every call would re-render them on any
 * settings change at all; keyed by the profile's `ai`, so a different profile
 * never evicts another's entry.
 */
const effectiveMemo = new WeakMap<AIConfig, { general: AIConfig; own: boolean; result: AIConfig }>()

function memoEffectiveAI(settings: AppSettings, profile: Profile): AIConfig {
  const own = profile.ownAI === true
  const hit = effectiveMemo.get(profile.ai)
  if (hit && hit.general === settings.ai && hit.own === own) return hit.result
  const result = effectiveAI(settings, profile)
  effectiveMemo.set(profile.ai, { general: settings.ai, own, result })
  return result
}

/**
 * What `activeProfile()` returns while the settings hold no profile. Built once:
 * components select `s.activeProfile()`, and zustand 5 compares a selector's
 * result by identity, so a fresh profile per call would re-render forever. One
 * object also keeps `memoEffectiveAI` hitting for it, so `activeAI()` is stable.
 */
let fallbackProfile: Profile | null = null

/** Session-only stack of recently closed tabs, for reopen (⌘⇧T). */
const closedTabStack: { tab: TabState; idx: number }[] = []

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: defaultSettings(),
  loaded: false,
  secretsGeneration: 0,
  unlocked: false,

  load: async (opts) => {
    // A change still waiting for the debounce goes first, built from the state
    // it was made on — not landing after the reply below has replaced it.
    await flushPending()
    // `unlock` decrypts the stored tokens on the way — used when the user opens
    // Settings, never on start-up (that would pop the OS keychain dialog before
    // the window has even painted).
    const reply = opts?.unlock ? await settingsApi.unlock() : await settingsApi.get()
    const { settings, noticeAccounts } = normalizeSettings(reply.settings)
    if (noticeAccounts) pendingAccountsNotice = true
    // `loaded` is what lifts the boot spinner, so the active dictionary has to
    // be in memory first — otherwise the first painted frame is English.
    await loadLocale(settings.language ?? 'en')
    // Two loads in flight (Settings opening while an import reads back): main
    // may answer the older one last. Its sender holds the newest reply main
    // gave it, so that is the one kept — applying the older would leave every
    // later save stale in main's eyes, and every clear in it ignored.
    if (get().loaded && reply.generation < get().secretsGeneration) return
    damagedNoticeShown = false
    // The settings and their generation in one step: a save fired in between
    // sends the older pair, which main treats as clearing nothing.
    set({ settings, secretsGeneration: reply.generation, unlocked: !!opts?.unlock, loaded: true })
  },

  update: (mut) => {
    // Nothing to change yet: the boot error screen keeps shortcuts and menus
    // live, and a change on top of defaults is a save of defaults.
    if (!get().loaded) return
    const settings = syncActiveWorkspace(mut(get().settings))
    set({ settings })
    persist()
  },

  flush: async () => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = null
    // Defaults are not the user's settings: nothing to write before a load.
    if (!get().loaded) return
    // Said like any other failed save, and still rejected: the caller (a
    // binding written before a push) must not go on as if it had landed.
    await send().catch((err: unknown) => {
      reportSaveFailure(err)
      throw err
    })
  },

  importSettings: async (incoming, opts) => {
    if (!get().loaded) throw new Error('settings not loaded')
    const current = get().settings
    const parts = opts?.parts ?? IMPORT_PARTS
    const withProfiles = parts.includes('profiles')
    const withMachine = parts.includes('machine')
    const profileMode: ProfileImportMode = opts?.profiles ?? 'replace'
    // Only the chosen parts; the rest of `current` stays exactly as it is.
    let chosen = pickParts(incoming, parts)
    // A file profile matched to one of ours by name takes our id first, so
    // everything after — CLI paths, bindings, the keychain entries main files
    // by profile id — lands on the profile this machine already has.
    if (withProfiles && chosen.profiles) {
      chosen = remapProfileIds(chosen, planProfileMerge(current.profiles, chosen.profiles, profileMode).idMap)
    }
    if (opts?.remap && parts.includes('repos')) {
      const { from, to, existing } = opts.remap
      chosen = dropMissingRepos(remapRepoPaths(chosen, from, to), new Set(existing))
    }
    // The AI CLI paths are 'machine' values stored inside 'profiles': a binary
    // path from another OS launches nothing. Profiles without machine keep this
    // machine's paths (by account id); machine without profiles takes the
    // file's paths onto our own accounts of the same id.
    if (withProfiles && !withMachine) chosen = { ...chosen, ...keepMachineAIPaths(chosen, current) }
    const merged: AppSettings = { ...current, ...chosen, ...mergeProfilePart(current, chosen, profileMode) }
    // The repositories part is merged, not replaced: a file from another
    // machine adds its repositories and leaves the ones only this one has —
    // including when none of the file's exist here. A pre-workspaces export's
    // `tabs` land in our active workspace (`mergeRepoPart`).
    if (parts.includes('repos')) {
      // Without the file's profiles, its repo→profile bindings name profiles of
      // the other machine: a missing id would silently fall back to the active
      // profile, a shared one ('default') to a different identity. Keep only
      // bindings to profiles that exist here, and never override one of ours —
      // which identity a local repository commits as is this machine's call.
      if (!withProfiles && chosen.repoProfiles) {
        const ids = new Set(current.profiles.map((p) => p.id))
        const ours = current.repoProfiles ?? {}
        chosen = {
          ...chosen,
          repoProfiles: Object.fromEntries(
            Object.entries(chosen.repoProfiles).filter(([path, pid]) => ids.has(pid) && !(path in ours))
          )
        }
      }
      Object.assign(merged, mergeRepoPart(current, chosen))
    }
    if (withMachine && !withProfiles) Object.assign(merged, takeMachineAIPaths(current, incoming))
    // The safeguards below read `chosen`, not the file: a part left out must
    // not reset anything of ours.
    // An export from before the general AI brings profiles without one: build
    // it from those profiles (`ensureGeneralAI`), not keep ours — that would
    // put every imported profile on an engine none of them had.
    if (chosen.profiles && !chosen.ai) delete (merged as Partial<AppSettings>).ai
    // The behaviour marker belongs to the general AI it describes: the file's
    // with the file's AI — absent on an export from before 4.60, so its
    // profiles' styles are moved onto it as on any upgrade — ours with ours.
    if (chosen.ai || chosen.profiles) {
      if (chosen.ai && chosen.aiBehaviourShared === true) merged.aiBehaviourShared = true
      else delete merged.aiBehaviourShared
    }
    // Merging keeps this machine's general AI: which engine and model answer
    // here was chosen here, and a file from another computer adds profiles,
    // not a new default for all of them. 'replace' takes the file's, as a restore.
    if (withProfiles && profileMode === 'merge') {
      merged.ai = current.ai
      if (current.aiBehaviourShared === true) merged.aiBehaviourShared = true
      else delete merged.aiBehaviourShared
    }
    // Our keychain seed names our profiles; with the file's profiles or general
    // AI in place it would hand our key to an account of theirs that merely
    // shares its id. The file's own seed (an older export) is the only one kept.
    // Merging keeps our profiles and our general AI, so our seed still names
    // the right key — dropping it would strand the general AI without one
    // where it is never settled (Linux on basic storage).
    if ((chosen.profiles || chosen.ai) && !(withProfiles && profileMode === 'merge')) {
      if (chosen.aiSecretsFrom) merged.aiSecretsFrom = chosen.aiSecretsFrom
      else delete merged.aiSecretsFrom
    }
    // A replace that removed profiles leaves no binding pointing at one, as
    // deleting a profile in Settings does.
    if (withProfiles && profileMode === 'replace' && chosen.profiles && merged.repoProfiles) {
      const ids = new Set(merged.profiles.map((p) => p.id))
      merged.repoProfiles = Object.fromEntries(Object.entries(merged.repoProfiles).filter(([, id]) => ids.has(id)))
    }
    const { settings, noticeAccounts } = normalizeSettings(merged)
    if (noticeAccounts) pendingAccountsNotice = true
    // An imported file may switch the language; have its strings ready first.
    await loadLocale(settings.language ?? 'en')
    set({ settings })
    // Written now, not debounced: opening Settings right after re-reads the file
    // from disk, and a pending save would lose that race and undo the import.
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = null
    try {
      // Replacing is about the file's credentials, which ride on its profiles:
      // with those left out, "replace" could only clear ours.
      // Merging profiles merges their credentials too, whatever was asked.
      await send({ import: opts?.replaceSecrets && withProfiles && profileMode === 'replace' ? 'replace' : 'merge' })
    } finally {
      // Read back what main kept: a merge leaves credentials the file did not
      // carry, which this state shows as blanks until it is replaced — and a
      // refused import left everything as it was, which this state is not.
      // Caught here: a failed reload must not replace why the import failed.
      await get()
        .load({ unlock: get().unlocked })
        .catch(reportLoadFailure)
    }
  },

  activeProfile: () => {
    const { settings } = get()
    return (
      settings.profiles.find((p) => p.id === settings.activeProfileId) ??
      settings.profiles[0] ??
      (fallbackProfile ??= defaultProfile())
    )
  },

  activeAI: () => memoEffectiveAI(get().settings, get().activeProfile()),

  aiOfProfile: (id) => {
    const profile = get().settings.profiles.find((p) => p.id === id)
    return profile ? memoEffectiveAI(get().settings, profile) : get().activeAI()
  },

  aiFor: (feature) => resolveAI(get().activeAI(), feature),

  saveGeneralAI: (ai) => get().update((s) => withGeneralAI(s, ai)),

  setProfileOwnAI: (profileId, own) => {
    if (own && !get().unlocked) return false
    get().update((s) => withProfileOwnAI(s, profileId, own, defaultAIConfig()))
    return true
  },

  saveAIFor: (profileId, partial) => get().update((s) => withAIPatch(s, profileId, partial)),

  setActiveProfile: (id) => get().update((s) => ({ ...s, activeProfileId: id })),

  saveProfile: (profile) =>
    get().update((s) => ({
      ...s,
      profiles: s.profiles.map((p) => (p.id === profile.id ? profile : p))
    })),

  addProfile: (name, opts) => {
    // No `ownAI`: a new profile answers with the general AI, so accounts and
    // keys set up once are not set up again per profile.
    const profile: Profile = { ...defaultProfile(), id: uid(), name }
    const activate = opts?.activate !== false
    get().update((s) => ({
      ...s,
      profiles: [...s.profiles, profile],
      activeProfileId: activate ? profile.id : s.activeProfileId
    }))
    return profile.id
  },

  deleteProfile: (id) => {
    // Its stored picture goes too: nothing would ever read that file again.
    void useProfileAvatarsStore.getState().removeProfileImage(id).catch(() => undefined)
    return get().update((s) => {
      const profiles = s.profiles.filter((p) => p.id !== id)
      if (!profiles.length) profiles.push(defaultProfile())
      // Drop repo bindings that pointed at the deleted profile so they don't
      // resolve to a stale id on the next auto-switch.
      const repoProfiles = Object.fromEntries(
        Object.entries(s.repoProfiles).filter(([, pid]) => pid !== id)
      )
      return {
        ...s,
        profiles,
        repoProfiles,
        activeProfileId: s.activeProfileId === id ? profiles[0].id : s.activeProfileId
      }
    })
  },

  setRepoProfile: (path, profileId) =>
    get().update((s) => {
      // One binding per folder: drop every spelling of it (a trailing slash
      // from an older open) before writing the trimmed one.
      const key = trimRepoPath(path)
      const repoProfiles = Object.fromEntries(Object.entries(s.repoProfiles).filter(([p]) => trimRepoPath(p) !== key))
      if (profileId !== null) repoProfiles[key] = profileId
      return { ...s, repoProfiles }
    }),

  setRepoIdentity: (path, identity, active = true) =>
    get().update((s) => {
      const key = trimRepoPath(path)
      const repoIdentities = { ...(s.repoIdentities ?? {}) }
      const name = identity?.name.trim() ?? ''
      const email = identity?.email.trim() ?? ''
      // Kept even when off: switching to the profile's must not lose what was typed.
      if (name || email) repoIdentities[key] = active ? { name, email } : { name, email, off: true }
      else delete repoIdentities[key]
      return { ...s, repoIdentities }
    }),

  setRepoCleanupBase: (path, base) =>
    get().update((s) => {
      const key = trimRepoPath(path)
      const repoCleanupBase = { ...(s.repoCleanupBase ?? {}) }
      const value = base?.trim() ?? ''
      if (value) repoCleanupBase[key] = value
      else delete repoCleanupBase[key]
      return { ...s, repoCleanupBase }
    }),

  setItemCommentTemplate: (path, template) =>
    get().update((s) => {
      const text = template?.trim() ? template : null
      if (path === null) return { ...s, prItemCommentTemplate: text ?? undefined }
      const key = trimRepoPath(path)
      const repoItemCommentTemplates = { ...(s.repoItemCommentTemplates ?? {}) }
      if (text) repoItemCommentTemplates[key] = text
      else delete repoItemCommentTemplates[key]
      return { ...s, repoItemCommentTemplates }
    }),

  updateRepoLayout: (path, mut) =>
    get().update((s) => ({
      ...s,
      repoLayouts: { ...(s.repoLayouts ?? {}), [path]: mut(s.repoLayouts?.[path] ?? {}) }
    })),

  bookmarksFor: (path) => sortBookmarks(get().settings.repoBookmarks?.[canonicalRepoPath(path)] ?? []),

  addBookmark: (path, entry) =>
    withBookmarks(get().update, path, (list) => [
      ...list,
      { id: uid(), createdAt: Date.now(), ...entry }
    ]),

  patchBookmark: (path, id, patch) =>
    withBookmarks(get().update, path, (list) => list.map((b) => (b.id === id ? { ...b, ...patch } : b))),

  deleteBookmark: (path, id) => withBookmarks(get().update, path, (list) => list.filter((b) => b.id !== id)),

  todosFor: (path) => get().settings.repoTodos?.[canonicalRepoPath(path)] ?? [],

  addTodo: (path, title, opts) => {
    if (!title.trim()) return
    withTodos(get().update, path, (list) => [...list, createTodo(title, Date.now(), opts)])
  },

  patchTodo: (path, id, patch) => withTodos(get().update, path, (list) => patchTodo(list, id, patch)),

  toggleTodo: (path, id) => withTodos(get().update, path, (list) => toggleTodo(list, id, Date.now())),

  deleteTodo: (path, id) => withTodos(get().update, path, (list) => removeTodo(list, id)),

  clearDoneTodos: (path) => withTodos(get().update, path, (list) => clearDoneTodos(list)),

  setTodoStatus: (path, id, status) =>
    withTodos(get().update, path, (list) => setTodoStatus(list, id, status, Date.now())),

  moveTodo: (path, id, dir, scope) =>
    withTodoOrder(get().update, path, (list) => moveTodo(list, id, dir, scope)),

  reorderTodos: (path, fromId, toId, scope) =>
    withTodoOrder(get().update, path, (list) => reorderTodos(list, fromId, toId, scope)),

  setTodosManualOrder: (path, on) => {
    const key = canonicalRepoPath(path)
    get().update((s) => {
      const cur = s.repoTodos?.[key] ?? []
      const repoTodos = on && cur.length ? { ...(s.repoTodos ?? {}), [key]: sortTodos(cur) } : s.repoTodos
      return { ...s, repoTodos, todosManualOrder: on }
    })
  },

  openRepoTab: (input) => {
    // Keyed without a trailing slash (shared/repoPathKey.ts): `app/` and `app` are one repository.
    const repo = { ...input, path: trimRepoPath(input.path) }
    // With no caller-supplied worktree hint, resolve the repo's main worktree
    // first, so a linked worktree opened from Recents or a folder joins the
    // group its project lives in — as one just created does — or is offered a
    // group when that setting is on, rather than landing as a stray tab.
    // `resolvedNonWorktrees` remembers the negative — a repo's common dir does
    // not change, so each path costs one rev-parse at most.
    if (
      shouldResolveWorktreeFamily(get().settings.tabs, get().settings.worktreeAutoGroup) &&
      repo.worktreeRoot === undefined &&
      !resolvedNonWorktrees.has(canonicalRepoPath(repo.path))
    ) {
      void gitApi.worktreeRoot(repo.path).then(
        (root) => {
          if (root && canonicalRepoPath(root) !== canonicalRepoPath(repo.path)) {
            get().openWorktreeRepo(repo, root)
          } else {
            resolvedNonWorktrees.add(canonicalRepoPath(repo.path))
            get().openRepoTab(repo)
          }
        },
        // git could not answer (the folder is gone): open the tab anyway, so the
        // missing-folder card can say so — not nothing at all.
        () => {
          resolvedNonWorktrees.add(canonicalRepoPath(repo.path))
          get().openRepoTab(repo)
        }
      )
      return
    }
    leaveDetours()
    get().update((s) => {
      const open = focusOpenRepo(s.tabs, repo.path)
      if (open) return { ...s, ...open }
      const name = repoDisplayName(repo.path, s.repoAliases, repo.name)
      const named = { ...repo, name }
      const tab: TabState = { id: uid(), kind: 'repo', name, repos: [named], activeRepoPath: repo.path }
      const recentRepos = [named, ...s.recentRepos.filter((r) => r.path !== repo.path)].slice(0, 8)
      return { ...s, tabs: [...s.tabs, tab], activeTabId: tab.id, recentRepos }
    })
    // Indexing must never delay opening a tab.
    void reposApi.remember(repo.path)
  },

  openWorktreeRepo: (input, root, groupName) => {
    // Keyed without a trailing slash (shared/repoPathKey.ts): `app/` and `app` are one repository.
    const repo = { ...input, path: trimRepoPath(input.path) }
    const rootPath = trimRepoPath(root)
    const repoRef: RepoRef = { ...repo, worktreeRoot: rootPath }
    const s = get().settings
    const plan = planWorktreeGroup(s.tabs, rootPath)
    const opening = worktreeOpening(plan, s.worktreeAutoGroup)
    if (opening === 'join' && plan) {
      get().addRepoToGroup(plan.tabId, repoRef)
      return
    }
    if (opening === 'tab' || !plan) {
      get().openRepoTab(repoRef)
      return
    }
    // The caller already asked for the group's name (add-worktree dialog) —
    // apply it directly instead of asking again.
    const chosen = groupName?.trim()
    if (chosen) {
      if (plan.kind === 'convert') get().groupRepoTab(plan.tabId, chosen)
      get().addRepoToGroup(plan.tabId, repoRef)
      return
    }
    useUIStore.getState().openModal({
      kind: 'worktree-group',
      repo: repoRef,
      plan,
      onResolve: (choice, name) => {
        if (choice !== 'group') {
          get().openRepoTab(repoRef)
          return
        }
        if (plan.kind === 'convert') get().groupRepoTab(plan.tabId, name.trim() || plan.defaultName)
        get().addRepoToGroup(plan.tabId, repoRef)
      }
    })
  },

  openFromCli: (input) => {
    // Keyed without a trailing slash (shared/repoPathKey.ts): `app/` and `app` are one repository.
    const payload = { ...input, path: trimRepoPath(input.path) }
    leaveDetours()
    return get().update((s) => {
      const path = payload.path
      const displayName =
        payload.name?.trim() || repoDisplayName(path, s.repoAliases) || path.split('/').pop() || path
      const groupName = payload.group?.trim()

      // Already open somewhere (standalone or inside a group) — just focus it,
      // matching by path since a repo can be renamed/moved independently.
      const open = focusOpenRepo(s.tabs, path)
      if (open) return { ...s, ...open }

      const repo: RepoRef = { path, name: displayName }
      const recentRepos = [repo, ...s.recentRepos.filter((r) => r.path !== path)].slice(0, 8)

      if (groupName) {
        // Same-named group already open → drop the repo into it. Otherwise
        // spin up a fresh group tab (a new project name doesn't reuse another
        // path's tab, same as the no-group case below).
        const existingGroup = s.tabs.find(
          (t): t is Extract<TabState, { kind: 'group' }> =>
            t.kind === 'group' && t.name.toLowerCase() === groupName.toLowerCase()
        )
        if (existingGroup) {
          const tabs = s.tabs.map((t) =>
            t.id === existingGroup.id && t.kind === 'group'
              ? { ...t, repos: [...t.repos, repo], activeRepoPath: path }
              : t
          )
          return { ...s, tabs, activeTabId: existingGroup.id, recentRepos }
        }
        const color = pickGroupColor(groupColors(s.tabs))
        const tab: TabState = { id: uid(), kind: 'group', name: groupName, repos: [repo], activeRepoPath: path, color }
        return { ...s, tabs: [tab, ...s.tabs], activeTabId: tab.id, recentRepos }
      }

      // New standalone tab — inserted at the front so the repo the user just
      // asked to open is immediately visible, not buried after existing tabs.
      const tab: TabState = { id: uid(), kind: 'repo', name: displayName, repos: [repo], activeRepoPath: path }
      return { ...s, tabs: [tab, ...s.tabs], activeTabId: tab.id, recentRepos }
    })
    // Indexing must never delay opening a tab.
    void reposApi.remember(payload.path)
  },

  setRepoPage: (tabId, index) =>
    get().update((s) => ({
      ...s,
      tabs: s.tabs.map((t) =>
        t.id === tabId && (t.kind === 'repo' || t.kind === 'group') ? { ...t, activePage: index } : t
      )
    })),

  showRepoView: (path) => {
    const open = focusOpenRepo(get().settings.tabs, path)
    if (!open) return get().openRepoTab({ path, name: path.split(/[\\/]/).filter(Boolean).pop() ?? path })
    leaveDetours()
    get().update((s) => ({
      ...s,
      activeTabId: open.activeTabId,
      tabs: open.tabs.map((t) =>
        t.id === open.activeTabId && (t.kind === 'repo' || t.kind === 'group') ? { ...t, activePage: null } : t
      )
    }))
  },

  closeRepoPage: (tabId, index) =>
    get().update((s) => ({
      ...s,
      tabs: s.tabs.map((t) =>
        t.id === tabId && (t.kind === 'repo' || t.kind === 'group')
          ? { ...t, ...planClose(t.pages ?? [], t.activePage, index) }
          : t
      )
    })),

  openHelpPage: (page) => {
    void shellApi.openExternal(getHelpUrl(get().settings.language ?? 'en', page))
  },

  openPageTab: (page, opts) => {
    if (page.type === 'pr') page = { ...page, remoteUrl: prRemoteIdentity(page.remoteUrl) }
    if (page.type === 'ai-reviews' && page.create?.kind === 'pr')
      page = { ...page, create: { ...page.create, remoteUrl: prRemoteIdentity(page.create.remoteUrl) } }
    leaveDetours()
    // A repo-scoped page rides on its repository's tab rather than taking one of
    // its own. When there is no such tab — the repo lives in a group, or is not
    // open — it falls back to a tab, because opening something must open
    // something.
    const plan = opts?.ownTab ? null : planAttach(get().settings.tabs, get().settings.activeTabId, page)
    if (plan) {
      return get().update((s) => ({
        ...s,
        activeTabId: plan.tabId,
        tabs: s.tabs.map((t) => {
          if (t.id !== plan.tabId || (t.kind !== 'repo' && t.kind !== 'group')) return t
          return {
            ...t,
            pages: plan.pages,
            activePage: plan.index,
            // In a group, the page shows on its repository's chip — so that
            // repository has to be the selected one.
            ...(plan.activeRepoPath ? { activeRepoPath: plan.activeRepoPath } : {})
          }
        })
      }))
    }
    return get().update((s) => {
      // One tab per page identity — focus it if already open. Changelog is a
      // singleton; releases are keyed by release id so each opens its own tab.
      const existing = s.tabs.find(
        (t) =>
          t.kind === 'page' &&
          t.page.type === page.type &&
          (page.type !== 'release' || (t.page.type === 'release' && t.page.release.id === page.release.id)) &&
          (page.type !== 'issue' || (t.page.type === 'issue' && t.page.issue.number === page.issue.number)) &&
          // A PR is one tab per remote + number: two repos can both have a #12.
          (page.type !== 'pr' ||
            (t.page.type === 'pr' && t.page.number === page.number && t.page.remoteUrl === page.remoteUrl)) &&
          (page.type !== 'milestone' ||
            (t.page.type === 'milestone' && t.page.milestone.number === page.milestone.number)) &&
          // A wiki belongs to one repo, so each repo gets its own tab.
          (page.type !== 'wiki' || (t.page.type === 'wiki' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'ci-runs' || (t.page.type === 'ci-runs' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'time-machine' || (t.page.type === 'time-machine' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'pull-requests' ||
            (t.page.type === 'pull-requests' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'range-diff' || (t.page.type === 'range-diff' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'compare' || (t.page.type === 'compare' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'local-ci' || (t.page.type === 'local-ci' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'pr-preview' || (t.page.type === 'pr-preview' && t.page.repoPath === page.repoPath)) &&
          // The repository tools that used to be dialogs: one page each per repository.
          (!isToolPage(page) || (isToolPage(t.page) && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'branch-cleanup' ||
            (t.page.type === 'branch-cleanup' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'ai-reviews' || (t.page.type === 'ai-reviews' && t.page.repoPath === page.repoPath)) &&
          (page.type !== 'conflict-radar' ||
            (t.page.type === 'conflict-radar' && t.page.repoPath === page.repoPath)) &&
          // DevTools belongs to one launch session, not to the repo: two apps
          // running at once are two DevTools.
          (page.type !== 'devtools' || (t.page.type === 'devtools' && t.page.launchId === page.launchId))
      )
      // The PR list also takes the new page: it remembers where it was opened
      // from, for its "back to Mission control".
      // CI runs takes the new page too when it names a run, a job or a step to show. So does
      // "What changed since" (the branch and the Before) and the radar (the pair to open).
      // Local CI too, when it names a commit to test, and "Preview locally" when it names what to preview.
      if (
        existing &&
        (page.type === 'pull-requests' ||
          (page.type === 'ci-runs' && !!page.runId) ||
          page.type === 'range-diff' ||
          page.type === 'compare' ||
          page.type === 'local-ci' ||
          page.type === 'pr-preview' ||
          (page.type === 'settings' && !!page.page) ||
          (page.type === 'time-machine' && !!page.view) ||
          (isToolPage(page) && hasToolTarget(page)) ||
          // A review to open, one to publish, or a new one to set up.
          page.type === 'ai-reviews' ||
          page.type === 'conflict-radar')
      ) {
        return { ...s, activeTabId: existing.id, tabs: s.tabs.map((t) => (t.id === existing.id ? { ...t, page } : t)) }
      }
      if (existing) return { ...s, activeTabId: existing.id }
      // No name is stored: page tabs label themselves at render time, in the
      // language the user is reading right now (see `pageTabLabel`).
      const tab: TabState = { id: uid(), kind: 'page', name: '', page }
      return { ...s, tabs: [...s.tabs, tab], activeTabId: tab.id }
    })
  },

  replaceOpenPage: (from, to) =>
    get().update((s) => ({
      ...s,
      tabs: s.tabs.map((t) => {
        if (t.kind === 'page') return samePage(t.page, from) ? { ...t, page: to } : t
        const plan = planReplace(t.pages ?? [], t.activePage, from, to)
        return plan ? { ...t, ...plan } : t
      })
    })),

  navigatePageTab: (tabId, page) =>
    get().update((s) => ({
      ...s,
      tabs: s.tabs.map((t) =>
        t.id === tabId && t.kind === 'page' ? { ...t, page } : t
      )
    })),

  createGroupTab: (name, color) => {
    leaveDetours()
    return get().update((s) => {
      color ??= pickGroupColor(groupColors(s.tabs))
      const tab: TabState = { id: uid(), kind: 'group', name, repos: [], activeRepoPath: null, color }
      return { ...s, tabs: [...s.tabs, tab], activeTabId: tab.id }
    })
  },

  addRepoToGroup: (tabId, input) => {
    // Keyed without a trailing slash (shared/repoPathKey.ts): `app/` and `app` are one repository.
    const repo = { ...input, path: trimRepoPath(input.path) }
    get().update((s) => {
      // Already open in another tab or group: don't list it twice, show it.
      // Canonical paths, so `C:/x` from git and `C:\x` from a dialog are one.
      const key = canonicalRepoPath(repo.path)
      const has = (t: TabState): boolean => t.kind !== 'page' && t.repos.some((r) => canonicalRepoPath(r.path) === key)
      const elsewhere = s.tabs.find((t) => t.id !== tabId && has(t))
      if (elsewhere) return { ...s, ...focusOpenRepo(s.tabs, repo.path) }
      const here = s.tabs.find((t) => t.id === tabId)
      if (here && has(here)) return { ...s, ...focusOpenRepo(s.tabs, repo.path) }
      const named = { ...repo, name: repoDisplayName(repo.path, s.repoAliases, repo.name) }
      return {
        ...s,
        recentRepos: [named, ...s.recentRepos.filter((r) => r.path !== repo.path)].slice(0, 8),
        tabs: s.tabs.map((t) =>
          t.id === tabId && t.kind !== 'page' && !t.repos.some((r) => r.path === repo.path)
            ? { ...t, repos: [...t.repos, named], activeRepoPath: t.activeRepoPath ?? named.path }
            : t
        )
      }
    })
    void reposApi.remember(repo.path)
  },

  removeRepoFromGroup: (tabId, path) =>
    get().update((s) => {
      const mapped = s.tabs.map((t) => {
        if (t.id !== tabId || t.kind === 'page') return t
        const repos = t.repos.filter((r) => r.path !== path)
        const activeRepoPath = t.activeRepoPath === path ? (repos[0]?.path ?? null) : t.activeRepoPath
        if (t.kind !== 'group') return { ...t, repos, activeRepoPath }
        return { ...t, repos, activeRepoPath, folders: detachPath(t.folders ?? [], path) }
      })
      const found = mapped.find((t) => t.id === tabId)
      const isEmpty = found != null && found.kind !== 'page' && found.repos.length === 0
      if (!isEmpty) return { ...s, tabs: mapped }
      const idx = mapped.findIndex((t) => t.id === tabId)
      const tabs = mapped.filter((t) => t.id !== tabId)
      const activeTabId =
        s.activeTabId === tabId ? (tabs[Math.min(idx, tabs.length - 1)]?.id ?? null) : s.activeTabId
      return { ...s, tabs, activeTabId }
    }),

  renameRepoInGroup: (_tabId, path, newName) =>
    get().update((s) => applyRepoAlias(s, path, newName)),

  setRepoAlias: (path, alias) => get().update((s) => applyRepoAlias(s, path, alias)),

  toggleFavouriteRepo: (path) =>
    get().update((s) => {
      const current = s.favouriteRepos ?? []
      const next = current.includes(path) ? current.filter((p) => p !== path) : [...current, path]
      return { ...s, favouriteRepos: next }
    }),

  setRepoSectionColor: (key, color) =>
    get().update((s) => {
      const next = { ...(s.repoSectionColors ?? {}) }
      if (color) next[key] = color
      else delete next[key]
      return { ...s, repoSectionColors: next }
    }),

  repathRepo: (oldPath, newPath) =>
    get().update((s) => ({
      ...s,
      tabs: repathRepoTabs(s.tabs, oldPath, newPath),
      workspaces: s.workspaces.map((w) => ({ ...w, tabs: repathRepoTabs(w.tabs, oldPath, newPath) })),
      ...repathRepoSettings(
        {
          repoAliases: s.repoAliases,
          repoProfiles: s.repoProfiles,
          favouriteRepos: s.favouriteRepos ?? [],
          repoImages: s.repoImages
        },
        oldPath,
        newPath
      )
    })),

  reorderReposInGroup: (tabId, fromPath, toPath) =>
    get().update((s) => ({
      ...s,
      tabs: s.tabs.map((t) => {
        if (t.id !== tabId || t.kind === 'page') return t
        const repos = [...t.repos]
        const fromIdx = repos.findIndex((r) => r.path === fromPath)
        if (fromIdx < 0) return t
        const [item] = repos.splice(fromIdx, 1)
        if (toPath === null) {
          repos.push(item)
        } else {
          const toIdx = repos.findIndex((r) => r.path === toPath)
          if (toIdx < 0) { repos.push(item) } else { repos.splice(toIdx, 0, item) }
        }
        return { ...t, repos }
      })
    })),

  setGroupActiveRepo: (tabId, path) =>
    get().update((s) => ({
      ...s,
      tabs: s.tabs.map((t) => (t.id === tabId && t.kind !== 'page' ? { ...t, activeRepoPath: path } : t))
    })),

  closeTab: (tabId, opts) =>
    get().update((s) => {
      const idx = s.tabs.findIndex((t) => t.id === tabId)
      const closed = s.tabs[idx]
      if (closed && opts?.reopenable !== false) closedTabStack.push({ tab: closed, idx }) // for ⌘⇧T
      if (closedTabStack.length > 10) closedTabStack.shift()
      const tabs = s.tabs.filter((t) => t.id !== tabId)
      const activeTabId =
        s.activeTabId === tabId ? (tabs[Math.min(idx, tabs.length - 1)]?.id ?? null) : s.activeTabId
      return { ...s, tabs, activeTabId }
    }),

  closeAllRepoTabs: () =>
    get().update((s) => {
      const keep = s.tabs.filter((tab) => tab.kind === 'page')
      if (keep.length === s.tabs.length) return s
      // Pushed right to left so popping with ⌘⇧T brings them back in the order
      // they sat in the strip. Same ten-deep stack a single close uses.
      for (let i = s.tabs.length - 1; i >= 0; i--) {
        const tab = s.tabs[i]
        if (tab.kind !== 'page') closedTabStack.push({ tab, idx: i })
      }
      while (closedTabStack.length > 10) closedTabStack.shift()
      const stillOpen = keep.some((tab) => tab.id === s.activeTabId)
      return { ...s, tabs: keep, activeTabId: stillOpen ? s.activeTabId : (keep[0]?.id ?? null) }
    }),

  closeOtherTabs: (keepTabId) =>
    get().update((s) => {
      if (!s.tabs.some((tab) => tab.id === keepTabId) || s.tabs.length < 2) return s
      // Right to left, as Close all does, so ⌘⇧T restores strip order. The stack
      // stretches to hold the whole batch, so none of it falls off the bottom.
      let closed = 0
      for (let i = s.tabs.length - 1; i >= 0; i--) {
        const tab = s.tabs[i]
        if (tab.id === keepTabId) continue
        closedTabStack.push({ tab, idx: i })
        closed++
      }
      while (closedTabStack.length > Math.max(10, closed)) closedTabStack.shift()
      return { ...s, tabs: s.tabs.filter((tab) => tab.id === keepTabId), activeTabId: keepTabId }
    }),

  reopenClosedTab: () => {
    const last = closedTabStack.pop()
    if (!last) return
    get().update((s) => {
      // Skip if a tab with that id somehow already exists.
      if (s.tabs.some((t) => t.id === last.tab.id)) return { ...s, activeTabId: last.tab.id }
      const tabs = [...s.tabs]
      tabs.splice(Math.min(last.idx, tabs.length), 0, last.tab)
      return { ...s, tabs, activeTabId: last.tab.id }
    })
  },

  setActiveTab: (tabId) => {
    leaveDetours()
    get().update((s) => ({ ...s, activeTabId: tabId }))
  },

  renameTab: (tabId, name) =>
    get().update((s) => ({
      ...s,
      // Renaming a page tab pins the name: from then on it is the user's, not a
      // label we derive.
      tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, name, ...(t.kind === 'page' ? { renamed: true } : {}) } : t))
    })),

  setTabColor: (tabId, color) =>
    get().update((s) => ({ ...s, tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, color } : t)) })),

  toggleTabCollapsed: (tabId) =>
    get().update((s) => ({ ...s, tabs: s.tabs.map((t) => (t.id === tabId && t.kind === 'group' ? { ...t, collapsed: !t.collapsed } : t)) })),

  reorderTabs: (fromId, toId, before) =>
    get().update((s) => {
      if (fromId === toId) return s
      const from = s.tabs.find((t) => t.id === fromId)
      if (!from) return s
      const tabs = s.tabs.filter((t) => t.id !== fromId)
      const toIdx = tabs.findIndex((t) => t.id === toId)
      if (toIdx < 0) return s
      tabs.splice(before ? toIdx : toIdx + 1, 0, from)
      return { ...s, tabs }
    }),

  moveTabIntoGroup: (fromTabId, toGroupTabId) =>
    get().update((s) => {
      const from = s.tabs.find((t) => t.id === fromTabId)
      const toGroup = s.tabs.find((t) => t.id === toGroupTabId)
      if (!from || from.kind !== 'repo' || !toGroup || toGroup.kind !== 'group') return s
      const repo = from.repos[0]
      if (!repo) return s
      const alreadyThere = toGroup.repos.some((r) => r.path === repo.path)
      const tabs = s.tabs
        .filter((t) => t.id !== fromTabId)
        .map((t) =>
          t.id === toGroupTabId && t.kind === 'group' && !alreadyThere
            ? { ...t, repos: [...t.repos, repo], activeRepoPath: t.activeRepoPath ?? repo.path }
            : t
        )
      const activeTabId = s.activeTabId === fromTabId ? toGroupTabId : s.activeTabId
      return { ...s, tabs, activeTabId }
    }),

  // Converted where it stands, keeping the tab id and its open pages, so the
  // repo does not jump to the end of the strip or lose its DevTools/wiki.
  groupRepoTab: (tabId, name, color) =>
    get().update((s) => {
      color ??= pickGroupColor(groupColors(s.tabs))
      const tabs = s.tabs.map((t): TabState =>
        t.id === tabId && t.kind === 'repo'
          ? { ...t, kind: 'group', name, color, activeRepoPath: t.repos[0]?.path ?? null }
          : t
      )
      return { ...s, tabs }
    }),

  // Each repository keeps its own open pages, and the one in view stays in view.
  ungroupTab: (tabId) => {
    const group = get().settings.tabs.find((t): t is GroupTab => t.id === tabId && t.kind === 'group')
    if (!group || group.repos.length === 0) return
    const active = group.activePage != null ? group.pages?.[group.activePage] : undefined
    const repoTabs = group.repos.map((repo): RepoTab => {
      const pages = (group.pages ?? []).filter((p) => 'repoPath' in p && p.repoPath === repo.path)
      const showing = active && pages.includes(active) && group.activeRepoPath === repo.path ? pages.indexOf(active) : null
      return { id: uid(), kind: 'repo', name: repo.name, repos: [repo], activeRepoPath: repo.path, pages, activePage: showing }
    })
    const focus = repoTabs.find((t) => t.activeRepoPath === group.activeRepoPath) ?? repoTabs[0]
    get().update((s) => ({
      ...s,
      tabs: s.tabs.flatMap((t) => (t.id === tabId ? repoTabs : [t])),
      activeTabId: s.activeTabId === tabId ? focus.id : s.activeTabId
    }))
  },

  ejectRepoFromGroup: (tabId, repoPath, insertBeforeTabId) =>
    get().update((s) => {
      const group = s.tabs.find((t) => t.id === tabId)
      if (!group || group.kind !== 'group') return s
      const repo = group.repos.find((r) => r.path === repoPath)
      if (!repo) return s
      const repos = group.repos.filter((r) => r.path !== repoPath)
      const activeRepoPath = group.activeRepoPath === repoPath ? (repos[0]?.path ?? null) : group.activeRepoPath
      const updatedGroup =
        repos.length > 0 ? { ...group, repos, activeRepoPath, folders: detachPath(group.folders ?? [], repoPath) } : null
      const newTab: TabState = { id: uid(), kind: 'repo', name: repo.name, repos: [repo], activeRepoPath: repo.path }
      let tabs = s.tabs.map((t) => (t.id === tabId ? updatedGroup : t)).filter(Boolean) as TabState[]
      const insertIdx = insertBeforeTabId ? tabs.findIndex((t) => t.id === insertBeforeTabId) : -1
      if (insertIdx >= 0) tabs.splice(insertIdx, 0, newTab)
      else tabs.push(newTab)
      return { ...s, tabs }
    }),

  moveRepoBetweenGroups: (fromTabId, repoPath, toTabId, insertBeforeRepoPath) =>
    get().update((s) => {
      const fromGroup = s.tabs.find((t) => t.id === fromTabId)
      if (!fromGroup || fromGroup.kind !== 'group') return s
      const repo = fromGroup.repos.find((r) => r.path === repoPath)
      if (!repo) return s
      const fromRepos = fromGroup.repos.filter((r) => r.path !== repoPath)
      const fromActiveRepoPath = fromGroup.activeRepoPath === repoPath ? (fromRepos[0]?.path ?? null) : fromGroup.activeRepoPath
      const tabs = s.tabs
        .map((t) => {
          if (t.id === fromTabId)
            return fromRepos.length > 0
              ? {
                  ...t,
                  repos: fromRepos,
                  activeRepoPath: fromActiveRepoPath,
                  ...(t.kind === 'group' ? { folders: detachPath(t.folders ?? [], repoPath) } : {})
                }
              : null
          if (t.id === toTabId && t.kind === 'group') {
            const toRepos = [...t.repos]
            const insertIdx = insertBeforeRepoPath ? toRepos.findIndex((r) => r.path === insertBeforeRepoPath) : -1
            if (insertIdx >= 0) toRepos.splice(insertIdx, 0, repo)
            else toRepos.push(repo)
            return { ...t, repos: toRepos, activeRepoPath: t.activeRepoPath ?? repo.path }
          }
          return t
        })
        .filter(Boolean) as TabState[]
      return { ...s, tabs }
    }),

  createFolder: (tabId, name, parentFolderId) =>
    get().update((s) =>
      withGroupFolders(s, tabId, (folders) => {
        // Give each folder its own colour up front — inheriting the group's
        // would make every level look the same in the tab strip.
        const used = flattenFolders(folders).length
        const color = GROUP_COLORS[(used + 1) % GROUP_COLORS.length]
        const folder: RepoFolder = { id: uid(), name, color, paths: [], folders: [] }
        return insertFolder(folders, parentFolderId, folder)
      })
    ),

  renameFolder: (tabId, folderId, name) =>
    get().update((s) => withGroupFolders(s, tabId, (f) => updateFolder(f, folderId, (x) => ({ ...x, name })))),

  setFolderColor: (tabId, folderId, color) =>
    get().update((s) => withGroupFolders(s, tabId, (f) => updateFolder(f, folderId, (x) => ({ ...x, color })))),

  removeFolder: (tabId, folderId) =>
    get().update((s) => withGroupFolders(s, tabId, (f) => deleteFolder(f, folderId))),

  toggleFolderCollapsed: (tabId, folderId) =>
    get().update((s) =>
      withGroupFolders(s, tabId, (f) => updateFolder(f, folderId, (x) => ({ ...x, collapsed: !x.collapsed })))
    ),

  moveRepoToFolder: (tabId, repoPath, folderId, beforePath = null) =>
    get().update((s) => withGroupFolders(s, tabId, (f) => movePathToFolder(f, repoPath, folderId, beforePath))),

  moveFolderToFolder: (tabId, folderId, parentFolderId, beforeFolderId = null) =>
    get().update((s) => withGroupFolders(s, tabId, (f) => moveFolder(f, folderId, parentFolderId, beforeFolderId))),

  createWorkspace: (name) =>
    get().update((s) => {
      // Outgoing workspace is already mirrored (syncActiveWorkspace runs on
      // every update), so we only need to add the new one and clear the live
      // tab strip for a clean slate.
      const ws: Workspace = { id: uid(), name, tabs: [], activeTabId: null }
      return { ...s, workspaces: [...s.workspaces, ws], activeWorkspaceId: ws.id, tabs: [], activeTabId: null }
    }),

  applyWorkspacePlan: (candidates) => {
    let created = 0
    let merged = 0
    let repos = 0
    // One update for the whole plan, not one per workspace: a plan of a dozen
    // folders would otherwise write the settings file a dozen times.
    get().update((s) => {
      const workspaces = [...s.workspaces]
      for (const candidate of candidates) {
        // Generated tabs are ordinary repo tabs — nothing about a workspace
        // built this way is special once it exists.
        const tabs: TabState[] = candidate.newRepoPaths.map((path) => {
          const name = repoDisplayName(path, s.repoAliases)
          return { id: uid(), kind: 'repo', name, repos: [{ path, name }], activeRepoPath: path }
        })
        if (tabs.length === 0) continue
        repos += tabs.length
        const idx = workspaces.findIndex((w) => w.id === candidate.existingWorkspaceId)
        if (idx >= 0) {
          const existing = workspaces[idx]
          // Order, name, colour and the active tab are the user's; only append.
          workspaces[idx] = { ...existing, tabs: [...existing.tabs, ...tabs] }
          merged += 1
        } else {
          workspaces.push({
            id: uid(),
            name: candidate.name,
            tabs,
            activeTabId: tabs[0].id,
            sourcePath: candidate.path
          })
          created += 1
        }
      }
      // `activeWorkspaceId`, `tabs` and `activeTabId` are deliberately absent:
      // building workspaces in the background must not move the user.
      return { ...s, workspaces }
    })
    return { created, merged, repos }
  },

  renameWorkspace: (id, name) =>
    get().update((s) => ({
      ...s,
      workspaces: s.workspaces.map((w) => (w.id === id ? { ...w, name } : w))
    })),

  reorderWorkspaces: (fromId, toId, before) =>
    get().update((s) => {
      if (fromId === toId) return s
      const from = s.workspaces.find((w) => w.id === fromId)
      if (!from) return s
      const workspaces = s.workspaces.filter((w) => w.id !== fromId)
      const toIdx = workspaces.findIndex((w) => w.id === toId)
      if (toIdx < 0) return s
      workspaces.splice(before ? toIdx : toIdx + 1, 0, from)
      return { ...s, workspaces }
    }),

  deleteWorkspace: (id) =>
    get().update((s) => {
      if (s.workspaces.length <= 1) return s
      const idx = s.workspaces.findIndex((w) => w.id === id)
      if (idx < 0) return s
      const workspaces = s.workspaces.filter((w) => w.id !== id)
      if (id !== s.activeWorkspaceId) return { ...s, workspaces }
      const next = workspaces[Math.min(idx, workspaces.length - 1)]
      return { ...s, workspaces, activeWorkspaceId: next.id, tabs: next.tabs, activeTabId: next.activeTabId }
    }),

  switchWorkspace: (id) =>
    get().update((s) => {
      if (id === s.activeWorkspaceId) return s
      const target = s.workspaces.find((w) => w.id === id)
      if (!target) return s
      return { ...s, activeWorkspaceId: id, tabs: target.tabs, activeTabId: target.activeTabId }
    }),

  moveTabToWorkspace: (tabId, workspaceId) =>
    get().update((s) => {
      if (workspaceId === s.activeWorkspaceId) return s
      const target = s.workspaces.find((w) => w.id === workspaceId)
      const tab = s.tabs.find((t) => t.id === tabId)
      if (!target || !tab) return s
      const wasActive = s.activeTabId === tabId
      const srcTabs = s.tabs.filter((t) => t.id !== tabId)
      const targetTabs = [...target.tabs, tab]
      // Mirror BOTH workspaces explicitly. syncActiveWorkspace only mirrors the
      // active workspace, and when we follow the moved tab we flip which one that
      // is — so the outgoing workspace's tab strip must be persisted here.
      const workspaces = s.workspaces.map((w) => {
        if (w.id === s.activeWorkspaceId)
          return { ...w, tabs: srcTabs, activeTabId: wasActive ? (srcTabs[0]?.id ?? null) : s.activeTabId }
        if (w.id === workspaceId)
          return { ...w, tabs: targetTabs, activeTabId: wasActive ? tabId : w.activeTabId }
        return w
      })
      // If the moved tab was selected, follow it into the target workspace and
      // land on it. Otherwise stay put in the current workspace.
      if (wasActive) {
        return { ...s, workspaces, activeWorkspaceId: workspaceId, tabs: targetTabs, activeTabId: tabId }
      }
      return { ...s, workspaces, tabs: srcTabs }
    }),

  activeTab: () => {
    const { settings } = get()
    return settings.tabs.find((t) => t.id === settings.activeTabId) ?? null
  },

  activeRepo: () => {
    const tab = get().activeTab()
    if (!tab || tab.kind === 'page' || !tab.activeRepoPath) return null
    return tab.repos.find((r) => r.path === tab.activeRepoPath) ?? null
  }
}))
