import { useMemo } from 'react'
import { useT } from '../i18n'
import { highlightCode } from '../lib/highlight'
import { getCodeThemeVars } from '../theme/themes'
import type { AppThemeColors, CodeThemeColors, TerminalThemeColors } from '../../../shared/types'

const PREVIEW_CODE = `function greet(name) {
  // say hello to the user
  const msg = \`Hello, \${name}!\`
  return msg.length > 0 ? msg : null
}`

/** True when a hex colour is light enough to read on a dark background. */
function isLightText(hex: string): boolean {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return (r * 0.299 + g * 0.587 + b * 0.114) > 140
}

export function AppThemeSwatch({ colors }: { colors: AppThemeColors }): React.JSX.Element {
  const c = colors
  return (
    <div className="theme-swatch" style={{ background: c.bg1 }}>
      <div className="theme-swatch-row">
        <div className="theme-swatch-cell" style={{ background: c.bg0 }} />
        <div className="theme-swatch-cell" style={{ background: c.bg2 }} />
        <div className="theme-swatch-cell" style={{ background: c.bg3 }} />
      </div>
      <div className="theme-swatch-dots">
        <span className="theme-swatch-dot" style={{ background: c.accent }} />
        <span className="theme-swatch-dot" style={{ background: c.green }} />
        <span className="theme-swatch-dot" style={{ background: c.red }} />
        <span className="theme-swatch-dot" style={{ background: c.yellow }} />
        <span className="theme-swatch-dot" style={{ background: c.purple }} />
      </div>
    </div>
  )
}

export function CodeThemeSwatch({ colors }: { colors: CodeThemeColors }): React.JSX.Element {
  const c = colors
  // Preview on a neutral backdrop that matches the palette's brightness so
  // light code themes stay legible.
  const bg = isLightText(c.text) ? '#14161f' : '#f4f5fb'
  return (
    <div className="theme-swatch" style={{ background: bg, padding: '6px 8px', fontFamily: 'var(--mono)', fontSize: 9 }}>
      {/* i18n-ignore code sample */}
      <div style={{ color: c.keyword }}>const <span style={{ color: c.function }}>fn</span> = () =&gt; {'{'}</div>
      {/* i18n-ignore code sample */}
      <div style={{ color: c.comment }}>&nbsp;&nbsp;// note</div>
      {/* i18n-ignore code sample */}
      <div>&nbsp;&nbsp;<span style={{ color: c.keyword }}>return</span> <span style={{ color: c.string }}>"hi"</span></div>
    </div>
  )
}

export function TerminalThemeSwatch({ colors }: { colors: TerminalThemeColors }): React.JSX.Element {
  const c = colors
  return (
    <div className="theme-swatch" style={{ background: c.background, padding: '6px 8px', fontFamily: 'var(--mono)', fontSize: 9 }}>
      {/* i18n-ignore terminal sample */}
      <div style={{ color: c.green }}>➜ <span style={{ color: c.cyan }}>repo</span> <span style={{ color: c.foreground }}>git status</span></div>
      {/* i18n-ignore terminal sample */}
      <div style={{ color: c.red }}>M <span style={{ color: c.foreground }}>app.ts</span> <span style={{ color: c.blue }}>main*</span></div>
    </div>
  )
}

/** The sample snippet painted in a code theme; without `colors`, in the theme the app uses now. */
export function CodeSample({ colors }: { colors?: CodeThemeColors }): React.JSX.Element {
  const html = useMemo(() => highlightCode(PREVIEW_CODE, 'javascript'), [])
  const style = colors ? (getCodeThemeVars(colors) as React.CSSProperties) : undefined
  return <pre className="hljs" style={style} dangerouslySetInnerHTML={{ __html: html }} />
}

export function CodePreview({ colors }: { colors: CodeThemeColors }): React.JSX.Element {
  const t = useT()
  return (
    <div className="code-preview">
      <div className="code-preview-head">{t('theme.livePreview')}</div>
      <CodeSample colors={colors} />
    </div>
  )
}
