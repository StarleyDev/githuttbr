import { useContext, useEffect } from 'react'
import { ThemeHoverContext, type ThemeHover } from './AppearancePreview'
import type { AppSettings } from '../../../shared/types'

type RestProps = Pick<React.DOMAttributes<HTMLElement>, 'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onBlur'>

/**
 * The props that show an option in the live preview while the pointer or the
 * keyboard focus rests on it, before it is picked. `patch` is what picking it
 * would set — for a switch, its other state — or null when it cannot be picked.
 */
export function usePreviewRest(): (patch: Partial<AppSettings> | null) => RestProps {
  const showInPreview = useContext(ThemeHoverContext)
  // Added to what a surrounding PreviewOnRest shows, not in place of it.
  return (patch) => {
    if (!patch) return {}
    const show = (): void => showInPreview((hover) => ({ ...hover, settings: patch }))
    const clear = (): void => showInPreview((hover) => (hover ? { ...hover, settings: undefined } : null))
    return { onMouseEnter: show, onMouseLeave: clear, onFocus: show, onBlur: clear }
  }
}

/**
 * Shows `hover` in the live preview while the pointer or the keyboard focus
 * rests on `children`: for an option whose effect the sample workspace only has
 * in some situation, such as a crowded tab strip. It stays while the focus is
 * inside, so a choice just clicked can be looked at.
 */
export function PreviewOnRest({ hover, children }: { hover: ThemeHover; children: React.ReactNode }): React.JSX.Element {
  const showInPreview = useContext(ThemeHoverContext)
  // Removed while focused, it gets no blur: the preview would keep the scene on the next page.
  useEffect(() => () => showInPreview(null), [showInPreview])
  return (
    <div
      className="preview-on-rest"
      onMouseEnter={() => showInPreview((shown) => ({ ...shown, ...hover }))}
      onMouseLeave={(e) => !e.currentTarget.contains(document.activeElement) && showInPreview(null)}
      onFocus={() => showInPreview((shown) => ({ ...shown, ...hover }))}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && showInPreview(null)}
    >
      {children}
    </div>
  )
}
