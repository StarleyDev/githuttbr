import { useContext, useEffect } from 'react'
import { ThemeHoverContext, type ThemeHover } from './AppearancePreview'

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
      onMouseEnter={() => showInPreview(hover)}
      onMouseLeave={(e) => !e.currentTarget.contains(document.activeElement) && showInPreview(null)}
      onFocus={() => showInPreview(hover)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && showInPreview(null)}
    >
      {children}
    </div>
  )
}
