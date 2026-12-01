import { describe, it, expect } from 'vitest'
import { addErrorEntry, parseErrorHistory, ERRORS_KEPT } from '../src/renderer/src/lib/errorHistory'

describe('error history', () => {
  it('keeps the newest first, and only the last few', () => {
    let list = addErrorEntry([], 'first', 1, 'a')
    for (let i = 2; i <= 7; i++) list = addErrorEntry(list, `error ${i}`, i, `id${i}`)
    expect(list).toHaveLength(ERRORS_KEPT)
    expect(list[0].message).toBe('error 7')
    expect(list.map((e) => e.message)).not.toContain('first')
  })

  it('moves a repeated error to the top instead of keeping copies', () => {
    let list = addErrorEntry([], 'push rejected', 1, 'a')
    list = addErrorEntry(list, 'fetch failed', 2, 'b')
    list = addErrorEntry(list, 'push rejected', 3, 'c')
    expect(list.map((e) => [e.message, e.at])).toEqual([
      ['push rejected', 3],
      ['fetch failed', 2]
    ])
  })

  // A git error quotes the remote; a URL with a credential must not be stored as is.
  it('masks credentials before keeping a message', () => {
    const list = addErrorEntry([], "fatal: could not read from 'https://user:s3cret-pat@dev.example.com/org/_git/app'", 1, 'a')
    expect(list[0].message).not.toContain('s3cret-pat')
    expect(list[0].message).toContain('***@dev.example.com')
  })

  it('ignores an empty message', () => {
    expect(addErrorEntry([], '   ', 1, 'a')).toEqual([])
  })

  it('reads back only well-formed entries', () => {
    const parsed = parseErrorHistory({
      '/repo': [{ id: 'a', at: 1, message: 'x' }, { id: 2, at: 'no', message: null }, null],
      '/other': 'not a list'
    })
    expect(parsed).toEqual({ '/repo': [{ id: 'a', at: 1, message: 'x' }] })
    expect(parseErrorHistory(null)).toEqual({})
  })
})
