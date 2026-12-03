import { describe, it, expect } from 'vitest'
import { validateIconPalette, ICON_PALETTE_SCHEMA } from '../src/main/aiSchemas'
import { DEFAULT_CUSTOM_ICON_PALETTE, ICON_PALETTES } from '../src/shared/types'

describe('icon palettes', () => {
  it('offers the four new theme-made palettes and the custom one', () => {
    for (const id of ['ocean', 'berry', 'autumn', 'custom']) expect(ICON_PALETTES).toContain(id)
    // Removed: a saved one is not a valid palette and falls back to the default.
    for (const id of ['pastel', 'accent']) expect(ICON_PALETTES).not.toContain(id as never)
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
  const { getHiddenThemeCount, getThemesShown, THEMES_SHOWN } = await import('../src/renderer/src/lib/themeGrid')
  const builtins = Array.from({ length: 12 }, (_, i) => ({ id: `t${i}`, builtin: true }))
  const ids = (list: { id: string }[]): string[] => list.map((x) => x.id)
  it('shows the first few built-ins, and the one in use past the cut', () => {
    expect(ids(getThemesShown(builtins, 't0'))).toEqual(ids(builtins.slice(0, THEMES_SHOWN)))
    expect(ids(getThemesShown(builtins, 't10'))).toEqual([...ids(builtins.slice(0, THEMES_SHOWN)), 't10'])
    expect(getThemesShown(builtins, 'gone')).toHaveLength(THEMES_SHOWN)
  })

  it('always shows the user\'s own themes, first, even when another theme is in use', () => {
    // Custom themes come after the built-ins in the list; switching away from
    // one used to hide it behind "Show more", which read as the theme being lost.
    const themes = [...builtins, { id: 'mine' }, { id: 'mine-2' }]
    expect(ids(getThemesShown(themes, 't0')).slice(0, 2)).toEqual(['mine', 'mine-2'])
    expect(ids(getThemesShown(themes, 'mine'))).toEqual(['mine', 'mine-2', ...ids(builtins.slice(0, THEMES_SHOWN))])
  })

  it('counts only what "Show more" still hides', () => {
    const themes = [...builtins, { id: 'mine' }]
    expect(getHiddenThemeCount(themes, 't0')).toBe(12 - THEMES_SHOWN)
    // The active built-in past the cut is already on screen: it is not hidden.
    expect(getHiddenThemeCount(themes, 't10')).toBe(12 - THEMES_SHOWN - 1)
    expect(getHiddenThemeCount(builtins.slice(0, 3), 't0')).toBe(0)
  })
})
