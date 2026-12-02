import { describe, it, expect } from 'vitest'
import { ZOOM_MAX, ZOOM_MIN, clampZoom, getNextZoom, readZoom } from '../src/renderer/src/lib/zoom'

describe('zoom', () => {
  it('steps through the levels, from between steps too, and stops at the ends', () => {
    expect(getNextZoom(1, 1)).toBe(1.1)
    expect(getNextZoom(1, -1)).toBe(0.9)
    // A level set by hand that sits between steps moves to the neighbouring step.
    expect(getNextZoom(1.05, 1)).toBe(1.1)
    expect(getNextZoom(1.05, -1)).toBe(1)
    expect(getNextZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX)
    expect(getNextZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN)
  })

  it('reads a saved level, and treats anything unreadable as 100%', () => {
    expect(readZoom('1.25')).toBe(1.25)
    expect(readZoom(null)).toBe(1)
    expect(readZoom('banana')).toBe(1)
    expect(readZoom('9')).toBe(ZOOM_MAX)
    expect(clampZoom(0)).toBe(1)
  })
})
