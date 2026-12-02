import { describe, it, expect } from 'vitest'
import { getRangeBounds, getRangeText } from '../src/renderer/src/lib/ciLogView'

describe('picking CI log lines by number', () => {
  const plain = ['one', 'two', 'three', 'four', 'five']

  it('reads the pick in log order, whichever way it was dragged', () => {
    expect(getRangeBounds({ anchor: 3, head: 1 })).toEqual({ from: 1, to: 3 })
    expect(getRangeBounds({ anchor: 2, head: 2 })).toEqual({ from: 2, to: 2 })
  })

  it('copies the picked lines whole, one per line', () => {
    expect(getRangeText(plain, { anchor: 1, head: 3 })).toBe('two\nthree\nfour')
    expect(getRangeText(plain, { anchor: 4, head: 0 })).toBe(plain.join('\n'))
    expect(getRangeText(plain, { anchor: 2, head: 2 })).toBe('three')
  })
})
