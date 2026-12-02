import { describe, it, expect } from 'vitest'
import { BoundedCache } from '../src/renderer/src/lib/boundedCache'

describe('BoundedCache', () => {
  it('keeps only the most recent entries, a read counting as recent', () => {
    const c = new BoundedCache<string, number>(2)
    c.set('a', 1)
    c.set('b', 2)
    expect(c.get('a')).toBe(1) // a is now the most recent
    c.set('c', 3) // b, the oldest, goes
    expect(c.get('b')).toBeUndefined()
    expect(c.get('a')).toBe(1)
    expect(c.get('c')).toBe(3)
    expect(c.size).toBe(2)
  })
})
