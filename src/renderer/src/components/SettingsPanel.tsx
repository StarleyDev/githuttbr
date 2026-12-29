import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { isIntegrationLinked } from '../lib/integrationLinked'
import { createPortal } from 'react-dom'
import {
  Plus,
  Copy,
  Terminal,
  Trash2,
  Pencil,
  LayoutGrid,
  X,
  UserCircle2,
  Unplug,
  Bot,
  BadgeCheck,
  FlaskConical,
  Plug,
  RefreshCw,
  Loader2,
  ChevronDown,
  ChevronRight,
  Palette,
  Type,
  Check,
  Settings2,
  ShieldCheck,
  KeyRound,
  Keyboard as KeyboardIcon,
  ExternalLink,
  Sun,
  Archive,
  ArrowDownToLine,
  ArrowUpFromLine,
  Moon,
  Monitor,
  ListChecks,
  Sparkles,
  Download,
  Upload,
  Database,
  Activity,
  BarChart3,
  GitCommit,
  ScrollText,
  GitBranch,
  Spline,
  PanelBottom,
  RotateCcw,
  AppWindow,
  ArrowDownUp,
  Circle,
  GitCompareArrows,
  Network,
  Repeat2,
  Rows3,
  ScanSearch,
  FolderSearch,
  SquarePen,
  Map as MapIcon,
  Image as ImageIcon,
  Stethoscope,
  Globe,
  Info,
  AlertTriangle,
  GitMerge,
  Lock,
  EyeOff,
  History,
  PanelTop,
  Eye,
  FileCode2,
  GitPullRequest,
  MessageSquare,
  Wrench,
  type LucideIcon
} from 'lucide-react'
import { AUTO_VIEWED_MAX_S, AUTO_VIEWED_MIN_S, getAutoViewedSeconds } from '../lib/prViewed'
import { WINDOWS_TERMINAL_SHELLS } from '../lib/terminalShells'
import { MISSION_REFRESH_MIN_S } from '../lib/missionControl'
import { AzureLogo, BitbucketLogo, ForgejoLogo, GithubLogo, GitlabLogo } from './HostLogos'
import { highlightCode } from '../lib/highlight'
import { reportLoadFailure, unlockSecretsIfAllowed, useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { parseSettingsImport } from '../lib/settingsImport'
import { unlockSettingsImport } from '../lib/settingsPassword'
import type { IconTone } from '../lib/iconTone'
import { Avatar } from './Avatar'
import { PosixShellPicker } from './PosixShellPicker'
import { TokenKeychainNotice } from './TokenKeychainNotice'
import { TokenCheckNotice } from './TokenCheckNotice'
import type { TokenCheckFailure } from '../../../shared/tokenCheck'
import { GithubEnterpriseSettings } from './GithubEnterpriseSettings'
import { BitbucketServerSettings } from './BitbucketServerSettings'
import { NoreplyEmailButtons, ProfileAvatarSettings, useProfileAccounts } from './ProfileAvatarSettings'
import { useUpdatesStore, hasPendingUpdate } from '../stores/updates'
import { gitApi, aiApi, settingsApi, analyticsApi, logApi, shellApi, hostingApi, keychainApi, editorApi, sshApi, diffToolApi, localCiApi } from '../infrastructure/api'
import type { AnalyzerMode } from '../../../shared/types'
import { countDaysPastRetention } from '../../../shared/analyticsDays'
import type { LocalCiStatus } from '../../../shared/localCi'
import type { DetectedEditor, EditorSetting } from '../../../shared/editors'
import type { SshKey, SshStatus, SshTest } from '../../../shared/sshKeys'
import type { DiffToolConfig, DiffToolInfo } from '../../../shared/diffTools'
import type { RerereStatus } from '../../../shared/types'
import { AI_PROVIDERS, emptyAnalytics, defaultGraphStyle, type AIConfig, type AIProvider, type Analytics, type AIUsageStat, type ActivityEvent, type RepoStats, type AppSettings, type Profile, type SigningConfig, type GraphStyle, type GraphPalette, type GraphEdgeStyle, type GraphDensity, type GraphLineWidth, type GraphNodeStyle, type GraphTopology, type GraphFocus, type GraphCommit, type ConnectedAccount, type AccountLink, type RepoHost } from '../../../shared/types'
import { DEFAULT_CUSTOM_ICON_PALETTE, tabActiveRepoPath } from '../../../shared/types'
import type { KeychainConsent, TabRepoLabel } from '../../../shared/types'
import { ZoomControl } from './ZoomControl'
import {
  CODE_FONTS, DEFAULT_FONT_ID, FONT_WEIGHTS, INSTALLED_FONT_ID, SYSTEM_FONT_ID, UI_FONTS,
  getFontStack, getFontsForPlatform, getSelectedFont, type FontOption, type FontWeight
} from '../lib/appFonts'
import { getInstalledFontFamilies } from '../infrastructure/localFonts'
import { InstalledFontField, type InstalledFonts } from './InstalledFontField'
import { allGraphPalettes, findGraphPalette, colorForPalette, edgePath, spurPath, DENSITY_ROW_H, LINE_WIDTH_PX, GRAPH_PALETTES } from '../graph/style'
import { GRAPH_FOCUS_MODES, focusedHashes, type FocusInput } from '../lib/graphFocus'
import { layoutGraph } from '../graph/layout'
import type {
  AppTheme,
  AppThemeColors,
  CodeTheme,
  CodeThemeColors,
  TerminalThemeColors,
  ThemeMode,
  IconColorMode,
  IconPalette
} from '../../../shared/types'
import {
  APP_THEMES,
  CODE_THEMES,
  TERMINAL_THEMES,
  allAppThemes,
  allCodeThemes,
  findAppTheme,
  findCodeTheme,
  findTerminalTheme,
  resolveAppColors,
  resolveCodeColors
} from '../theme/themes'
import { ansiToSpans } from '../lib/ansi'
import { editInstance, tokenInstance, tokenMatchesInstance, forgejoTokenUrl, gitlabTokenUrl, instanceUrlProblem } from '../../../shared/gitlabInstance'
import { GitlabServersSettings } from './GitlabServersSettings'
import { EnvironmentPage } from './EnvironmentSettings'
import { AboutSettingsPage } from './AboutSettingsPage'
import { readableError } from '../lib/gitErrorHint'
import { repoActions, useRepoStore } from '../stores/repo'
import { effectiveProfileId } from '../lib/repoProfile'
import { trimRepoPath } from '../../../shared/repoPathKey'
import { useT, interp, loadLocale, type TranslationKey } from '../i18n'
import { CreatePrLayoutSettings } from './CreatePrLayoutSettings'
import { ItemCommentSettings } from './ItemCommentSettings'
import { SettingsCard, SettingsRow } from './SettingsCard'
import { accountLabel, resolveAI } from '../../../shared/aiAccounts'
import { AIAccountsEditor, AIFeatureModels } from './AIAccounts'
import { AIReviewSettings } from './AIReviewSettings'
import { AIBehaviourSettings } from './AIBehaviourSettings'
import { LanguagePicker } from './LanguagePicker'
import { NumberField } from './NumberField'
import { ReleaseTierSettings } from './ReleaseTierSettings'
import { ScanRootsEditor } from './ScanRootsEditor'
import { ShortcutEditor } from './CheatsheetModal'
import { PRODUCT_NAME } from '../../../shared/brand'
import { SETTINGS_PAGE_KEYS, type SettingsEntry, type SettingsPageId } from '../lib/settingsSearch'
import {
  DEFAULT_SETTINGS_PAGE,
  SETTINGS_AREAS,
  countAccountProblems,
  countAreaMatches,
  getSettingsArea,
  resolveSettingsPage,
  type SettingsArea,
  type SettingsAreaId
} from '../lib/settingsNav'
import { useSettingsRepo } from '../lib/useSettingsRepo'
import { USAGE_GROUP_KEYS, formatTokens, formatUsd, getLifetimeUsageByFeature } from '../lib/aiUsage'
import { AppThemeSwatch, CodePreview, CodeThemeSwatch, TerminalThemeSwatch } from './ThemeSwatches'
import { GraphMiniPreview } from './GraphMiniPreview'
import { AppearancePreview, ThemeHoverContext, type ThemeHover } from './AppearancePreview'
import { PreviewOnRest, usePreviewRest } from './PreviewOnRest'
import { SIDEBAR_SECTIONS, toggleSection } from '../lib/sidebarSections'
import { AIUsagePage } from './AIUsagePage'
import { AIStart } from './AIStart'
import { SshKeysPage } from './SshKeysPage'
import { useAccountChecksStore } from '../stores/accountChecks'
import { ProfileAvatar } from './ProfileAvatar'
import { ProfileAccountsSummary } from './ProfileAccountsSummary'
import {
  SettingsSearchField,
  SettingsSearchResults,
  revealSettingRow,
  useSettingReveal,
  useSettingsSearch
} from './SettingsSearch'
import { IconPaletteEditor } from './IconPaletteEditor'
import { getHiddenThemeCount, getThemesShown } from '../lib/themeGrid'
import { GROUP_VISIBLE_MAX, GROUP_VISIBLE_MIN, getGroupVisibleLimit, type GroupTabStyle, getGroupTabStyle } from '../lib/groupTabs'

// Labels live in SETTINGS_PAGE_KEYS, shared with the search, so a page's name
// on its tab and in the results can never differ; the areas and their order
// live in SETTINGS_AREAS (lib/settingsNav.ts).
// `tone`: the area's colour under Appearance → Icon colours; none stays grey.
const AREAS: Record<SettingsAreaId, { icon: ReactNode; tone?: IconTone; hintKey: TranslationKey; introKey: TranslationKey }> = {
  profile: { icon: <UserCircle2 size={15} />, tone: 'outgoing', hintKey: 'settings.areaProfileHint', introKey: 'settings.areaProfileIntro' },
  ai: { icon: <Bot size={15} />, tone: 'ref', hintKey: 'settings.areaAiHint', introKey: 'settings.areaAiIntro' },
  access: { icon: <ShieldCheck size={15} />, tone: 'guard', hintKey: 'settings.areaAccessHint', introKey: 'settings.areaAccessIntro' },
  appearance: { icon: <Palette size={15} />, tone: 'shelf', hintKey: 'settings.areaAppearanceHint', introKey: 'settings.areaAppearanceIntro' },
  git: { icon: <GitMerge size={15} />, tone: 'incoming', hintKey: 'settings.areaGitHint', introKey: 'settings.gitIntro' },
  system: { icon: <Settings2 size={15} />, hintKey: 'settings.areaSystemHint', introKey: 'settings.areaSystemIntro' }
}

/** Each page's icon on its tab. */
const PAGE_ICONS: Record<SettingsPageId, LucideIcon> = {
  profile: UserCircle2,
  signing: BadgeCheck,
  integrations: Plug,
  ai: Bot,
  usage: BarChart3,
  'ai-models': Rows3,
  'ai-writing': SquarePen,
  'ai-review': ListChecks,
  'ai-chat': MessageSquare,
  ssh: KeyRound,
  secrets: Lock,
  security: ShieldCheck,
  privacy: EyeOff,
  themes: Palette,
  layout: LayoutGrid,
  code: FileCode2,
  graph: Network,
  terminal: Terminal,
  fonts: Type,
  git: RefreshCw,
  merge: GitMerge,
  review: GitPullRequest,
  tools: Wrench,
  general: Settings2,
  workspaces: AppWindow,
  shortcuts: KeyboardIcon,
  environment: Stethoscope,
  analyzers: ScanSearch,
  data: Database,
  about: Info
}

// The pages that edit the profile chosen in the profile bar; every other one
// is the whole app's. Accounts ended up linked into the wrong profile when the
// two looked like one kind of choice, so these always show the profile.
const PROFILE_PAGES: ReadonlySet<SettingsPageId> = new Set(['profile', 'integrations'])

/**
 * Per-repo commit-signing controls (commit.gpgsign / gpg.format / user.signingkey).
 * Signing is a repository setting, not a profile one — it always targets the
 * repository last looked at (`useSettingsRepo`), next to the git identity.
 */
function SigningSection(): React.JSX.Element {
  const repo = useSettingsRepo()
  // Each repository owns its draft and cleanup, even if selection changes
  // while a read or write is still in flight.
  return <SigningControls key={repo?.path ?? ''} repo={repo} />
}

function SigningControls({ repo }: {
  repo: { path: string; name: string } | null
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const [cfg, setCfg] = useState<SigningConfig | null>(null)
  const [busy, setBusy] = useState(false)
  const saved = useRef<SigningConfig | null>(null)
  const draftKey = useRef('')
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    if (!repo) return
    let cancelled = false
    void gitApi.signingConfig(repo.path).then((value) => {
      if (cancelled) return
      saved.current = value
      draftKey.current = value.key
      setCfg(value)
    }).catch((error: unknown) => {
      if (!cancelled) toast('error', error instanceof Error ? error.message : String(error))
    })
    return () => {
      cancelled = true
      mounted.current = false
      const previous = saved.current
      const key = draftKey.current.trim()
      if (previous && key !== previous.key) {
        void repoActions.setSigningConfig(repo.path, repo.name, { key })
      }
    }
    // The keyed parent remounts these controls when the repository changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo?.path])

  const persist = async (patch: Partial<SigningConfig>): Promise<void> => {
    const previous = saved.current
    if (!repo || !previous || busy) return
    // Mark the queued value immediately so closing during a save does not
    // enqueue the same key a second time.
    saved.current = { ...previous, ...patch }
    if (patch.key !== undefined) draftKey.current = patch.key
    setCfg((value) => value && { ...value, ...patch })
    setBusy(true)
    const success = await repoActions.setSigningConfig(repo.path, repo.name, patch)
    if (!success) {
      saved.current = previous
      draftKey.current = previous.key
      if (mounted.current) setCfg(previous)
    }
    if (mounted.current) setBusy(false)
  }

  const persistKey = (): void => {
    const key = draftKey.current.trim()
    if (saved.current && key !== saved.current.key) void persist({ key })
  }

  return (
    <>
      <SettingsCard
        icon={<BadgeCheck size={14} />}
        title={repo ? `${t('signing.title')} · ${repo.name}` : t('signing.title')}
      >
        {!repo ? (
          <p className="settings-hint">{t('signing.openRepo')}</p>
        ) : !cfg ? (
          <p className="settings-hint">
            <Loader2 size={13} className="spin" /> {t('common.loading')}
          </p>
        ) : (
          <>
            <label className="settings-toggle-card">
              <input
                type="checkbox"
                disabled={busy}
                checked={cfg.sign}
                onChange={(e) => void persist({ sign: e.target.checked })}
              />
              <span className="settings-toggle-control" aria-hidden="true">
                <span className="settings-toggle-thumb" />
              </span>
              <span className="settings-toggle-copy">
                <strong>{t('signing.signAll')}</strong>
                <span className="settings-hint">{t('signing.signAllHint')}</span>
              </span>
            </label>
            {/* Always shown: signed tags (Create tag → Sign) use this key and format too,
                whether or not every commit is signed. */}
            <div className="form-row two">
              <label>
                {t('signing.format')}
                <select disabled={busy} value={cfg.format} onChange={(e) => void persist({ format: e.target.value })}>
                  <option value="openpgp">{t('signing.openpgp')}</option>
                  <option value="ssh">SSH</option>
                  <option value="x509">X.509 (S/MIME)</option>
                </select>
              </label>
              <label>
                {t('signing.signingKey')}
                <input
                  disabled={busy}
                  value={cfg.key}
                  placeholder={cfg.format === 'ssh' ? '~/.ssh/id_ed25519.pub' : t('signing.gpgKeyId')}
                  onChange={(e) => {
                    draftKey.current = e.target.value
                    setCfg({ ...cfg, key: e.target.value })
                  }}
                  onBlur={persistKey}
                  onKeyDown={(e) => e.key === 'Enter' && persistKey()}
                />
              </label>
            </div>
          </>
        )}
      </SettingsCard>
    </>
  )
}

/**
 * The identity a repository commits with, read back from git — so the page can
 * say when it is not this profile's, and offer to fix that, instead of a button
 * nobody knows whether to press.
 */
function useRepoIdentity(repoPath: string | undefined): {
  identity: { name: string; email: string } | null
  reread: () => void
} {
  const [identity, setIdentity] = useState<{ name: string; email: string } | null>(null)
  const [nonce, setNonce] = useState(0)
  useEffect(() => {
    let alive = true
    setIdentity(null)
    if (!repoPath) return
    void gitApi
      .getUser(repoPath)
      .then((id) => alive && setIdentity(id))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [repoPath, nonce])
  return { identity, reread: () => setNonce((n) => n + 1) }
}

function ProfilePage({
  profile,
  edit,
  onConfigureAI,
  onOpenAccounts,
  avatarOpen,
  onCloseAvatar
}: {
  profile: Profile
  edit: (p: Partial<Profile>) => void
  onConfigureAI: (scope: AIScope) => void
  onOpenAccounts: (host: RepoHost) => void
  avatarOpen: boolean
  onCloseAvatar: () => void
}): React.JSX.Element {
  const avatarRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (avatarOpen) avatarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [avatarOpen])
  const repo = useSettingsRepo()
  const toast = useUIStore((s) => s.toast)
  const t = useT()
  const accounts = useProfileAccounts(profile)
  // Explicit htmlFor: the noreply trigger sits inside the label and would otherwise be its control.
  const emailId = useId()
  const { identity, reread } = useRepoIdentity(repo?.path)
  // The repository on screen belongs to one profile (bound, else Auto's pick):
  // only that profile's page speaks of it — every other profile has nothing to
  // do with how it signs.
  // Its own subscription: the remotes may load after this page opens, and Auto
  // reads the remote's Azure organization.
  const originUrl = useRepoStore((s) => {
    const r = repo ? s.repos[repo.path] : undefined
    return (r?.remotes.find((x) => x.name === 'origin') ?? r?.remotes[0])?.url ?? null
  })
  const settingsForProfile = useSettingsStore((s) => s.settings)
  const repoProfileId = repo ? effectiveProfileId(settingsForProfile, repo.path, originUrl ?? undefined) : null
  const ownSignature = useSettingsStore((s) => {
    const own = repo ? s.settings.repoIdentities?.[trimRepoPath(repo.path)] : undefined
    return own && !own.off && own.name && own.email ? `${own.name}\n${own.email}` : null
  })
  const isRepoProfile = !!repo && repoProfileId === profile.id
  // Only a complete identity can be applied, and only a different one is worth
  // saying. A repository with a signature of its own is not this profile's to
  // fix: it says so instead (Repository settings → Commit signature).
  const differs =
    isRepoProfile &&
    !ownSignature &&
    !!repo &&
    !!identity &&
    !!profile.gitName &&
    !!profile.gitEmail &&
    (identity.name !== profile.gitName || identity.email !== profile.gitEmail)

  const applyToRepo = async (): Promise<void> => {
    if (!repo) return
    await gitApi.setUser(repo.path, profile.gitName, profile.gitEmail)
    toast('success', interp(t('settings.identityApplied'), { profile: profile.name, repo: repo.name }))
    reread()
  }

  return (
    <>
      {/* The profile's name, picture and in-use state sit in the header card above. */}
      <SettingsCard icon={<UserCircle2 size={14} />} title={t('settings.gitIdentity')}>
        <div className="form-row two">
          <label>
            {t('settings.name')}
            <input value={profile.gitName} onChange={(e) => edit({ gitName: e.target.value })} />
          </label>
          <label htmlFor={emailId}>
            <span className="settings-label-row">
              {t('settings.email')}
              <NoreplyEmailButtons profile={profile} edit={edit} accounts={accounts} />
            </span>
            <input id={emailId} value={profile.gitEmail} onChange={(e) => edit({ gitEmail: e.target.value })} />
          </label>
        </div>
        {differs && identity && repo && (
          <div className="settings-identity-hint" role="status">
            <p className="settings-hint">
              {interpStrong(t('settings.identityDiffers'), {
                repo: repo.name,
                name: identity.name || '—',
                email: identity.email || '—'
              })}
            </p>
            <button className="btn ghost small" onClick={() => void applyToRepo()}>
              {t('settings.applyIdentity')}
            </button>
          </div>
        )}

        {isRepoProfile && ownSignature && repo && (
          <div className="settings-identity-hint" role="status">
            <p className="settings-hint">
              {interpStrong(t('settings.repoOwnSignature'), {
                repo: repo.name,
                name: ownSignature.split('\n')[0],
                email: ownSignature.split('\n')[1]
              })}
            </p>
          </div>
        )}
      </SettingsCard>

      {avatarOpen && (
        <div ref={avatarRef}>
          <SettingsCard
            icon={<ImageIcon size={14} />}
            title={t('profileAvatar.title')}
            aside={
              <button type="button" className="btn ghost small" onClick={onCloseAvatar}>
                {t('common.done')}
              </button>
            }
          >
            <ProfileAvatarSettings profile={profile} edit={edit} accounts={accounts} />
          </SettingsCard>
        </div>
      )}

      <SettingsCard
        icon={<Plug size={14} />}
        title={t('settings.pageAccounts')}
        description={t('settings.accountsSummaryHint')}
      >
        <ProfileAccountsSummary profile={profile} onOpenAccounts={onOpenAccounts} />
      </SettingsCard>

      <ProfileAISection profile={profile} onConfigure={onConfigureAI} />
    </>
  )
}

/** Why a typed Forgejo address was refused — the self-managed GitLab messages are worded for any server. */
const FORGEJO_URL_PROBLEM: Record<NonNullable<ReturnType<typeof instanceUrlProblem>>, TranslationKey> = {
  invalid: 'settings.gitlabServerInvalid',
  http: 'settings.gitlabUrlInvalid',
  credentials: 'settings.gitlabServerInvalidCredentials',
  query: 'settings.gitlabServerInvalidQuery'
}

const INTEGRATIONS = [
  {
    id: 'github',
    label: 'GitHub',
    icon: GithubLogo,
    field: 'githubToken',
    kind: 'pat',
    placeholder: 'ghp_…',
    tokenUrl: `https://github.com/settings/tokens/new?scopes=repo&description=${encodeURIComponent(PRODUCT_NAME)}`
  },
  {
    id: 'azure',
    label: 'Azure DevOps',
    icon: AzureLogo,
    field: 'azureToken',
    kind: 'pat',
    placeholderKey: 'integrations.azurePatPlaceholder',
    tokenUrl:
      'https://learn.microsoft.com/azure/devops/organizations/accounts/use-personal-access-tokens-to-authenticate#create-a-pat'
  },
  {
    id: 'gitlab',
    label: 'GitLab',
    icon: GitlabLogo,
    field: 'gitlabToken',
    kind: 'pat',
    placeholder: 'glpat-…',
    // gitlab.com's; each self-managed server has its own link in its row.
    tokenUrl: gitlabTokenUrl()
  },
  {
    id: 'bitbucket',
    label: 'Bitbucket',
    icon: BitbucketLogo,
    field: 'bitbucketToken',
    kind: 'app',
    placeholder: 'username:app_password',
    tokenUrl: 'https://bitbucket.org/account/settings/app-passwords/'
  },
  {
    id: 'forgejo',
    label: 'Forgejo',
    icon: ForgejoLogo,
    field: 'forgejoToken',
    kind: 'pat',
    placeholder: '',
    // Per instance — see forgejoTokenUrl at the click. Empty until an address is set.
    tokenUrl: ''
  }
] as const

export function IntegrationsPage({
  profile,
  edit,
  onOpenSshKeys,
  initialTab
}: {
  profile: Profile
  edit: (p: Partial<Profile>) => void
  /** Jump to the Security page, where SSH keys live. */
  onOpenSshKeys?: () => void
  /** The host to open on — the Profile page's Connect / Renew names it. */
  initialTab?: RepoHost
}): React.JSX.Element {
  const t = useT()
  const [tab, setTab] = useState<(typeof INTEGRATIONS)[number]['id']>(initialTab ?? 'github')
  const setAccountCheck = useAccountChecksStore((s) => s.setAccountCheck)
  const active = INTEGRATIONS.find((i) => i.id === tab) ?? INTEGRATIONS[0]
  const ActiveIcon = active.icon
  const scoped = active.id === 'gitlab' || active.id === 'forgejo' ? active.id : undefined
  const issuer = scoped ? profile[`${scoped}TokenIssuer`] : undefined
  // GitLab's field is gitlab.com's token; self-managed servers are a list below it.
  const address = scoped === 'forgejo' ? profile.forgejoUrl : undefined
  const token = !scoped || tokenMatchesInstance(scoped, address, issuer) ? profile[active.field] ?? '' : ''
  const azureOrg = profile.azureOrg ?? ''
  const forgejoUrl = profile.forgejoUrl ?? ''
  // The same checks as a self-managed GitLab: a lenient parse would quietly
  // drop a user name or a query the user then never sees refused.
  const forgejoUrlProblem = forgejoUrl.trim() ? instanceUrlProblem(forgejoUrl) : null
  const forgejoUrlInvalid = !!forgejoUrlProblem
  // A scoped token belongs to one server: with no valid address there is nowhere to send it yet.
  const tokenNeedsAddress = !!scoped && !tokenInstance(scoped, address)
  const forgejoUrlId = useId()
  const tokenId = useId()
  // A profile linked through gh or git needs no token: the field waits behind a disclosure.
  const [tokenOpen, setTokenOpen] = useState(false)
  useEffect(() => setTokenOpen(false), [tab])
  // Azure scopes by organization, Forgejo by instance; this tab's GitLab is gitlab.com.
  const whoAmIOrg =
    active.id === 'azure'
      ? azureOrg.trim()
      : active.id === 'forgejo'
        ? forgejoUrl.trim() || undefined
        : undefined
  const azureOrgRequired = t('settings.azureOrgRequired')

  const sshNotice = t('settings.sshFromIntegrations').split('{link}')

  const [account, setAccount] = useState<ConnectedAccount | null>(null)
  const [accountError, setAccountError] = useState<string | null>(null)
  // Why the host gave no account — refused, unreachable or another error — kept
  // apart from accountError, which holds this page's own messages.
  const [checkFailure, setCheckFailure] = useState<TokenCheckFailure | null>(null)
  // Bumped by Retry: re-runs the silent check through the effect, so a tab switch still cancels it.
  const [checkRun, setCheckRun] = useState(0)
  const [loadingAccount, setLoadingAccount] = useState(false)

  // Connected means "an account resolved" for this profile: its token, or its
  // link to a login git or the GitHub CLI holds. Another profile's link, or a
  // login nobody linked, does not count.
  const connected = !!account
  const link = profile.links?.[active.id]
  const linkKey = link ? `${link.source}:${link.login}` : ''
  // Read inside the async check without making it a dependency: `edit` and the
  // profile change identity on every render, and a check that re-ran on each
  // one would call the host API in a loop.
  const latest = useRef({ edit, profile, link, label: active.label, t })
  latest.current = { edit, profile, link, label: active.label, t }

  // Disconnecting lets go of everything this profile holds for the provider —
  // the PAT and the link. Clearing only the one shown let the other take over at
  // once, which reads as "Disconnect did nothing". The login in gh or git's
  // helper stays, for other profiles or for signing in again.
  const askDisconnect = (source: 'token' | 'git' | 'gh', login: string): void => {
    const key: TranslationKey =
      source === 'gh' ? 'settings.disconnectLinkGh' : source === 'git' ? 'settings.disconnectLinkGit' : 'settings.disconnectConfirm'
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: interp(t('settings.disconnectTitle'), { provider: active.label }),
      message: interp(t(key), { provider: active.label, profile: profile.name, login }),
      danger: true,
      confirmLabel: t('settings.disconnect'),
      onConfirm: () => {
        const { edit, profile: current } = latest.current
        const links = { ...current.links }
        delete links[active.id]
        edit({ [active.field]: '', links } as Partial<Profile>)
      }
    })
  }

  // The token last typed, per tab. A check that resolves an account for it, or
  // for a sign-in, says which profile took the account; the silent check on
  // opening the page, which only re-reads a known account, says nothing.
  const tokenEdit = useRef<{ tab: string; token: string } | null>(null)

  const check = useCallback(
    (interactive: boolean): (() => void) => {
      let alive = true
      const announce = interactive || (tokenEdit.current?.tab === active.id && tokenEdit.current.token === token)
      setAccount(null)
      setAccountError(null)
      setCheckFailure(null)
      if (active.id === 'azure' && !whoAmIOrg) {
        setLoadingAccount(false)
        setAccountError(azureOrgRequired)
        return () => {
          alive = false
        }
      }
      setLoadingAccount(true)
      void hostingApi
        // Signing in is always a fresh look for a login: reusing the current link
        // would ask again for an account that may be gone, with no way to pick another.
        .checkToken(active.id, token, whoAmIOrg, interactive, interactive ? undefined : latest.current.link, issuer)
        .then(async (result) => {
          if (!alive) return
          if (!result.ok) {
            // A refused token stays saved: replacing it is the user's call, never the check's.
            setCheckFailure(result.failure)
            setAccountCheck(latest.current.profile.id, active.id, result.failure.kind)
            return
          }
          setAccountCheck(latest.current.profile.id, active.id, null)
          const info = result.account
          const { edit, profile, label, t } = latest.current
          if (info?.link) {
            // A sign-in found a login on this machine. It becomes this profile's
            // only if no other profile already holds that account — linked, or
            // through its own token: each profile is its own account, which is
            // the point of having profiles.
            const found = info.link
            const owner = await hostingApi.accountOwner(active.id, info.login, found, profile.id).catch(() => null)
            if (!alive) return
            if (owner) {
              const key = active.id === 'github' ? 'settings.alreadyLinked' : 'settings.alreadyLinkedOther'
              setAccountError(interp(t(key), { provider: label, login: info.login, profile: owner }))
              return
            }
            edit({ links: { ...profile.links, [active.id]: found } })
          }
          setAccount(info)
          if (info && announce) {
            tokenEdit.current = null
            useUIStore.getState().toast(
              'success',
              interp(t('settings.accountLinkedToProfile'), { login: info.login, profile: profile.name })
            )
          }
        })
        .catch((err: Error) => {
          if (alive) setCheckFailure({ kind: 'error', message: err.message })
        })
        .finally(() => {
          if (alive) setLoadingAccount(false)
        })
      return () => {
        alive = false
      }
    },
    // linkKey, not the link object: a new object with the same account is no reason to re-check.
    [active.id, token, issuer, linkKey, whoAmIOrg, azureOrgRequired, setAccountCheck]
  )

  // Silent on mount — opening Settings must never pop four sign-in windows.
  useEffect(() => check(false), [check, checkRun])

  return (
    <>
      <p className="settings-hint">
        {sshNotice[0]}
        <button className="link-inline" type="button" onClick={onOpenSshKeys}>
          {t('ssh.title')}
        </button>
        {sshNotice[1]}
      </p>

      <div className="remote-tabs remote-tabs-compact">
        {INTEGRATIONS.map((i) => {
          const Icon = i.icon
          // For the tab being viewed the resolved state is known; the others can
          // only report whether a token is configured, without probing them all.
          const isConnected =
            i.id === tab
              ? connected
              : isIntegrationLinked(profile, i.id)
          return (
            <button
              key={i.id}
              className={`remote-tab ${tab === i.id ? 'active' : ''}`}
              onClick={() => setTab(i.id)}
              type="button"
            >
              <span className="tab-icon-wrap">
                <Icon size={20} />
                {isConnected && <span className="conn-dot" />}
              </span>
              <span>{i.label}</span>
            </button>
          )
        })}
      </div>

      <SettingsCard
        icon={<ActiveIcon size={14} />}
        title={interp(t('settings.providerAccountOfProfile'), { provider: active.label, profile: profile.name })}
      >
      {/* The address comes first: the account and token below
          wait for it, and say so — a disabled field with no reason reads as broken. */}
        {active.id === 'forgejo' && (
          <label>
            {t('settings.forgejoUrl')} *
            <input
              id={forgejoUrlId}
              type="text"
              value={forgejoUrl}
              placeholder={t('settings.forgejoUrlPlaceholder')}
              required
              aria-required="true"
              aria-invalid={forgejoUrlInvalid}
              aria-describedby={`${forgejoUrlId}-hint`}
              onChange={(e) => edit(editInstance(profile, 'forgejo', e.target.value))}
            />
            {forgejoUrlProblem ? (
              <span id={`${forgejoUrlId}-hint`} className="connected-account-error" role="alert">
                {t(FORGEJO_URL_PROBLEM[forgejoUrlProblem])}
              </span>
            ) : (
              <span id={`${forgejoUrlId}-hint`} className="settings-hint">
                {t('settings.forgejoUrlHint')}
              </span>
            )}
          </label>
        )}
        {active.id === 'azure' && (
          <label>
            {t('settings.azureOrg')} *
            <input
              type="text"
              value={azureOrg}
              placeholder={t('settings.azureOrgPlaceholder')}
              required
              aria-required="true"
              onChange={(e) => edit({ azureOrg: e.target.value })}
            />
            <span className="settings-hint">{t('settings.azureOrgHint')}</span>
          </label>
        )}

        <div className="connected-account">
          {loadingAccount && <span className="settings-hint">{t('settings.loadingAccount')}</span>}
          {!loadingAccount && accountError && (
            <span className="connected-account-error">{readableError(accountError, t, interp)}</span>
          )}
          {!loadingAccount && checkFailure && (
            <TokenCheckNotice failure={checkFailure} provider={active.label} onRetry={() => setCheckRun((n) => n + 1)} />
          )}
          {/* A link whose account is gone (gh logged out, the helper lost it, an
              imported profile): still shown, with its way out — otherwise the only
              fix would be editing the settings file. */}
          {!loadingAccount && !account && link && (
            <div className="connected-account-source">
              <span className="settings-hint">{interp(t('settings.linkUnresolved'), { login: link.login })}</span>
              <button
                className="btn ghost small danger"
                type="button"
                onClick={() => askDisconnect(link.source, link.login)}
              >
                <Unplug size={13} /> {t('settings.disconnect')}
              </button>
            </div>
          )}
          {!loadingAccount && !account && !(active.id === 'azure' && !whoAmIOrg) && (
            <button className="btn ghost small" type="button" title={t('settings.signInWithGit')} onClick={() => check(true)}>
              {interp(t('settings.linkToProfile'), { profile: profile.name })}
            </button>
          )}
          {!loadingAccount && account && (
            <>
              <div className="connected-account-row">
                {account.avatarUrl ? (
                  <img className="connected-account-avatar" src={account.avatarUrl} alt="" />
                ) : (
                  <span className="connected-account-avatar connected-account-avatar-fallback">
                    <UserCircle2 size={20} />
                  </span>
                )}
                <div className="connected-account-info">
                  <span className="connected-account-name">{account.name || account.login}</span>
                  <span className="connected-account-login">
                    {account.name && account.name !== account.login && `@${account.login} · `}
                    {account.source && t(CONNECTION_SOURCE[account.source].via)}
                  </span>
                </div>
                {account.profileUrl && (
                  <button
                    className="icon-btn"
                    type="button"
                    title={t('settings.viewProfile')}
                    aria-label={t('settings.viewProfile')}
                    onClick={() => void window.api.openExternal(account.profileUrl!)}
                  >
                    <ExternalLink size={14} />
                  </button>
                )}
                {account.source && (
                  <button
                    className="btn ghost small danger"
                    type="button"
                    onClick={() => askDisconnect(account.source ?? 'token', account.login)}
                  >
                    <Unplug size={13} /> {t('settings.disconnect')}
                  </button>
                )}
              </div>
              {!!account.orgs?.length && (
                <details className="connected-account-orgs-details">
                  <summary>
                    <ChevronDown size={13} /> {t('settings.organizations').replace('{count}', String(account.orgs.length))}
                  </summary>
                  <div className="connected-org-circles">
                    {account.orgs.map((o) => (
                      <button
                        key={o.login}
                        type="button"
                        className="connected-org-circle"
                        title={o.login}
                        onClick={() => o.url && void window.api.openExternal(o.url)}
                      >
                        {o.avatarUrl ? (
                          <img src={o.avatarUrl} alt={o.login} />
                        ) : (
                          <span className="connected-org-circle-fallback">{o.login.slice(0, 2).toUpperCase()}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </>
          )}
        </div>

        {!token && link && !tokenOpen ? (
          <button className="link-btn integration-token-reveal" type="button" onClick={() => setTokenOpen(true)}>
            {t(active.kind === 'app' ? 'settings.useAppPasswordInstead' : 'settings.useTokenInstead')} <ChevronRight size={12} />
          </button>
        ) : (
          <label htmlFor={tokenId}>
            <span className="settings-label-row">
              {active.kind === 'app' ? t('settings.appPassword') : t('settings.pat')}
              <button
                className="link-btn integration-create-token"
                type="button"
                disabled={active.id === 'forgejo' && (forgejoUrlInvalid || !forgejoTokenUrl(forgejoUrl))}
                onClick={(e) => {
                  e.preventDefault()
                  const url = active.id === 'forgejo' ? forgejoTokenUrl(forgejoUrl) : active.tokenUrl
                  if (url) void window.api.openExternal(url)
                }}
              >
                {t('settings.createToken')} <ExternalLink size={11} />
              </button>
            </span>
            <input
              id={tokenId}
              autoFocus={tokenOpen}
              type="password"
              value={token}
              placeholder={'placeholderKey' in active ? t(active.placeholderKey) : active.placeholder}
              disabled={tokenNeedsAddress}
              aria-describedby={tokenNeedsAddress ? `${forgejoUrlId}-needs ${forgejoUrlId}-hint` : undefined}
              onChange={(e) => {
                tokenEdit.current = { tab: active.id, token: e.target.value }
                edit({
                  [active.field]: e.target.value,
                  ...(scoped && { [`${scoped}TokenIssuer`]: tokenInstance(scoped, address) })
                } as Partial<Profile>)
              }}
            />
            {tokenNeedsAddress && (
              <span id={`${forgejoUrlId}-needs`} className="settings-hint">
                <button className="link-inline" type="button" onClick={() => document.getElementById(forgejoUrlId)?.focus()}>
                  {t('settings.tokenNeedsAddress')}
                </button>
              </span>
            )}
            <span className="settings-hint">{interp(t('settings.tokenForProfile'), { profile: profile.name })}</span>
            {active.id === 'gitlab' && <span className="settings-hint">{t('settings.gitlabComHint')}</span>}
          </label>
        )}
        <TokenKeychainNotice />
        {/* Forgejo cannot pre-select scopes from a link, and a token's scopes are
            fixed once created — so say which ones before the user makes it. */}
        {active.id === 'forgejo' && <p className="settings-hint">{t('settings.forgejoScopesHint')}</p>}
      </SettingsCard>
      {active.id === 'github' && <GithubEnterpriseSettings profile={profile} edit={edit} />}
      {active.id === 'gitlab' && <GitlabServersSettings profile={profile} edit={edit} />}
      {active.id === 'bitbucket' && <BitbucketServerSettings profile={profile} edit={edit} />}
      <p className="settings-hint">{t('settings.integrationsHint')}</p>

      <LocalCiSection />
    </>
  )
}

const CONNECTION_SOURCE: Record<NonNullable<ConnectedAccount['source']>, { via: TranslationKey }> = {
  token: { via: 'settings.connectedViaToken' },
  git: { via: 'settings.connectedViaGit' },
  gh: { via: 'settings.connectedViaGh' }
}

/** Local CI (act) — an opt-in tool integration, not a host account. */
function LocalCiSection(): React.JSX.Element {
  const t = useT()
  const enabled = useSettingsStore((s) => s.settings.localCiEnabled)
  const update = useSettingsStore((s) => s.update)
  const [status, setStatus] = useState<LocalCiStatus | null>(null)

  useEffect(() => {
    void localCiApi.status().then(setStatus)
  }, [])

  return (
    <>
      <SettingsCard icon={<FlaskConical size={14} />} title={t('localCi.title')}>
        <label className="settings-toggle-card compact">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => update((s) => ({ ...s, localCiEnabled: e.target.checked }))}
          />
          <span className="settings-toggle-control" aria-hidden="true">
            <span className="settings-toggle-thumb" />
          </span>
          <span className="settings-toggle-copy">
            <strong>{t('localCi.enable')}</strong>
            <span className="settings-hint">{t('localCi.intro')}</span>
            {enabled && status && (
              <span className="settings-hint localci-status">
                {/* i18n-ignore tool names and versions, identical in every language */}
                {status.act ? `act ${status.act}` : t('localCi.actMissing')} ·{' '}
                {/* i18n-ignore product name and a check mark */}
                {status.docker ? 'Docker ✓' : t('localCi.dockerMissing')}
              </span>
            )}
          </span>
        </label>
      </SettingsCard>
    </>
  )
}

/** Which AI the AI page edits: the general one, or one profile's own. */
export type AIScope = 'general' | { profileId: string }

/**
 * The one place an AI is set up — providers, models per task, on/off, and how
 * it writes and what the chat may do. The bar on top says whose AI is on
 * screen: the general one every profile follows by default, or a profile's
 * own. Keeping both here means the Profile page never hosts this editor, so
 * switching profiles there cannot jump the page.
 */
function AISettingsPage({
  part,
  scope,
  onScope,
  onOpenProviders
}: {
  part: AIPart
  /** Where AI is switched on, from a page that has nothing to act on while it is off. */
  onOpenProviders: () => void
  scope: AIScope
  onScope: (scope: AIScope) => void
}): React.JSX.Element {
  const t = useT()
  const generalAI = useSettingsStore((s) => s.settings.ai)
  const profiles = useSettingsStore((s) => s.settings.profiles)
  const activeId = useSettingsStore((s) => s.settings.activeProfileId)
  const saveGeneralAI = useSettingsStore((s) => s.saveGeneralAI)
  const saveAIFor = useSettingsStore((s) => s.saveAIFor)
  const setProfileOwnAI = useSettingsStore((s) => s.setProfileOwnAI)
  const unlocked = useSettingsStore((s) => s.unlocked)
  const selectId = useId()
  // Whose AI the step-by-step setup is open for: another scope has its own to start.
  const [startingFor, setStartingFor] = useState<string | null>(null)
  // Removing a profile's own AI deletes its accounts and keys, so it asks first
  // — the same confirmation the Profile page uses — and lands on the general AI.
  const removeOwnAI = (profileId: string, name: string): void =>
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('settings.backToGeneralAiTitle'),
      message: interp(t('settings.backToGeneralAiConfirm'), { profile: name }),
      danger: true,
      confirmLabel: t('settings.removeOwnAi'),
      onConfirm: () => {
        setProfileOwnAI(profileId, false)
        onScope('general')
      }
    })
  // A profile that went back to the general AI has no own AI left to edit.
  const ownProfile =
    scope === 'general' ? undefined : profiles.find((p) => p.id === scope.profileId && p.ownAI === true)
  const owners = profiles.filter((p) => p.ownAI === true)
  const activeOwner = profiles.find((p) => p.id === activeId && p.ownAI === true)
  const scopeKey = ownProfile ? `profile:${ownProfile.id}` : 'general'
  const isStarting = part === 'providers' && startingFor === scopeKey

  return (
    <>
      <div className="settings-ai-scope">
        <div className="settings-profile-card-name">
          <label htmlFor={selectId} className="settings-hint">
            {t('settings.aiEditing')}
          </label>
          <span className="settings-profile-switch">
            <span className="settings-profile-switch-name">
              {ownProfile ? interp(t('settings.aiScopeOwn'), { profile: ownProfile.name }) : t('settings.aiScopeGeneral')}
            </span>
            <ChevronDown size={15} />
            <select
              id={selectId}
              value={ownProfile ? ownProfile.id : ''}
              onChange={(e) => onScope(e.target.value ? { profileId: e.target.value } : 'general')}
            >
              <option value="">{t('settings.aiScopeGeneral')}</option>
              {owners.map((p) => (
                <option key={p.id} value={p.id}>
                  {interp(t('settings.aiScopeOwn'), { profile: p.name })}
                </option>
              ))}
            </select>
          </span>
        </div>
        <span className="settings-hint">
          {ownProfile
            ? interp(t('settings.aiScopeOwnHint'), { profile: ownProfile.name })
            : t('settings.aiScopeGeneralHint')}
        </span>
        {ownProfile && (
          <button className="btn danger small" onClick={() => removeOwnAI(ownProfile.id, ownProfile.name)}>
            {t('settings.removeOwnAi')}
          </button>
        )}
      </div>

      {!ownProfile && activeOwner && (
        // Editing the general AI while the profile in use has its own: what is
        // changed here does not reach it, which looked like a broken default.
        <div className="settings-ai-active-own" role="status">
          <span>{interp(t('settings.aiActiveUsesOwn'), { profile: activeOwner.name })}</span>
          <button className="btn small" onClick={() => onScope({ profileId: activeOwner.id })}>
            {t('settings.aiEditOwn')}
          </button>
          <button className="btn danger small" onClick={() => removeOwnAI(activeOwner.id, activeOwner.name)}>
            {t('settings.removeOwnAi')}
          </button>
        </div>
      )}

      {part === 'providers' && !isStarting && (
        <div className="ai-start-invite" data-setting="aiStart.open">
          <span className="settings-hint">{t('aiStart.inviteHint')}</span>
          <button type="button" className="btn ghost small ai-start-open" onClick={() => setStartingFor(scopeKey)}>
            <Sparkles size={13} /> {t('aiStart.open')}
          </button>
        </div>
      )}

      {isStarting ? (
        <AIStart
          key={scopeKey}
          ai={ownProfile ? ownProfile.ai : generalAI}
          onChange={(next) => (ownProfile ? saveAIFor(ownProfile.id, next) : saveGeneralAI(next))}
          onClose={() => setStartingFor(null)}
        />
      ) : ownProfile ? (
        <AIPage key={ownProfile.id} part={part} onOpenProviders={onOpenProviders} scope={`profile:${ownProfile.id}`} ai={ownProfile.ai} onChange={(next) => saveAIFor(ownProfile.id, next)} />
      ) : (
        <AIPage key="general" part={part} onOpenProviders={onOpenProviders} scope="general" ai={generalAI} onChange={saveGeneralAI} />
      )}

      {part === 'providers' && !ownProfile && !isStarting && (
        <>
          <SettingsCard icon={<UserCircle2 size={14} />} title={t('settings.aiByProfile')}>
            <ul className="settings-ai-profiles">
              {profiles.map((p) => (
                <li key={p.id}>
                  <UserCircle2 size={14} />
                  <span className="settings-ai-profile-name">
                    {p.id === activeId ? interp(t('settings.profileOptionInUse'), { name: p.name }) : p.name}
                  </span>
                  <span className={`settings-ai-profile-mode ${p.ownAI ? 'own' : ''}`}>
                    {p.ownAI ? t('settings.aiOwnShort') : t('settings.aiUsesGeneral')}
                  </span>
                  {p.ownAI ? (
                    <>
                      <button className="btn ghost tiny" onClick={() => onScope({ profileId: p.id })}>
                        {t('settings.aiEditOwn')}
                      </button>
                      <button className="btn ghost tiny danger" onClick={() => removeOwnAI(p.id, p.name)}>
                        {t('settings.removeOwnAi')}
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn ghost tiny"
                      disabled={!unlocked}
                      title={unlocked ? undefined : t('settings.useOwnAiLocked')}
                      onClick={() => {
                        setProfileOwnAI(p.id, true)
                        onScope({ profileId: p.id })
                      }}
                    >
                      {t('settings.useOwnAi')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <span className="settings-hint">{t('settings.aiByProfileHint')}</span>
          </SettingsCard>
        </>
      )}
    </>
  )
}

/**
 * A profile's AI, as one line: general or its own, what answers, and a way to
 * set it up on the AI page — where everything about it, how it writes
 * included, is edited. Leaving its own AI drops that profile's whole AI
 * config, accounts and keys too, so it asks first.
 */
function ProfileAISection({
  profile,
  onConfigure
}: {
  profile: Profile
  onConfigure: (scope: AIScope) => void
}): React.JSX.Element {
  const t = useT()
  const ai = useSettingsStore((s) => s.aiOfProfile(profile.id))
  const setProfileOwnAI = useSettingsStore((s) => s.setProfileOwnAI)
  // Its own AI starts as a copy of the general one, keys included — which only
  // exist once the keychain is unlocked; before that the copy would have none.
  const unlocked = useSettingsStore((s) => s.unlocked)
  const own = profile.ownAI === true
  const resolved = resolveAI(ai)
  const account = (ai.accounts ?? []).find((a) => a.id === resolved.accountId)

  const backToGeneral = (): void =>
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('settings.backToGeneralAiTitle'),
      message: interp(t('settings.backToGeneralAiConfirm'), { profile: profile.name }),
      danger: true,
      confirmLabel: t('settings.backToGeneralAi'),
      onConfirm: () => setProfileOwnAI(profile.id, false)
    })

  return (
    <>
      <SettingsCard icon={<Bot size={14} />} title={t('settings.profileAiTitle')}>
        <div className="settings-ai-mode" data-setting="settings.useOwnAi">
          <div className="theme-mode-switch" role="group" aria-label={t('settings.profileAiTitle')}>
            <button
              type="button"
              className={`theme-mode-btn ${own ? '' : 'active'}`}
              aria-pressed={!own}
              onClick={() => own && backToGeneral()}
            >
              {t('settings.aiSourceGeneral')}
            </button>
            <button
              type="button"
              className={`theme-mode-btn ${own ? 'active' : ''}`}
              aria-pressed={own}
              disabled={!own && !unlocked}
              title={!own && !unlocked ? t('settings.useOwnAiLocked') : t('settings.useOwnAi')}
              onClick={() => !own && setProfileOwnAI(profile.id, true)}
            >
              {t('settings.aiSourceOwn')}
            </button>
          </div>
          {/* i18n-ignore account name and model id, user data */}
          <span className="settings-ai-summary">{ai.enabled === false ? t('settings.aiOff') : `${account ? accountLabel(account) : resolved.provider} · ${resolved.model}`}</span>
          <button
            className="btn ghost small"
            onClick={() => onConfigure(own ? { profileId: profile.id } : 'general')}
          >
            {t(own ? 'settings.configureOwnAi' : 'settings.configureGeneralAi')}
          </button>
        </div>
        <span className="settings-hint">
          {own ? interp(t('settings.profileAiOwn'), { profile: profile.name }) : t('settings.profileAiGeneral')}
        </span>
      </SettingsCard>
    </>
  )
}

/** The part of an AI config one page edits. */
type AIPart = 'providers' | 'models' | 'writing' | 'review' | 'chat'

/**
 * One part of one AI config — the general AI's or a profile's own, never a mix,
 * since a profile reads all of it from one place (`effectiveAI`): a profile on
 * the general AI writes like every other one on it.
 */
function AIPage({
  part,
  ai,
  onChange,
  scope,
  onOpenProviders
}: {
  part: AIPart
  ai: AIConfig
  onChange: (next: AIConfig) => void
  /** Which config this is, so an unsaved provider draft returns to it. */
  scope: string
  onOpenProviders: () => void
}): React.JSX.Element {
  const t = useT()
  const off = ai.enabled === false

  return (
    <>
      {part === 'providers' ? (
        <SettingsCard>
          <label className="settings-toggle-card">
            <input type="checkbox" checked={!off} onChange={(e) => onChange({ ...ai, enabled: e.target.checked })} />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.aiEnabled')}</strong>
              <span className="settings-hint">{t('settings.aiEnabledHint')}</span>
            </span>
          </label>
        </SettingsCard>
      ) : (
        off && (
          <div className="settings-ai-active-own" role="status">
            <span>{t('settings.aiOffHere')}</span>
            <button className="btn small" onClick={onOpenProviders}>
              {t('settings.aiOpenProviders')}
            </button>
          </div>
        )
      )}

      {/* `inert`, not only faded: the keyboard must not reach what the pointer cannot. */}
      <div inert={off} style={off ? { opacity: 0.4 } : undefined}>
        {part === 'providers' && <AIAccountsEditor ai={ai} onChange={onChange} scope={scope} />}
        {part === 'models' && <AIFeatureModels ai={ai} onChange={onChange} />}
        {part === 'review' && <AIReviewSettings ai={ai} onChange={onChange} />}
        {(part === 'writing' || part === 'chat') && (
          <AIBehaviourSettings part={part} ai={ai} onChange={onChange} scope={scope} />
        )}
      </div>
    </>
  )
}

// What each colour paints, under its name — the slots are roles, not places.
const APP_COLOR_FIELDS: { key: keyof AppThemeColors; labelKey: TranslationKey; hintKey: TranslationKey }[] = [
  { key: 'bg0', labelKey: 'themeColor.bg0', hintKey: 'themeColor.bg0Hint' },
  { key: 'bg1', labelKey: 'themeColor.bg1', hintKey: 'themeColor.bg1Hint' },
  { key: 'bg2', labelKey: 'themeColor.bg2', hintKey: 'themeColor.bg2Hint' },
  { key: 'bg3', labelKey: 'themeColor.bg3', hintKey: 'themeColor.bg3Hint' },
  { key: 'bg4', labelKey: 'themeColor.bg4', hintKey: 'themeColor.bg4Hint' },
  { key: 'border', labelKey: 'themeColor.border', hintKey: 'themeColor.borderHint' },
  { key: 'borderSoft', labelKey: 'themeColor.borderSoft', hintKey: 'themeColor.borderSoftHint' },
  { key: 'text0', labelKey: 'themeColor.text0', hintKey: 'themeColor.text0Hint' },
  { key: 'text1', labelKey: 'themeColor.text1', hintKey: 'themeColor.text1Hint' },
  { key: 'text2', labelKey: 'themeColor.text2', hintKey: 'themeColor.text2Hint' },
  { key: 'accent', labelKey: 'themeColor.accent', hintKey: 'themeColor.accentHint' },
  { key: 'green', labelKey: 'themeColor.green', hintKey: 'themeColor.greenHint' },
  { key: 'red', labelKey: 'themeColor.red', hintKey: 'themeColor.redHint' },
  { key: 'yellow', labelKey: 'themeColor.yellow', hintKey: 'themeColor.yellowHint' },
  { key: 'purple', labelKey: 'themeColor.purple', hintKey: 'themeColor.purpleHint' }
]

const CODE_COLOR_FIELDS: { key: keyof CodeThemeColors; labelKey: TranslationKey; hintKey: TranslationKey }[] = [
  { key: 'text', labelKey: 'codeColor.text', hintKey: 'codeColor.textHint' },
  { key: 'comment', labelKey: 'codeColor.comment', hintKey: 'codeColor.commentHint' },
  { key: 'keyword', labelKey: 'codeColor.keyword', hintKey: 'codeColor.keywordHint' },
  { key: 'string', labelKey: 'codeColor.string', hintKey: 'codeColor.stringHint' },
  { key: 'number', labelKey: 'codeColor.number', hintKey: 'codeColor.numberHint' },
  { key: 'function', labelKey: 'codeColor.function', hintKey: 'codeColor.functionHint' },
  { key: 'title', labelKey: 'codeColor.title', hintKey: 'codeColor.titleHint' },
  { key: 'variable', labelKey: 'codeColor.variable', hintKey: 'codeColor.variableHint' },
  { key: 'type', labelKey: 'codeColor.type', hintKey: 'codeColor.typeHint' },
  { key: 'builtin', labelKey: 'codeColor.builtin', hintKey: 'codeColor.builtinHint' },
  { key: 'attr', labelKey: 'codeColor.attr', hintKey: 'codeColor.attrHint' },
  { key: 'tag', labelKey: 'codeColor.tag', hintKey: 'codeColor.tagHint' },
  { key: 'operator', labelKey: 'codeColor.operator', hintKey: 'codeColor.operatorHint' },
  { key: 'meta', labelKey: 'codeColor.meta', hintKey: 'codeColor.metaHint' }
]

const uid = (): string => Math.random().toString(36).slice(2, 8)

// ─── Graph style tab ─────────────────────────────────────────────────────────

const EDGE_STYLES: { id: GraphEdgeStyle; labelKey: TranslationKey }[] = [
  { id: 'rounded', labelKey: 'graphEdge.rounded' },
  { id: 'sharp', labelKey: 'graphEdge.sharp' },
  { id: 'curved', labelKey: 'graphEdge.curved' },
  { id: 'straight', labelKey: 'graphEdge.straight' }
]
const DENSITIES: { id: GraphDensity; labelKey: TranslationKey }[] = [
  { id: 'compact', labelKey: 'graphDensity.compact' },
  { id: 'comfortable', labelKey: 'graphDensity.comfortable' },
  { id: 'spacious', labelKey: 'graphDensity.spacious' }
]
const LINE_WIDTHS: { id: GraphLineWidth; labelKey: TranslationKey }[] = [
  { id: 'thin', labelKey: 'graphWidth.thin' },
  { id: 'normal', labelKey: 'graphWidth.normal' },
  { id: 'thick', labelKey: 'graphWidth.thick' }
]
const NODE_STYLES: { id: GraphNodeStyle; key: TranslationKey }[] = [
  { id: 'normal', key: 'graphNodeStyle.normal' },
  { id: 'compact', key: 'graphNodeStyle.compact' }
]
const TOPOLOGIES: { id: GraphTopology; key: TranslationKey }[] = [
  { id: 'full', key: 'graphTopology.full' },
  { id: 'simple', key: 'graphTopology.simple' },
  { id: 'minimal', key: 'graphTopology.minimal' }
]

const PALETTE_SLOTS = 8

/** Pad/truncate a colour list to exactly PALETTE_SLOTS for the editor grid. */
function toSlots(colors: string[]): string[] {
  const out = colors.slice(0, PALETTE_SLOTS)
  while (out.length < PALETTE_SLOTS) out.push(GRAPH_PALETTES[0].colors[out.length % GRAPH_PALETTES[0].colors.length])
  return out
}

function PaletteSwatch({ colors }: { colors: string[] }): React.JSX.Element {
  return (
    <div className="palette-swatch">
      {colors.slice(0, 8).map((c, i) => (
        <span key={i} className="palette-swatch-bar" style={{ background: c }} />
      ))}
    </div>
  )
}

function GraphStyleSection(): React.JSX.Element {
  const getRestProps = usePreviewRest()
  const previewTheme = useContext(ThemeHoverContext)
  const settings = useSettingsStore((s) => s.settings)
  const activeAI = useSettingsStore((s) => s.activeAI())
  const update = useSettingsStore((s) => s.update)
  const toast = useUIStore((s) => s.toast)
  const t = useT()

  const style = settings.graphStyle ?? defaultGraphStyle()
  const customPalettes = settings.customGraphPalettes ?? []
  const palettes = allGraphPalettes(customPalettes)
  const current = findGraphPalette(style.paletteId, customPalettes)
  const aiEnabled = activeAI.enabled

  const [showEditor, setShowEditor] = useState(false)
  const [draft, setDraft] = useState<string[]>(() => toSlots(current.colors))
  const [name, setName] = useState(() => t('settings.paletteDefaultName'))
  const [showAIPrompt, setShowAIPrompt] = useState(false)
  const [aiPrompt, setAiPrompt] = useState('')
  const [generating, setGenerating] = useState(false)

  const setStyle = (patch: Partial<GraphStyle>): void =>
    update((s) => ({ ...s, graphStyle: { ...(s.graphStyle ?? defaultGraphStyle()), ...patch } }))

  const selectPalette = (id: string): void => setStyle({ paletteId: id })

  const openCreate = (): void => {
    setDraft(toSlots(current.colors))
    setName(t('settings.paletteDefaultName'))
    setShowAIPrompt(false)
    setShowEditor((v) => !v)
  }

  const savePalette = (): void => {
    const pal: GraphPalette = { id: `custom-graph-${uid()}`, name: name || t('settings.customName'), colors: draft }
    update((s) => ({
      ...s,
      customGraphPalettes: [...(s.customGraphPalettes ?? []), pal],
      graphStyle: { ...(s.graphStyle ?? defaultGraphStyle()), paletteId: pal.id }
    }))
    setShowEditor(false)
    toast('success', `${t('settings.savedPalette')} “${pal.name}”`)
  }

  const deletePalette = (id: string): void =>
    update((s) => ({
      ...s,
      customGraphPalettes: (s.customGraphPalettes ?? []).filter((p) => p.id !== id),
      graphStyle:
        (s.graphStyle ?? defaultGraphStyle()).paletteId === id
          ? { ...(s.graphStyle ?? defaultGraphStyle()), paletteId: GRAPH_PALETTES[0].id }
          : (s.graphStyle ?? defaultGraphStyle())
    }))

  const generatePaletteAI = async (): Promise<void> => {
    if (!aiPrompt.trim()) return
    setGenerating(true)
    try {
      const result = await aiApi.generateGraphPalette(aiPrompt.trim(), resolveAI(activeAI, 'theme'))
      setDraft(toSlots(result.colors))
      setName(result.name)
      setShowAIPrompt(false)
      setAiPrompt('')
      setShowEditor(true)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : t('settings.aiPaletteFailed'))
    } finally {
      setGenerating(false)
    }
  }

  const rowH = DENSITY_ROW_H[style.density]
  const lineW = LINE_WIDTH_PX[style.lineWidth]

  return (
    <>
        <div className="graph-style-controls">
          <SettingsCard
            icon={<GitBranch size={14} />}
            title={t('settings.graphPalette')}
            aside={<>
              <button className="theme-icon-btn" title={t('settings.createPalette')} onClick={openCreate}>
                <Plus size={14} />
              </button>
              {aiEnabled && (
                <button
                  className="theme-icon-btn"
                  title={t('settings.generateWithAI')}
                  onClick={() => { setShowAIPrompt((v) => !v); setShowEditor(false) }}
                >
                  <Sparkles size={14} />
                </button>
              )}
            </>}
          >
            <div className="palette-grid">
              {palettes.map((p) => (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  className={`theme-card ${p.id === style.paletteId ? 'selected' : ''}`}
                  onClick={() => selectPalette(p.id)}
                  onMouseEnter={() => previewTheme({ graphPalette: p })}
                  onMouseLeave={() => previewTheme(null)}
                  onFocus={() => previewTheme({ graphPalette: p })}
                  onBlur={() => previewTheme(null)}
                  onKeyDown={(e) => e.key === 'Enter' && selectPalette(p.id)}
                >
                  <PaletteSwatch colors={p.colors} />
                  <div className="theme-card-label">
                    <span>{p.name}</span>
                    {p.id === style.paletteId && <Check size={13} className="theme-check" />}
                  </div>
                  {!p.builtin && (
                    <button
                      className="theme-card-delete"
                      title={t('settings.deletePalette')}
                      onClick={(e) => { e.stopPropagation(); deletePalette(p.id) }}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </SettingsCard>

          <SettingsCard icon={<Spline size={14} />} title={t('settings.graphAppearance')}>
            <SettingsRow label={t('settings.graphCorners')}>
              <div className="theme-mode-switch">
                {EDGE_STYLES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`theme-mode-btn ${style.edgeStyle === o.id ? 'active' : ''}`}
                    onClick={() => setStyle({ edgeStyle: o.id })}
                    {...getRestProps({ graphStyle: { ...style, edgeStyle: o.id } })}
                  >
                    <span>{t(o.labelKey)}</span>
                  </button>
                ))}
              </div>
            </SettingsRow>
            <SettingsRow label={t('settings.graphDensity')}>
              <div className="theme-mode-switch">
                {DENSITIES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`theme-mode-btn ${style.density === o.id ? 'active' : ''}`}
                    onClick={() => setStyle({ density: o.id })}
                    {...getRestProps({ graphStyle: { ...style, density: o.id } })}
                  >
                    <span>{t(o.labelKey)}</span>
                  </button>
                ))}
              </div>
            </SettingsRow>
            <SettingsRow label={t('settings.graphNodeStyle')}>
              <div className="theme-mode-switch">
                {NODE_STYLES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`theme-mode-btn ${style.nodeStyle === o.id ? 'active' : ''}`}
                    onClick={() => setStyle({ nodeStyle: o.id })}
                    {...getRestProps({ graphStyle: { ...style, nodeStyle: o.id } })}
                  >
                    <span>{t(o.key)}</span>
                  </button>
                ))}
              </div>
            </SettingsRow>
            <SettingsRow label={t('settings.graphLineWidth')}>
              <div className="theme-mode-switch">
                {LINE_WIDTHS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`theme-mode-btn ${style.lineWidth === o.id ? 'active' : ''}`}
                    onClick={() => setStyle({ lineWidth: o.id })}
                    {...getRestProps({ graphStyle: { ...style, lineWidth: o.id } })}
                  >
                    <span>{t(o.labelKey)}</span>
                  </button>
                ))}
              </div>
            </SettingsRow>
            <SettingsRow
              label={t('settings.graphFocus')}
              hint={t(`graphFocus.${style.focus ?? 'all'}.desc` as TranslationKey)}
            >
              <select
                className="theme-select"
                aria-label={t('settings.graphFocus')}
                value={style.focus ?? 'all'}
                onChange={(e) => setStyle({ focus: e.target.value as GraphFocus })}
              >
                {GRAPH_FOCUS_MODES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {t(f.labelKey)}
                  </option>
                ))}
              </select>
            </SettingsRow>
            <SettingsRow
              label={t('settings.graphTopology')}
              hint={t(`graphTopology.${style.topology ?? 'full'}.desc` as TranslationKey)}
            >
              <div className="theme-mode-switch">
                {TOPOLOGIES.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`theme-mode-btn ${(style.topology ?? 'full') === o.id ? 'active' : ''}`}
                    onClick={() => setStyle({ topology: o.id })}
                    {...getRestProps({ graphStyle: { ...style, topology: o.id } })}
                  >
                    <span>{t(o.key)}</span>
                  </button>
                ))}
              </div>
            </SettingsRow>
          </SettingsCard>
        </div>

      {showAIPrompt && (
        <ThemeDialog
          title={<><Sparkles size={15} /> {t('settings.generateWithAI')}</>}
          onClose={() => { setShowAIPrompt(false); setAiPrompt('') }}
        >
          <div className="theme-ai-prompt">
            <input
              autoFocus
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={t('settings.aiThemePromptPlaceholder')}
              onKeyDown={(e) => e.key === 'Enter' && !generating && generatePaletteAI()}
            />
            <button className="btn primary small" onClick={generatePaletteAI} disabled={generating || !aiPrompt.trim()}>
              {generating ? <><Loader2 size={13} className="spin" /> {t('settings.generating')}</> : <><Sparkles size={13} /> {t('settings.generate')}</>}
            </button>
            <button className="btn ghost small" onClick={() => { setShowAIPrompt(false); setAiPrompt('') }}>
              {t('common.cancel')}
            </button>
          </div>
        </ThemeDialog>
      )}

      {showEditor && (
        <ThemeDialog
          title={<><GitBranch size={15} /> {t('settings.createPalette')}</>}
          onClose={() => setShowEditor(false)}
        >
          <div className="theme-custom-editor">
            <label>
              {t('settings.paletteName')}
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="theme-color-grid">
              {draft.map((c, i) => (
                <label key={i} className="theme-color-field">
                  <input
                    type="color"
                    value={c}
                    onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  <span>{interp(t('settings.laneN'), { n: i + 1 })}</span>
                </label>
              ))}
            </div>
            <div className="graph-mini-stage" style={{ marginTop: 12 }}>
              <GraphMiniPreview colors={draft} edgeStyle={style.edgeStyle} rowH={rowH} lineW={lineW} nodeStyle={style.nodeStyle} topology={style.topology ?? 'full'} focus={style.focus ?? 'all'} />
            </div>
            <div className="theme-editor-actions">
              <button className="btn primary small" onClick={savePalette}>
                {t('settings.savePalette')}
              </button>
              <button className="btn ghost small" onClick={() => setShowEditor(false)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </ThemeDialog>
      )}
    </>
  )
}

/** Appearance → Theme: light or dark, and the app theme — picked, edited, or described to the AI. */
function ThemesPage(): React.JSX.Element {
  const getRestProps = usePreviewRest()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()
  const activeAI = useSettingsStore((s) => s.activeAI())
  const aiEnabled = activeAI.enabled
  const toast = useUIStore((s) => s.toast)
  const previewTheme = useContext(ThemeHoverContext)
  const mode = settings.themeMode
  const otherMode = mode === 'dark' ? 'light' : 'dark'
  const appThemes = allAppThemes(settings.customAppThemes)
  const currentApp = findAppTheme(settings.appThemeId, settings.customAppThemes)
  // A long grid of themes shows its first few; "Show more" reveals the rest.
  // The theme in use always shows, even past the cut.
  const [allApp, setAllApp] = useState(false)
  const shownAppThemes = allApp ? appThemes : getThemesShown(appThemes, settings.appThemeId)
  const hiddenApp = getHiddenThemeCount(appThemes, settings.appThemeId)

  // Custom editor draft (seeded from the current selection in the active mode).
  const [appDraft, setAppDraft] = useState<AppThemeColors>(resolveAppColors(currentApp, mode))
  const [appName, setAppName] = useState(() => t('settings.themeDefaultName'))
  // AI-generated counterpart for the mode NOT currently being edited (null for manual edits).
  const [appOther, setAppOther] = useState<AppThemeColors | null>(null)
  // The custom theme the editor is changing in place; null = saving adds a new
  // one (a fresh theme, or a copy of a built-in, which is never changed itself).
  const [appEditingId, setAppEditingId] = useState<string | null>(null)
  // The built-in a theme being edited comes from — itself, or the one a custom
  // copy was made of — for "Restore the original".
  const [appBase, setAppBase] = useState<AppTheme | null>(null)
  const [showAppEditor, setShowAppEditor] = useState(false)
  const [showAppAIPrompt, setShowAppAIPrompt] = useState(false)
  const [appAIPrompt, setAppAIPrompt] = useState('')
  const [generatingApp, setGeneratingApp] = useState(false)

  const editAppTheme = (th: AppTheme): void => {
    setAppBase(th.builtin ? th : (APP_THEMES.find((b) => b.id === th.basedOn) ?? null))
    setAppDraft(resolveAppColors(th, mode))
    setAppOther(resolveAppColors(th, otherMode))
    setAppName(th.builtin ? interp(t('settings.themeCopyName'), { name: th.name }) : th.name)
    setAppEditingId(th.builtin ? null : th.id)
    setShowAppEditor(true)
  }

  const generateAppThemeAI = async (): Promise<void> => {
    if (!appAIPrompt.trim()) return
    setGeneratingApp(true)
    try {
      const result = await aiApi.generateAppTheme(appAIPrompt.trim(), resolveAI(activeAI, 'theme'))
      setAppDraft(mode === 'dark' ? result.dark : result.light)
      setAppOther(mode === 'dark' ? result.light : result.dark)
      setAppName(result.name)
      setShowAppAIPrompt(false)
      setAppAIPrompt('')
      setShowAppEditor(true)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : t('settings.aiThemeFailed'))
    } finally {
      setGeneratingApp(false)
    }
  }

  const setMode = (m: ThemeMode): void => update((s) => ({ ...s, themeMode: m }))
  const selectApp = (id: string): void => update((s) => ({ ...s, appThemeId: id }))

  const MODES: { id: ThemeMode; key: TranslationKey; icon: React.ReactNode }[] = [
    { id: 'light', key: 'settings.modeLight', icon: <Sun size={13} /> },
    { id: 'dark', key: 'settings.modeDark', icon: <Moon size={13} /> },
    { id: 'auto', key: 'settings.modeAuto', icon: <Monitor size={13} /> }
  ]

  const saveAppTheme = (): void => {
    const theme: AppTheme = {
      id: appEditingId ?? `custom-app-${uid()}`,
      ...(appBase ? { basedOn: appBase.id } : {}),
      name: appName || t('settings.customName'),
      light: mode === 'dark' ? (appOther ?? appDraft) : appDraft,
      dark: mode === 'dark' ? appDraft : (appOther ?? appDraft)
    }
    update((s) => ({
      ...s,
      customAppThemes: appEditingId
        ? s.customAppThemes.map((x) => (x.id === appEditingId ? theme : x))
        : [...s.customAppThemes, theme],
      appThemeId: theme.id
    }))
    setAppEditingId(null)
    setShowAppEditor(false)
    toast('success', `${t('settings.savedTheme')} “${theme.name}”`)
  }

  const deleteAppTheme = (id: string): void =>
    update((s) => ({
      ...s,
      customAppThemes: s.customAppThemes.filter((t) => t.id !== id),
      appThemeId: s.appThemeId === id ? APP_THEMES[0].id : s.appThemeId
    }))

  return (
    <>
      <SettingsCard
        icon={<Palette size={14} />}
        title={t('settings.appearance')}
        description={t('settings.appearanceHint')}
      >
        <div className="theme-mode-switch">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`theme-mode-btn ${mode === m.id ? 'active' : ''}`}
              onClick={() => setMode(m.id)}
              {...getRestProps({ themeMode: m.id })}
            >
              {m.icon}
              <span>{t(m.key)}</span>
            </button>
          ))}
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<Palette size={14} />}
        title={t('settings.appTheme')}
        aside={<>
          <button
            className="theme-icon-btn"
            title={t('settings.createAppTheme')}
            onClick={() => { setAppDraft(resolveAppColors(currentApp, mode)); setAppOther(null); setAppEditingId(null); setAppBase(null); setShowAppEditor((v) => !v) }}
          >
            <Plus size={14} />
          </button>
          {aiEnabled && (
            <button
              className="theme-icon-btn"
              title={t('settings.generateWithAI')}
              onClick={() => { setShowAppAIPrompt((v) => !v); setShowAppEditor(false) }}
            >
              <Sparkles size={14} />
            </button>
          )}
        </>}
      >
        <div className="theme-grid">
          {shownAppThemes.map((th) => (
            <div
              key={th.id}
              role="button"
              tabIndex={0}
              className={`theme-card ${th.id === settings.appThemeId ? 'selected' : ''}`}
              onClick={() => selectApp(th.id)}
              onKeyDown={(e) => e.key === 'Enter' && selectApp(th.id)}
              onMouseEnter={() => previewTheme({ app: th })}
              onMouseLeave={() => previewTheme(null)}
              onFocus={() => previewTheme({ app: th })}
              onBlur={() => previewTheme(null)}
            >
              <AppThemeSwatch colors={resolveAppColors(th, mode)} />
              <div className="theme-card-label">
                <span>{th.name}</span>
                {th.id === settings.appThemeId && <Check size={13} className="theme-check" />}
              </div>
              {/* A built-in theme is edited into a copy of it; a custom one in place. */}
              <button
                className="theme-card-edit"
                title={th.builtin ? interp(t('settings.editThemeCopy'), { name: th.name }) : t('settings.editTheme')}
                aria-label={th.builtin ? interp(t('settings.editThemeCopy'), { name: th.name }) : t('settings.editTheme')}
                onClick={(e) => { e.stopPropagation(); editAppTheme(th) }}
              >
                <Pencil size={11} />
              </button>
              {!th.builtin && (
                <button
                  className="theme-card-delete"
                  title={t('settings.deleteTheme')}
                  onClick={(e) => { e.stopPropagation(); deleteAppTheme(th.id) }}
                >
                  <Trash2 size={11} />
                </button>
              )}
            </div>
          ))}
        </div>
        {(allApp || hiddenApp > 0) && (
          <button type="button" className="btn ghost small theme-grid-more" onClick={() => setAllApp((v) => !v)}>
            {allApp ? t('settings.themesShowLess') : interp(t('settings.themesShowMore'), { count: String(hiddenApp) })}
          </button>
        )}
        {showAppAIPrompt && (
          <ThemeDialog
            title={<><Sparkles size={15} /> {t('settings.generateWithAI')}</>}
            onClose={() => { setShowAppAIPrompt(false); setAppAIPrompt('') }}
          >
            <div className="theme-ai-prompt">
              <input
                autoFocus
                value={appAIPrompt}
                onChange={(e) => setAppAIPrompt(e.target.value)}
                placeholder={t('settings.aiThemePromptPlaceholder')}
                onKeyDown={(e) => e.key === 'Enter' && !generatingApp && generateAppThemeAI()}
              />
              <button className="btn primary small" onClick={generateAppThemeAI} disabled={generatingApp || !appAIPrompt.trim()}>
                {generatingApp ? <><Loader2 size={13} className="spin" /> {t('settings.generating')}</> : <><Sparkles size={13} /> {t('settings.generate')}</>}
              </button>
              <button className="btn ghost small" onClick={() => { setShowAppAIPrompt(false); setAppAIPrompt('') }}>
                {t('common.cancel')}
              </button>
            </div>
          </ThemeDialog>
        )}
        {showAppEditor && (
          <ThemeDialog
            title={<><Palette size={15} /> {appEditingId ? t('settings.editTheme') : t('settings.createAppTheme')}</>}
            onClose={() => setShowAppEditor(false)}
          >
            <div className="theme-custom-editor">
              <label className="theme-name-field">
                {t('settings.themeName')}
                <input value={appName} onChange={(e) => setAppName(e.target.value)} />
              </label>
              <div className="theme-color-grid">
                {APP_COLOR_FIELDS.map((f) => (
                  <label key={f.key} className="theme-color-field">
                    <input
                      type="color"
                      value={appDraft[f.key]}
                      onChange={(e) => setAppDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                    />
                    <span className="theme-color-text">
                      <span>{t(f.labelKey)}</span>
                      <small>{t(f.hintKey)}</small>
                    </span>
                  </label>
                ))}
              </div>
              <div className="theme-editor-actions">
                <button className="btn primary small" onClick={saveAppTheme}>
                  {t('settings.saveTheme')}
                </button>
                {appBase && (
                  <button
                    className="btn ghost small theme-restore-btn"
                    title={interp(t('settings.restoreThemeTitle'), { name: appBase.name })}
                    onClick={() => {
                      setAppDraft(resolveAppColors(appBase, mode))
                      setAppOther(resolveAppColors(appBase, otherMode))
                    }}
                  >
                    <RotateCcw size={13} />
                    {interp(t('settings.restoreTheme'), { name: appBase.name })}
                  </button>
                )}
                <button className="btn ghost small" onClick={() => setShowAppEditor(false)}>
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          </ThemeDialog>
        )}
      </SettingsCard>

      <PreviewOnRest hover={{ scene: 'release' }}>
        <ReleaseTierSettings />
      </PreviewOnRest>

      <CreatePrLayoutSettings />
    </>
  )
}

/** Appearance → Code: the colours and size of code, and what the file viewer adds around it. */
function CodeAppearancePage(): React.JSX.Element {
  const getRestProps = usePreviewRest()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()
  const activeAI = useSettingsStore((s) => s.activeAI())
  const aiEnabled = activeAI.enabled
  const toast = useUIStore((s) => s.toast)
  const previewTheme = useContext(ThemeHoverContext)
  const mode = settings.themeMode
  const otherMode = mode === 'dark' ? 'light' : 'dark'
  const codeThemes = allCodeThemes(settings.customCodeThemes)
  const currentCode = findCodeTheme(settings.codeThemeId, settings.customCodeThemes)
  const [allCode, setAllCode] = useState(false)
  const shownCodeThemes = allCode ? codeThemes : getThemesShown(codeThemes, settings.codeThemeId)
  const hiddenCode = getHiddenThemeCount(codeThemes, settings.codeThemeId)

  // The same drafts as the app theme's editor: the mode being edited, the other
  // one, the custom theme changed in place, and the built-in it came from.
  const [codeDraft, setCodeDraft] = useState<CodeThemeColors>(resolveCodeColors(currentCode, mode))
  const [codeName, setCodeName] = useState(() => t('settings.codeThemeDefaultName'))
  const [codeOther, setCodeOther] = useState<CodeThemeColors | null>(null)
  const [codeEditingId, setCodeEditingId] = useState<string | null>(null)
  const [codeBase, setCodeBase] = useState<CodeTheme | null>(null)
  const [showCodeEditor, setShowCodeEditor] = useState(false)
  const [showCodeAIPrompt, setShowCodeAIPrompt] = useState(false)
  const [codeAIPrompt, setCodeAIPrompt] = useState('')
  const [generatingCode, setGeneratingCode] = useState(false)

  const editCodeTheme = (th: CodeTheme): void => {
    setCodeBase(th.builtin ? th : (CODE_THEMES.find((b) => b.id === th.basedOn) ?? null))
    setCodeDraft(resolveCodeColors(th, mode))
    setCodeOther(resolveCodeColors(th, otherMode))
    setCodeName(th.builtin ? interp(t('settings.themeCopyName'), { name: th.name }) : th.name)
    setCodeEditingId(th.builtin ? null : th.id)
    setShowCodeEditor(true)
  }

  const generateCodeThemeAI = async (): Promise<void> => {
    if (!codeAIPrompt.trim()) return
    setGeneratingCode(true)
    try {
      const result = await aiApi.generateCodeTheme(codeAIPrompt.trim(), resolveAI(activeAI, 'theme'))
      setCodeDraft(mode === 'dark' ? result.dark : result.light)
      setCodeOther(mode === 'dark' ? result.light : result.dark)
      setCodeName(result.name)
      setShowCodeAIPrompt(false)
      setCodeAIPrompt('')
      setShowCodeEditor(true)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : t('settings.aiThemeFailed'))
    } finally {
      setGeneratingCode(false)
    }
  }

  const selectCode = (id: string): void => update((s) => ({ ...s, codeThemeId: id }))

  const saveCodeTheme = (): void => {
    const theme: CodeTheme = {
      id: codeEditingId ?? `custom-code-${uid()}`,
      ...(codeBase ? { basedOn: codeBase.id } : {}),
      name: codeName || t('settings.customName'),
      light: mode === 'dark' ? (codeOther ?? codeDraft) : codeDraft,
      dark: mode === 'dark' ? codeDraft : (codeOther ?? codeDraft)
    }
    update((s) => ({
      ...s,
      customCodeThemes: codeEditingId
        ? s.customCodeThemes.map((x) => (x.id === codeEditingId ? theme : x))
        : [...s.customCodeThemes, theme],
      codeThemeId: theme.id
    }))
    setCodeEditingId(null)
    setShowCodeEditor(false)
    toast('success', `${t('settings.savedCodeTheme')} “${theme.name}”`)
  }

  const deleteCodeTheme = (id: string): void =>
    update((s) => ({
      ...s,
      customCodeThemes: s.customCodeThemes.filter((t) => t.id !== id),
      codeThemeId: s.codeThemeId === id ? CODE_THEMES[0].id : s.codeThemeId
    }))

  return (
    <>
      <SettingsCard
        icon={<Palette size={14} />}
        title={t('settings.codeTheme')}
        aside={<>
          <button
            className="theme-icon-btn"
            title={t('settings.createCodeTheme')}
            onClick={() => { setCodeDraft(resolveCodeColors(currentCode, mode)); setCodeOther(null); setCodeEditingId(null); setCodeBase(null); setShowCodeEditor((v) => !v) }}
          >
            <Plus size={14} />
          </button>
          {aiEnabled && (
            <button
              className="theme-icon-btn"
              title={t('settings.generateWithAI')}
              onClick={() => { setShowCodeAIPrompt((v) => !v); setShowCodeEditor(false) }}
            >
              <Sparkles size={14} />
            </button>
          )}
          <div className="theme-font-size-inline" data-setting="settings.codeFontSize">
            <span>{settings.codeFontSize}px</span>
            <input
              type="range"
              min={10}
              max={20}
              value={settings.codeFontSize}
              aria-label={t('settings.codeFontSize')}
              title={t('settings.codeFontSize')}
              onChange={(e) => update((s) => ({ ...s, codeFontSize: Number(e.target.value) }))}
            />
          </div>
        </>}
      >
        <div className="theme-grid">
          {shownCodeThemes.map((th) => (
            <div
              key={th.id}
              role="button"
              tabIndex={0}
              className={`theme-card ${th.id === settings.codeThemeId ? 'selected' : ''}`}
              onClick={() => selectCode(th.id)}
              onKeyDown={(e) => e.key === 'Enter' && selectCode(th.id)}
              onMouseEnter={() => previewTheme({ code: th })}
              onMouseLeave={() => previewTheme(null)}
              onFocus={() => previewTheme({ code: th })}
              onBlur={() => previewTheme(null)}
            >
              <CodeThemeSwatch colors={resolveCodeColors(th, mode)} />
              <div className="theme-card-label">
                <span>{th.name}</span>
                {th.id === settings.codeThemeId && <Check size={13} className="theme-check" />}
              </div>
              <button
                className="theme-card-edit"
                title={th.builtin ? interp(t('settings.editThemeCopy'), { name: th.name }) : t('settings.editTheme')}
                aria-label={th.builtin ? interp(t('settings.editThemeCopy'), { name: th.name }) : t('settings.editTheme')}
                onClick={(e) => { e.stopPropagation(); editCodeTheme(th) }}
              >
                <Pencil size={11} />
              </button>
              {!th.builtin && (
                <button
                  className="theme-card-delete"
                  title={t('settings.deleteTheme')}
                  onClick={(e) => { e.stopPropagation(); deleteCodeTheme(th.id) }}
                >
                  <Trash2 size={11} />
                </button>
              )}
            </div>
          ))}
        </div>
        {(allCode || hiddenCode > 0) && (
          <button type="button" className="btn ghost small theme-grid-more" onClick={() => setAllCode((v) => !v)}>
            {allCode ? t('settings.themesShowLess') : interp(t('settings.themesShowMore'), { count: String(hiddenCode) })}
          </button>
        )}

        {showCodeAIPrompt && (
          <ThemeDialog
            title={<><Sparkles size={15} /> {t('settings.generateWithAI')}</>}
            onClose={() => { setShowCodeAIPrompt(false); setCodeAIPrompt('') }}
          >
            <div className="theme-ai-prompt">
              <input
                autoFocus
                value={codeAIPrompt}
                onChange={(e) => setCodeAIPrompt(e.target.value)}
                placeholder={t('settings.aiThemePromptPlaceholder')}
                onKeyDown={(e) => e.key === 'Enter' && !generatingCode && generateCodeThemeAI()}
              />
              <button className="btn primary small" onClick={generateCodeThemeAI} disabled={generatingCode || !codeAIPrompt.trim()}>
                {generatingCode ? <><Loader2 size={13} className="spin" /> {t('settings.generating')}</> : <><Sparkles size={13} /> {t('settings.generate')}</>}
              </button>
              <button className="btn ghost small" onClick={() => { setShowCodeAIPrompt(false); setCodeAIPrompt('') }}>
                {t('common.cancel')}
              </button>
            </div>
          </ThemeDialog>
        )}
        {showCodeEditor && (
          <ThemeDialog
            title={<><Palette size={15} /> {codeEditingId ? t('settings.editTheme') : t('settings.createCodeTheme')}</>}
            onClose={() => setShowCodeEditor(false)}
          >
            <div className="theme-custom-editor">
              <label className="theme-name-field">
                {t('settings.themeName')}
                <input value={codeName} onChange={(e) => setCodeName(e.target.value)} />
              </label>
              <div className="theme-color-grid">
                {CODE_COLOR_FIELDS.map((f) => (
                  <label key={f.key} className="theme-color-field">
                    <input
                      type="color"
                      value={codeDraft[f.key]}
                      onChange={(e) => setCodeDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                    />
                    <span className="theme-color-text">
                      <span>{t(f.labelKey)}</span>
                      <small>{t(f.hintKey)}</small>
                    </span>
                  </label>
                ))}
              </div>
              <CodePreview colors={codeDraft} />
              <div className="theme-editor-actions">
                <button className="btn primary small" onClick={saveCodeTheme}>
                  {t('settings.saveCodeTheme')}
                </button>
                {codeBase && (
                  <button
                    className="btn ghost small theme-restore-btn"
                    title={interp(t('settings.restoreThemeTitle'), { name: codeBase.name })}
                    onClick={() => {
                      setCodeDraft(resolveCodeColors(codeBase, mode))
                      setCodeOther(resolveCodeColors(codeBase, otherMode))
                    }}
                  >
                    <RotateCcw size={13} />
                    {interp(t('settings.restoreTheme'), { name: codeBase.name })}
                  </button>
                )}
                <button className="btn ghost small" onClick={() => setShowCodeEditor(false)}>
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          </ThemeDialog>
        )}
      </SettingsCard>

      <SettingsCard
        icon={<MapIcon size={14} />}
        title={t('settings.fileViewer')}
        description={t('settings.fileViewerIntro')}
      >
        <div className="settings-toggle-list">
          <label className="settings-toggle-card" {...getRestProps({ showChangeGutter: !settings.showChangeGutter })}>
            <input
              type="checkbox"
              checked={settings.showChangeGutter}
              onChange={(e) => update((s) => ({ ...s, showChangeGutter: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.showChangeGutter')}</strong>
              <span className="settings-hint">{t('settings.showChangeGutterHint')}</span>
            </span>
          </label>

          <label className="settings-toggle-card" {...getRestProps({ showMinimap: !settings.showMinimap })}>
            <input
              type="checkbox"
              checked={settings.showMinimap}
              onChange={(e) => update((s) => ({ ...s, showMinimap: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.showMinimap')}</strong>
              <span className="settings-hint">{t('settings.showMinimapHint')}</span>
            </span>
          </label>
        </div>
      </SettingsCard>

    </>
  )
}

/** Appearance → Terminal: its colours and font, where it docks and which shell it runs. */
function TerminalPage(): React.JSX.Element {
  const getRestProps = usePreviewRest()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()
  const previewTheme = useContext(ThemeHoverContext)
  const placement = settings.terminalPlacement
  const placements: { id: 'bottom' | 'center' | 'right'; label: TranslationKey; hint: TranslationKey }[] = [
    { id: 'bottom', label: 'settings.termPlaceBottom', hint: 'settings.termPlaceBottomHint' },
    { id: 'center', label: 'settings.termPlaceCenter', hint: 'settings.termPlaceCenterHint' },
    { id: 'right', label: 'settings.termPlaceRight', hint: 'settings.termPlaceRightHint' }
  ]

  return (
    <>
      <SettingsCard
        icon={<Terminal size={14} />}
        title={t('settings.terminalTheme')}
        aside={<>
          <div className="theme-font-size-inline" data-setting="settings.terminalFontSize">
            <span>{settings.terminalFontSize}px</span>
            <input
              type="range"
              min={9}
              max={24}
              step={0.5}
              value={settings.terminalFontSize}
              aria-label={t('settings.terminalFontSize')}
              title={t('settings.terminalFontSize')}
              onChange={(e) => update((s) => ({ ...s, terminalFontSize: Number(e.target.value) }))}
            />
          </div>
        </>}
      >
        <div className="theme-grid">
          {TERMINAL_THEMES.map((th) => (
            <div
              key={th.id}
              role="button"
              tabIndex={0}
              className={`theme-card ${th.id === settings.terminalThemeId ? 'selected' : ''}`}
              onClick={() => update((s) => ({ ...s, terminalThemeId: th.id }))}
              onMouseEnter={() => previewTheme({ terminal: th })}
              onMouseLeave={() => previewTheme(null)}
              onFocus={() => previewTheme({ terminal: th })}
              onBlur={() => previewTheme(null)}
              onKeyDown={(e) =>
                (e.key === 'Enter' || e.key === ' ') &&
                update((s) => ({ ...s, terminalThemeId: th.id }))
              }
            >
              <TerminalThemeSwatch colors={th.colors} />
              <div className="theme-card-label">
                <span>{th.name}</span>
                {th.id === settings.terminalThemeId && <Check size={13} className="theme-check" />}
              </div>
            </div>
          ))}
        </div>
        <label className="settings-field" style={{ marginTop: 12 }}>
          <span className="settings-field-label">{t('settings.terminalFontFamily')}</span>
          <span className="settings-hint">{t('settings.terminalFontFamilyHint')}</span>
          <input
            value={settings.terminalFontFamily}
            spellCheck={false}
            onChange={(e) => update((s) => ({ ...s, terminalFontFamily: e.target.value }))}
          />
        </label>
        {window.api.platform === 'win32' && <PoshThemeField />}
      </SettingsCard>
      <SettingsCard icon={<Terminal size={14} />} title={t('settings.pageTerminal')}>
        <label className="settings-field">
          <span className="settings-field-label">{t('settings.terminalPlacement')}</span>
          <span className="settings-hint">{t('settings.terminalPlacementHint')}</span>
          <div className="layout-segmented three">
            {placements.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`layout-seg-btn ${placement === p.id ? 'active' : ''}`}
                onClick={() => update((s) => ({ ...s, terminalPlacement: p.id }))}
                {...getRestProps({ terminalPlacement: p.id })}
              >
                <strong>{t(p.label)}</strong>
                <span>{t(p.hint)}</span>
              </button>
            ))}
          </div>
        </label>

        <label className="settings-toggle-card">
          <input
            type="checkbox"
            checked={settings.openTerminalOnRepoOpen}
            onChange={(e) => update((s) => ({ ...s, openTerminalOnRepoOpen: e.target.checked }))}
          />
          <span className="settings-toggle-control" aria-hidden="true">
            <span className="settings-toggle-thumb" />
          </span>
          <span className="settings-toggle-copy">
            <strong>{t('settings.openTerminalOnRepoOpen')}</strong>
            <span className="settings-hint">{t('settings.openTerminalOnRepoOpenHint')}</span>
          </span>
        </label>

        {window.api.platform === 'win32' && (
          <label className="settings-field">
            <span className="settings-field-label">{t('settings.terminalShell')}</span>
            <span className="settings-hint">{t('settings.terminalShellHint')}</span>
            <select
              value={
                TERMINAL_SHELL_OPTIONS.some((o) => o.id === settings.terminalShell)
                  ? settings.terminalShell
                  : 'custom'
              }
              onChange={(e) => {
                // 'custom' clears to an empty path — resolveShell falls back to
                // the system shell until a real path is typed below.
                update((s) => ({
                  ...s,
                  terminalShell: e.target.value === 'custom' ? '' : e.target.value
                }))
              }}
            >
              {TERMINAL_SHELL_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
              <option value="custom">{t('settings.terminalShellCustom')}</option>
            </select>
            {!TERMINAL_SHELL_OPTIONS.some((o) => o.id === settings.terminalShell) && (
              <input
                value={settings.terminalShell}
                spellCheck={false}
                placeholder={t('settings.terminalShellCustomPlaceholder')}
                onChange={(e) => update((s) => ({ ...s, terminalShell: e.target.value }))}
              />
            )}
          </label>
        )}
        {window.api.platform !== 'win32' && <PosixShellPicker />}
      </SettingsCard>
    </>
  )
}

/** Appearance → Fonts & icons. */
function FontsPage(): React.JSX.Element {
  const getRestProps = usePreviewRest()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const previewTheme = useContext(ThemeHoverContext)
  const t = useT()

  const ICON_COLOR_OPTIONS: { id: IconColorMode; key: TranslationKey }[] = [
    { id: 'mono', key: 'settings.iconColorsMono' },
    { id: 'soft', key: 'settings.iconColorsSoft' },
    { id: 'full', key: 'settings.iconColorsFull' }
  ]
  const ICON_PALETTE_OPTIONS: { id: IconPalette; key: TranslationKey }[] = [
    { id: 'theme', key: 'settings.iconPaletteTheme' },
    { id: 'cool', key: 'settings.iconPaletteCool' },
    { id: 'warm', key: 'settings.iconPaletteWarm' },
    { id: 'forest', key: 'settings.iconPaletteForest' },
    { id: 'sunset', key: 'settings.iconPaletteSunset' },
    { id: 'ocean', key: 'settings.iconPaletteOcean' },
    { id: 'berry', key: 'settings.iconPaletteBerry' },
    { id: 'autumn', key: 'settings.iconPaletteAutumn' },
    { id: 'custom', key: 'settings.iconPaletteCustom' }
  ]
  const ICON_PALETTE_ROLES = ['incoming', 'outgoing', 'ref', 'shelf', 'guard'] as const
  const customColors = settings.iconPaletteCustom ?? DEFAULT_CUSTOM_ICON_PALETTE
  const customPaletteVars = Object.fromEntries(
    ICON_PALETTE_ROLES.map((r) => [`--tone-${r}`, customColors[r]])
  ) as React.CSSProperties

  return (
    <>
      <FontSettings />

      <SettingsCard
        icon={<Palette size={14} />}
        title={t('settings.iconColors')}
        description={t('settings.iconColorsHint')}
      >
        <div className="theme-mode-switch" data-setting="settings.iconColors">
          {ICON_COLOR_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              className={`theme-mode-btn ${(settings.iconColors ?? 'soft') === o.id ? 'active' : ''}`}
              aria-pressed={(settings.iconColors ?? 'soft') === o.id}
              onClick={() => update((s) => ({ ...s, iconColors: o.id }))}
              {...getRestProps({ iconColors: o.id })}
            >
              {/* The same three roles the toolbar shows, drawn in this option's style. */}
              <span className="icon-color-preview" data-preview={o.id} aria-hidden="true">
                <ArrowDownToLine size={13} data-tone="incoming" />
                <ArrowUpFromLine size={13} data-tone="outgoing" />
                <Archive size={13} data-tone="shelf" />
              </span>
              <span>{t(o.key)}</span>
            </button>
          ))}
        </div>
      </SettingsCard>

      <SettingsCard title={t('settings.iconPalette')} description={t('settings.iconPaletteHint')}>
        <div className="icon-palette-grid" data-setting="settings.iconPalette">
          {ICON_PALETTE_OPTIONS.map((o) => {
            const active = (settings.iconPalette ?? 'theme') === o.id
            return (
              <button
                key={o.id}
                type="button"
                className={`icon-palette-btn ${active ? 'active' : ''}`}
                aria-pressed={active}
                // The swatch carries its own palette, so its dots show that palette's colours.
                data-icon-palette={o.id}
                // The custom one has no rule to read from: its colours ride on the button.
                style={o.id === 'custom' ? customPaletteVars : undefined}
                onClick={() => update((s) => ({ ...s, iconPalette: o.id }))}
                onMouseEnter={() => previewTheme({ iconPalette: { id: o.id, name: t(o.key) } })}
                onMouseLeave={() => previewTheme(null)}
                onFocus={() => previewTheme({ iconPalette: { id: o.id, name: t(o.key) } })}
                onBlur={() => previewTheme(null)}
              >
                <span className="icon-palette-dots" aria-hidden="true">
                  {ICON_PALETTE_ROLES.map((role) => (
                    <span key={role} className="icon-palette-dot" style={{ background: `var(--tone-${role})` }} />
                  ))}
                </span>
                <span>{t(o.key)}</span>
              </button>
            )
          })}
        </div>

        {settings.iconPalette === 'custom' && <IconPaletteEditor />}
      </SettingsCard>

    </>
  )
}

/** Appearance → Fonts & icons → Fonts: the interface font and the code font, each
 *  button drawn in its own font so the choice is made by looking. */
function FontSettings(): React.JSX.Element {
  const getRestProps = usePreviewRest()
  const t = useT()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const [installed, setInstalled] = useState<InstalledFonts>({ state: 'loading' })
  useEffect(() => {
    let live = true
    const readFonts = (): void => {
      getInstalledFontFamilies().then(
        (families) => { if (live) setInstalled({ state: 'ready', families }) },
        () => { if (live) setInstalled({ state: 'failed' }) }
      )
    }
    // Chromium refuses the list to a hidden window: ask again once it is back.
    const readWhenVisible = (): void => {
      if (document.visibilityState === 'visible') readFonts()
    }
    readFonts()
    document.addEventListener('visibilitychange', readWhenVisible)
    return () => {
      live = false
      document.removeEventListener('visibilitychange', readWhenVisible)
    }
  }, [])
  const label = (f: FontOption): string => {
    if (f.id === DEFAULT_FONT_ID) return t('settings.fontDefault')
    return f.id === SYSTEM_FONT_ID ? t('settings.fontSystem') : f.name
  }

  /** One list: its title with the weight switch beside it, then the fonts. */
  const section = (
    title: string,
    fonts: readonly FontOption[],
    current: string,
    family: string,
    weight: FontWeight,
    sample: string,
    onPick: (id: string) => void,
    onPickInstalled: (family: string) => void,
    onWeight: (w: FontWeight) => void,
    setting: 'settings.uiFont' | 'settings.codeFont'
  ): React.JSX.Element => {
    const font = getSelectedFont(fonts, current, family)
    const isUi = setting === 'settings.uiFont'
    // The stored choice survives a font without a light cut; the switch shows what is drawn.
    const drawn: FontWeight = weight === 'light' && font.lightStack ? 'light' : 'regular'
    return (
      <>
        <SettingsCard
          title={title}
          aside={<>
            <span className="cis-seg" role="group" aria-label={t('settings.fontWeight')}>
              {FONT_WEIGHTS.map((w) => {
                const unavailable = w === 'light' && !font.lightStack
                return (
                  <button
                    key={w}
                    type="button"
                    className={`cis-seg-btn${drawn === w ? ' active' : ''}`}
                    aria-pressed={drawn === w}
                    disabled={unavailable}
                    title={unavailable ? interp(t('settings.fontWeightNoLight'), { font: label(font) }) : undefined}
                    onClick={() => onWeight(w)}
                    {...getRestProps(isUi ? { uiFontWeight: w } : { codeFontWeight: w })}
                  >
                    {t(w === 'light' ? 'settings.fontWeightLight' : 'settings.fontWeightRegular')}
                  </button>
                )
              })}
            </span>
          </>}
        >
          <div className="theme-mode-switch font-options" data-setting={setting}>
            {getFontsForPlatform(fonts, shellApi.platform).map((f) => {
              const active = font.id === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`theme-mode-btn ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onPick(f.id)}
                  {...getRestProps(isUi ? { uiFont: f.id } : { codeFont: f.id })}
                >
                  <span
                    className="font-option-sample"
                    style={{ fontFamily: getFontStack(f, weight), fontVariantLigatures: f.ligatures ? 'normal' : 'none' }}
                    aria-hidden="true"
                  >
                    {sample}
                  </span>
                  <span>{label(f)}</span>
                </button>
              )
            })}
          </div>
          <InstalledFontField
            section={title}
            fonts={installed}
            family={font.id === INSTALLED_FONT_ID ? font.name : ''}
            stack={font.stack}
            forCode={fonts === CODE_FONTS}
            onPick={onPickInstalled}
          />
        </SettingsCard>
      </>
    )
  }

  return (
    <>
      <SettingsCard
        icon={<Type size={14} />}
        title={t('settings.fonts')}
        description={t('settings.fontsHint')}
        // The whole window's zoom, the same control as the status bar's.
        aside={
          <div className="theme-section-actions" data-setting="settings.uiSize">
            <span className="settings-hint">{t('settings.uiSize')}</span>
            <ZoomControl compact />
          </div>
        }
      />
      {section(
        t('settings.uiFont'),
        UI_FONTS,
        settings.uiFont,
        settings.uiFontInstalled,
        settings.uiFontWeight,
        'Ag',
        (id) => update((s) => ({ ...s, uiFont: id })),
        (family) => update((s) => ({ ...s, uiFont: INSTALLED_FONT_ID, uiFontInstalled: family })),
        (w) => update((s) => ({ ...s, uiFontWeight: w })),
        'settings.uiFont'
      )}
      {section(
        t('settings.codeFont'),
        CODE_FONTS,
        settings.codeFont,
        settings.codeFontInstalled,
        settings.codeFontWeight,
        // i18n-ignore a code sample: shows whether the font joins => and != into ligatures
        '=> !=',
        (id) => update((s) => ({ ...s, codeFont: id })),
        (family) => update((s) => ({ ...s, codeFont: INSTALLED_FONT_ID, codeFontInstalled: family })),
        (w) => update((s) => ({ ...s, codeFontWeight: w })),
        'settings.codeFont'
      )}
    </>
  )
}

/** Oh My Posh prompt theme picker: a card grid like the terminal-theme
 *  swatches above it — every `*.omp.json` under %POSH_THEMES_PATH% becomes a
 *  card whose swatch is the real `oh-my-posh print primary` ANSI output.
 *  Previews render through a small queue (oh-my-posh spawns one process per
 *  theme; 100+ themes at once would thrash) with the selected theme first. */
const POSH_PREVIEW_CONCURRENCY = 6

function PoshThemeCard({
  label,
  ansi,
  pending,
  selected,
  colors,
  fontFamily,
  fontSize,
  onSelect
}: {
  label: string
  ansi: string | null | undefined
  pending: boolean
  selected: boolean
  colors: TerminalThemeColors
  fontFamily: string
  fontSize: number
  onSelect: () => void
}): React.JSX.Element {
  const previewTheme = useContext(ThemeHoverContext)
  const showPrompt = (): void => previewTheme({ prompt: { name: label, ansi: ansi ?? null } })
  const spans = useMemo(() => (ansi ? ansiToSpans(ansi) : null), [ansi])
  return (
    <div
      role="button"
      tabIndex={0}
      className={`theme-card ${selected ? 'selected' : ''}`}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect()}
      onMouseEnter={showPrompt}
      onMouseLeave={() => previewTheme(null)}
      onFocus={showPrompt}
      onBlur={() => previewTheme(null)}
    >
      <div
        className="theme-swatch posh-swatch"
        style={{ background: colors.background, color: colors.foreground, fontFamily, fontSize }}
      >
        {spans ? (
          <div className="posh-swatch-line">
            {spans.map((s, i) => (
              <span key={i} style={s.style}>
                {s.text}
              </span>
            ))}
          </div>
        ) : (
          <span className="posh-swatch-empty">{pending ? '…' : label}</span>
        )}
      </div>
      <div className="theme-card-label">
        <span>{label}</span>
        {selected && <Check size={13} className="theme-check" />}
      </div>
    </div>
  )
}

function PoshThemeField(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()
  const [info, setInfo] = useState<{ dir: string | null; exe: string | null; themes: string[] } | null>(null)
  const [previews, setPreviews] = useState<Record<string, string | null>>({})
  const value = settings.terminalPoshTheme ?? ''

  useEffect(() => {
    let live = true
    window.api.term
      .poshThemes()
      .then((r) => { if (live) setInfo(r) })
      .catch(() => undefined)
    return () => { live = false }
  }, [])

  useEffect(() => {
    const themes = info?.themes ?? []
    if (!themes.length) return
    let live = true
    const done = new Set<string>()
    // Selected theme renders first; then the rest fill in through the queue.
    const queue = [value, ...themes].filter((n): n is string => n !== '')
    const worker = async (): Promise<void> => {
      while (queue.length) {
        const name = queue.shift()
        if (!name) break
        if (done.has(name)) continue
        done.add(name)
        const ansi = await window.api.term.poshPreview(name).catch(() => null)
        if (!live) return
        setPreviews((p) => (name in p ? p : { ...p, [name]: ansi }))
      }
    }
    void Promise.all(Array.from({ length: POSH_PREVIEW_CONCURRENCY }, () => worker()))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- value only picks queue order on first run
  }, [info])

  // Custom paths aren't in the themes queue — preview them on their own.
  const isKnown = value === '' || (info?.themes ?? []).includes(value)
  useEffect(() => {
    if (isKnown || !value.trim()) return
    let live = true
    window.api.term
      .poshPreview(value)
      .then((ansi) => { if (live) setPreviews((p) => ({ ...p, [value]: ansi })) })
      .catch(() => undefined)
    return () => { live = false }
  }, [value, isKnown])

  const colors = findTerminalTheme(settings.terminalThemeId).colors
  const [customOpen, setCustomOpen] = useState(false)
  const select = (v: string): void => {
    setCustomOpen(false)
    update((s) => ({ ...s, terminalPoshTheme: v }))
  }
  const cardProps = {
    colors,
    fontFamily: settings.terminalFontFamily,
    fontSize: 10
  }

  return (
    <div className="settings-field" style={{ marginTop: 12 }}>
      <span className="settings-field-label">{t('settings.terminalPoshTheme')}</span>
      <span className="settings-hint">{t('settings.terminalPoshThemeHint')}</span>
      {info && !info.exe && !info.dir && (
        <span className="settings-hint">{t('settings.terminalPoshNotInstalled')}</span>
      )}
      <div className="theme-grid posh-grid" style={{ marginTop: 8 }}>
        <PoshThemeCard
          label={t('settings.terminalPoshDefault')}
          ansi={undefined}
          pending={false}
          selected={value === ''}
          onSelect={() => select('')}
          {...cardProps}
        />
        {(info?.themes ?? []).map((name) => (
          <PoshThemeCard
            key={name}
            label={name}
            ansi={previews[name]}
            pending={!(name in previews)}
            selected={value === name}
            onSelect={() => select(name)}
            {...cardProps}
          />
        ))}
        <PoshThemeCard
          label={t('settings.terminalPoshCustomPath')}
          ansi={!isKnown && value ? (previews[value] ?? null) : undefined}
          pending={!isKnown && !!value && !(value in previews)}
          selected={!isKnown && value !== ''}
          onSelect={() => setCustomOpen(true)}
          {...cardProps}
        />
      </div>
      {(customOpen || !isKnown) && (
        <input
          value={value}
          spellCheck={false}
          placeholder={t('settings.terminalPoshCustomPlaceholder')}
          onChange={(e) => update((s) => ({ ...s, terminalPoshTheme: e.target.value }))}
          style={{ marginTop: 8 }}
        />
      )}
    </div>
  )
}

function ThemeDialog({
  title,
  onClose,
  children
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
}): React.ReactElement {
  const t = useT()
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div
      className="modal-backdrop"
      style={{ zIndex: 1000 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal modal-std">
        <button className="modal-close" title={t('common.close')} aria-label={t('common.close')} onClick={onClose}>
          <X size={15} />
        </button>
        <div className="modal-scroll">
          <div className="modal-title-row" style={{ marginBottom: 14 }}>
            {title}
          </div>
          {children}
        </div>
      </div>
    </div>,
    document.body
  )
}

function DataManagementSection(): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const [importing, setImporting] = useState(false)

  const doImport = async (): Promise<void> => {
    setImporting(true)
    try {
      const picked = await settingsApi.importFile()
      if (!picked) return
      // A password-protected export asks for its password first; cancelling ends here.
      const result = await unlockSettingsImport(picked)
      if (!result) return
      const parsed = parseSettingsImport(result)
      if (!parsed) {
        toast('error', t('settings.importFailed'))
        return
      }
      // Nothing is applied yet: the dialog picks the parts, translates the
      // repository paths and asks about the file's credentials, if it has any.
      useUIStore.getState().openModal({ kind: 'settings-import', settings: parsed.settings, bundle: parsed.bundle })
    } catch {
      toast('error', t('settings.importFailed'))
    } finally {
      setImporting(false)
    }
  }

  return (
    <SettingsCard setting="settings.pageData"
      icon={<ArrowDownUp size={14} />}
      title={t('settings.importExport')}
      description={t('settings.importExportHint')}
    >
      <div className="settings-actions">
        <button className="btn small" onClick={() => void doImport()} disabled={importing}>
          {importing ? <Loader2 size={13} className="spin" /> : <Upload size={13} />}
          {t('settings.importSettings')}
        </button>
        {/* The parts, the credentials opt-in and the password are chosen in the
            export dialog, stacked over Settings like the import one. */}
        <button className="btn small" onClick={() => useUIStore.getState().openModal({ kind: 'settings-export' })}>
          <Download size={13} />
          {t('settings.exportSettings')}
        </button>
      </div>
    </SettingsCard>
  )
}

function WorkspacesPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const createWorkspace = useSettingsStore((s) => s.createWorkspace)
  const renameWorkspace = useSettingsStore((s) => s.renameWorkspace)
  const deleteWorkspace = useSettingsStore((s) => s.deleteWorkspace)
  const switchWorkspace = useSettingsStore((s) => s.switchWorkspace)
  // Over Settings, not instead of it: a modal would close this screen.
  const openDialog = useUIStore((s) => s.openDialog)
  const t = useT()

  const workspaces = settings.workspaces ?? []
  const wsFallback = (): string => interp(t('ws.placeholder'), { n: workspaces.length + 1 })
  const newWorkspace = (): void =>
    openDialog({
      kind: 'input',
      title: t('ws.new'),
      label: t('ws.name'),
      placeholder: wsFallback(),
      submitLabel: t('ws.create'),
      onSubmit: (name) => createWorkspace(name.trim() || wsFallback())
    })
  const editWorkspace = (id: string, current: string): void =>
    openDialog({
      kind: 'input',
      title: t('ws.rename'),
      label: t('ws.name'),
      initial: current,
      submitLabel: t('ws.renameAction'),
      onSubmit: (name) => renameWorkspace(id, name.trim() || current)
    })
  const removeWorkspace = (id: string, name: string): void =>
    openDialog({
      kind: 'confirm',
      title: t('ws.delete'),
      message: interp(t('ws.deleteConfirm'), { name }),
      danger: true,
      confirmLabel: t('ws.deleteAction'),
      onConfirm: () => deleteWorkspace(id)
    })

  return (
    <div className="settings-general">
      <SettingsCard icon={<LayoutGrid size={14} />} title={t('ws.title')} description={t('ws.settingsHint')}>
        <div className="settings-workspace-list">
          {workspaces.map((w) => {
            const isActive = w.id === settings.activeWorkspaceId
            return (
              <div key={w.id} className={`settings-workspace-row ${isActive ? 'active' : ''}`}>
                <button
                  type="button"
                  className="settings-workspace-name"
                  onClick={() => switchWorkspace(w.id)}
                  title={isActive ? t('ws.activeTitle') : t('ws.switchTitle')}
                >
                  <span className="settings-workspace-check">{isActive ? <Check size={13} /> : null}</span>
                  <span className="settings-workspace-label">{w.name}</span>
                  <span className="settings-workspace-count">
                    {interp(t(w.tabs.length === 1 ? 'ws.tabCountOne' : 'ws.tabCountMany'), { n: w.tabs.length })}
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title={t('ws.rename')}
                  onClick={() => editWorkspace(w.id, w.name)}
                >
                  <Pencil size={13} />
                </button>
                {workspaces.length > 1 && (
                  <button
                    type="button"
                    className="icon-btn"
                    title={t('ws.delete')}
                    onClick={() => removeWorkspace(w.id, w.name)}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
        <button type="button" className="btn ghost small" onClick={newWorkspace}>
          <Plus size={13} /> {t('ws.new')}
        </button>
      </SettingsCard>
    </div>
  )
}

/** Miniature schematic of the workspace that mirrors the real layout for the
 *  currently-selected placement / sidebar side / full-height options. */
// Windows shell presets for the integrated terminal. Labels stay in English —
// they are executable names, not copy to translate. 'system' keeps the legacy
// COMSPEC (cmd.exe) behavior.
const TERMINAL_SHELL_OPTIONS: { id: string; label: string }[] = [
  ...WINDOWS_TERMINAL_SHELLS,
  { id: 'system', label: 'System default' } // i18n-ignore platform term
]

/** How a tab group's repositories show in the strip. Keys, so a language switch repaints them. */
const GROUP_TAB_STYLE_OPTIONS: { id: GroupTabStyle; label: TranslationKey; hint: TranslationKey }[] = [
  { id: 'default', label: 'settings.groupTabDefault', hint: 'settings.groupTabDefaultHint' },
  { id: 'short', label: 'settings.groupTabShort', hint: 'settings.groupTabShortHint' },
  { id: 'hover', label: 'settings.groupTabHover', hint: 'settings.groupTabHoverHint' }
]

function LayoutPage(): React.JSX.Element {
  const getRestProps = usePreviewRest()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()
  const placement = settings.terminalPlacement
  const sbSide = settings.sidebarSide
  const rpFull = settings.rightPanelFullHeight

  return (
    <div className="settings-general">
      <SettingsCard
        icon={<PanelBottom size={14} />}
        title={t('settings.layout')}
        description={t('settings.layoutIntro')}
      >
        <label className="settings-field">
          <span className="settings-field-label">{t('settings.uiDensity')}</span>
          <span className="settings-hint">{t('settings.uiDensityHint')}</span>
          <div className="layout-segmented two">
            {(['compact', 'comfortable'] as const).map((density) => (
              <button
                key={density}
                type="button"
                className={`layout-seg-btn ${settings.uiDensity === density ? 'active' : ''}`}
                onClick={() => update((s) => ({ ...s, uiDensity: density }))}
                {...getRestProps({ uiDensity: density })}
              >
                <strong>{t(density === 'compact' ? 'density.compact' : 'density.comfortable')}</strong>
                <span>{t(density === 'compact' ? 'density.compactHint' : 'density.comfortableHint')}</span>
              </button>
            ))}
          </div>
        </label>

        <label className="settings-field">
          <span className="settings-field-label">{t('settings.tabsPosition')}</span>
          <span className="settings-hint">{t('settings.tabsPositionHint')}</span>
          <div className="layout-segmented two">
            {(['top', 'left'] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                className={`layout-seg-btn ${(settings.tabsPosition ?? 'top') === pos ? 'active' : ''}`}
                onClick={() => update((s) => ({ ...s, tabsPosition: pos }))}
                {...getRestProps({ tabsPosition: pos })}
              >
                <strong>{t(pos === 'top' ? 'settings.tabsPositionTop' : 'settings.tabsPositionLeft')}</strong>
                <span>{t(pos === 'top' ? 'settings.tabsPositionTopHint' : 'settings.tabsPositionLeftHint')}</span>
              </button>
            ))}
          </div>
        </label>

        <PreviewOnRest hover={{ scene: 'editing' }}>
          <label className="settings-toggle-card compact" {...getRestProps({ hideDetailsWhileEditing: settings.hideDetailsWhileEditing === false })}>
            <input
              type="checkbox"
              checked={settings.hideDetailsWhileEditing !== false}
              onChange={(e) => update((s) => ({ ...s, hideDetailsWhileEditing: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.hideDetailsWhileEditing')}</strong>
              <span className="settings-hint">{t('settings.hideDetailsWhileEditingHint')}</span>
            </span>
          </label>
        </PreviewOnRest>

        <PreviewOnRest hover={{ scene: 'manyTabs' }}>
          <label className="settings-field">
            <span className="settings-field-label">{t('settings.tabSizing')}</span>
            <span className="settings-hint">{t('settings.tabSizingHint')}</span>
            <div className="layout-segmented two">
              {(['fit', 'fixed'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`layout-seg-btn ${settings.tabSizing === mode ? 'active' : ''}`}
                  onClick={() => update((s) => ({ ...s, tabSizing: mode }))}
                  {...getRestProps({ tabSizing: mode })}
                >
                  <strong>{t(mode === 'fit' ? 'settings.tabSizingFit' : 'settings.tabSizingFixed')}</strong>
                  <span>{t(mode === 'fit' ? 'settings.tabSizingFitHint' : 'settings.tabSizingFixedHint')}</span>
                </button>
              ))}
            </div>
          </label>
        </PreviewOnRest>

        <label className="settings-field">
          <span className="settings-field-label">{t('settings.groupTabStyle')}</span>
          <span className="settings-hint">{t('settings.groupTabStyleHint')}</span>
          <div className="layout-segmented three">
            {GROUP_TAB_STYLE_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                className={`layout-seg-btn ${getGroupTabStyle(settings.groupTabStyle) === o.id ? 'active' : ''}`}
                onClick={() => update((s) => ({ ...s, groupTabStyle: o.id }))}
                {...getRestProps({ groupTabStyle: o.id })}
              >
                <strong>{t(o.label)}</strong>
                <span>{t(o.hint)}</span>
              </button>
            ))}
          </div>
        </label>
        {getGroupTabStyle(settings.groupTabStyle) === 'hover' && (
          <label className="settings-field">
            <span className="settings-field-label">{t('settings.groupVisibleRepos')}</span>
            <span className="settings-hint">{t('settings.groupVisibleReposHint')}</span>
            <input
              type="number"
              className="settings-number"
              min={GROUP_VISIBLE_MIN}
              max={GROUP_VISIBLE_MAX}
              value={getGroupVisibleLimit(settings.groupVisibleRepos)}
              onChange={(e) => {
                const n = Number(e.target.value)
                if (e.target.value !== '' && Number.isFinite(n)) {
                  update((s) => ({ ...s, groupVisibleRepos: getGroupVisibleLimit(n) }))
                }
              }}
            />
          </label>
        )}

        <label className="settings-field">
          <span className="settings-field-label">{t('settings.sidebarSide')}</span>
          <span className="settings-hint">{t('settings.sidebarSideHint')}</span>
          <div className="layout-segmented two">
            {(['left', 'right'] as const).map((side) => (
              <button
                key={side}
                type="button"
                className={`layout-seg-btn ${sbSide === side ? 'active' : ''}`}
                onClick={() => update((s) => ({ ...s, sidebarSide: side }))}
                {...getRestProps({ sidebarSide: side })}
              >
                <strong>{t(side === 'left' ? 'settings.sidebarLeft' : 'settings.sidebarRight')}</strong>
              </button>
            ))}
          </div>
        </label>

        <label className="settings-field">
          <span className="settings-field-label">{t('settings.sidebarSections')}</span>
          <span className="settings-hint">{t('settings.sidebarSectionsHint')}</span>
          {/* Thirteen one-word switches: two columns halve the scroll. */}
          <div className="settings-toggle-list two">
            {SIDEBAR_SECTIONS.map((sec) => (
              <label
                key={sec.id}
                className="settings-toggle-card"
                {...getRestProps({ sidebarHidden: toggleSection(settings.sidebarHidden, sec.id) })}
              >
                <input
                  type="checkbox"
                  checked={!settings.sidebarHidden?.includes(sec.id)}
                  onChange={() => update((s) => ({ ...s, sidebarHidden: toggleSection(s.sidebarHidden, sec.id) }))}
                />
                <span className="settings-toggle-control" aria-hidden="true">
                  <span className="settings-toggle-thumb" />
                </span>
                <span className="settings-toggle-copy">
                  <strong>{t(sec.labelKey)}</strong>
                </span>
              </label>
            ))}
          </div>
        </label>

        <div className="settings-toggle-list">
          <label className="settings-toggle-card" {...getRestProps({ worktreeShortLabels: settings.worktreeShortLabels === false })}>
            <input
              type="checkbox"
              checked={settings.worktreeShortLabels !== false}
              onChange={(e) => update((s) => ({ ...s, worktreeShortLabels: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.worktreeShortLabels')}</strong>
              <span className="settings-hint">{t('settings.worktreeShortLabelsHint')}</span>
            </span>
          </label>
          <label className={`settings-toggle-card ${placement !== 'bottom' ? 'disabled' : ''}`} {...getRestProps(placement === 'bottom' ? { rightPanelFullHeight: !rpFull } : null)}>
            <input
              type="checkbox"
              checked={rpFull}
              disabled={placement !== 'bottom'}
              onChange={(e) => update((s) => ({ ...s, rightPanelFullHeight: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.rightPanelFullHeight')}</strong>
              <span className="settings-hint">{t('settings.rightPanelFullHeightHint')}</span>
            </span>
          </label>
        </div>
      </SettingsCard>

      <SettingsCard icon={<PanelTop size={14} />} title={t('settings.layoutChrome')}>
        <div className="settings-toggle-list">
          <label className="settings-toggle-card" {...getRestProps({ avatarMotion: !settings.avatarMotion })}>
            <input
              type="checkbox"
              checked={settings.avatarMotion}
              onChange={(e) => update((s) => ({ ...s, avatarMotion: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.avatarMotion')}</strong>
              <span className="settings-hint">{t('settings.avatarMotionHint')}</span>
            </span>
          </label>
          <label className="settings-toggle-card" {...getRestProps({ todosHideDone: !settings.todosHideDone })}>
            <input
              type="checkbox"
              checked={settings.todosHideDone}
              onChange={(e) => update((s) => ({ ...s, todosHideDone: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.todosHideDone')}</strong>
              <span className="settings-hint">{t('settings.todosHideDoneHint')}</span>
            </span>
          </label>
          <label className="settings-toggle-card" {...getRestProps({ groupBranches: !settings.groupBranches })}>
            <input
              type="checkbox"
              checked={settings.groupBranches}
              onChange={(e) => update((s) => ({ ...s, groupBranches: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.groupBranches')}</strong>
              <span className="settings-hint">{t('settings.groupBranchesHint')}</span>
            </span>
          </label>
        </div>

        <div className="settings-field">
          <span className="settings-field-label">{t('settings.resetPanelSizes')}</span>
          <span className="settings-hint">{t('settings.resetPanelSizesHint')}</span>
          <button
            type="button"
            className="btn small layout-reset-btn"
            onClick={() => {
              useUIStore.getState().resetLayout()
              useUIStore.getState().toast('success', t('settings.resetPanelSizesDone'))
            }}
          >
            <RotateCcw size={13} /> {t('settings.resetPanelSizes')}
          </button>
        </div>
      </SettingsCard>
    </div>
  )
}

function GeneralPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard
        icon={<Settings2 size={14} />}
        title={t('settings.general')}
        description={t('settings.generalIntro')}
      >
        <label className="settings-field">
          <span className="settings-field-label">{t('settings.language')}</span>
          <LanguagePicker
            value={settings.language}
            // Switch once the dictionary is in, so the UI flips straight to the new
            // language instead of passing through English.
            onChange={(language) =>
              void loadLocale(language).then(() => update((s) => ({ ...s, language })))
            }
          />
        </label>

        <div className="settings-grid">
          <label className="settings-field">
            <span className="settings-field-label">{t('settings.tabRepoLabel')}</span>
            <select
              value={settings.tabRepoLabel ?? 'both'}
              onChange={(e) => update((s) => ({ ...s, tabRepoLabel: e.target.value as TabRepoLabel }))}
            >
              <option value="both">{t('settings.tabRepoLabel.both')}</option>
              <option value="name">{t('settings.tabRepoLabel.name')}</option>
              <option value="image">{t('settings.tabRepoLabel.image')}</option>
            </select>
            <span className="settings-hint">{t('settings.tabRepoLabelHint')}</span>
          </label>

          <label className="settings-field">
            <span className="settings-field-label">{t('settings.warnOnClose')}</span>
            <select
              value={settings.warnOnClose ?? 'always'}
              onChange={(e) => update((s) => ({ ...s, warnOnClose: e.target.value as AppSettings['warnOnClose'] }))}
            >
              <option value="always">{t('settings.warnOnClose.always')}</option>
              <option value="wip">{t('settings.warnOnClose.wip')}</option>
              <option value="never">{t('settings.warnOnClose.never')}</option>
            </select>
            <span className="settings-hint">{t('settings.warnOnCloseHint')}</span>
          </label>
        </div>

        <div className="settings-toggle-list">
          <label className="settings-toggle-card">
            <input
              type="checkbox"
              checked={settings.desktopNotifications ?? false}
              onChange={(e) => update((s) => ({ ...s, desktopNotifications: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.desktopNotifications')}</strong>
              <span className="settings-hint">{t('settings.desktopNotificationsHint')}</span>
            </span>
          </label>

          <label className="settings-toggle-card">
            <input
              type="checkbox"
              checked={settings.autoOpenChangelog}
              onChange={(e) => update((s) => ({ ...s, autoOpenChangelog: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.autoOpenChangelog')}</strong>
              <span className="settings-hint">{t('settings.autoOpenChangelogHint')}</span>
            </span>
          </label>
        </div>
      </SettingsCard>
    </div>
  )
}

/**
 * Appearance → Graph: how much history loads, what a row shows, and how the
 * lanes are drawn. The first two came from General, the drawing from the Graph
 * tab Themes used to have — all of it is about the one view. Group refs by
 * prefix folds the sidebar's lists, not the graph, so it went to Layout.
 */
function GraphPage(): React.JSX.Element {
  const getRestProps = usePreviewRest()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard
        icon={<History size={14} />}
        title={t('settings.graphHistory')}
        setting="settings.pageGraph"
        description={t('settings.graphIntro')}
      >
        <div className="settings-grid two">
          <label className="settings-field">
            <span className="settings-field-label">{t('settings.initialCommitCount')}</span>
            <NumberField
              min={50}
              max={5000}
              step={50}
              value={settings.initialCommitCount}
              onChange={(n) => update((s) => ({ ...s, initialCommitCount: n }))}
            />
            <span className="settings-hint">{t('settings.initialCommitCountHint')}</span>
          </label>

          <label className="settings-field">
            <span className="settings-field-label">{t('settings.loadMoreCount')}</span>
            <NumberField
              min={50}
              max={5000}
              step={50}
              value={settings.loadMoreCount}
              onChange={(n) => update((s) => ({ ...s, loadMoreCount: n }))}
            />
          </label>
        </div>

        <div className="settings-toggle-list">
          <label className="settings-toggle-card">
            <input
              type="checkbox"
              checked={settings.autoLoadOnScroll}
              onChange={(e) => update((s) => ({ ...s, autoLoadOnScroll: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.autoLoadOnScroll')}</strong>
              <span className="settings-hint">{t('settings.autoLoadOnScrollHint')}</span>
            </span>
          </label>
        </div>
      </SettingsCard>

      <SettingsCard icon={<Rows3 size={14} />} title={t('settings.graphRows')}>
        <div className="settings-toggle-list">
          <label className="settings-toggle-card" {...getRestProps({ relativeDates: !settings.relativeDates })}>
            <input
              type="checkbox"
              checked={settings.relativeDates}
              onChange={(e) => update((s) => ({ ...s, relativeDates: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.relativeDates')}</strong>
              <span className="settings-hint">{t('settings.relativeDatesHint')}</span>
            </span>
          </label>

          <label className="settings-toggle-card" {...getRestProps({ commitAvatars: !settings.commitAvatars })}>
            <input
              type="checkbox"
              checked={settings.commitAvatars}
              onChange={(e) => update((s) => ({ ...s, commitAvatars: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.commitAvatars')}</strong>
              <span className="settings-hint">{t('settings.commitAvatarsHint')}</span>
            </span>
          </label>

          <label className="settings-toggle-card" {...getRestProps(settings.commitAvatars ? { githubAvatars: !settings.githubAvatars } : null)}>
            <input
              type="checkbox"
              // Show avatars is the master switch: off, nothing is looked up anywhere.
              disabled={!settings.commitAvatars}
              checked={settings.commitAvatars && settings.githubAvatars}
              onChange={(e) => update((s) => ({ ...s, githubAvatars: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.githubAvatars')}</strong>
              <span className="settings-hint">{t('settings.githubAvatarsHint')}</span>
            </span>
          </label>
        </div>
      </SettingsCard>

      <GraphStyleSection />
    </div>
  )
}

/** Git & sync → Sync: how often GitHuttBr asks the remotes. */
function GitSyncPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard icon={<RefreshCw size={14} />} title={t('settings.gitSync')}>
        <div className="settings-grid two settings-grid-numbers">
          <label className="settings-field">
            <span className="settings-field-label">{t('settings.autoFetch')}</span>
            <NumberField
              min={0}
              max={120}
              value={settings.autoFetchMinutes}
              onChange={(n) => update((s) => ({ ...s, autoFetchMinutes: n }))}
            />
            <span className="settings-hint">{t('settings.autoFetchHint')}</span>
          </label>
          <label className="settings-field">
            <span className="settings-field-label">{t('settings.missionRefresh')}</span>
            <NumberField
              min={MISSION_REFRESH_MIN_S}
              max={3600}
              value={settings.missionRefreshSeconds ?? MISSION_REFRESH_MIN_S}
              onChange={(n) => update((s) => ({ ...s, missionRefreshSeconds: Math.max(MISSION_REFRESH_MIN_S, n) }))}
            />
            <span className="settings-hint">{t('settings.missionRefreshHint')}</span>
          </label>
        </div>
      </SettingsCard>
    </div>
  )
}

/** Git & sync → Merging: merge commits, and resolutions git remembers. */
function MergePage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard icon={<GitMerge size={14} />} title={t('settings.gitMerging')}>
        <label className="settings-toggle-card">
          <input
            type="checkbox"
            checked={settings.mergeCommit}
            onChange={(e) => update((s) => ({ ...s, mergeCommit: e.target.checked }))}
          />
          <span className="settings-toggle-control" aria-hidden="true">
            <span className="settings-toggle-thumb" />
          </span>
          <span className="settings-toggle-copy">
            <strong>{t('settings.mergeCommit')}</strong>
            <span className="settings-hint">{t('settings.mergeCommitHint')}</span>
          </span>
        </label>
      </SettingsCard>

      <SettingsCard icon={<Repeat2 size={14} />} title={t('rerere.title')} description={t('rerere.intro')}>
        <RerereCard />
      </SettingsCard>
    </div>
  )
}

/** Git & sync → Pull request review. */
function PrReviewPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard icon={<Eye size={14} />} title={t('settings.prReview')}>
        <label className="settings-toggle-card">
          <input
            type="checkbox"
            checked={settings.prAutoMarkViewed === true}
            onChange={(e) => {
              const on = e.target.checked
              update((s) => ({ ...s, prAutoMarkViewed: on }))
            }}
          />
          <span className="settings-toggle-control" aria-hidden="true">
            <span className="settings-toggle-thumb" />
          </span>
          <span className="settings-toggle-copy">
            <strong>{t('settings.prAutoMark')}</strong>
            <span className="settings-hint">{t('settings.prAutoMarkHint')}</span>
          </span>
        </label>
        <div className="settings-grid two settings-grid-numbers">
          <label className="settings-field">
            <span className="settings-field-label">{t('settings.prAutoMarkSeconds')}</span>
            <NumberField
              min={AUTO_VIEWED_MIN_S}
              max={AUTO_VIEWED_MAX_S}
              value={getAutoViewedSeconds(settings.prAutoMarkViewedSeconds)}
              onChange={(n) => update((s) => ({ ...s, prAutoMarkViewedSeconds: getAutoViewedSeconds(n) }))}
            />
            <span className="settings-hint">{t('settings.prAutoMarkSecondsHint')}</span>
          </label>
        </div>
      </SettingsCard>

      <ItemCommentSettings />
    </div>
  )
}

/** Git & sync → Editor & diff: the programs GitHuttBr hands files to. */
function GitToolsPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard
        icon={<GitCompareArrows size={14} />}
        title={t('difftool.title')}
        description={t('difftool.intro')}
      >
        <DiffToolCard />
      </SettingsCard>

      <SettingsCard
        icon={<SquarePen size={14} />}
        title={t('settings.editor')}
        description={t('settings.editorHint')}
      >
        <EditorCard />
      </SettingsCard>

      <SettingsCard
        icon={<AppWindow size={14} />}
        title={t('settings.defaultOpenApp')}
        description={t('settings.defaultOpenAppHint')}
      >
        <div className="settings-app-picker">
          <span className="settings-app-picker-name">
            <ExternalLink size={13} />
            {settings.defaultOpenApp?.name ?? t('settings.noAppSet')}
          </span>
          <button
            type="button"
            className="btn ghost small"
            onClick={async () => {
              const app = await shellApi.pickApplication()
              if (app) update((s) => ({ ...s, defaultOpenApp: app }))
            }}
          >
            {t('settings.chooseApp')}
          </button>
          {settings.defaultOpenApp && (
            <button
              type="button"
              className="icon-btn"
              title={t('settings.clearApp')}
              onClick={() => update((s) => ({ ...s, defaultOpenApp: undefined }))}
            >
              <X size={13} />
            </button>
          )}
        </div>
      </SettingsCard>
    </div>
  )
}

/** System → Code analyzers: when the project's own toolchain may run, and its launch.json. */
function AnalyzersPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard
        icon={<ScanSearch size={14} />}
        title={t('settings.analyzerMode')}
        description={t('settings.analyzerModeHint')}
      >
        <label>
          <select
            value={settings.analyzerMode ?? 'onOpen'}
            onChange={(e) => update((s) => ({ ...s, analyzerMode: e.target.value as AnalyzerMode }))}
          >
            <option value="onOpen">{t('settings.analyzerOnOpen')}</option>
            <option value="manual">{t('settings.analyzerManual')}</option>
            <option value="off">{t('settings.analyzerOff')}</option>
          </select>
        </label>
      </SettingsCard>

      <SettingsCard icon={<Terminal size={14} />} title={t('settings.launchTitle')}>
        <label className="settings-toggle-card">
          <input
            type="checkbox"
            checked={settings.enableLaunchJson}
            onChange={(e) => update((s) => ({ ...s, enableLaunchJson: e.target.checked }))}
          />
          <span className="settings-toggle-control" aria-hidden="true">
            <span className="settings-toggle-thumb" />
          </span>
          <span className="settings-toggle-copy">
            <strong>{t('settings.launchEnabled')}</strong>
            <span className="settings-hint">{t('settings.launchEnabledHint')}</span>
          </span>
        </label>
      </SettingsCard>
    </div>
  )
}

/**
 * The `rerere.*` switches. Like the diff tool, these are git's own config keys,
 * written globally — someone who wants git to remember their resolutions wants
 * that in the terminal too.
 */
function RerereCard(): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const repoPath = useSettingsRepo()?.path ?? null
  const [status, setStatus] = useState<RerereStatus | null>(null)

  const reload = useCallback(async (): Promise<void> => {
    if (!repoPath) return
    setStatus(await gitApi.rerereStatus(repoPath).catch(() => null))
  }, [repoPath])
  useEffect(() => {
    void reload()
  }, [reload])

  if (!repoPath) return <p className="settings-hint">{t('settings.needsRepo')}</p>
  if (!status) return <p className="settings-hint">{t('common.loading')}</p>

  const save = (values: { enabled?: boolean; autoUpdate?: boolean }): void => {
    setStatus({ ...status, ...values })
    void gitApi
      .setRerere(repoPath, values)
      .then(reload)
      .catch((err) => toast('error', String(err)))
  }

  return (
    <>
      <label className="settings-toggle-card">
        <input type="checkbox" checked={status.enabled} onChange={(e) => save({ enabled: e.target.checked })} />
        <span className="settings-toggle-control" aria-hidden="true">
          <span className="settings-toggle-thumb" />
        </span>
        <span className="settings-toggle-copy">
          <strong>{t('rerere.enable')}</strong>
          <span className="settings-hint">{t('rerere.enableHint')}</span>
        </span>
      </label>

      {status.enabled && (
        <label className="settings-toggle-card">
          <input type="checkbox" checked={status.autoUpdate} onChange={(e) => save({ autoUpdate: e.target.checked })} />
          <span className="settings-toggle-control" aria-hidden="true">
            <span className="settings-toggle-thumb" />
          </span>
          <span className="settings-toggle-copy">
            <strong>{t('rerere.autoUpdate')}</strong>
            <span className="settings-hint">{t('rerere.autoUpdateHint')}</span>
          </span>
        </label>
      )}

      <div className="settings-app-picker">
        <span className="settings-app-picker-name">
          {interp(t('rerere.recorded'), { n: String(status.recorded) })}
        </span>
        <button
          type="button"
          className="btn ghost small"
          disabled={!status.recorded}
          onClick={() => {
            void gitApi.rerereClear(repoPath).then(() => {
              toast('success', t('rerere.cleared'))
              void reload()
            })
          }}
        >
          {t('rerere.clear')}
        </button>
      </div>
      {status.perRepo && <p className="settings-hint">{t('rerere.perRepo')}</p>}
    </>
  )
}

/**
 * Chooses `diff.tool` and `merge.tool`. The lists come from git itself, so a
 * tool someone added by hand with `difftool.<name>.cmd` shows up here without
 * GitHuttBr knowing anything about it.
 *
 * Needs a repository only because git config is read through one — the values
 * are written globally, since a favourite comparison app is a property of the
 * person, not of one checkout.
 */
function DiffToolCard(): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const repoPath = useSettingsRepo()?.path ?? null
  const [cfg, setCfg] = useState<DiffToolConfig | null>(null)

  useEffect(() => {
    if (!repoPath) return
    void diffToolApi
      .config(repoPath)
      .then(setCfg)
      .catch(() => setCfg(null))
  }, [repoPath])

  if (!repoPath) return <p className="settings-hint">{t('settings.needsRepo')}</p>
  if (!cfg) return <p className="settings-hint">{t('common.loading')}</p>

  const save = (values: { diffTool?: string; mergeTool?: string; keepBackup?: boolean }): void => {
    setCfg({ ...cfg, ...values })
    void diffToolApi.set(repoPath, values).catch((err) => toast('error', String(err)))
  }

  const picker = (
    label: string,
    value: string,
    tools: DiffToolInfo[],
    onPick: (id: string) => void
  ): React.JSX.Element => (
    <label className="settings-field">
      <span className="settings-field-label">{label}</span>
      <select value={value} onChange={(e) => onPick(e.target.value)}>
        <option value="">{t('difftool.none')}</option>
        {/* A configured tool git cannot find still has to appear, or selecting
            the dropdown would silently change the user's config. */}
        {value && !tools.some((tool) => tool.id === value) && <option value={value}>{value}</option>}
        {tools.map((tool) => (
          <option key={tool.id} value={tool.id}>
            {tool.available ? tool.id : `${tool.id} — ${t('difftool.notInstalled')}`}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <>
      <div className="form-row two">
        {picker(t('difftool.diffTool'), cfg.diffTool, cfg.diffTools, (diffTool) => save({ diffTool }))}
        {picker(t('difftool.mergeTool'), cfg.mergeTool, cfg.mergeTools, (mergeTool) => save({ mergeTool }))}
      </div>
      <p className="settings-hint">{t('difftool.scopeHint')}</p>
      <label className="settings-toggle-card">
        <input type="checkbox" checked={cfg.keepBackup} onChange={(e) => save({ keepBackup: e.target.checked })} />
        <span className="settings-toggle-control" aria-hidden="true">
          <span className="settings-toggle-thumb" />
        </span>
        <span className="settings-toggle-copy">
          <strong>{t('difftool.keepBackup')}</strong>
          <span className="settings-hint">{t('difftool.keepBackupHint')}</span>
        </span>
      </label>
    </>
  )
}

/**
 * Picks the external editor used by every "Open in <editor>" action. Detection
 * runs each time the card mounts rather than being cached: installing an editor
 * while GitHuttBr is open should be one settings visit away, not a restart.
 */
function EditorCard(): React.JSX.Element {
  const editor = useSettingsStore((s) => s.settings.editor)
  const update = useSettingsStore((s) => s.update)
  const t = useT()
  const [found, setFound] = useState<DetectedEditor[]>([])

  useEffect(() => {
    void editorApi.detect().then(setFound)
  }, [])

  const custom = editor?.id === 'custom'
  const setEditor = (next: EditorSetting | undefined): void => update((s) => ({ ...s, editor: next }))

  const pick = (value: string): void => {
    if (value === 'none') return setEditor(undefined)
    if (value === 'custom') {
      return setEditor({ id: 'custom', name: t('settings.editorCustom'), command: '', source: 'cli', fileArgs: '{path}', folderArgs: '{path}' })
    }
    const hit = found.find((f) => f.id === value)
    if (hit) setEditor({ id: hit.id, name: hit.name, command: hit.command, source: hit.source })
  }

  return (
    <>
      <label className="settings-field">
        <span className="settings-field-label">{t('settings.editorChoice')}</span>
        <select value={editor?.id ?? 'none'} onChange={(e) => pick(e.target.value)}>
          <option value="none">{t('settings.editorNone')}</option>
          {found.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
          <option value="custom">{t('settings.editorCustom')}</option>
        </select>
      </label>

      {editor && !custom && editor.source === 'app' && (
        <p className="settings-hint">{interp(t('settings.editorNoCli'), { app: editor.name })}</p>
      )}

      {custom && editor && (
        <div className="form-row two">
          <label>
            {t('settings.editorCommand')}
            <input
              value={editor.command}
              placeholder="/usr/local/bin/code"
              onChange={(e) => setEditor({ ...editor, command: e.target.value })}
            />
          </label>
          <label>
            {t('settings.editorName')}
            <input value={editor.name} onChange={(e) => setEditor({ ...editor, name: e.target.value })} />
          </label>
          <label>
            {t('settings.editorFileArgs')}
            <input
              value={editor.fileArgs ?? ''}
              placeholder={/* i18n-ignore CLI argv template */ '-g {path}:{line}:{col}'}
              onChange={(e) => setEditor({ ...editor, fileArgs: e.target.value })}
            />
          </label>
          <label>
            {t('settings.editorFolderArgs')}
            <input
              value={editor.folderArgs ?? ''}
              placeholder={/* i18n-ignore CLI argv template */ '{path}'}
              onChange={(e) => setEditor({ ...editor, folderArgs: e.target.value })}
            />
          </label>
        </div>
      )}
      {custom && <p className="settings-hint">{t('settings.editorArgsHint')}</p>}
    </>
  )
}

type KeychainStatus = { consent: KeychainConsent; available: boolean | null; weakBackend: boolean }

function KeychainCard(): React.JSX.Element {
  const [status, setStatus] = useState<{
    consent: KeychainConsent
    available: boolean | null
    weakBackend: boolean
  } | null>(null)
  const [unreadable, setUnreadable] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const load = useSettingsStore((s) => s.load)
  const t = useT()

  const refresh = (): void => {
    void keychainApi.status().then(setStatus)
    void settingsApi
      .secretsState()
      .then((s) => setUnreadable(s.unreadable))
      .catch(() => setUnreadable(false))
  }
  useEffect(refresh, [])

  // Reading the store again is an unlock: the OS may ask for the keychain now.
  const retry = async (): Promise<void> => {
    setRetrying(true)
    try {
      await load({ unlock: true }).catch(reportLoadFailure)
    } finally {
      setRetrying(false)
      refresh()
    }
  }

  // Destructive for whoever could read the old store, so it is asked first and
  // says what happens to it: kept beside the new one as a backup, for a while.
  const askReplace = (): void =>
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('keychain.replaceStoreTitle'),
      message: t('keychain.replaceStoreMessage'),
      danger: true,
      confirmLabel: t('keychain.replaceStore'),
      onConfirm: () =>
        void settingsApi
          .replaceUnreadableStore()
          .then(() => load({ unlock: true }).catch(reportLoadFailure))
          .catch(() => undefined)
          .finally(refresh)
    })

  const set = async (granted: boolean): Promise<void> => {
    await keychainApi.set(granted)
    // Enabling also unlocks whatever is already stored, so the token fields
    // stop looking empty; disabling re-reads what is left in memory. Both ask
    // for the tokens explicitly: a plain read never carries the decrypted
    // ones, and a declined keychain is never prompted for.
    await load({ unlock: true }).catch(reportLoadFailure)
    refresh()
  }

  const consent = status?.consent ?? 'unset'
  const message =
    consent === 'granted'
      ? status?.available === false
        ? t('keychain.statusUnavailable')
        : t('keychain.statusGranted')
      : consent === 'declined'
        ? t('keychain.statusDeclined')
        : t('keychain.statusUnset')

  return (
    <>
      <SettingsCard icon={<KeyRound size={14} />} title={t('keychain.settingsTitle')}>
        <div className="kc-status">
          <span className={`kc-dot ${consent}`} />
          <span className="settings-hint kc-status-text">{message}</span>
          {consent === 'granted' ? (
            <button className="btn ghost small" onClick={() => void set(false)}>
              {t('keychain.disable')}
            </button>
          ) : (
            <button className="btn ghost small" onClick={() => void set(true)}>
              {t('keychain.enable')}
            </button>
          )}
        </div>
        {consent === 'granted' && status?.weakBackend && (
          <div className="kc-status" role="alert">
            <span className="kc-dot declined" />
            <span className="settings-hint kc-status-text">{t('keychain.weakBackend')}</span>
          </div>
        )}
        {unreadable && (
          <div className="kc-status" role="alert">
            <span className="kc-dot declined" />
            <span className="settings-hint kc-status-text">{t('keychain.storeUnreadable')}</span>
            <button className="btn ghost small" disabled={retrying} onClick={() => void retry()}>
              {retrying && <Loader2 size={12} className="spin" />}
              {t('modal.retry')}
            </button>
            <button className="btn ghost small" onClick={askReplace}>
              {t('keychain.replaceStore')}
            </button>
          </div>
        )}
      </SettingsCard>
    </>
  )
}

/** One fact in the Security page's status strip. */
function SecurityStatus({ tone, children }: { tone: 'ok' | 'warn' | 'off'; children: ReactNode }): React.JSX.Element {
  return (
    <span className={`settings-pill ${tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : ''}`}>
      {tone === 'ok' ? <Check size={11} /> : tone === 'warn' ? <AlertTriangle size={11} /> : <Circle size={9} />}
      {children}
    </span>
  )
}

/** Access & security → Confirmations: what is asked first — and, on top, what is protected right now. */
function SecurityPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()
  const [keychain, setKeychain] = useState<KeychainStatus | null>(null)
  useEffect(() => {
    void keychainApi.status().then(setKeychain)
  }, [])

  const keychainState: { tone: 'ok' | 'warn' | 'off'; key: TranslationKey } =
    keychain?.consent === 'granted'
      ? keychain.available === false
        ? { tone: 'warn', key: 'settings.secKeychainUnavailable' }
        : { tone: 'ok', key: 'settings.secKeychainOn' }
      : keychain?.consent === 'declined'
        ? { tone: 'warn', key: 'settings.secKeychainOff' }
        : { tone: 'off', key: 'settings.secKeychainUnset' }

  return (
    <div className="settings-general">
      {/* What is true right now, before any of the switches below. */}
      <div className="settings-status-strip" role="status">
        <SecurityStatus tone={settings.maskSecrets ? 'ok' : 'warn'}>
          {t(settings.maskSecrets ? 'settings.secMaskOn' : 'settings.secMaskOff')}
        </SecurityStatus>
        <SecurityStatus tone={keychain ? keychainState.tone : 'off'}>{t(keychainState.key)}</SecurityStatus>
        <SecurityStatus tone={settings.confirmForcePush ? 'ok' : 'warn'}>
          {t(settings.confirmForcePush ? 'settings.secForcePushOn' : 'settings.secForcePushOff')}
          {!settings.confirmForcePush && <em className="settings-pill-note">{t('settings.secRecommended')}</em>}
        </SecurityStatus>
      </div>

      <SettingsCard icon={<AlertTriangle size={14} />} title={t('settings.secAskTitle')}>
        <div className="settings-toggle-list">
          <label className="settings-toggle-card">
            <input
              type="checkbox"
              checked={settings.confirmForcePush}
              onChange={(e) => update((s) => ({ ...s, confirmForcePush: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.confirmForcePush')}</strong>
              <span className="settings-hint">{t('settings.confirmForcePushHint')}</span>
            </span>
          </label>
        </div>

        <label className="settings-field">
          <span className="settings-field-label">{t('settings.largeFileWarn')}</span>
          <NumberField
            min={0}
            value={Math.round((settings.largeFileKb ?? 0) / 1024)}
            onChange={(mb) => update((s) => ({ ...s, largeFileKb: mb * 1024 }))}
            style={{ maxWidth: 120 }}
          />
          <span className="settings-hint">{t('settings.largeFileWarnHint')}</span>
        </label>

        {/* Not a switch: these always ask, and the row says so where people look for it. */}
        <div className="settings-readonly-row">
          <Lock size={13} />
          <span className="settings-toggle-copy">
            <strong>{t('settings.secAlwaysAsk')}</strong>
            <span className="settings-hint">{t('settings.secAlwaysAskHint')}</span>
          </span>
        </div>
        <span className="settings-hint" style={{ display: 'block', marginTop: 8 }}>{t('settings.protectedBranchesMoved')}</span>
      </SettingsCard>
    </div>
  )
}

/** Access & security → Vault & keychain: where the secrets are kept. */
function SecretsPage(): React.JSX.Element {
  const openPageTab = useSettingsStore((s) => s.openPageTab)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard icon={<KeyRound size={14} />} title={t('settings.vault')}>
        <div>
          <button className="btn ghost small" onClick={() => openPageTab({ type: 'vault' })}>
            <KeyRound size={13} /> {t('settings.openVault')}
          </button>
          <span className="settings-hint" style={{ display: 'block', marginTop: 6 }}>{t('settings.openVaultHint')}</span>
        </div>
      </SettingsCard>

      <KeychainCard />
    </div>
  )
}

/** Access & security → Privacy: what is hidden, and what a comment may load. */
function PrivacyPage(): React.JSX.Element {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const t = useT()

  return (
    <div className="settings-general">
      <SettingsCard icon={<EyeOff size={14} />} title={t('settings.privacyTitle')}>
        <div className="settings-toggle-list">
          <label className="settings-toggle-card">
            <input
              type="checkbox"
              checked={settings.maskSecrets}
              onChange={(e) => update((s) => ({ ...s, maskSecrets: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.maskSecrets')}</strong>
              <span className="settings-hint">{t('settings.maskSecretsHint')}</span>
            </span>
          </label>

          <label className="settings-toggle-card">
            <input
              type="checkbox"
              checked={settings.commentImagesFromOtherSites}
              onChange={(e) => update((s) => ({ ...s, commentImagesFromOtherSites: e.target.checked }))}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('settings.commentImagesFromOtherSites')}</strong>
              <span className="settings-hint">{t('settings.commentImagesFromOtherSitesHint')}</span>
            </span>
          </label>
        </div>
      </SettingsCard>
    </div>
  )
}

function ShortcutsPage(): React.JSX.Element {
  return (
    <div className="settings-general">
      <ShortcutEditor />
    </div>
  )
}

/** Folders GitHuttBr walks looking for repositories. The editor itself is shared
 *  with the Scanned repositories dialog. */
function ScanRootsSection(): React.JSX.Element {
  const t = useT()
  return (
    <SettingsCard
      icon={<FolderSearch size={14} />}
      title={t('repos.scanRoots')}
      description={t('repos.scanRootsHint')}
    >
      <ScanRootsEditor />
    </SettingsCard>
  )
}

/**
 * Data & backup's danger list: what can be wiped and not brought back. Kept
 * apart from import and export, so a click meant for a backup never lands here.
 */
function DangerZoneSection(): React.JSX.Element {
  const t = useT()
  const count = useSettingsStore((s) => s.settings.recentRepos.length)
  const update = useSettingsStore((s) => s.update)
  const toast = useUIStore((s) => s.toast)

  const askClearRecent = (): void =>
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('settings.clearRecentRepos'),
      message: interp(t('settings.clearRecentConfirm'), { n: count }),
      danger: true,
      confirmLabel: t('settings.clearRecentRepos'),
      onConfirm: () => {
        update((s) => ({ ...s, recentRepos: [] }))
        toast('success', t('settings.recentCleared'))
      }
    })

  return (
    <SettingsCard
      tone="danger"
      icon={<AlertTriangle size={14} />}
      title={t('settings.dangerZone')}
      description={t('settings.dangerZoneHint')}
    >
      <ul className="settings-danger-list">
        <li>
          <span className="settings-toggle-copy">
            <strong>
              <Database size={13} /> {t('settings.cachedReposTitle')}
            </strong>
            <span className="settings-hint">{t('settings.cachedReposHint')}</span>
            <span className="settings-hint">
              {count === 0 ? t('settings.noCachedRepos') : interp(t('settings.nCached'), { n: count })}
            </span>
          </span>
          <button className="btn ghost small danger" onClick={askClearRecent} disabled={count === 0}>
            <Trash2 size={13} />
            {t('settings.clearRecentRepos')}
          </button>
        </li>
      </ul>
    </SettingsCard>
  )
}

const EVENT_KEYS: Record<ActivityEvent, TranslationKey> = {
  commit: 'activityEvent.commit',
  amend: 'activityEvent.amend',
  push: 'activityEvent.push',
  pull: 'activityEvent.pull',
  fetch: 'activityEvent.fetch',
  branchCreate: 'activityEvent.branchCreate',
  branchDelete: 'activityEvent.branchDelete',
  merge: 'activityEvent.merge',
  rebase: 'activityEvent.rebase',
  stash: 'activityEvent.stash',
  stashPop: 'activityEvent.stashPop',
  conflictResolved: 'activityEvent.conflictResolved',
  tagCreate: 'activityEvent.tagCreate',
  cherryPick: 'activityEvent.cherryPick',
  revert: 'activityEvent.revert',
  repoOpen: 'activityEvent.repoOpen',
  clone: 'activityEvent.clone',
  init: 'activityEvent.init'
}

const RETENTION_OPTIONS: { labelKey: TranslationKey; value: number }[] = [
  { labelKey: 'retention.forever', value: 0 },
  { labelKey: 'retention.year', value: 365 },
  { labelKey: 'retention.d180', value: 180 },
  { labelKey: 'retention.d90', value: 90 },
  { labelKey: 'retention.d30', value: 30 }
]

function StatCard({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="repo-stat">
      {label}
      <strong>{value}</strong>
    </div>
  )
}

/** Compact bar chart. Each bar's height is proportional to value; hover for the exact figure. */
function MiniBars({ data, color }: { data: { label: string; value: number }[]; color: string }): React.JSX.Element {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 64, marginTop: 10 }}>
      {data.map((d, i) => (
        <div
          key={i}
          title={`${d.label}: ${d.value}`}
          style={{
            flex: 1,
            minWidth: 2,
            height: `${d.value ? Math.max(4, (d.value / max) * 100) : 2}%`,
            background: d.value ? color : 'var(--border-soft)',
            borderRadius: 2
          }}
        />
      ))}
    </div>
  )
}

export function AnalyticsSection({ aiEnabled }: { aiEnabled: boolean }): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const [data, setData] = useState<Analytics>(emptyAnalytics())

  useEffect(() => {
    void analyticsApi.get().then(setData)
  }, [])

  const askToClearAnalytics = (): void =>
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('analytics.clearTitle'),
      message: t('analytics.clearMessage'),
      danger: true,
      confirmLabel: t('settings.clearAnalytics'),
      onConfirm: () => {
        void analyticsApi.clear().then((cleared) => {
          setData(cleared)
          toast('success', t('settings.analyticsCleared'))
        })
      }
    })

  /** A shorter period erases the older days at once: ask when there are any. */
  const changeRetention = (days: number): void => {
    const save = (): void => void analyticsApi.setRetention(days).then(setData)
    const lost = countDaysPastRetention(data.days, days, Date.now())
    if (!lost) return save()
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('analytics.shortenTitle'),
      message: interp(t(lost === 1 ? 'analytics.shortenMessageOne' : 'analytics.shortenMessage'), { n: lost }),
      danger: true,
      confirmLabel: t('analytics.shortenConfirm'),
      onConfirm: save
    })
  }

  // Aggregate event counts across every recorded day.
  const eventTotals: Partial<Record<ActivityEvent, number>> = {}
  for (const day of data.days) {
    for (const [k, v] of Object.entries(day.events)) {
      eventTotals[k as ActivityEvent] = (eventTotals[k as ActivityEvent] ?? 0) + (v ?? 0)
    }
  }
  const events = (Object.entries(eventTotals) as [ActivityEvent, number][])
    .map(([key, count]) => ({ label: EVENT_KEYS[key] ? t(EVENT_KEYS[key]) : key, count }))
    .sort((a, b) => b.count - a.count)

  // Per-day activity bars: last 90 recorded days, summing all event types.
  const daily = data.days
    .slice(-90)
    .map((d) => ({ label: d.date, value: Object.values(d.events).reduce((s, n) => s + (n ?? 0), 0) }))
  const totalActions = events.reduce((s, e) => s + e.count, 0)

  const aiFeatures = getLifetimeUsageByFeature(data.aiByFeature).map(({ id, ...stat }) => ({
    label: USAGE_GROUP_KEYS[id] ? t(USAGE_GROUP_KEYS[id]) : id,
    stat
  }))
  const aiHasData = data.aiTotal.requests > 0
  const knownCost = Object.values(data.aiByModel).some((s: AIUsageStat) => s.cost > 0)

  return (
    <div className="repo-settings-cards">
      <SettingsCard
        icon={<Activity size={14} />}
        title={t('analytics.title')}
        description={interp(t('analytics.subtitle'), {
          since: data.since
            ? interp(t('analytics.since'), { date: new Date(data.since).toLocaleDateString() })
            : ''
        })}
      >
        <label className="settings-field">
          <span className="settings-field-label">{t('analytics.retention')}</span>
          <select value={data.retentionDays} onChange={(e) => changeRetention(Number(e.target.value))}>
            {RETENTION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.labelKey)}
              </option>
            ))}
          </select>
          <span className="settings-hint">{t('analytics.retentionHint')}</span>
        </label>

        {totalActions === 0 ? (
          <p className="settings-hint">{t('analytics.noActivity')}</p>
        ) : (
          <>
            {daily.length > 1 && (
              <div className="repo-stats-block">
                <span className="settings-field-label">
                  {interp(t('analytics.dailyActivity'), {
                    n: daily.length,
                    dayWord: daily.length === 1 ? t('analytics.day') : t('analytics.days')
                  })}
                </span>
                <MiniBars data={daily} color="var(--accent)" />
              </div>
            )}
            <div className="repo-stats-block repo-stats">
              {events.map((e) => (
                <StatCard key={e.label} label={e.label} value={String(e.count)} />
              ))}
            </div>
          </>
        )}
      </SettingsCard>

      {aiEnabled && (
        <SettingsCard icon={<Bot size={14} />} title={t('analytics.aiUsage')} description={t('analytics.aiUsageHint')}>
          {!aiHasData ? (
            <p className="settings-hint">{t('analytics.noAiUsage')}</p>
          ) : (
            <>
              <div className="repo-stats-block repo-stats">
                <StatCard label={t('analytics.requests')} value={String(data.aiTotal.requests)} />
                <StatCard label={t('analytics.totalTokens')} value={formatTokens(data.aiTotal.totalTokens)} />
                <StatCard label={t('analytics.promptCompletion')} value={`${formatTokens(data.aiTotal.promptTokens)} / ${formatTokens(data.aiTotal.completionTokens)}`} />
                <StatCard label={t('analytics.estCost')} value={data.aiTotal.cost > 0 ? formatUsd(data.aiTotal.cost) : '—'} />
              </div>
              <table className="ai-usage-table">
                <thead>
                  <tr>
                    <th>{t('analytics.feature')}</th>
                    <th className="num">{t('analytics.requests')}</th>
                    <th className="num">{t('analytics.tokens')}</th>
                    <th className="num">{t('analytics.estCost')}</th>
                  </tr>
                </thead>
                <tbody>
                  {aiFeatures.map((f) => (
                    <tr key={f.label}>
                      <td>{f.label}</td>
                      <td className="num">{f.stat.requests}</td>
                      <td className="num">{formatTokens(f.stat.totalTokens)}</td>
                      <td className="num">{f.stat.cost > 0 ? formatUsd(f.stat.cost) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!knownCost && <p className="settings-hint">{t('settings.analyticsNoCost')}</p>}
            </>
          )}
        </SettingsCard>
      )}

      <div className="settings-actions">
        <button className="btn ghost small" onClick={askToClearAnalytics}>
          <Trash2 size={13} />
          {t('settings.clearAnalytics')}
        </button>
      </div>
    </div>
  )
}

export function RepoHistorySection(): React.JSX.Element {
  const t = useT()
  const activeRepo = useSettingsStore((s) => s.activeRepo())
  const recentRepos = useSettingsStore((s) => s.settings.recentRepos)

  // Include the active repo in the list even if it isn't in recentRepos yet
  const allRepos = useMemo(() => {
    if (!activeRepo || recentRepos.some((r) => r.path === activeRepo.path)) return recentRepos
    return [activeRepo, ...recentRepos]
  }, [activeRepo, recentRepos])

  const [selectedPath, setSelectedPath] = useState<string>(() => activeRepo?.path ?? recentRepos[0]?.path ?? '')
  const [stats, setStats] = useState<RepoStats | null>(null)
  const [loading, setLoading] = useState(false)

  // Follow the active repo when the user switches tabs
  useEffect(() => {
    if (activeRepo?.path) setSelectedPath(activeRepo.path)
  }, [activeRepo?.path])

  useEffect(() => {
    if (!selectedPath) {
      setStats(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setStats(null)
    void gitApi
      .repoStats(selectedPath)
      .then((s) => {
        if (!cancelled) setStats(s)
      })
      .catch(() => {
        if (!cancelled) setStats(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedPath])

  const perDay = stats ? stats.perDay.slice(-90).map((d) => ({ label: d.date, value: d.count })) : []
  const topAuthors = stats ? stats.authors.slice(0, 6) : []

  return (
    <SettingsCard icon={<BarChart3 size={14} />} title={t('repoHistory.title')} description={t('repoHistory.subtitle')}>
      {allRepos.length === 0 ? (
        <p className="settings-hint">{t('repoHistory.openRepo')}</p>
      ) : (
        <>
          <label className="settings-field">
            <span className="settings-field-label">{t('logs.repository')}</span>
            <select value={selectedPath} onChange={(e) => setSelectedPath(e.target.value)}>
              {allRepos.map((r) => (
                <option key={r.path} value={r.path}>{r.name}</option>
              ))}
            </select>
          </label>

          {loading ? (
            <p className="settings-hint">
              <Loader2 size={13} className="spin" style={{ verticalAlign: '-2px', marginRight: 6 }} />
              {t('repoHistory.reading')}
            </p>
          ) : !stats || stats.totalCommits === 0 ? (
            <p className="settings-hint">{t('repoHistory.noCommits')}</p>
          ) : (
            <>
              <div className="repo-stats-block repo-stats">
                <StatCard label={t('repoHistory.totalCommits')} value={String(stats.totalCommits)} />
                <StatCard label={t('repoHistory.authors')} value={String(stats.authors.length)} />
                <StatCard label={t('repoHistory.firstCommit')} value={stats.first ? new Date(stats.first * 1000).toLocaleDateString() : '—'} />
                <StatCard label={t('repoHistory.latestCommit')} value={stats.last ? new Date(stats.last * 1000).toLocaleDateString() : '—'} />
              </div>

              {perDay.length > 1 && (
                <div className="repo-stats-block">
                  <span className="settings-field-label">
                    {interp(t('repoHistory.commitsPerDay'), { n: perDay.length })}
                  </span>
                  <MiniBars data={perDay} color="var(--green)" />
                </div>
              )}

              <div className="repo-stats-block">
                <span className="settings-field-label">{t('repoHistory.topAuthors')}</span>
                {topAuthors.map((a) => (
                  <div key={a.name} className="repo-stats-author">
                    <GitCommit size={12} />
                    <span>{a.name}</span>
                    <span>{a.commits}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </SettingsCard>
  )
}

/** Summary card for the operation log; the full, filterable log opens as a page tab. */
export function OperationLogSection(): React.JSX.Element {
  const t = useT()
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    void logApi.get().then((e) => setCount(e.length))
  }, [])

  const open = (): void => {
    // Shown inside the repository settings dialog, which would cover the page.
    useUIStore.getState().closeModal()
    useSettingsStore.getState().openPageTab({ type: 'logs' })
  }

  return (
    <SettingsCard
      icon={<ScrollText size={14} />}
      title={t('settings.opLogTitle')}
      description={t('settings.opLogHint')}
      aside={
        <button className="btn ghost small" onClick={open}>
          <ScrollText size={13} />
          {t('settings.opLogOpen')}
        </button>
      }
    >
      {count !== null && (
        <span className="settings-hint">
          {count === 0
            ? t('settings.opLogEmpty')
            : interp(t(count === 1 ? 'settings.opLogCountOne' : 'settings.opLogCountMany'), { n: count })}
        </span>
      )}
    </SettingsCard>
  )
}

function DataPage(): React.JSX.Element {
  const t = useT()
  return (
    <div className="settings-general">
      <DataManagementSection />
      <ScanRootsSection />
      <DangerZoneSection />
      <p className="settings-hint" style={{ marginTop: 12 }}>{t('settings.analyticsMoved')}</p>
    </div>
  )
}

const LAST_PAGE_KEY = 'githuttbr.settings.lastPage'

function readLastPage(): SettingsPageId {
  return resolveSettingsPage(localStorage.getItem(LAST_PAGE_KEY)) ?? DEFAULT_SETTINGS_PAGE
}

/** A translated sentence with its placeholders filled in bold. The same
 *  template interp() takes, so each locale keeps its own word order. */
function interpStrong(template: string, vars: Record<string, string>): ReactNode[] {
  return template.split(/(\{\w+\})/).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1]
    return name && name in vars ? <strong key={i}>{vars[name]}</strong> : part
  })
}

/**
 * Which profile the Profile and Connected accounts pages edit. Choosing one here
 * does not make the app use it: the profile being edited and the one in use are
 * two separate things, and the band below says so whenever they differ.
 *
 * With `edit`, it is the Profile page's header card: the same switcher, with the
 * profile's picture and its name made editable in place.
 */
function ProfileBar({
  profile,
  edit,
  onSelectProfile,
  onNewProfile,
  onDeleteProfile,
  onEditAvatar
}: {
  profile: Profile
  edit?: (p: Partial<Profile>) => void
  onSelectProfile: (id: string) => void
  onNewProfile: () => void
  onDeleteProfile: () => void
  onEditAvatar?: () => void
}): React.JSX.Element {
  const t = useT()
  const profiles = useSettingsStore((s) => s.settings.profiles)
  const activeId = useSettingsStore((s) => s.settings.activeProfileId)
  const setActiveProfile = useSettingsStore((s) => s.setActiveProfile)
  const selectId = useId()
  const nameId = useId()
  const [renaming, setRenaming] = useState(false)
  const inUse = profile.id === activeId
  const activeProfile = profiles.find((p) => p.id === activeId)

  const picker = (
    <select
        id={selectId}
        value={profile.id}
        aria-label={t('settings.editingProfile')}
        onChange={(e) => onSelectProfile(e.target.value)}
      >
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {/* The selected option needs no tag: the header shows it, and the band below says when it is not in use. */}
            {p.id === activeId && p.id !== profile.id ? interp(t('settings.profileOptionInUse'), { name: p.name }) : p.name}
          </option>
        ))}
    </select>
  )
  const actions = (
    <>
      <button className="btn ghost small" type="button" data-setting="settings.newProfile" onClick={onNewProfile}>
        <Plus size={13} /> {t('settings.newProfile')}
      </button>
      {profiles.length > 1 && (
        <button className="icon-btn danger" type="button" title={t('settings.deleteProfile')} onClick={onDeleteProfile}>
          <Trash2 size={14} />
        </button>
      )}
    </>
  )

  return (
    <>
      {edit ? (
        <div className="settings-profile-card">
          <button
            type="button"
            className="settings-profile-avatar-btn"
            title={t('profileAvatar.edit')}
            aria-label={t('profileAvatar.edit')}
            onClick={onEditAvatar}
          >
            <ProfileAvatar profile={profile} size={44} />
            <span className="settings-profile-avatar-badge" aria-hidden="true">
              <Pencil size={10} />
            </span>
          </button>
          <div className="settings-profile-card-name">
            <label htmlFor={renaming ? nameId : selectId} className="settings-hint">
              {t('settings.profileName')}
            </label>
            <div className="settings-profile-card-row">
              {renaming ? (
                <input
                  id={nameId}
                  autoFocus
                  value={profile.name}
                  onChange={(e) => edit({ name: e.target.value })}
                  // An empty name would leave the switcher with nothing to click: stay in the field.
                  onBlur={() => profile.name.trim() && setRenaming(false)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === 'Escape') && profile.name.trim() && setRenaming(false)}
                />
              ) : (
                <>
                  {/* The name is the switcher: a transparent native select sits over it. */}
                  <span className="settings-profile-switch">
                    <span className="settings-profile-switch-name">{profile.name}</span>
                    <ChevronDown size={15} />
                    {picker}
                  </span>
                  <button
                    className="icon-btn settings-profile-rename"
                    type="button"
                    title={t('common.rename')}
                    aria-label={t('common.rename')}
                    onClick={() => setRenaming(true)}
                  >
                    <Pencil size={13} />
                  </button>
                </>
              )}
            </div>
          </div>
          <span className="settings-profile-bar-spacer" />
          <div className="settings-profile-card-actions">{actions}</div>
        </div>
      ) : (
        <div className="settings-profile-bar">
          <ProfileAvatar profile={profile} size={44} />
          <div className="settings-profile-card-name">
            <label htmlFor={selectId} className="settings-hint">
              {t('settings.editingProfile')}
            </label>
            <span className="settings-profile-switch">
              <span className="settings-profile-switch-name">{profile.name}</span>
              <ChevronDown size={15} />
              {picker}
            </span>
          </div>
          <span className="settings-profile-bar-spacer" />
          {actions}
        </div>
      )}
      {!inUse && activeProfile && (
        <div className="settings-profile-band" role="status">
          <p>
            {interpStrong(t('settings.profileNotInUseBand'), { profile: profile.name, active: activeProfile.name })}
          </p>
          <button className="btn small settings-profile-band-btn" type="button" onClick={() => setActiveProfile(profile.id)}>
            {t('settings.useThisProfile')}
          </button>
        </div>
      )}
    </>
  )
}

/**
 * Settings: a page tab with six areas on the left and each area's pages as tabs
 * on top. The page shown lives in the tab itself (`page`), so a deep link, the
 * menu and a restart all go through one place.
 */
export function SettingsPage({ tabId, page: route }: { tabId: string; page?: string }): React.JSX.Element {
  const { settings, addProfile, deleteProfile } = useSettingsStore()
  const navigatePageTab = useSettingsStore((s) => s.navigatePageTab)
  const openDialog = useUIStore((s) => s.openDialog)
  const [selectedId, setSelectedId] = useState(settings.activeProfileId)
  const [startPage] = useState(readLastPage)
  // A route from another version may name a page this one lacks.
  const page = resolveSettingsPage(route) ?? startPage
  const area = getSettingsArea(page)
  /** The tab each area was left on, so coming back to an area does not start over. */
  const lastInArea = useRef<Partial<Record<SettingsAreaId, SettingsPageId>>>({})
  const setPage = (next: SettingsPageId): void => navigatePageTab(tabId, { type: 'settings', page: next })
  // The host Connected accounts opens on; the nonce remounts the page so a
  // second Connect from the Profile page lands on its host too.
  const [accountsTab, setAccountsTab] = useState<RepoHost | undefined>(undefined)
  const [accountsNonce, setAccountsNonce] = useState(0)
  // Whose AI the AI pages edit; the Profile page's "Set up" lands it on the right one.
  const [aiScope, setAiScope] = useState<AIScope>('general')
  const [themeHover, setThemeHover] = useState<ThemeHover | null>(null)
  const search = useSettingsSearch()
  const { pending: revealing, requestReveal, clearReveal } = useSettingReveal()
  const formRef = useRef<HTMLDivElement>(null)
  const [version, setVersion] = useState('')
  const updateStatus = useUpdatesStore((s) => s.status)
  const updateInfo = useUpdatesStore((s) => s.info)
  const revealUpdate = useUpdatesStore((s) => s.reveal)
  const pendingUpdate = hasPendingUpdate(
    { status: updateStatus, info: updateInfo } as never,
    settings.skippedUpdateVersion,
    settings.versionRollback
  )
  const t = useT()

  useEffect(() => {
    localStorage.setItem(LAST_PAGE_KEY, page)
    lastInArea.current[getSettingsArea(page).id] = page
    // Each page starts at its top, and a theme rested on belongs to the page it was on.
    formRef.current?.scrollTo({ top: 0 })
    setThemeHover(null)
  }, [page])

  // Once something is really changed, the preview shows what is set: a switch
  // turned twice from the keyboard would otherwise keep the first turn's look.
  useEffect(() => {
    setThemeHover((hover) => (hover?.settings ? { ...hover, settings: undefined } : hover))
  }, [settings])

  // Sent to a page from outside (the palette, a menu): search results would cover it.
  // The visit counts too, since that page may be the one already shown.
  const { setQuery } = search
  const visits = useUIStore((s) => s.settingsVisits)
  useEffect(() => setQuery(''), [route, visits, setQuery])

  const [avatarOpen, setAvatarOpen] = useState(false)
  const pickSetting = (entry: SettingsEntry): void => {
    // The avatar editor is closed by default; a search hit for it has to open it to show it.
    if (entry.key === 'profileAvatar.title') setAvatarOpen(true)
    search.setQuery('')
    setPage(entry.page)
    requestReveal(entry)
  }

  // Runs after the picked page has rendered (the search results are gone by then).
  // The canceller lives in a ref, not in the effect's cleanup: clearReveal()
  // re-renders straight away, and a cleanup would cancel the frames still
  // looking for a row that renders late, along with the timer that unflashes it.
  const stopRevealRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    if (!revealing || search.active || !formRef.current) return
    stopRevealRef.current?.()
    stopRevealRef.current = revealSettingRow(formRef.current, revealing.key, t(revealing.key))
    clearReveal()
    // `t` is a new function every render; the entry is what this waits on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealing, search.active, page, clearReveal])
  useEffect(() => () => stopRevealRef.current?.(), [])

  // Tokens are left encrypted at start-up, so this page is where they get
  // decrypted — but only when access was already granted and explained. If it
  // wasn't, the fields stay empty and Security offers to turn it on, rather
  // than covering this page with the consent dialog the moment it opens.
  // Once per session: reloading replaces every settings object, which every
  // screen watching them (Mission Control's scan among them) takes as new.
  useEffect(() => unlockSecretsIfAllowed(), [])

  useEffect(() => {
    void window.api.appVersion().then(setVersion)
  }, [])

  const profile = settings.profiles.find((p) => p.id === selectedId) ?? settings.profiles[0]
  const accountFailures = useAccountChecksStore((s) => s.failures[profile.id])
  const accountProblems = countAccountProblems(accountFailures)
  const edit = (partial: Partial<Profile>): void =>
    useSettingsStore.getState().saveProfile({ ...profile, ...partial })

  // Named up front, as from the profile switcher — a "Profile 3" to rename
  // afterwards is a step people skip.
  const askNewProfile = (): void => {
    const fallback = interp(t('settings.profileNameDefault'), { n: settings.profiles.length + 1 })
    openDialog({
      kind: 'input',
      title: t('settings.newProfile'),
      label: t('settings.profileName'),
      placeholder: fallback,
      submitLabel: t('settings.newProfile'),
      allowEmpty: true,
      onSubmit: (name) => {
        // Created to be edited, not switched to: the app keeps the profile in
        // use, and the bar shows the new one with its "not in use" band.
        setSelectedId(addProfile(name.trim() || fallback, { activate: false }))
      }
    })
  }

  const openAccounts = (host?: RepoHost): void => {
    setAccountsTab(host)
    setAccountsNonce((n) => n + 1)
    setPage('integrations')
  }

  /** Opens a page from the menu or the tabs; Connected accounts then shows its own first host again. */
  const openPage = (id: SettingsPageId): void => {
    search.setQuery('')
    if (id === 'integrations') openAccounts()
    else setPage(id)
  }

  const areaItem = (a: SettingsArea): React.JSX.Element => {
    // While searching, an area shows how many matches it holds, and one with
    // none steps back — clicking it still opens it.
    const hits = search.active ? countAreaMatches(a, search.counts) : null
    // Known from the checks Settings already made; nothing is asked for this.
    const warn = a.id === 'profile' && hits === null ? accountProblems : 0
    const current = !search.active && a.id === area.id
    return (
      <button
        key={a.id}
        type="button"
        className={`profile-item ${current ? 'selected' : ''} ${hits === 0 ? 'dim' : ''}`}
        aria-current={current ? 'page' : undefined}
        data-tone={AREAS[a.id].tone}
        onClick={() => openPage(lastInArea.current[a.id] ?? a.pages[0])}
      >
        {AREAS[a.id].icon}
        <span className="settings-area-copy">
          <strong>{t(a.labelKey)}</strong>
          <small>{t(AREAS[a.id].hintKey)}</small>
        </span>
        {hits !== null && hits > 0 && <span className="settings-search-count">{hits}</span>}
        {warn > 0 && <AccountsWarning count={warn} />}
      </button>
    )
  }

  const confirmDeleteProfile = (id: string, name: string): void =>
    openDialog({
      kind: 'confirm',
      title: t('settings.deleteProfile'),
      message: t('settings.deleteProfileConfirm').replace('{name}', name),
      danger: true,
      confirmLabel: t('common.delete'),
      onConfirm: () => {
        deleteProfile(id)
        setSelectedId(useSettingsStore.getState().settings.activeProfileId)
      }
    })

  const openAIProviders = (): void => setPage('ai')
  const aiPage = (part: AIPart): React.JSX.Element => (
    <AISettingsPage part={part} scope={aiScope} onScope={setAiScope} onOpenProviders={openAIProviders} />
  )
  const showsAIScope = page === 'ai' || page === 'ai-models' || page === 'ai-writing' || page === 'ai-review' || page === 'ai-chat'

  return (
    <div className="settings settings-page">
      <div className="settings-head">
        <h3>{t('settings.title')}</h3>
      </div>
      <div className="settings-body">
        <aside className="settings-profiles">
          <SettingsSearchField search={search} onPickFirst={() => pickSetting(search.matches[0])} />
          <nav className="settings-side-scroll" aria-label={t('settings.title')}>
            {SETTINGS_AREAS.map(areaItem)}
          </nav>

          <div className="settings-footer">
            {version && pendingUpdate && updateInfo ? (
              <button
                className="settings-version-btn settings-update-btn"
                type="button"
                title={t('update.available.title')}
                onClick={revealUpdate}
              >
                <Download size={12} />
                <span className="settings-version">v{version}</span>
                <span className="settings-version-cta">
                  {t('update.updateTo')} v{updateInfo.version}
                </span>
              </button>
            ) : (
              version && (
                <button
                  className="settings-version-btn"
                  type="button"
                  title={t('settings.viewChangelog')}
                  onClick={() => useSettingsStore.getState().openPageTab({ type: 'changelog' })}
                >
                  <Sparkles size={12} />
                  <span className="settings-version">v{version}</span>
                  <span className="settings-version-cta">{t('settings.viewChangelog')}</span>
                </button>
              )
            )}
          </div>
        </aside>

        <div className="settings-main">
          {!search.active && (
            <header className="settings-area-head">
              <h4>{t(area.labelKey)}</h4>
              <p className="settings-hint">{t(AREAS[area.id].introKey)}</p>
              <nav className="settings-tabs" aria-label={t(area.labelKey)}>
                {area.pages.map((id) => {
                  const Icon = PAGE_ICONS[id]
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`settings-tab ${page === id ? 'active' : ''}`}
                      aria-current={page === id ? 'page' : undefined}
                      onClick={() => openPage(id)}
                    >
                      <Icon size={13} aria-hidden="true" />
                      {t(SETTINGS_PAGE_KEYS[id])}
                      {id === 'integrations' && accountProblems > 0 && <AccountsWarning count={accountProblems} />}
                    </button>
                  )
                })}
              </nav>
            </header>
          )}
          <div className={`settings-content ${area.id === 'appearance' && !search.active ? 'with-preview' : ''}`}>
            <div className="settings-form" ref={formRef}>
              {search.active && <SettingsSearchResults search={search} onPick={pickSetting} />}
              {/* Hidden, not unmounted, while searching: a theme being edited or an AI
                  account half filled in survives a look at the results. */}
              <div className="settings-page-host" hidden={search.active}>
                {PROFILE_PAGES.has(page) ? (
                  <ProfileBar
                    profile={profile}
                    edit={page === 'profile' ? edit : undefined}
                    onSelectProfile={setSelectedId}
                    onNewProfile={askNewProfile}
                    onDeleteProfile={() => confirmDeleteProfile(profile.id, profile.name)}
                    onEditAvatar={() => setAvatarOpen(true)}
                  />
                ) : showsAIScope || page === 'signing' ? null : (
                  <p className="settings-scope-note">
                    <Globe size={13} /> {t('settings.appScopeNote')}
                  </p>
                )}
                {page === 'profile' && (
                  <ProfilePage
                    profile={profile}
                    edit={edit}
                    onConfigureAI={(scope) => {
                      setAiScope(scope)
                      openAIProviders()
                    }}
                    onOpenAccounts={openAccounts}
                    avatarOpen={avatarOpen}
                    onCloseAvatar={() => setAvatarOpen(false)}
                  />
                )}
                {page === 'signing' && <SigningSection />}
                {page === 'integrations' && (
                  <IntegrationsPage
                    key={accountsNonce}
                    profile={profile}
                    edit={edit}
                    initialTab={accountsTab}
                    onOpenSshKeys={() => setPage('ssh')}
                  />
                )}
                {page === 'ai' && aiPage('providers')}
                {page === 'usage' && <AIUsagePage />}
                {page === 'ai-models' && aiPage('models')}
                {page === 'ai-writing' && aiPage('writing')}
                {page === 'ai-review' && aiPage('review')}
                {page === 'ai-chat' && aiPage('chat')}
                {page === 'ssh' && <SshKeysPage />}
                {page === 'secrets' && <SecretsPage />}
                {page === 'security' && <SecurityPage />}
                {page === 'privacy' && <PrivacyPage />}
                <ThemeHoverContext.Provider value={setThemeHover}>
                  {page === 'themes' && <ThemesPage />}
                  {page === 'layout' && <LayoutPage />}
                  {page === 'code' && <CodeAppearancePage />}
                  {page === 'graph' && <GraphPage />}
                  {page === 'terminal' && <TerminalPage />}
                  {page === 'fonts' && <FontsPage />}
                </ThemeHoverContext.Provider>
                {page === 'git' && <GitSyncPage />}
                {page === 'merge' && <MergePage />}
                {page === 'review' && <PrReviewPage />}
                {page === 'tools' && <GitToolsPage />}
                {page === 'general' && <GeneralPage />}
                {page === 'workspaces' && <WorkspacesPage />}
                {page === 'shortcuts' && <ShortcutsPage />}
                {page === 'environment' && <EnvironmentPage />}
                {page === 'analyzers' && <AnalyzersPage />}
                {page === 'data' && <DataPage />}
                {page === 'about' && <AboutSettingsPage />}
              </div>
            </div>
            {area.id === 'appearance' && !search.active && (
              <AppearancePreview hover={themeHover} page={page} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/** How many of the profile's connected accounts were refused, beside whatever leads to them. */
function AccountsWarning({ count }: { count: number }): React.JSX.Element {
  const t = useT()
  return (
    <span className="settings-nav-warn" title={interp(t('settings.accountsNeedAttention'), { n: count })}>
      <AlertTriangle size={10} /> {count}
    </span>
  )
}
