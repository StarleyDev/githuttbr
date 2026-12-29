import { createContext, useEffect, useMemo, useState, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react'
import { Archive, ArrowDownToLine, ArrowUpFromLine, GitBranchPlus } from 'lucide-react'
import { useT, type TranslationKey } from '../i18n'
import { useSettingsStore } from '../stores/settings'
import { CODE_FONTS, UI_FONTS, getFontStack, getSelectedFont } from '../lib/appFonts'
import { CreatePrMiniature } from './CreatePrMiniature'
import { PreviewFile } from './PreviewFile'
import { PreviewReleaseNotes, PreviewSplitCommit } from './PreviewScenes'
import { PreviewSidebar } from './PreviewSidebar'
import { PreviewTabStrip } from './PreviewTabStrip'
import { Avatar } from './Avatar'
import { ansiToSpans } from '../lib/ansi'
import type { PreviewScene } from '../lib/appearancePreview'
import { formatCommitDate } from '../lib/commitDate'
import { CodeSample } from './ThemeSwatches'
import { GraphMiniPreview, getPreviewCommits } from './GraphMiniPreview'
import { DEFAULT_CUSTOM_ICON_PALETTE } from '../../../shared/types'
import { DENSITY_ROW_H, LINE_WIDTH_PX, findGraphPalette } from '../graph/style'
import {
  findAppTheme,
  findCodeTheme,
  findTerminalTheme,
  getAppThemeVars,
  getCodeThemeVars,
  resolveAppColors,
  resolveCodeColors
} from '../theme/themes'
import { defaultGraphStyle, type AppSettings, type AppTheme, type CodeTheme, type GraphPalette, type IconPalette, type TerminalTheme, type UiDensity } from '../../../shared/types'

/** What the pointer or the keyboard focus rests on: shown in the preview, not applied. */
export interface ThemeHover {
  app?: AppTheme
  code?: CodeTheme
  terminal?: TerminalTheme
  createPrLayout?: NonNullable<AppSettings['createPrLayout']>
  graphPalette?: GraphPalette
  iconPalette?: { id: IconPalette; name: string }
  /** A prompt theme, as the terminal prints it; null when it could not be drawn. */
  prompt?: { name: string; ansi: string | null }
  scene?: PreviewScene
  /** What picking the option rested on would set. */
  settings?: Partial<AppSettings>
}

/** Set by the Settings page around the Appearance pages; outside it, resting on a theme does nothing. */
export const ThemeHoverContext = createContext<Dispatch<SetStateAction<ThemeHover | null>>>(() => undefined)

const systemDark = (): MediaQueryList => window.matchMedia('(prefers-color-scheme: dark)')

function subscribeToSystemMode(onChange: () => void): () => void {
  const query = systemDark()
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const SCENE_TITLE: Record<PreviewScene, TranslationKey> = {
  manyTabs: 'settings.tabSizing',
  editing: 'split.title',
  release: 'mission.title'
}

/** Hours between the sample commits: enough for minutes, hours and days to show. */
const COMMIT_AGE_H = [0.1, 0.7, 3, 7, 20, 26, 49, 75, 120, 170, 260, 400]

/** The chosen prompt theme's own line, asked of the terminal's tool; null without one, and outside Windows, where the option does not exist. */
function usePromptLine(theme: string): string | null {
  const [line, setLine] = useState<{ theme: string; ansi: string | null } | null>(null)
  useEffect(() => {
    if (!theme.trim() || window.api.platform !== 'win32') return undefined
    let live = true
    window.api.term
      .poshPreview(theme)
      .then((ansi) => live && setLine({ theme, ansi }))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [theme])
  return line?.theme === theme ? line.ansi : null
}

/** The toolbar's everyday buttons, in the order each spacing draws them. */
const PREVIEW_TOOLS: Record<UiDensity, { icon: typeof Archive; labelKey: TranslationKey; tone: string }[]> = {
  compact: [
    { icon: ArrowDownToLine, labelKey: 'toolbar.pull', tone: 'incoming' },
    { icon: ArrowUpFromLine, labelKey: 'toolbar.push', tone: 'outgoing' },
    { icon: GitBranchPlus, labelKey: 'toolbar.branch', tone: 'ref' },
    { icon: Archive, labelKey: 'toolbar.stash', tone: 'shelf' }
  ],
  comfortable: [
    { icon: ArrowUpFromLine, labelKey: 'toolbar.push', tone: 'outgoing' },
    { icon: ArrowDownToLine, labelKey: 'toolbar.pull', tone: 'incoming' },
    { icon: GitBranchPlus, labelKey: 'toolbar.newBranch', tone: 'ref' },
    { icon: Archive, labelKey: 'toolbar.stash', tone: 'shelf' }
  ]
}

/**
 * The workspace in miniature, beside the Appearance pages. Its colours are the
 * theme's own CSS variables set on this element alone, so a theme can be seen
 * whole before it is picked, and what is drawn is what the app would draw.
 */
export function AppearancePreview({
  hover,
  page
}: {
  hover: ThemeHover | null
  /** The Appearance page being read: each gives its own subject the room. */
  page: string
}): React.JSX.Element {
  const t = useT()
  const stored = useSettingsStore((s) => s.settings)
  const patch = hover?.settings
  const settings = useMemo(() => (patch ? { ...stored, ...patch } : stored), [stored, patch])
  const mode = settings.themeMode
  const app = hover?.app ?? findAppTheme(settings.appThemeId, settings.customAppThemes)
  const code = hover?.code ?? findCodeTheme(settings.codeThemeId, settings.customCodeThemes)
  const terminal = hover?.terminal ?? findTerminalTheme(settings.terminalThemeId)
  const graph = settings.graphStyle ?? defaultGraphStyle()
  const palette = hover?.graphPalette ?? findGraphPalette(graph.paletteId, settings.customGraphPalettes ?? [])
  const focus = graph.focus ?? 'all'
  const commits = useMemo(() => getPreviewCommits(focus), [focus])
  const rowH = DENSITY_ROW_H[graph.density]
  // Auto mode reads the system's at render: draw again when it switches.
  useSyncExternalStore(subscribeToSystemMode, () => systemDark().matches)
  const placement = settings.terminalPlacement
  const appColors = resolveAppColors(app, mode)
  const codeColors = resolveCodeColors(code, mode)
  const vars = useMemo(
    () => ({ ...getAppThemeVars(appColors), ...getCodeThemeVars(codeColors) }) as React.CSSProperties,
    [appColors, codeColors]
  )
  // On the window too, not only the root: the palettes are mixes of the theme's
  // colours, and must be mixed again from the theme being previewed.
  const iconPalette = hover?.iconPalette?.id ?? settings.iconPalette ?? 'theme'
  const customIcons = settings.iconPaletteCustom ?? DEFAULT_CUSTOM_ICON_PALETTE
  const iconVars =
    iconPalette === 'custom'
      ? (Object.fromEntries(Object.entries(customIcons).map(([role, color]) => [`--tone-${role}`, color])) as React.CSSProperties)
      : undefined
  // The app sets these on its root; here again, for a font only rested on.
  const uiFont = getSelectedFont(UI_FONTS, settings.uiFont, settings.uiFontInstalled)
  const codeFont = getSelectedFont(CODE_FONTS, settings.codeFont, settings.codeFontInstalled)
  const fontVars = {
    '--font': getFontStack(uiFont, settings.uiFontWeight),
    '--mono': getFontStack(codeFont, settings.codeFontWeight),
    fontFamily: 'var(--font)'
  } as React.CSSProperties
  const chosenPrompt = usePromptLine(settings.terminalPoshTheme ?? '')
  const promptAnsi = hover?.prompt ? hover.prompt.ansi : chosenPrompt
  const prompt = useMemo(() => (promptAnsi ? ansiToSpans(promptAnsi) : null), [promptAnsi])
  const [openedAt] = useState(() => Date.now() / 1000)
  // Reading code is how a code font is chosen, too.
  const showsFile = page === 'code' || page === 'fonts'
  const isEditing = hover?.scene === 'editing'

  const sidebar = <PreviewSidebar settings={settings} />
  const terminalPane = (
    <pre
      className={`ap-terminal ${page === 'terminal' ? 'tall' : ''}`}
      style={{
        background: terminal.colors.background,
        color: terminal.colors.foreground,
        fontFamily: settings.terminalFontFamily,
        fontSize: settings.terminalFontSize
      }}
    >
      {prompt ? (
        prompt.map((span, i) => (
          <span key={i} style={span.style}>
            {span.text}
          </span>
        ))
      ) : (
        <>
          {/* i18n-ignore terminal sample */}
          <span style={{ color: terminal.colors.green }}>➜ </span><span style={{ color: terminal.colors.cyan }}>app </span>
        </>
      )}
      {/* i18n-ignore terminal sample */}
      git status{'\n'}
      {/* i18n-ignore terminal sample */}
      <span style={{ color: terminal.colors.red }}> M </span>src/greet.ts{'\n'}
      {/* i18n-ignore terminal sample */}
      <span style={{ color: terminal.colors.yellow }}>?? </span>notes.md
    </pre>
  )
  // The Graph page has nothing to show in the commit's details, and the date column needs their room.
  const details = page !== 'graph' && !(isEditing && settings.hideDetailsWhileEditing !== false) && (
    <div className="ap-details">
      <CodeSample />
    </div>
  )
  const graphPane = (
    <div className={`ap-graph ${page === 'graph' ? 'tall' : ''}`}>
      <GraphMiniPreview
        colors={palette.colors}
        edgeStyle={graph.edgeStyle}
        rowH={rowH}
        lineW={LINE_WIDTH_PX[graph.lineWidth]}
        nodeStyle={graph.nodeStyle}
        topology={graph.topology ?? 'full'}
        focus={focus}
        pictures={{ gravatar: settings.commitAvatars, github: settings.commitAvatars && settings.githubAvatars }}
      />
      <ol className="ap-subjects">
        {commits.map((c, i) => (
          <li key={c.hash} style={{ height: rowH }}>
            <span>{c.subject}</span>
            {page === 'graph' && (
              <time>{formatCommitDate(openedAt - COMMIT_AGE_H[i % COMMIT_AGE_H.length] * 3600, settings.relativeDates)}</time>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
  const centre = isEditing ? <PreviewSplitCommit /> : graphPane
  const verticalTabs = settings.tabsPosition === 'left'
  const tabs = <PreviewTabStrip settings={settings} crowded={hover?.scene === 'manyTabs'} />
  const fullHeight = placement === 'bottom' && settings.rightPanelFullHeight
  const sidebarLeft = settings.sidebarSide !== 'right'

  const shownName = hover?.createPrLayout
    ? t('createPrLayout.title')
    : hover?.scene
      ? t(SCENE_TITLE[hover.scene])
      : (hover?.prompt ?? hover?.iconPalette ?? hover?.graphPalette ?? hover?.terminal ?? hover?.code ?? hover?.app ?? app).name

  return (
    <aside className="appearance-preview" aria-label={t('theme.livePreview')}>
      <div className="code-preview-head">
        {t('theme.livePreview')}
        {/* i18n-ignore theme names, as the theme's author wrote them */}
        <span className="ap-theme-name">{shownName}</span>
      </div>
      {/* A picture of the app: nothing in it can be pressed, and the page's own controls say it all. */}
      <div
        className={`ap-window ${settings.uiDensity} ${page === 'layout' ? 'tall' : ''} ${codeFont.ligatures ? '' : 'no-ligatures'}`}
        style={{ ...vars, ...iconVars, ...fontVars }}
        data-icon-colors={settings.iconColors ?? 'soft'}
        data-icon-palette={iconPalette}
        aria-hidden="true"
      >
        <div className="ap-titlebar">
          {!verticalTabs && tabs}
          <span className="ap-accent" />
          <Avatar email="" name="Ana" size={20} mood="happy" animate={settings.avatarMotion ?? true} />
        </div>
        <div className="ap-row">
          {verticalTabs && tabs}
          {hover?.scene === 'release' ? (
            <PreviewReleaseNotes tiers={settings.missionReleaseTiers} />
          ) : (
            <div className="ap-column">
              <div className="ap-toolbar">
                {PREVIEW_TOOLS[settings.uiDensity].map(({ icon: Icon, labelKey, tone }) => (
                  <span key={labelKey} data-tone={tone}>
                    <Icon size={11} />
                    {t(labelKey)}
                  </span>
                ))}
              </div>
              <div className="ap-row">
                <div className="ap-column">
                  <div className="ap-row">
                    {sidebarLeft && sidebar}
                    <div className="ap-column">
                      {showsFile ? <PreviewFile settings={settings} /> : centre}
                      {placement === 'center' && terminalPane}
                    </div>
                    {!sidebarLeft && fullHeight && sidebar}
                    {!fullHeight && !showsFile && details}
                    {placement === 'right' && terminalPane}
                    {!sidebarLeft && !fullHeight && sidebar}
                  </div>
                  {placement === 'bottom' && terminalPane}
                </div>
                {fullHeight && !showsFile && details}
              </div>
            </div>
          )}
        </div>
        {hover?.createPrLayout && <CreatePrMiniature layout={hover.createPrLayout} />}
      </div>
      <p className="settings-hint">{t('settings.previewHint')}</p>
    </aside>
  )
}
