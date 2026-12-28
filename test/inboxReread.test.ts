import { describe, it, expect } from 'vitest'
import { createGapGuard } from '../src/renderer/src/lib/windowReturn'

describe('reading again when the window comes back', () => {
  it('runs at once, drops calls inside the gap, runs again after it', () => {
    let now = 0
    let runs = 0
    const guarded = createGapGuard(() => runs++, 30_000, () => now)
    guarded()
    guarded()
    now = 29_999
    guarded()
    expect(runs).toBe(1)
    now = 30_000
    guarded()
    expect(runs).toBe(2)
  })
})
