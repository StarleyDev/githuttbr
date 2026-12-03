import { describe, it, expect } from 'vitest'
import { filterGroupEntries, getGroupPrefix, getHiddenStripItems, getShortLabel, getVisibleGroupRepos, getGroupVisibleLimit, getGroupTabStyle } from '../src/renderer/src/lib/groupTabs'

describe('short names inside a tab group', () => {
  it('drops the whole words every repository shares', () => {
    expect(getGroupPrefix(['shop-payments-api', 'shop-payments-web', 'shop-admin'])).toBe('shop-')
    expect(getGroupPrefix(['shop-payments-api', 'shop-payments-web'])).toBe('shop-payments-')
    expect(getGroupPrefix(['acme_core', 'acme_ui'])).toBe('acme_')
  })

  it('splits joined words at their capitals', () => {
    expect(getGroupPrefix(['XipouAPP', 'XipouAPI', 'XipouAdmin'])).toBe('Xipou')
    expect(getGroupPrefix(['ShopApi', 'ShopWeb'])).toBe('Shop')
    expect(getShortLabel('XipouAPP', 'Xipou')).toBe('APP')
    // No word boundary inside the shared part: nothing to drop.
    expect(getGroupPrefix(['Xipouapp', 'Xipouapi'])).toBe('')
  })

  it('keeps names whole when nothing worth dropping is shared', () => {
    expect(getGroupPrefix(['shop-api'])).toBe('')
    expect(getGroupPrefix(['api', 'web'])).toBe('')
    // No separator inside the shared part: "app" and "apple" share no word.
    expect(getGroupPrefix(['app', 'apple'])).toBe('')
    // A repository would be left with a single character.
    expect(getGroupPrefix(['shop-a', 'shop-web'])).toBe('')
    expect(getGroupPrefix(['x-api', 'x-web'])).toBe('')
  })

  it('shortens only the labels that start with the prefix', () => {
    expect(getShortLabel('shop-api', 'shop-')).toBe('api')
    expect(getShortLabel('legacy', 'shop-')).toBe('legacy')
    expect(getShortLabel('shop-api', '')).toBe('shop-api')
  })
})

describe('the tabs scrolled out of the strip', () => {
  const items = [
    { key: 'a', left: 0, right: 100 },
    { key: 'b', left: 100, right: 200 },
    { key: 'c', left: 200, right: 300 },
    { key: 'd', left: 300, right: 400 }
  ]

  it('counts a tab as hidden when it is out of view or cut at an edge', () => {
    // c is cut 40px at the right edge: its name no longer reads.
    expect(getHiddenStripItems(items, 0, 260).map((i) => i.key)).toEqual(['c', 'd'])
    expect(getHiddenStripItems(items, 120, 400).map((i) => i.key)).toEqual(['a', 'b'])
    expect(getHiddenStripItems(items, 0, 400)).toEqual([])
    // A few pixels under the edge (a border, a shadow) is still in view.
    expect(getHiddenStripItems(items, 0, 395)).toEqual([])
  })
})

describe('searching a group picker', () => {
  const entries = [
    { label: 'api', name: 'shop-api' },
    { label: 'web', name: 'shop-web' }
  ]
  it('matches the short label or the full name', () => {
    expect(filterGroupEntries(entries, 'WEB').map((e) => e.name)).toEqual(['shop-web'])
    expect(filterGroupEntries(entries, 'shop').length).toBe(2)
    expect(filterGroupEntries(entries, '  ')).toBe(entries)
  })
})

describe('the repositories a group shows beside its picker', () => {
  const paths = ['a', 'b', 'c', 'd', 'e']
  it('shows every repository of a small group, with nothing for the picker', () => {
    expect(getVisibleGroupRepos(['a', 'b', 'c'], 'b')).toEqual({ visible: ['a', 'b', 'c'], hidden: 0 })
  })
  it('shows the first three and keeps the one in use among them', () => {
    expect(getVisibleGroupRepos(paths, 'b')).toEqual({ visible: ['a', 'b', 'c'], hidden: 2 })
    expect(getVisibleGroupRepos(paths, 'e')).toEqual({ visible: ['a', 'b', 'e'], hidden: 2 })
    expect(getVisibleGroupRepos(paths, null)).toEqual({ visible: ['a', 'b', 'c'], hidden: 2 })
  })
})

describe('the visible-repositories setting', () => {
  it('defaults to three and stays within bounds', () => {
    expect(getGroupVisibleLimit(undefined)).toBe(3)
    expect(getGroupVisibleLimit('5')).toBe(3)
    expect(getGroupVisibleLimit(0)).toBe(1)
    expect(getGroupVisibleLimit(99)).toBe(12)
    expect(getGroupVisibleLimit(4.6)).toBe(5)
  })
  it('caps a group at the number chosen', () => {
    expect(getVisibleGroupRepos(['a', 'b', 'c', 'd', 'e'], 'e', 2)).toEqual({ visible: ['a', 'e'], hidden: 3 })
  })
})

describe('group tab style', () => {
  it('starts on Picker on hover, and keeps any style the user picked', () => {
    // A new group showing every repository at once was hard to use: a few, the rest in the picker.
    expect(getGroupTabStyle(undefined)).toBe('hover')
    expect(getGroupTabStyle('nonsense')).toBe('hover')
    expect(getGroupTabStyle('default')).toBe('default')
    expect(getGroupTabStyle('short')).toBe('short')
  })
})
