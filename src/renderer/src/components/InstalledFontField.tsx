import { useEffect, useId, useState } from 'react'
import { useT, interp } from '../i18n'
import { isBundledFamily, isFixedWidthFont } from '../infrastructure/localFonts'

/** What reading the computer's fonts gave: still reading, the families, or a failure. */
export type InstalledFonts = { state: 'loading' } | { state: 'ready'; families: string[] } | { state: 'failed' }

/** Appearance → Fonts & icons: any font installed on this computer, under the bundled ones. */
export function InstalledFontField({
  section,
  fonts,
  family,
  stack,
  forCode,
  onPick
}: {
  /** The list this field belongs to, as titled: the page has one field per list. */
  section: string
  fonts: InstalledFonts
  /** The family in use, or '' while a bundled font is. */
  family: string
  /** The CSS stack of the family in use. */
  stack: string
  forCode: boolean
  onPick: (family: string) => void
}): React.JSX.Element {
  const t = useT()
  const id = useId()
  const listed = fonts.state === 'ready' && fonts.families.includes(family)
  const missing = !!family && fonts.state === 'ready' && !listed && !isBundledFamily(family)
  const measured = forCode && !!family && !missing
  // The stack found uneven, not a flag: a font picked since is not judged by the last one.
  const [unevenStack, setUnevenStack] = useState('')
  useEffect(() => {
    if (!measured) return
    let live = true
    isFixedWidthFont(stack).then(
      (fixed) => { if (live) setUnevenStack(fixed ? '' : stack) },
      () => undefined
    )
    return () => { live = false }
  }, [measured, stack])
  const uneven = measured && unevenStack === stack
  return (
    <div className="settings-field installed-font">
      <label className="settings-field-label" htmlFor={id}>
        {t('settings.fontInstalled')}
      </label>
      <select
        id={id}
        aria-label={`${section}: ${t('settings.fontInstalled')}`}
        value={family}
        disabled={fonts.state !== 'ready'}
        onChange={(e) => onPick(e.target.value)}
      >
        <option value="" disabled>
          {t(fonts.state === 'loading' ? 'settings.fontInstalledLoading' : 'settings.fontInstalledPick')}
        </option>
        {/* A family from another computer's settings stays visible, not silently blank. */}
        {family && !listed && <option value={family}>{family}</option>}
        {fonts.state === 'ready' &&
          fonts.families.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
      </select>
      {fonts.state === 'failed' && <span className="settings-hint">{t('settings.fontInstalledFailed')}</span>}
      {missing && (
        <span className="settings-hint" role="status">
          {interp(t('settings.fontInstalledMissing'), { font: family })}
        </span>
      )}
      {uneven && (
        <span className="settings-hint" role="status">
          {interp(t('settings.fontInstalledUneven'), { font: family })}
        </span>
      )}
    </div>
  )
}
