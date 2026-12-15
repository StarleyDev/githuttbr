import { describe, it, expect } from 'vitest'
import { startInboxRead, trackInboxMark } from '../src/renderer/src/lib/inboxMarks'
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

describe('an inbox read that crosses a mark-as-read', () => {
  it('holds with no mark, and not when one started or finished meanwhile', async () => {
    const before = startInboxRead()
    expect(before()).toBe(true)
    let finish = (): void => {}
    const marking = trackInboxMark(() => new Promise<void>((resolve) => (finish = resolve)))
    expect(before()).toBe(false)
    const during = startInboxRead()
    finish()
    await marking
    expect(during()).toBe(false)
    expect(startInboxRead()()).toBe(true)
  })

  it('counts a mark that failed', async () => {
    const read = startInboxRead()
    await trackInboxMark(() => Promise.reject(new Error('offline'))).catch(() => {})
    expect(read()).toBe(false)
  })
})
