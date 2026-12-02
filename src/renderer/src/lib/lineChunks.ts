import { HUGE_LINES, escapeHtml, highlightLine } from './highlight'
import { lineKey, type Hunk, type LineKey, type ConflictLineSide } from './conflict'

/**
 * Long code panes render in fixed blocks of lines. Each block is a memoized
 * component with `content-visibility: auto`, so a click re-renders only the
 * block it touched and the browser lays out only the blocks on screen.
 */
export const CHUNK_LINES = 200

export interface LineRange {
  start: number
  end: number
}

/** Split `count` lines into consecutive [start, end) ranges of at most `size`. */
export function getChunkRanges(count: number, size: number = CHUNK_LINES): LineRange[] {
  const ranges: LineRange[] = []
  for (let start = 0; start < count; start += size) ranges.push({ start, end: Math.min(count, start + size) })
  return ranges
}

/**
 * Highlight each line once, up front. Past HUGE_LINES the colours go, like in
 * the editor: a lockfile gains nothing from them and pays hundreds of ms.
 */
export function getLinesHtml(lines: string[], lang: string): string[] {
  const paint = lines.length > HUGE_LINES ? escapeHtml : (l: string): string => highlightLine(l, lang)
  return lines.map(paint)
}

/** The hunks with at least one line on `side` inside [start, end). */
export function getHunksInRange(hunks: Hunk[], side: ConflictLineSide, range: LineRange): Hunk[] {
  const found: Hunk[] = []
  for (const h of hunks) {
    const first = side === 'ours' ? h.oursStart : h.theirsStart
    const count = side === 'ours' ? h.ours.length : h.theirs.length
    if (count > 0 && first < range.end && first + count > range.start) found.push(h)
  }
  return found
}

/**
 * The picks a block of one side depends on, as a string: equal strings mean
 * the block renders the same, so its memo can skip it. A hunk's whole side is
 * included because its head checkbox reflects every line of it.
 */
export function getSideSelectionKey(inRange: Hunk[], side: ConflictLineSide, selected: Set<LineKey>): string {
  return inRange
    .map((h) => {
      const arr = side === 'ours' ? h.ours : h.theirs
      return arr.map((_, i) => (selected.has(lineKey(h.index, side, i)) ? '1' : '0')).join('')
    })
    .join('|')
}
