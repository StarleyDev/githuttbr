import { describe, it, expect } from 'vitest'
import { getContrast, getReadableText, getTextOnFill } from '../src/renderer/src/lib/contrast'
import { APP_THEMES } from '../src/renderer/src/theme/themes'

describe('contrast', () => {
  it('measures the WCAG ratio', () => {
    expect(getContrast('#000000', '#ffffff')).toBeCloseTo(21, 1)
    expect(getContrast('#fff', '#ffffff')).toBeCloseTo(1, 5)
  })

  it('leaves a readable colour alone, and lifts a dim one only as far as needed', () => {
    expect(getReadableText('#a9afcb', '#edeffa', ['#0f1220'])).toBe('#a9afcb')
    const lifted = getReadableText('#6b7299', '#edeffa', ['#0f1220', '#1e2440'])
    expect(getContrast(lifted, '#1e2440')).toBeGreaterThanOrEqual(4.5)
    expect(getContrast(lifted, '#1e2440')).toBeLessThan(4.9)
  })

  it('every built-in theme draws its captions readable, and still dimmer than its text', () => {
    for (const theme of APP_THEMES) {
      for (const c of [theme.light, theme.dark]) {
        for (const bg of [c.bg0, c.bg1, c.bg2, c.bg3]) {
          expect(getContrast(c.text2, bg), `${theme.id} text2 on ${bg}`).toBeGreaterThanOrEqual(4.5)
          expect(getContrast(c.text1, bg), `${theme.id} text1 on ${bg}`).toBeGreaterThanOrEqual(4.5)
        }
        expect(getContrast(c.text0, c.bg1), theme.id).toBeGreaterThan(getContrast(c.text2, c.bg1))
      }
    }
  })

  it('every built-in theme has a readable label on its filled buttons', () => {
    for (const theme of APP_THEMES)
      for (const c of [theme.light, theme.dark])
        expect(getContrast(getTextOnFill(c.accent), c.accent), theme.id).toBeGreaterThanOrEqual(4.5)
  })
})
