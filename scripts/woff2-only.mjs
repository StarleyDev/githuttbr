/**
 * Font CSS lists a `.woff` after each `.woff2` for browsers without WOFF2.
 * Electron's Chromium always takes the woff2, so the woff copies are dead
 * weight in the installer (~5 MB across the bundled fonts). Stripping the
 * fallback from the `src:` list keeps Vite from emitting those files at all.
 */

const WOFF_FALLBACK = /,\s*url\(\s*(['"]?)[^)'"]*\.woff(\?[^)'"]*)?\1\s*\)\s*format\(\s*['"]woff['"]\s*\)/g

/** Drop every `, url(….woff) format('woff')` fallback from a stylesheet. */
export function stripWoffFallback(css) {
  return css.replace(WOFF_FALLBACK, '')
}

/** Vite plugin: applies stripWoffFallback to the font stylesheets the renderer imports. */
export function woff2Only() {
  return {
    name: 'woff2-only',
    enforce: 'pre',
    transform(code, id) {
      if (!/\.css(\?|$)/.test(id) || !/@font-face/.test(code)) return null
      const out = stripWoffFallback(code)
      return out === code ? null : { code: out, map: null }
    }
  }
}
