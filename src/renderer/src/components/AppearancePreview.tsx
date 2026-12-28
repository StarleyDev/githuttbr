import { createContext, useMemo, useSyncExternalStore } from 'react'
import { Archive, ArrowDownToLine, ArrowUpFromLine, GitBranchPlus } from 'lucide-react'
import { useT, type TranslationKey } from '../i18n'
import { useSettingsStore } from '../stores/settings'
import { CodeSample } from './ThemeSwatches'
import { GraphMiniPreview, getPreviewCommits } from './GraphMiniPreview'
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
import { defaultGraphStyle, type AppTheme, type CodeTheme, type TerminalTheme, type UiDensity } from '../../../shared/types'

/** A theme the pointer or the keyboard focus rests on: shown in the preview, not applied. */
export interface ThemeHover {
  app?: AppTheme
  code?: CodeTheme
  terminal?: TerminalTheme
}

/** Set by the Settings page around the Appearance pages; outside it, resting on a theme does nothing. */
export const ThemeHoverContext = createContext<(hover: ThemeHover | null) => void>(() => undefined)

const systemDark = (): MediaQueryList => window.matchMedia('(prefers-color-scheme: dark)')

function subscribeToSystemMode(onChange: () => void): () => void {
  const query = systemDark()
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

const PREVIEW_BRANCHES = ['main', 'feature', 'wip', 'spike']

/** The toolbar's everyday buttons, in the order each spacing draws them. */
const PREVIEW_TOOLS: Record<UiDensity, { icon: typeof Archive; labelKey: TranslationKey }[]> = {
  compact: [
    { icon: ArrowDownToLine, labelKey: 'toolbar.pull' },
    { icon: ArrowUpFromLine, labelKey: 'toolbar.push' },
    { icon: GitBranchPlus, labelKey: 'toolbar.branch' },
    { icon: Archive, labelKey: 'toolbar.stash' }
  ],
  comfortable: [
    { icon: ArrowUpFromLine, labelKey: 'toolbar.push' },
    { icon: ArrowDownToLine, labelKey: 'toolbar.pull' },
    { icon: GitBranchPlus, labelKey: 'toolbar.newBranch' },
    { icon: Archive, labelKey: 'toolbar.stash' }
  ]
}

/**
 * The workspace in miniature, beside the Appearance pages. Its colours are the
 * theme's own CSS variables set on this element alone, so a theme can be seen
 * whole before it is picked, and what is drawn is what the app would draw.
 */
export function AppearancePreview({
  hover,
  tallGraph
}: {
  hover: ThemeHover | null
  /** The Graph page: the whole sample history rather than its first rows. */
  tallGraph: boolean
}): React.JSX.Element {
  const t = useT()
  const settings = useSettingsStore((s) => s.settings)
  const mode = settings.themeMode
  const app = hover?.app ?? findAppTheme(settings.appThemeId, settings.customAppThemes)
  const code = hover?.code ?? findCodeTheme(settings.codeThemeId, settings.customCodeThemes)
  const terminal = hover?.terminal ?? findTerminalTheme(settings.terminalThemeId)
  const graph = settings.graphStyle ?? defaultGraphStyle()
  const palette = findGraphPalette(graph.paletteId, settings.customGraphPalettes ?? [])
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

  const sidebar = (
    <div className="ap-sidebar">
      <strong>
        {t('sidebar.local')}
        {settings.uiDensity === 'comfortable' && <small>{t('sidebar.hintLocal')}</small>}
      </strong>
      {PREVIEW_BRANCHES.map((name, i) => (
        <span key={name} className={i === 0 ? 'current' : ''}>
          {name}
        </span>
      ))}
    </div>
  )
  const terminalPane = (
    <pre
      className="ap-terminal"
      style={{
        background: terminal.colors.background,
        color: terminal.colors.foreground,
        fontFamily: settings.terminalFontFamily,
        fontSize: settings.terminalFontSize
      }}
    >
      {/* i18n-ignore terminal sample */}
      <span style={{ color: terminal.colors.green }}>➜ </span><span style={{ color: terminal.colors.cyan }}>app</span> git status{'\n'}
      {/* i18n-ignore terminal sample */}
      <span style={{ color: terminal.colors.red }}> M </span>src/greet.ts{'\n'}
      {/* i18n-ignore terminal sample */}
      <span style={{ color: terminal.colors.yellow }}>?? </span>notes.md
    </pre>
  )
  const details = (
    <div className="ap-details">
      <CodeSample />
    </div>
  )
  const graphPane = (
    <div className={`ap-graph ${tallGraph ? 'tall' : ''}`}>
      <GraphMiniPreview
        colors={palette.colors}
        edgeStyle={graph.edgeStyle}
        rowH={rowH}
        lineW={LINE_WIDTH_PX[graph.lineWidth]}
        nodeStyle={graph.nodeStyle}
        topology={graph.topology ?? 'full'}
        focus={focus}
      />
      <ol className="ap-subjects">
        {commits.map((c) => (
          <li key={c.hash} style={{ height: rowH }}>
            {c.subject}
          </li>
        ))}
      </ol>
    </div>
  )
  const fullHeight = placement === 'bottom' && settings.rightPanelFullHeight
  const sidebarLeft = settings.sidebarSide !== 'right'

  return (
    <aside className="appearance-preview" aria-label={t('theme.livePreview')}>
      <div className="code-preview-head">
        {t('theme.livePreview')}
        {/* i18n-ignore theme names, as the theme's author wrote them */}
        <span className="ap-theme-name">{(hover?.terminal ?? hover?.code ?? hover?.app ?? app).name}</span>
      </div>
      {/* A picture of the app: nothing in it can be pressed, and the page's own controls say it all. */}
      <div className={`ap-window ${settings.uiDensity}`} style={vars} aria-hidden="true">
        <div className="ap-titlebar">
          {/* i18n-ignore sample repository name */}
          <span className="ap-tab active">app</span>
          {/* i18n-ignore sample repository name */}
          <span className="ap-tab">docs</span>
          <span className="ap-accent" />
        </div>
        <div className="ap-toolbar">
          {PREVIEW_TOOLS[settings.uiDensity].map(({ icon: Icon, labelKey }) => (
            <span key={labelKey}>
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
                {graphPane}
                {placement === 'center' && terminalPane}
              </div>
              {!sidebarLeft && fullHeight && sidebar}
              {!fullHeight && details}
              {placement === 'right' && terminalPane}
              {!sidebarLeft && !fullHeight && sidebar}
            </div>
            {placement === 'bottom' && terminalPane}
          </div>
          {fullHeight && details}
        </div>
      </div>
      <p className="settings-hint">{t('settings.previewHint')}</p>
    </aside>
  )
}
