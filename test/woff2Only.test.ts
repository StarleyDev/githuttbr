import { describe, it, expect } from 'vitest'
import { stripWoffFallback } from '../scripts/woff2-only.mjs'

describe('stripWoffFallback', () => {
  it('drops the woff fallback from a @fontsource rule, keeping the woff2', () => {
    const css =
      "src: url(./files/nunito-latin-400-normal.woff2) format('woff2'), url(./files/nunito-latin-400-normal.woff) format('woff');"
    expect(stripWoffFallback(css)).toBe("src: url(./files/nunito-latin-400-normal.woff2) format('woff2');")
  })

  it('handles quoted URLs with a query string, as some font packages write them', () => {
    const css =
      "src: url('fonts/hack-regular-subset.woff2?sha=311') format('woff2'), url('fonts/hack-regular-subset.woff?sha=311') format('woff');"
    expect(stripWoffFallback(css)).toBe("src: url('fonts/hack-regular-subset.woff2?sha=311') format('woff2');")
  })

  it('leaves a woff2-only rule untouched', () => {
    const css = "src: url(a.woff2) format('woff2');"
    expect(stripWoffFallback(css)).toBe(css)
  })
})
