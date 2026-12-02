import { describe, it, expect } from 'vitest'
import {
  CHUNK_LINES,
  getChunkRanges,
  getHunksInRange,
  getLinesHtml,
  getSideSelectionKey
} from '../src/renderer/src/lib/lineChunks'
import { HUGE_LINES } from '../src/renderer/src/lib/highlight'
import { lineKey, parseHunks } from '../src/renderer/src/lib/conflict'

describe('getChunkRanges', () => {
  it('covers every line once, in blocks of at most the given size', () => {
    expect(getChunkRanges(5, 2)).toEqual([
      { start: 0, end: 2 },
      { start: 2, end: 4 },
      { start: 4, end: 5 }
    ])
    expect(getChunkRanges(0)).toEqual([])
    expect(getChunkRanges(CHUNK_LINES * 3).length).toBe(3)
  })
})

describe('getLinesHtml', () => {
  it('escapes instead of colouring past the huge-file limit', () => {
    const big = Array.from({ length: HUGE_LINES + 1 }, () => '"a": "<b>"')
    const html = getLinesHtml(big, 'json')
    expect(html[0]).toBe('"a": "&lt;b&gt;"')
    expect(html).toHaveLength(big.length)
  })

  it('keeps one entry per line, empty lines included', () => {
    expect(getLinesHtml(['x', '', 'y'], '')).toEqual(['x', '', 'y'])
  })
})

describe('getHunksInRange / getSideSelectionKey', () => {
  const text = ['a', '<<<<<<< HEAD', 'o1', 'o2', '=======', 't1', '>>>>>>> b', 'z', '<<<<<<< HEAD', 'o3', '=======', '>>>>>>> b'].join(
    '\n'
  )
  const { hunks } = parseHunks(text)

  it('finds the hunks whose lines on that side fall in the block', () => {
    const ours0 = hunks[0].oursStart
    expect(getHunksInRange(hunks, 'ours', { start: 0, end: ours0 }).map((h) => h.index)).toEqual([])
    expect(getHunksInRange(hunks, 'ours', { start: ours0 + 1, end: ours0 + 2 }).map((h) => h.index)).toEqual([0])
    // The second hunk has no theirs lines, so no theirs block holds it.
    expect(getHunksInRange(hunks, 'theirs', { start: 0, end: 100 }).map((h) => h.index)).toEqual([0])
  })

  it('changes only when a pick inside those hunks changes', () => {
    const inRange = [hunks[0]]
    const none = getSideSelectionKey(inRange, 'ours', new Set())
    const elsewhere = getSideSelectionKey(inRange, 'ours', new Set([lineKey(1, 'ours', 0), lineKey(0, 'theirs', 0)]))
    const here = getSideSelectionKey(inRange, 'ours', new Set([lineKey(0, 'ours', 1)]))
    expect(elsewhere).toBe(none)
    expect(here).not.toBe(none)
  })
})
