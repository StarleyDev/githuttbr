import { getFontFamilies } from '../lib/appFonts'

/** Chromium's Local Font Access API, which TypeScript's DOM library does not declare. */
type LocalFontsWindow = Window & { queryLocalFonts?: () => Promise<{ family: string }[]> }

/** The font families installed on this computer. Rejects when they cannot be read. */
export async function getInstalledFontFamilies(): Promise<string[]> {
  const query = (window as LocalFontsWindow).queryLocalFonts
  // i18n-ignore never shown: the field says in its own words that the list failed
  if (!query) throw new Error('queryLocalFonts is not available')
  return getFontFamilies(await query.call(window))
}

/** Whether the app itself ships this family: its copy is drawn even where it is not installed. */
export function isBundledFamily(family: string): boolean {
  return [...document.fonts].some((f) => f.family.replace(/^["']|["']$/g, '') === family)
}

/** Whether every character of the font takes the same width, as code needs to line up. */
export async function isFixedWidthFont(stack: string): Promise<boolean> {
  // A bundled family of the same name loads on demand, and until then the fallback is measured.
  await document.fonts.load(`100px ${stack}`) // i18n-ignore a CSS font shorthand
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return true
  ctx.font = `100px ${stack}` // i18n-ignore a CSS font shorthand
  return Math.abs(ctx.measureText('iiii').width - ctx.measureText('MMMM').width) < 1
}
