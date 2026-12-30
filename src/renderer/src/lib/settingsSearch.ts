/**
 * Search across every Settings page without opening them one by one.
 *
 * Only the open page is ever rendered, so the text to search cannot be read off
 * the screen: this module holds an index of the settings — the label each one
 * shows, its hint, the page and tab it lives on — and ranks them against what
 * the user typed. Pure: the caller hands in a translator, so the same index
 * answers in every language (and in English too, see `searchSettings`).
 *
 * `test/settingsSearch.test.ts` reads the settings screens' source and fails if
 * a labelled setting is missing here — a setting nobody can find is the bug
 * this exists to fix.
 */
import type { TranslationKey } from '../i18n'

export type SettingsPageId =
  // Profile & accounts
  | 'profile'
  | 'signing'
  | 'integrations'
  // AI
  | 'ai'
  | 'usage'
  | 'ai-models'
  | 'ai-writing'
  | 'ai-review'
  | 'ai-chat'
  // Access & security
  | 'ssh'
  | 'secrets'
  | 'security'
  | 'privacy'
  // Appearance
  | 'themes'
  | 'layout'
  | 'code'
  | 'graph'
  | 'terminal'
  | 'fonts'
  // Git & sync
  | 'git'
  | 'merge'
  | 'review'
  | 'tools'
  // System
  | 'general'
  | 'workspaces'
  | 'shortcuts'
  | 'environment'
  | 'analyzers'
  | 'data'
  | 'about'

/** Each page's name on its tab. Searched too: "terminal" finds the terminal's
 *  settings, but "layout" should find the page itself. */
export const SETTINGS_PAGE_KEYS: Record<SettingsPageId, TranslationKey> = {
  profile: 'settings.pageProfile',
  signing: 'settings.pageSigning',
  integrations: 'settings.pageAccounts',
  ai: 'settings.pageAiProviders',
  usage: 'settings.pageAiUsage',
  'ai-models': 'settings.pageAiModels',
  'ai-writing': 'settings.pageAiWriting',
  'ai-review': 'settings.pageAiReview',
  'ai-chat': 'settings.pageAiChat',
  ssh: 'ssh.title',
  secrets: 'settings.pageSecrets',
  security: 'settings.pageSecurity',
  privacy: 'settings.privacyTitle',
  themes: 'settings.pageTheme',
  layout: 'settings.pageLayout',
  code: 'settings.pageCode',
  graph: 'settings.pageGraph',
  terminal: 'settings.pageTerminal',
  fonts: 'settings.pageFonts',
  git: 'settings.gitSync',
  merge: 'settings.gitMerging',
  review: 'settings.prReview',
  tools: 'settings.pageTools',
  general: 'settings.general',
  workspaces: 'settings.workspaces',
  shortcuts: 'settings.shortcuts',
  environment: 'settings.environment',
  analyzers: 'settings.pageAnalyzers',
  data: 'settings.pageData',
  about: 'settings.about'
}

/** The names pages went by, and the area each sits in now. Searched as well, so
 *  someone who learnt "Integrations" or "Themes" still finds those pages. */
export const SETTINGS_PAGE_OLD_KEYS: Partial<Record<SettingsPageId, readonly TranslationKey[]>> = {
  profile: ['settings.profile'],
  signing: ['settings.profile'],
  integrations: ['settings.integrations'],
  ai: ['settings.ai'],
  usage: ['settings.ai'],
  'ai-models': ['settings.ai'],
  'ai-writing': ['settings.ai'],
  'ai-review': ['settings.ai'],
  'ai-chat': ['settings.ai'],
  ssh: ['settings.security'],
  secrets: ['settings.security'],
  security: ['settings.security'],
  privacy: ['settings.security'],
  themes: ['settings.themes'],
  code: ['settings.themes'],
  terminal: ['settings.themes'],
  fonts: ['settings.themes'],
  graph: ['settings.themes', 'settings.graph'],
  layout: ['settings.layout'],
  git: ['settings.pageGit'],
  merge: ['settings.pageGit'],
  review: ['settings.pageGit'],
  tools: ['settings.pageGit'],
  data: ['settings.data']
}

export interface SettingsEntry {
  page: SettingsPageId
  /** The label the setting shows — also how the panel finds it on the page. */
  key: TranslationKey
  hint?: TranslationKey
  /** Names the setting went by before, searched as labels: someone who learnt
   *  "Custom instructions" still finds "Extra rules for commits". */
  aka?: readonly TranslationKey[]
  /** The page the setting lived on before it moved: its name still finds it. */
  was?: SettingsPageId
}

const e = (page: SettingsPageId, key: TranslationKey, hint?: TranslationKey, was?: SettingsPageId): SettingsEntry =>
  hint || was ? { page, key, ...(hint ? { hint } : {}), ...(was ? { was } : {}) } : { page, key }

/** An entry that was renamed: its old labels stay searchable. */
const renamed = (page: SettingsPageId, key: TranslationKey, hint: TranslationKey | undefined, aka: TranslationKey[]): SettingsEntry => ({
  ...e(page, key, hint),
  aka
})

/** Roughly in menu order, then top to bottom within a page — the order ties keep. */
export const SETTINGS_INDEX: readonly SettingsEntry[] = [
  // Profile & identity — the header card, then the page
  e('profile', 'settings.newProfile'),
  e('profile', 'settings.gitIdentity'),
  e('profile', 'profileAvatar.title'),
  e('signing', 'signing.title', undefined, 'profile'),
  e('signing', 'signing.signAll', 'signing.signAllHint', 'profile'),
  e('profile', 'settings.pageAccounts', 'settings.accountsSummaryHint'),

  // Connected accounts
  e('integrations', 'settings.ghesTitle'),
  e('integrations', 'settings.gitlabServersTitle'),
  e('integrations', 'settings.bbsTitle'),
  e('integrations', 'localCi.title'),
  e('integrations', 'localCi.enable', 'localCi.intro'),

  // AI — everything about an AI lives on the AI page, the general one's or a
  // profile's own; the Profile page only says which one the profile uses
  e('ai', 'aiStart.open', 'aiStart.inviteHint'),
  e('ai', 'settings.aiEnabled', 'settings.aiEnabledHint'),
  e('ai', 'settings.aiAccounts', 'settings.aiAccountsHint'),
  e('ai', 'planLimits.payWith'),
  e('usage', 'aiUsage.title', 'aiUsage.intro'),
  e('usage', 'planLimits.title', 'planLimits.intro'),
  e('usage', 'aiUsage.limit', 'aiUsage.limitHint'),
  e('usage', 'aiUsage.pauseAtLimit', 'aiUsage.pauseAtLimitHint'),
  e('usage', 'aiUsage.byAccount'),
  e('usage', 'aiUsage.byTask'),
  e('ai-models', 'settings.featureModels', 'settings.featureModelsHint'),
  e('ai-writing', 'settings.aiSectionCommits'),
  e('ai-writing', 'settings.commitStyle', 'settings.commitStyleHint'),
  e('ai-writing', 'settings.generateDescription', 'settings.generateDescriptionHint'),
  e('ai-writing', 'settings.coAuthor', 'settings.coAuthorHint'),
  e('ai-writing', 'settings.coAuthorIdentity'),
  renamed('ai-writing', 'settings.commitRules', 'settings.commitRulesHint', ['settings.customInstructions']),
  e('ai-writing', 'settings.commitPreview', 'settings.commitPreviewHint'),
  e('ai-writing', 'settings.aiSectionExplain'),
  e('ai-writing', 'settings.explainStyle', 'settings.explainStyleHint'),
  e('ai-writing', 'settings.hoverExplain', 'settings.hoverExplainHint'),
  e('ai-writing', 'settings.hoverExplainKey', 'settings.hoverExplainKeyHint'),
  e('ai-writing', 'settings.aiSectionBranches'),
  e('ai-writing', 'settings.conflictStyle', 'settings.conflictStyleHint'),
  e('ai-writing', 'settings.branchNamingStyle', 'settings.branchNamingStyleHint'),
  e('ai-review', 'aiReviews.settingsModel', 'aiReviews.settingsModelHint'),
  e('ai-review', 'aiReviews.settingsSteps'),
  e('ai-review', 'aiReviews.settingsFocus'),
  e('ai-review', 'aiReviews.settingsRules', 'aiReviews.settingsRulesHint'),
  e('ai-review', 'aiReviews.settingsFormat', 'aiReviews.settingsFormatHint'),
  e('ai-review', 'aiReviews.useEverywhere', 'aiReviews.useEverywhereHint'),
  e('ai-review', 'aiReviews.useInRepos'),
  e('ai-review', 'aiReviews.settingsLanguage'),
  e('ai-review', 'aiReviews.ownRules', 'aiReviews.ownRulesHint'),
  e('ai-review', 'aiReviews.useOwnRules', 'aiReviews.useOwnRulesHint'),
  e('ai-review', 'aiReviews.settingsSave', 'aiReviews.settingsSaveHint'),
  e('ai-chat', 'settings.repoChat'),
  e('ai-chat', 'settings.repoChatEnable', 'settings.repoChatEnableHint'),
  e('ai-chat', 'settings.repoChatPermissions'),
  e('ai-chat', 'settings.repoChatRead', 'settings.repoChatReadHint'),
  renamed('ai-chat', 'settings.repoChatGitActions', 'settings.repoChatGitActionsHint', ['settings.repoChatActions']),
  // Its old name said the opposite ("read-only"); both still find it.
  renamed('ai-chat', 'settings.repoChatFiles', 'settings.repoChatFilesHint', ['settings.repoChatReadOnly']),
  renamed('ai-chat', 'settings.repoChatRemote', 'settings.repoChatRemoteActionsHint', ['settings.repoChatRemoteActions']),
  renamed('ai-chat', 'settings.repoChatApprovalTitle', 'settings.repoChatApprovalHint', ['chat.approvalTitle']),
  renamed('ai-chat', 'settings.repoChatCommitted', 'settings.repoChatCommittedHint', ['settings.repoChatPrivacy']),
  e('ai', 'settings.aiByProfile', 'settings.aiByProfileHint'),
  e('profile', 'settings.profileAiTitle', 'settings.profileAiGeneral'),
  e('profile', 'settings.useOwnAi', 'settings.profileAiGeneral'),

  // Themes
  e('themes', 'settings.appearance'),
  e('fonts', 'settings.iconColors', 'settings.iconColorsHint', 'themes'),
  e('fonts', 'settings.iconPalette', 'settings.iconPaletteHint', 'themes'),
  e('themes', 'settings.missionReleaseTiers', 'settings.missionReleaseTiersHint'),
  e('themes', 'settings.appTheme'),
  e('themes', 'createPrLayout.title', 'createPrLayout.hint'),
  e('code', 'settings.codeTheme', undefined, 'themes'),
  e('code', 'settings.codeFontSize', undefined, 'themes'),
  e('fonts', 'settings.fonts', 'settings.fontsHint', 'themes'),
  e('fonts', 'settings.uiFont', undefined, 'themes'),
  e('fonts', 'settings.codeFont', undefined, 'themes'),
  e('fonts', 'settings.fontInstalled', undefined, 'themes'),
  e('fonts', 'settings.fontWeight', undefined, 'themes'),
  e('fonts', 'settings.uiSize', undefined, 'themes'),
  e('terminal', 'settings.pageTerminal'),
  e('terminal', 'settings.terminalTheme', undefined, 'themes'),
  e('terminal', 'settings.terminalFontSize', undefined, 'themes'),
  e('terminal', 'settings.terminalFontFamily', 'settings.terminalFontFamilyHint', 'themes'),
  e('terminal', 'settings.terminalPoshTheme', 'settings.terminalPoshThemeHint', 'themes'),

  // Graph — history and rows came from General, the drawing from Themes' Graph tab
  e('graph', 'settings.pageGraph'),
  e('graph', 'settings.graphHistory', 'settings.graphIntro', 'general'),
  e('graph', 'settings.initialCommitCount', 'settings.initialCommitCountHint', 'general'),
  e('graph', 'settings.loadMoreCount', undefined, 'general'),
  e('graph', 'settings.autoLoadOnScroll', 'settings.autoLoadOnScrollHint', 'general'),
  e('graph', 'settings.graphRows', undefined, 'general'),
  e('graph', 'settings.relativeDates', 'settings.relativeDatesHint', 'general'),
  e('graph', 'settings.commitAvatars', 'settings.commitAvatarsHint', 'general'),
  e('graph', 'settings.githubAvatars', 'settings.githubAvatarsHint', 'general'),
  e('graph', 'settings.graphAppearance', undefined, 'themes'),
  e('graph', 'settings.graphPalette', undefined, 'themes'),
  e('graph', 'settings.graphCorners', undefined, 'themes'),
  e('graph', 'settings.graphDensity', undefined, 'themes'),
  e('graph', 'settings.graphNodeStyle', undefined, 'themes'),
  e('graph', 'settings.graphFocus', undefined, 'themes'),
  e('graph', 'settings.graphTopology', undefined, 'themes'),
  e('graph', 'settings.graphLineWidth', undefined, 'themes'),

  // Layout & terminal
  e('layout', 'settings.layout'),
  e('layout', 'settings.uiDensity', 'settings.uiDensityHint'),
  e('layout', 'settings.sidebarSide', 'settings.sidebarSideHint'),
  e('layout', 'settings.sidebarSections', 'settings.sidebarSectionsHint'),
  e('layout', 'settings.rightPanelFullHeight', 'settings.rightPanelFullHeightHint'),
  e('terminal', 'settings.terminalPlacement', 'settings.terminalPlacementHint', 'layout'),
  e('terminal', 'settings.terminalShell', 'settings.terminalShellHint', 'layout'),
  e('terminal', 'settings.openTerminalOnRepoOpen', 'settings.openTerminalOnRepoOpenHint', 'layout'),
  e('layout', 'settings.tabsPosition', 'settings.tabsPositionHint'),
  e('layout', 'settings.hideDetailsWhileEditing', 'settings.hideDetailsWhileEditingHint'),
  e('layout', 'settings.tabSizing', 'settings.tabSizingHint'),
  e('layout', 'settings.groupTabStyle', 'settings.groupTabStyleHint'),
  e('layout', 'settings.groupVisibleRepos', 'settings.groupVisibleReposHint'),
  e('layout', 'settings.worktreeShortLabels', 'settings.worktreeShortLabelsHint'),
  e('layout', 'settings.resetPanelSizes', 'settings.resetPanelSizesHint'),
  e('layout', 'settings.layoutChrome', undefined, 'general'),
  e('layout', 'settings.avatarMotion', 'settings.avatarMotionHint', 'general'),
  e('layout', 'settings.todosHideDone', 'settings.todosHideDoneHint', 'general'),
  e('layout', 'settings.groupBranches', 'settings.groupBranchesHint', 'general'),
  e('code', 'settings.fileViewer', 'settings.fileViewerIntro', 'general'),
  e('code', 'settings.showChangeGutter', 'settings.showChangeGutterHint', 'general'),
  e('code', 'settings.showMinimap', 'settings.showMinimapHint', 'general'),

  // General — only what is about the app as a whole
  e('general', 'settings.general'),
  e('general', 'settings.language'),
  e('general', 'settings.tabRepoLabel'),
  e('general', 'settings.desktopNotifications', 'settings.desktopNotificationsHint'),
  e('general', 'settings.autoOpenChangelog', 'settings.autoOpenChangelogHint'),
  e('general', 'settings.warnOnClose'),

  // Git & sync — all of it came from General
  e('git', 'settings.pageGit', 'settings.gitIntro'),
  e('git', 'settings.gitSync', undefined, 'general'),
  e('git', 'settings.autoFetch', 'settings.autoFetchHint', 'general'),
  e('git', 'settings.missionRefresh', 'settings.missionRefreshHint', 'general'),
  e('merge', 'settings.gitMerging', undefined, 'general'),
  e('merge', 'settings.mergeCommit', 'settings.mergeCommitHint', 'general'),
  e('review', 'settings.prReview', undefined, 'general'),
  e('review', 'settings.prAutoMark', 'settings.prAutoMarkHint', 'general'),
  e('review', 'settings.prAutoMarkSeconds', 'settings.prAutoMarkSecondsHint', 'general'),
  e('review', 'itemComment.settings', 'itemComment.settingsHint', 'general'),
  e('review', 'itemComment.startOn', 'itemComment.startOnHint', 'general'),
  e('review', 'itemComment.useIn', 'itemComment.useInHint', 'general'),
  e('review', 'itemComment.template', 'itemComment.templateHint', 'general'),
  e('merge', 'rerere.title', 'rerere.intro', 'general'),
  e('merge', 'rerere.enable', 'rerere.enableHint', 'general'),
  e('merge', 'rerere.autoUpdate', 'rerere.autoUpdateHint', 'general'),
  e('tools', 'difftool.title', 'difftool.intro', 'general'),
  e('tools', 'difftool.keepBackup', 'difftool.keepBackupHint', 'general'),
  e('tools', 'settings.editor', 'settings.editorHint', 'general'),
  e('tools', 'settings.editorChoice', undefined, 'general'),
  e('tools', 'settings.defaultOpenApp', 'settings.defaultOpenAppHint', 'general'),

  // Security & confirmations
  e('security', 'settings.pageSecurity', 'settings.securityIntro'),
  e('security', 'settings.secAskTitle'),
  e('security', 'settings.confirmForcePush', 'settings.confirmForcePushHint', 'general'),
  e('security', 'settings.largeFileWarn', 'settings.largeFileWarnHint'),
  e('security', 'settings.secAlwaysAsk', 'settings.secAlwaysAskHint'),
  e('privacy', 'settings.privacyTitle', undefined, 'security'),
  e('privacy', 'settings.maskSecrets', 'settings.maskSecretsHint', 'security'),
  e('privacy', 'settings.commentImagesFromOtherSites', 'settings.commentImagesFromOtherSitesHint', 'security'),
  e('secrets', 'settings.vault', undefined, 'security'),
  e('secrets', 'keychain.settingsTitle', undefined, 'security'),
  e('ssh', 'ssh.title', 'ssh.intro', 'security'),
  e('ssh', 'ssh.hosts', 'ssh.hostsHint', 'security'),

  // Code analyzers — from General
  e('analyzers', 'settings.analyzerMode', 'settings.analyzerModeHint', 'general'),
  e('analyzers', 'settings.launchTitle', undefined, 'general'),
  e('analyzers', 'settings.launchEnabled', 'settings.launchEnabledHint', 'general'),

  // Workspaces
  e('workspaces', 'ws.title'),

  // Shortcuts — one editor, no labelled rows of its own
  e('shortcuts', 'settings.shortcuts'),

  // Environment
  e('environment', 'settings.environment'),

  // Data & backup
  e('data', 'settings.pageData'),
  e('data', 'settings.importExport'),
  e('data', 'settings.includeSecrets', 'settings.includeSecretsHint'),
  e('data', 'settings.exportWarnTitle'),
  e('data', 'settings.exportProtect', 'settings.exportProtectHint'),
  // Shown only while protection is on; the toggle above matches "password" too.
  e('data', 'settings.exportPassword'),
  e('data', 'settings.exportPasswordConfirm'),
  e('data', 'repos.scanRoots'),
  e('data', 'settings.dangerZone', 'settings.dangerZoneHint'),
  e('data', 'settings.cachedReposTitle'),

  // About — the version, going back to an earlier one, the settings copies
  e('about', 'settings.about'),
  e('about', 'about.installed', 'about.checkUpdates'),
  e('about', 'rollback.title', 'rollback.intro'),
  e('about', 'backups.title', 'backups.hint')
]

/** Lower-case, accents off, whitespace collapsed — so typing "configuracao"
 *  finds "configuração", and a stray double space changes nothing. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** The texts one key reads as: the reader's language first, then English. */
export type SettingsTextReader = (key: TranslationKey) => readonly string[]

/**
 * The entries matching `query`, best first. Every word typed must appear
 * somewhere in the entry — its label, hint or page name (or the page it lived
 * on before it moved), in the reader's language or in English (`read` returns both), so someone using the app in
 * Portuguese who types "token" or "font" still lands on the right row.
 *
 * Ranking: a label starting with the query, then a label containing it, then
 * a label containing every word, then anything else that matched. Ties keep
 * index order, which is the order the pages show them in.
 */
export function searchSettings(
  query: string,
  read: SettingsTextReader,
  entries: readonly SettingsEntry[] = SETTINGS_INDEX
): SettingsEntry[] {
  const q = normalizeSearchText(query)
  if (!q) return []
  const words = q.split(' ')

  const scored: { entry: SettingsEntry; score: number; at: number }[] = []
  entries.forEach((entry, at) => {
    const labels = [entry.key, ...(entry.aka ?? [])].flatMap(read).map(normalizeSearchText)
    const rest = [
      ...(entry.hint ? read(entry.hint) : []),
      ...pageNames(entry.page).flatMap(read),
      ...(entry.was ? pageNames(entry.was).flatMap(read) : [])
    ].map(normalizeSearchText)
    const haystack = [...labels, ...rest].join(' \u0000 ')
    if (!words.every((w) => haystack.includes(w))) return

    const score = labels.some((l) => l.startsWith(q))
      ? 4
      : labels.some((l) => l.includes(q))
        ? 3
        : labels.some((l) => words.every((w) => l.includes(w)))
          ? 2
          : 1
    scored.push({ entry, score, at })
  })

  return scored.sort((a, b) => b.score - a.score || a.at - b.at).map((s) => s.entry)
}

/** A page's name now and the names it had before. */
function pageNames(page: SettingsPageId): TranslationKey[] {
  return [SETTINGS_PAGE_KEYS[page], ...(SETTINGS_PAGE_OLD_KEYS[page] ?? [])]
}

/** How many matches each page holds — the sidebar dims the pages with none. */
export function countSettingsByPage(matches: readonly SettingsEntry[]): Partial<Record<SettingsPageId, number>> {
  const out: Partial<Record<SettingsPageId, number>> = {}
  for (const m of matches) out[m.page] = (out[m.page] ?? 0) + 1
  return out
}
