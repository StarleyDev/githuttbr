import { describe, it, expect } from 'vitest'
import { validateIconPalette, ICON_PALETTE_SCHEMA } from '../src/main/aiSchemas'
import { DEFAULT_CUSTOM_ICON_PALETTE, ICON_PALETTES } from '../src/shared/types'

describe('icon palettes', () => {
  it('offers the four new theme-made palettes and the custom one', () => {
    for (const id of ['ocean', 'berry', 'autumn', 'pastel', 'custom']) expect(ICON_PALETTES).toContain(id)
  })

  it('starts the custom palette with five valid colours', () => {
    for (const c of Object.values(DEFAULT_CUSTOM_ICON_PALETTE)) expect(c).toMatch(/^#[0-9a-f]{6}$/i)
  })
})

describe('AI icon palette answer', () => {
  const good = { name: 'Ocean', incoming: '#0ea5e9', outgoing: '#14b8a6', ref: '#6366f1', shelf: '#38bdf8', guard: '#ef4444' }

  it('accepts a name and one hex colour per role', () => {
    expect(validateIconPalette(good)).toEqual([])
    expect(ICON_PALETTE_SCHEMA.required).toEqual(['name', 'incoming', 'outgoing', 'ref', 'shelf', 'guard'])
  })

  it('says what is wrong: a missing role, a colour that is not hex, no name', () => {
    const { shelf: _shelf, ...noShelf } = good
    expect(validateIconPalette(noShelf).join(' ')).toContain('shelf')
    expect(validateIconPalette({ ...good, guard: 'red' }).join(' ')).toContain('guard')
    expect(validateIconPalette({ ...good, name: '' }).join(' ')).toContain('name')
    expect(validateIconPalette('nope')).toHaveLength(1)
  })
})

describe('theme grid', async () => {
  const { getThemesShown, THEMES_SHOWN } = await import('../src/renderer/src/lib/themeGrid')
  const themes = Array.from({ length: 12 }, (_, i) => ({ id: `t${i}` }))
  it('shows the first few, and the one in use past the cut', () => {
    expect(getThemesShown(themes, 't0').map((x) => x.id)).toEqual(themes.slice(0, THEMES_SHOWN).map((x) => x.id))
    expect(getThemesShown(themes, 't10').map((x) => x.id)).toEqual([...themes.slice(0, THEMES_SHOWN).map((x) => x.id), 't10'])
    expect(getThemesShown(themes, 'gone')).toHaveLength(THEMES_SHOWN)
  })
})
