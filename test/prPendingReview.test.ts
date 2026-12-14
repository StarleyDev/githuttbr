import { describe, it, expect } from 'vitest'
import type { PrLineAnchor } from '../src/shared/types'
import { getAnchorStartLine, isValidLineAnchor, withRangeNote } from '../src/shared/prLineAnchor'
import {
  createPendingComment,
  extendAnchorToRange,
  getPendingAfterSubmit,
  getPendingForFile,
  isRangeInOneHunk
} from '../src/renderer/src/lib/prPendingReview'
import { parseDiff } from '../src/renderer/src/lib/diff'
import {
  collectOrphanDrafts,
  createPrViewState,
  getDraftsAsOrphans,
  hasUnsentDrafts
} from '../src/renderer/src/lib/prViewState'

// A review sent in one go: line comments held on the page and sent with the
// verdict, a comment that covers a range of lines, and the page state that
// keeps the held ones from being lost.

const add = (newLine: number, path = 'src/a.ts'): PrLineAnchor => ({ path, kind: 'add', oldLine: null, newLine })
const del = (oldLine: number, path = 'src/a.ts'): PrLineAnchor => ({ path, kind: 'del', oldLine, newLine: null })
const ctx = (oldLine: number, newLine: number, path = 'src/a.ts'): PrLineAnchor => ({ path, kind: 'ctx', oldLine, newLine })

describe('line ranges', () => {
  it('Shift+click below the open line makes a range that ends on the clicked line', () => {
    expect(extendAnchorToRange(add(10), add(14))).toEqual({ ...add(14), startLine: 10 })
  })

  it('Shift+click above keeps the open line as the end', () => {
    expect(extendAnchorToRange(add(14), ctx(9, 10))).toEqual({ ...add(14), startLine: 10 })
  })

  it('a range grows from its first line, not from the line it ends on', () => {
    const range = extendAnchorToRange(add(10), add(14))!
    expect(extendAnchorToRange(range, add(20))).toEqual({ ...add(20), startLine: 10 })
    expect(extendAnchorToRange(range, add(6))).toEqual({ ...add(14), startLine: 6 })
  })

  it('refuses another file, the other side of the diff, and the same line', () => {
    expect(extendAnchorToRange(add(10), add(12, 'src/b.ts'))).toBeNull()
    expect(extendAnchorToRange(add(10), del(12))).toBeNull()
    expect(extendAnchorToRange(add(10), add(10))).toBeNull()
  })

  it('a deleted-lines range stays on the old side', () => {
    expect(extendAnchorToRange(del(3), del(7))).toEqual({ ...del(7), startLine: 3 })
  })

  it('crosses the IPC boundary only when it starts above its end', () => {
    expect(isValidLineAnchor({ ...add(14), startLine: 10 })).toBe(true)
    expect(isValidLineAnchor({ ...add(14), startLine: 14 })).toBe(false)
    expect(isValidLineAnchor({ ...add(14), startLine: 20 })).toBe(false)
    expect(isValidLineAnchor({ ...add(14), startLine: 0 })).toBe(false)
    expect(isValidLineAnchor({ ...add(14), startLine: '10' })).toBe(false)
    expect(isValidLineAnchor({ ...del(7), startLine: 3 })).toBe(true)
  })

  it('a host with single-line comments gets the range written into the text', () => {
    expect(withRangeNote({ ...add(14), startLine: 10 }, 'Why?')).toBe('`L10–L14`\n\nWhy?')
    // Removed lines count in the old file: marked as a unified diff marks them.
    expect(withRangeNote({ ...del(7), startLine: 3 }, 'Why?')).toBe('`-L3–L7`\n\nWhy?')
    expect(withRangeNote(add(14), 'Why?')).toBe('Why?')
    expect(getAnchorStartLine(add(14))).toBe(14)
    expect(getAnchorStartLine({ ...add(14), startLine: 10 })).toBe(10)
  })
})

describe('a range inside one hunk', () => {
  // Two hunks: new lines 1–3 and 20–22.
  const lines = parseDiff(
    ['@@ -1,2 +1,3 @@', ' a', '+b', ' c', '@@ -18,3 +20,3 @@', ' x', '-y', '+z', ' w'].join('\n')
  )

  it('lines of one hunk make a range GitHub takes', () => {
    expect(isRangeInOneHunk(lines, { ...add(2), startLine: 1 })).toBe(true)
    expect(isRangeInOneHunk(lines, { ...ctx(20, 22), startLine: 20 })).toBe(true)
  })

  it('first and last line in different hunks do not', () => {
    expect(isRangeInOneHunk(lines, { ...ctx(20, 22), startLine: 1 })).toBe(false)
  })

  it('a line the diff does not have is not a range of it; a single line always is', () => {
    expect(isRangeInOneHunk(lines, { ...ctx(20, 60), startLine: 20 })).toBe(false)
    expect(isRangeInOneHunk(lines, add(99))).toBe(true)
  })

  it('the old side counts old numbers', () => {
    expect(isRangeInOneHunk(lines, { ...del(19), startLine: 18 })).toBe(true)
    expect(isRangeInOneHunk(lines, { ...del(19), startLine: 1 })).toBe(false)
  })
})

describe('held comments', () => {
  it('trims the text and gives each its own id', () => {
    const a = createPendingComment(add(1), '  one  ')
    const b = createPendingComment(add(1), 'two')
    expect(a.body).toBe('one')
    expect(a.id).not.toBe(b.id)
  })

  it('lists one file in line order', () => {
    const c3 = createPendingComment(add(30), 'c')
    const c1 = createPendingComment(add(10), 'a')
    const other = createPendingComment(add(5, 'src/b.ts'), 'b')
    expect(getPendingForFile([c3, other, c1], 'src/a.ts').map((c) => c.body)).toEqual(['a', 'c'])
  })

  it('all go once the review went', () => {
    const sent = [createPendingComment(add(1), 'a'), createPendingComment(add(2), 'b')]
    expect(getPendingAfterSubmit(sent, { posted: 2, reviewed: true })).toEqual([])
  })

  it('a host that stopped halfway keeps only what it did not take, so a retry posts nothing twice', () => {
    const sent = [createPendingComment(add(1), 'a'), createPendingComment(add(2), 'b'), createPendingComment(add(3), 'c')]
    expect(getPendingAfterSubmit(sent, { posted: 1, reviewed: false, error: 'x' }).map((c) => c.body)).toEqual(['b', 'c'])
    // Every comment went, the verdict did not: nothing left to post but the verdict.
    expect(getPendingAfterSubmit(sent, { posted: 3, reviewed: false, error: 'x' })).toEqual([])
    expect(getPendingAfterSubmit(sent, { posted: 0, reviewed: false, error: 'x' })).toEqual(sent)
  })
})

describe('held comments in the page state', () => {
  it('count as unsent text', () => {
    const s = createPrViewState()
    expect(hasUnsentDrafts(s)).toBe(false)
    s.pending = [createPendingComment(add(4), 'held')]
    expect(hasUnsentDrafts(s)).toBe(true)
  })

  it('come out as notices when the state is let go', () => {
    const s = createPrViewState()
    s.pending = [createPendingComment(add(4), 'held')]
    const out = getDraftsAsOrphans(s, 7)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ kind: 'line', text: 'held', path: 'src/a.ts', line: 4, pr: 7 })
  })

  it('on a file a push removed, move to the notices; the rest stay held', () => {
    const s = createPrViewState()
    const kept = createPendingComment(add(4), 'kept')
    s.pending = [kept, createPendingComment(add(2, 'src/gone.ts'), 'gone')]
    const moved = collectOrphanDrafts(s, { threadIds: null, commentKeys: null, filePaths: new Set(['src/a.ts']) })
    expect(moved).toBe(true)
    expect(s.pending).toEqual([kept])
    expect(s.orphans.map((o) => o.text)).toEqual(['gone'])
  })

  it('written on the diff before a push, move to the notices: their line numbers are the old diff\'s', () => {
    const s = createPrViewState()
    const current = createPendingComment(add(4), 'current', { headSha: 'h2' })
    const old = createPendingComment(add(4), 'old', { headSha: 'h1' })
    s.pending = [current, old]
    const files = new Set(['src/a.ts'])
    expect(collectOrphanDrafts(s, { threadIds: null, commentKeys: null, filePaths: files, revision: { headSha: 'h2' } })).toBe(true)
    expect(s.pending).toEqual([current])
    expect(s.orphans.map((o) => o.text)).toEqual(['old'])
  })

  it('the same patch keeps them, whatever moved elsewhere; a changed patch moves them', () => {
    const s = createPrViewState()
    const same = createPendingComment(add(4), 'same', { headSha: 'h1' }, '@@ -1 +1 @@\n-a\n+b')
    const changed = createPendingComment(add(4, 'src/b.ts'), 'changed', { headSha: 'h1' }, '@@ -1 +1 @@\n-x\n+y')
    s.pending = [same, changed]
    const patches = new Map([
      ['src/a.ts', '@@ -1 +1 @@\n-a\n+b'],
      ['src/b.ts', '@@ -1,2 +1,2 @@\n+new\n-x\n+y']
    ])
    const filePaths = new Set(['src/a.ts', 'src/b.ts'])
    // A push to another file: the revision moved, src/a.ts did not.
    collectOrphanDrafts(s, { threadIds: null, commentKeys: null, filePaths, revision: { headSha: 'h2' }, patches })
    expect(s.pending).toEqual([same])
    expect(s.orphans.map((o) => o.text)).toEqual(['changed'])
  })

  it('one written on a diff of unknown revision moves once a revision is known and its patch cannot vouch', () => {
    const s = createPrViewState()
    s.pending = [createPendingComment(add(4), 'unknown', null)]
    collectOrphanDrafts(s, { threadIds: null, commentKeys: null, filePaths: new Set(['src/a.ts']), revision: { headSha: 'h2' } })
    expect(s.pending).toEqual([])
    expect(s.orphans.map((o) => o.text)).toEqual(['unknown'])
  })

  it('one opened for an edit is unsent text, and comes back as a notice when let go', () => {
    const s = createPrViewState()
    s.editingPending = createPendingComment(add(4), 'held')
    expect(hasUnsentDrafts(s)).toBe(true)
    expect(getDraftsAsOrphans(s).map((o) => o.text)).toEqual(['held'])
    // While its box still has words, those are the notice — not twice.
    s.lineDraft = { anchor: add(4) }
    s.lineText.current = 'held, edited'
    expect(getDraftsAsOrphans(s).map((o) => o.text)).toEqual(['held, edited'])
  })

  it('stay put when the diff on screen says no revision', () => {
    const s = createPrViewState()
    s.pending = [createPendingComment(add(4), 'kept', { headSha: 'h1' })]
    expect(collectOrphanDrafts(s, { threadIds: null, commentKeys: null, filePaths: new Set(['src/a.ts']), revision: null })).toBe(false)
    expect(s.pending).toHaveLength(1)
  })

  it('a pending comment moved does not close an open box on another file', () => {
    const s = createPrViewState()
    s.lineDraft = { anchor: add(9, 'src/a.ts') }
    s.lineText.current = 'typing'
    s.pending = [createPendingComment(add(2, 'src/gone.ts'), 'gone')]
    collectOrphanDrafts(s, { threadIds: null, commentKeys: null, filePaths: new Set(['src/a.ts']) })
    expect(s.lineDraft).not.toBeNull()
    expect(s.lineText.current).toBe('typing')
  })

  it('stay put while the file list has not loaded', () => {
    const s = createPrViewState()
    s.pending = [createPendingComment(add(2, 'src/gone.ts'), 'gone')]
    expect(collectOrphanDrafts(s, { threadIds: null, commentKeys: null, filePaths: null })).toBe(false)
    expect(s.pending).toHaveLength(1)
  })
})
