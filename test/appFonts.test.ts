import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { CODE_FONTS, DEFAULT_FONT_ID, UI_FONTS, getFontOption, getFontStack, getFontsForPlatform } from '../src/renderer/src/lib/appFonts'
import { buildLightFontsCss } from '../scripts/gen-light-fonts.mjs'

const css = readFileSync('src/renderer/src/styles.css', 'utf8')
const rootVar = (name: string): string => (css.match(new RegExp(`^\\s*--${name}: ([^;]+);`, 'm')) ?? [])[1] ?? ''

describe('appFonts', () => {
  it('keeps each default in step with the stack styles.css declares', () => {
    expect(getFontOption(UI_FONTS, DEFAULT_FONT_ID).stack).toBe(rootVar('font'))
    expect(getFontOption(CODE_FONTS, DEFAULT_FONT_ID).stack).toBe(rootVar('mono'))
  })

  it('falls back to the default for an unknown or missing id', () => {
    expect(getFontOption(CODE_FONTS, 'comic-sans').id).toBe(DEFAULT_FONT_ID)
    expect(getFontOption(UI_FONTS, undefined).id).toBe(DEFAULT_FONT_ID)
    expect(getFontOption(CODE_FONTS, 'fira-mono').name).toBe('Fira Mono')
    // A font the app no longer bundles: its stored id falls back to the default.
    expect(getFontOption(CODE_FONTS, 'hack').id).toBe(DEFAULT_FONT_ID)
  })

  it('has unique ids, and only the NL cut turns ligatures off', () => {
    for (const list of [UI_FONTS, CODE_FONTS]) expect(new Set(list.map((f) => f.id)).size).toBe(list.length)
    expect(CODE_FONTS.filter((f) => !f.ligatures).map((f) => f.id)).toEqual(['jetbrains-mono-nl'])
  })

  it('never registers a bundled family under a name the default code stack falls back to', () => {
    // The default names 'JetBrains Mono' for machines that have it installed;
    // the bundled copy lives under its own name so it cannot take that slot.
    const bundled = readFileSync('src/renderer/src/assets/fonts/jetbrains-mono-nl.css', 'utf8')
    expect(bundled).not.toMatch(/font-family: 'JetBrains Mono';/)
    expect(bundled).toMatch(/font-family: 'JetBrains Mono NL';/)
  })

  it('offers SF Mono only on macOS, where the system ships it — it cannot be bundled', () => {
    for (const list of [UI_FONTS, CODE_FONTS]) {
      expect(getFontsForPlatform(list, 'darwin').some((f) => f.id === 'sf-mono')).toBe(true)
      expect(getFontsForPlatform(list, 'linux').some((f) => f.id === 'sf-mono')).toBe(false)
      expect(getFontsForPlatform(list, 'win32').some((f) => f.id === 'sf-mono')).toBe(false)
      // Every bundled font stays on every platform.
      expect(getFontsForPlatform(list, 'linux')).toHaveLength(list.length - 1)
    }
  })

  it('has a generated Light family behind every light stack, and the file is current', () => {
    const committed = readFileSync('src/renderer/src/assets/fonts/light-fonts.css', 'utf8')
    // Out of date: run `node scripts/gen-light-fonts.mjs`.
    expect(committed).toBe(buildLightFontsCss())
    for (const f of [...UI_FONTS, ...CODE_FONTS]) {
      if (!f.lightStack) continue
      const family = f.lightStack.match(/^'([^']+)'/)?.[1] ?? ''
      expect(committed, f.id).toContain(`font-family: '${family}';`)
    }
  })

  it('draws Light only when asked for and available, and keeps Regular otherwise', () => {
    const inter = getFontOption(UI_FONTS, 'inter')
    const firaMono = getFontOption(CODE_FONTS, 'fira-mono')
    expect(getFontStack(inter, 'light')).toMatch(/^'Inter Light'/)
    expect(getFontStack(inter, 'regular')).toMatch(/^'Inter'/)
    // No light cut: the regular face, not a missing family.
    expect(getFontStack(firaMono, 'light')).toBe(firaMono.stack)
  })
})
