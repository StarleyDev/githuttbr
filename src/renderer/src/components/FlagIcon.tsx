import type { JSX } from 'react'
import type { Language } from '../../../shared/types'

/**
 * Flags for the language picker.
 *
 * A flag names a country and a locale names a language, and the two do not
 * line up — Arabic is spoken across two dozen states, English across more.
 * These follow the same convention every OS locale picker uses: the locale's
 * primary CLDR region. It is a recognisable icon, not a claim about who owns
 * a language, and the handbook says so.
 *
 * Drawn inline rather than as emoji because Windows ships no flag glyphs —
 * `🇩🇪` renders there as the letters "DE" in a box.
 */

// i18n-ignore SVG geometry, not user-facing copy
const FLAGS: Record<Language, JSX.Element> = {
  // United Kingdom — simplified Union Jack (diagonals without the pinwheel offset).
  en: (
    <>
      <rect width="24" height="16" fill="#012169" />
      <path d="M0 0 24 16M24 0 0 16" stroke="#fff" strokeWidth="3.2" />
      <path d="M0 0 24 16M24 0 0 16" stroke="#C8102E" strokeWidth="1.8" />
      <path d="M12 0v16M0 8h24" stroke="#fff" strokeWidth="5.4" />
      <path d="M12 0v16M0 8h24" stroke="#C8102E" strokeWidth="3.2" />
    </>
  ),
  'pt-BR': (
    <>
      <rect width="24" height="16" fill="#009B3A" />
      <path d="M12 2.2 21.6 8 12 13.8 2.4 8Z" fill="#FEDF00" />
      <circle cx="12" cy="8" r="3.1" fill="#002776" />
      <path d="M9.2 7.1a9 9 0 0 1 5.7 1.5" stroke="#fff" strokeWidth="0.9" fill="none" />
    </>
  ),
}

export function FlagIcon({ lang, size = 16 }: { lang: Language; size?: number }): JSX.Element {
  return (
    <svg
      className="flag-icon"
      width={size * 1.5}
      height={size}
      viewBox="0 0 24 16"
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={`flag-clip-${lang}`}>
        <rect width="24" height="16" rx="2.5" />
      </clipPath>
      <g clipPath={`url(#flag-clip-${lang})`}>{FLAGS[lang]}</g>
      <rect
        width="24"
        height="16"
        rx="2.5"
        fill="none"
        stroke="rgba(0,0,0,0.18)"
        strokeWidth="0.8"
      />
    </svg>
  )
}
