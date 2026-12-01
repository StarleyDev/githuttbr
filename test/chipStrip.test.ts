import { describe, expect, it } from 'vitest'
import {
  getEdgeFades,
  getHiddenChips,
  getOverflowCount,
  getRevealDelta,
  getWheelScroll,
  getEdgeScrollSpeed,
  type Span
} from '../src/renderer/src/lib/chipStrip'

// Five 60px chips, 6px apart, starting at x=0: 0–60, 66–126, 132–192, 198–258, 264–324.
const chips: Span[] = [0, 1, 2, 3, 4].map((i) => ({ left: i * 66, right: i * 66 + 60 }))

describe('getHiddenChips', () => {
  it('sees nothing hidden when every chip fits', () => {
    const hidden = getHiddenChips(chips, { left: 0, right: 400 })
    expect(hidden).toEqual({ before: [], after: [] })
    expect(getOverflowCount(hidden)).toBe(0)
    expect(getEdgeFades(hidden)).toEqual({ left: false, right: false })
  })

  it('counts a chip cut in half as hidden, and the ones past it', () => {
    const hidden = getHiddenChips(chips, { left: 0, right: 160 })
    expect(hidden).toEqual({ before: [], after: [2, 3, 4] })
    expect(getOverflowCount(hidden)).toBe(3)
    expect(getEdgeFades(hidden)).toEqual({ left: false, right: true })
  })

  it('splits the hidden chips by side once the strip is scrolled to the middle', () => {
    // Scrolled 100px: the strip shows content 100–260.
    const hidden = getHiddenChips(chips, { left: 100, right: 260 })
    expect(hidden).toEqual({ before: [0, 1], after: [4] })
    expect(getOverflowCount(hidden)).toBe(3)
    expect(getEdgeFades(hidden)).toEqual({ left: true, right: true })
  })

  it('forgives a subpixel overhang so the "+N" does not flicker', () => {
    expect(getHiddenChips(chips, { left: 0.6, right: 323.4 })).toEqual({ before: [], after: [] })
  })

  it('handles an empty strip', () => {
    expect(getOverflowCount(getHiddenChips([], { left: 0, right: 100 }))).toBe(0)
  })
})

describe('getRevealDelta', () => {
  const view = { left: 0, right: 160 }

  it('does not move a chip that is already in view', () => {
    expect(getRevealDelta(chips[1], view, 8)).toBe(0)
  })

  it('scrolls right just far enough to show a chip past the right edge, with air', () => {
    // Chip 3 ends at 258; the strip's usable right edge is 160 - 8.
    expect(getRevealDelta(chips[3], view, 8)).toBe(258 - 152)
  })

  it('scrolls left to show a chip past the left edge', () => {
    expect(getRevealDelta(chips[0], { left: 100, right: 260 }, 8)).toBe(0 - 108)
  })

  it('lines up the start of a chip wider than the strip', () => {
    expect(getRevealDelta({ left: 300, right: 700 }, { left: 0, right: 200 }, 8)).toBe(300)
  })
})

describe('getWheelScroll', () => {
  it('turns a vertical mouse wheel into sideways scroll', () => {
    expect(getWheelScroll(0, 100)).toBe(100)
    expect(getWheelScroll(0, -40)).toBe(-40)
  })

  it('keeps a trackpad’s horizontal swipe as it is', () => {
    expect(getWheelScroll(-30, 4)).toBe(-30)
  })

  it('converts line deltas to pixels', () => {
    expect(getWheelScroll(0, 3, 1)).toBe(99)
  })
})

describe('getEdgeScrollSpeed', () => {
  const view = { left: 100, right: 500 }
  it('rests in the middle', () => {
    expect(getEdgeScrollSpeed(300, view, true, true)).toBe(0)
  })
  it('scrolls right near the right edge, faster closer to it', () => {
    const near = getEdgeScrollSpeed(495, view, true, true)
    const far = getEdgeScrollSpeed(460, view, true, true)
    expect(near).toBeGreaterThan(far)
    expect(far).toBeGreaterThan(0)
  })
  it('scrolls left near the left edge', () => {
    expect(getEdgeScrollSpeed(105, view, true, true)).toBeLessThan(0)
  })
  it('stays put where nothing is hidden, or outside the strip', () => {
    expect(getEdgeScrollSpeed(495, view, true, false)).toBe(0)
    expect(getEdgeScrollSpeed(105, view, false, true)).toBe(0)
    expect(getEdgeScrollSpeed(520, view, true, true)).toBe(0)
  })
})
