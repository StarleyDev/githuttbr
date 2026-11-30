import { describe, it, expect } from 'vitest'
import {
  countConflictMarkers,
  parseHunkHeader,
  parseMergeTreeZ,
  parseRadarLogZ,
  parseRawPatchZ,
  parseUnmergedPathsZ
} from '../src/shared/conflictRadar'
import {
  assessFile,
  barSegments,
  baseSpan,
  buildRows,
  conflictHotspots,
  copySummary,
  filterEntries,
  filterRows,
  getSymbolName,
  hotspots,
  lineCount,
  riskReason,
  sideRange,
  sliceLines,
  sortEntries,
  sortRows,
  spanRelation,
  summarizeRows
} from '../src/renderer/src/lib/conflictRadar'
import { getFileVersion, isFileReviewed, parseReviewedMarks, setFileReviewed } from '../src/renderer/src/lib/radarReviewed'
import { interp } from '../src/renderer/src/i18n/interp'
import { en } from '../src/renderer/src/i18n/en'
import type { RadarFile, RadarHunk, RadarPairResult, RadarSide } from '../src/shared/types'

const NUL = '\0'
const hunk = (baseStart: number, baseCount: number, start = baseStart, count = baseCount, context = ''): RadarHunk => ({
  baseStart,
  baseCount,
  start,
  count,
  context
})
const side = (hunks: RadarHunk[], blob = 'b'.repeat(40)): RadarSide => ({ status: 'M', baseBlob: 'a'.repeat(40), blob, binary: false, hunks })
const file = (path: string, source: RadarHunk[] | null, target: RadarHunk[] | null, conflicts: string[] = []): RadarFile => ({
  path,
  source: source ? side(source) : null,
  target: target ? side(target, 'c'.repeat(40)) : null,
  conflicts
})

describe('conflict radar — hunk headers', () => {
  it('reads counts, defaults and the function context', () => {
    expect(parseHunkHeader('@@ -12,3 +14,5 @@ export function addItem(cart) {')).toEqual(hunk(12, 3, 14, 5, 'export function addItem(cart) {'))
    expect(parseHunkHeader('@@ -5 +5 @@')).toEqual(hunk(5, 1, 5, 1, ''))
    expect(parseHunkHeader('@@ -2,0 +3 @@ y')).toEqual(hunk(2, 0, 3, 1, 'y'))
    expect(parseHunkHeader('diff --git a/x b/x')).toBeNull()
  })
})

describe('conflict radar — raw + patch output', () => {
  it('maps each patch to its raw entry, so quoted and accented names stay exact', () => {
    const a = 'e'.repeat(40)
    const b = 'f'.repeat(40)
    const z = '0'.repeat(40)
    const out =
      `:100644 100644 ${a} ${b} M${NUL}a.txt${NUL}` +
      `:000000 100644 ${z} ${b} A${NUL}bin.dat${NUL}` +
      `:100644 100644 ${a} ${b} M${NUL}relatório "q".txt${NUL}` +
      `${NUL}diff --git a/a.txt b/a.txt\nindex 1..2 100644\n--- a/a.txt\n+++ b/a.txt\n@@ -5 +5 @@ start()\n-5\n+five\n` +
      `diff --git a/bin.dat b/bin.dat\nnew file mode 100644\nBinary files /dev/null and b/bin.dat differ\n` +
      `diff --git "a/relat\\303\\263rio \\"q\\".txt" "b/relat\\303\\263rio \\"q\\".txt"\n@@ -2,0 +3 @@ y\n+z\n`
    const files = parseRawPatchZ(out)
    expect([...files.keys()]).toEqual(['a.txt', 'bin.dat', 'relatório "q".txt'])
    expect(files.get('a.txt')).toMatchObject({ status: 'M', baseBlob: a, blob: b, hunks: [hunk(5, 1, 5, 1, 'start()')] })
    expect(files.get('bin.dat')).toMatchObject({ status: 'A', baseBlob: '', binary: true, hunks: [] })
    expect(files.get('relatório "q".txt')!.hunks).toEqual([hunk(2, 0, 3, 1, 'y')])
  })

  it('reads nothing from an empty diff', () => {
    expect(parseRawPatchZ('').size).toBe(0)
  })
})

describe('conflict radar — merge-tree -z', () => {
  it('reads conflicted paths and their conflict kinds', () => {
    const out = ['tree1', 'a.txt', 'b.txt', '', '1', 'a.txt', 'Auto-merging', 'Auto-merging a.txt\n', '1', 'a.txt', 'CONFLICT (contents)', 'CONFLICT (content): Merge conflict in a.txt\n', '1', 'b.txt', 'CONFLICT (modify/delete)', 'b.txt deleted in one\n', ''].join(NUL)
    const r = parseMergeTreeZ(out, 1)
    expect(r.status).toBe('conflict')
    expect(r.tree).toBe('tree1')
    expect(r.files).toEqual(['a.txt', 'b.txt'])
    expect(r.conflicts.get('a.txt')).toEqual(['contents'])
    expect(r.conflicts.get('b.txt')).toEqual(['modify/delete'])
  })

  it('reads a clean merge and a refusal', () => {
    expect(parseMergeTreeZ(`tree2${NUL}${NUL}`, 0)).toMatchObject({ status: 'clean', tree: 'tree2', files: [] })
    expect(parseMergeTreeZ('', 128, 'fatal: refusing')).toMatchObject({ status: 'error', message: 'fatal: refusing' })
  })
})

describe('conflict radar — log, unmerged paths, markers', () => {
  it('parses the numstat log, binary counts as zero', () => {
    const sha = '1'.repeat(40)
    const out = `\x1e${sha}\x1fCheckout Team\x1fcheckout@example.com\x1f1700000000\x1fcart: guard${NUL}\n3\t1\tsrc/cart.ts${NUL}-\t-\tbin.dat${NUL}`
    expect(parseRadarLogZ(out, 'source')).toEqual([
      {
        sha,
        side: 'source',
        author: 'Checkout Team',
        email: 'checkout@example.com',
        at: 1700000000,
        subject: 'cart: guard',
        files: [
          { path: 'src/cart.ts', added: 3, removed: 1 },
          { path: 'bin.dat', added: 0, removed: 0 }
        ]
      }
    ])
  })

  it('lists each unmerged path once', () => {
    const out = ['100644 a 1\tsrc/cart.ts', '100644 b 2\tsrc/cart.ts', '100644 c 3\tsrc/cart.ts', '100644 d 2\tdocs/ação.md', ''].join(NUL)
    expect(parseUnmergedPathsZ(out)).toEqual(['src/cart.ts', 'docs/ação.md'])
  })

  it('counts conflict regions, not lookalikes', () => {
    expect(countConflictMarkers('a\n<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> b\n<<<<<<<\n<<<<<<<< no\n')).toBe(2)
  })
})

describe('conflict radar — spans and relations', () => {
  it('places an insertion as a point between lines', () => {
    expect(baseSpan(hunk(10, 3))).toEqual({ from: 10, to: 13 })
    expect(baseSpan(hunk(10, 0))).toEqual({ from: 11, to: 11 })
  })

  it('tells overlap from nearby from apart', () => {
    expect(spanRelation({ from: 10, to: 15 }, { from: 14, to: 20 })).toEqual({ relation: 'overlap', gap: 0 })
    expect(spanRelation({ from: 10, to: 15 }, { from: 15, to: 20 })).toEqual({ relation: 'near', gap: 0 })
    expect(spanRelation({ from: 10, to: 13 }, { from: 15, to: 16 })).toEqual({ relation: 'near', gap: 2 })
    expect(spanRelation({ from: 1, to: 2 }, { from: 40, to: 41 })).toEqual({ relation: 'apart', gap: 38 })
    // An insertion inside an edited block overlaps it; two at one place overlap each other.
    expect(spanRelation({ from: 12, to: 12 }, { from: 10, to: 15 }).relation).toBe('overlap')
    expect(spanRelation({ from: 12, to: 12 }, { from: 12, to: 12 }).relation).toBe('overlap')
  })
})

describe('conflict radar — risk levels', () => {
  it('is high whenever git conflicts, medium when both changed, safe for one side', () => {
    expect(assessFile(file('a', [hunk(5, 2)], [hunk(6, 1)], ['contents']))).toMatchObject({ level: 'high', relation: 'conflict' })
    expect(assessFile(file('a', [hunk(5, 2)], [hunk(6, 1)]))).toMatchObject({ level: 'medium', relation: 'overlap' })
    expect(assessFile(file('a', [hunk(5, 1)], [hunk(8, 1)]))).toMatchObject({ level: 'medium', relation: 'near', nearestGap: 2 })
    expect(assessFile(file('a', [hunk(1, 1)], [hunk(50, 1)]))).toMatchObject({ level: 'medium', relation: 'apart', nearestGap: 48 })
    expect(assessFile(file('a', [hunk(1, 1)], null))).toMatchObject({ level: 'safe', relation: 'one-side', nearestGap: null })
    // A conflict git found without overlapping lines (modify/delete) is still high.
    expect(assessFile(file('a', [], null, ['modify/delete'])).level).toBe('high')
  })

  it('explains itself with keys and git facts only', () => {
    const tr = (m: { key: string; vars: Record<string, string> }): string => interp(en[m.key as keyof typeof en], m.vars)
    expect(tr(riskReason(assessFile(file('a', [hunk(112, 45)], [hunk(120, 10)], ['contents'])), 's', 't'))).toBe(
      'Both branches changed lines 112–156 of the merge base, and git reports a conflict here.'
    )
    // One line reads in the singular.
    expect(riskReason(assessFile(file('a', [hunk(10, 1)], [hunk(10, 1)], ['contents'])), 's', 't')).toEqual({
      key: 'radar.why.conflictLine',
      vars: { line: '10' }
    })
    expect(riskReason(assessFile(file('a', [hunk(10, 1)], [hunk(10, 1)])), 's', 't').key).toBe('radar.why.overlapLine')
    expect(riskReason(assessFile(file('a', [], null, ['modify/delete'])), 's', 't')).toEqual({
      key: 'radar.why.conflictKind',
      vars: { kind: 'modify/delete' }
    })
    expect(riskReason(assessFile(file('a', [hunk(5, 1)], [hunk(8, 1)])), 's', 't')).toEqual({
      key: 'radar.why.near',
      vars: { n: '2', source: '5', target: '8' }
    })
    expect(riskReason(assessFile(file('a', [hunk(1, 1)], [hunk(50, 1)])), 's', 't')).toEqual({ key: 'radar.why.apart', vars: { n: '48' } })
    expect(riskReason(assessFile(file('a', [hunk(1, 1)], null)), 'feat', 'main')).toEqual({ key: 'radar.why.oneSide', vars: { branch: 'feat' } })
    expect(riskReason(assessFile(file('a', null, [hunk(1, 1)], ['contents'])), 'feat', 'main').key).toBe('radar.why.conflictKind')
  })

  it('ranges and hotspots come from the hunks', () => {
    expect(sideRange([hunk(5, 1, 6, 3), hunk(40, 2, 42, 0), hunk(20, 1, 21, 2)])).toEqual({ from: 6, to: 22 })
    expect(sideRange([hunk(5, 2, 4, 0)])).toBeNull()
    const a = assessFile(file('a', [hunk(5, 1, 5, 1, 'function a()'), hunk(90, 1, 90, 1, 'function z()')], [hunk(6, 1, 6, 1, 'function a()')]))
    expect(hotspots(a)).toEqual([
      { name: 'a()', context: 'function a()' },
      { name: 'z()', context: 'function z()' }
    ])
  })
})

describe('conflict radar — rows, filters, summary, copy', () => {
  const result: RadarPairResult = {
    source: 'feat',
    target: 'main',
    sourceSha: '1',
    targetSha: '2',
    mergeBase: '3',
    status: 'ok',
    message: '',
    files: [
      file('docs/guide.md', [hunk(1, 1)], null),
      file('src/format.ts', [hunk(1, 1)], [hunk(60, 1)]),
      file('src/cart.ts', [hunk(10, 2, 10, 2, 'addItem')], [hunk(10, 1)], ['contents']),
      file('src/pricing.ts', [hunk(12, 1)], [hunk(15, 1)])
    ],
    commits: [
      { sha: 'a'.repeat(40), side: 'source', author: 'Checkout Team', email: 'checkout@example.com', at: 2, subject: 's', files: [{ path: 'src/cart.ts', added: 1, removed: 1 }] },
      { sha: 'b'.repeat(40), side: 'target', author: 'Platform Team', email: 'platform@example.com', at: 1, subject: 't', files: [{ path: 'src/format.ts', added: 1, removed: 1 }] }
    ],
    commitsCapped: false,
    active: [{ path: 'src/cart.ts', markers: 2 }],
    scannedAt: 0
  }

  it('sorts worst first: level, live markers, how close', () => {
    const rows = sortRows(buildRows(result, () => false))
    expect(rows.map((r) => r.a.file.path)).toEqual(['src/cart.ts', 'src/pricing.ts', 'src/format.ts', 'docs/guide.md'])
    expect(rows[0]).toMatchObject({ markers: 2, active: true, authors: ['Checkout Team'] })
  })

  it('filters by level, active conflicts, and searches path, hotspot and author', () => {
    const rows = buildRows(result, () => false)
    expect(filterRows(rows, 'medium', '').map((r) => r.a.file.path).sort()).toEqual(['src/format.ts', 'src/pricing.ts'])
    expect(filterRows(rows, 'active', '').map((r) => r.a.file.path)).toEqual(['src/cart.ts'])
    expect(filterRows(rows, 'all', 'GUIDE').map((r) => r.a.file.path)).toEqual(['docs/guide.md'])
    expect(filterRows(rows, 'all', 'additem').map((r) => r.a.file.path)).toEqual(['src/cart.ts'])
    expect(filterRows(rows, 'all', 'platform').map((r) => r.a.file.path)).toEqual(['src/format.ts'])
    expect(filterRows(rows, 'high', 'docs')).toEqual([])
  })

  it('summarizes, the worst level deciding, and a review counts as safe', () => {
    expect(summarizeRows(buildRows(result, () => false))).toEqual({ high: 1, medium: 2, safe: 1, total: 4, worst: 'high', activeFiles: 1, markers: 2 })
    const reviewed = summarizeRows(buildRows(result, (f) => f.path === 'src/cart.ts'))
    expect(reviewed).toMatchObject({ high: 0, safe: 2, worst: 'medium' })
  })

  it('copies a plain-text summary through the dictionary', () => {
    const rows = sortRows(buildRows(result, () => false)).slice(0, 1)
    const text = copySummary({ source: 'feat', target: 'main', rows, summary: summarizeRows(rows) }, (m) =>
      interp(en[m.key as keyof typeof en], m.vars)
    )
    expect(text.split('\n')).toEqual([
      'Conflict radar: feat → main',
      'Collision risk: High risk (1 high, 0 medium, 0 safe)',
      'src/cart.ts: High risk',
      '  Both branches changed lines 10–11 of the merge base, and git reports a conflict here.',
      '  2 conflict markers on disk'
    ])
    // One marker reads in the singular (the *One key).
    const one = rows.map((r) => ({ ...r, markers: 1 }))
    const single = copySummary({ source: 'feat', target: 'main', rows: one, summary: summarizeRows(one) }, (m) =>
      interp(en[m.key as keyof typeof en], m.vars)
    )
    expect(single.split('\n').at(-1)).toBe('  1 conflict marker on disk')
  })
})

describe('conflict radar — snippets and the hunk map', () => {
  it('slices 1-based lines with a cap', () => {
    expect(sliceLines('a\nb\nc\nd\n', 2, 2)).toEqual({ lines: ['b', 'c'], more: 0 })
    expect(sliceLines('a\nb\nc\nd\n', 1, 4, 2)).toEqual({ lines: ['a', 'b'], more: 2 })
    expect(sliceLines(null, 1, 2)).toEqual({ lines: [], more: 0 })
    expect(lineCount('a\nb\n')).toBe(2)
    expect(lineCount('a\nb')).toBe(2)
  })

  it('scales spans to the file and keeps insertions visible', () => {
    expect(barSegments([{ from: 1, to: 51 }], 100)).toEqual([{ left: 0, width: 50 }])
    expect(barSegments([{ from: 51, to: 51 }], 100)[0]).toEqual({ left: 50, width: 0.6 })
  })
})

describe('conflict radar — reviewed marks', () => {
  it('ties a mark to both versions, so a new commit clears it', () => {
    const f = file('a', [hunk(1, 1)], [hunk(2, 1)])
    const marks = setFileReviewed({}, f, true)
    expect(marks).toEqual({ a: getFileVersion(f) })
    expect(isFileReviewed(marks, f)).toBe(true)
    expect(isFileReviewed(marks, { ...f, source: { ...f.source!, blob: 'd'.repeat(40) } })).toBe(false)
    expect(setFileReviewed(marks, f, false)).toEqual({})
    expect(parseReviewedMarks('{"a":"x","b":3}')).toEqual({ a: 'x' })
    expect(parseReviewedMarks('not json')).toEqual({})
  })
})

describe('conflict radar — all-branches overview', () => {
  const entries = [
    { ref: 'z', status: 'clean' as const, files: [] },
    { ref: 'b', status: 'conflict' as const, files: ['x'] },
    { ref: 'a', status: 'conflict' as const, files: ['x', 'y'] },
    { ref: 'm', status: 'merged' as const, files: [] },
    { ref: 'e', status: 'error' as const, files: [], message: 'refused' }
  ]
  it('ranks verdicts and contested files', () => {
    expect(sortEntries(entries).map((e) => e.ref)).toEqual(['a', 'b', 'e', 'z', 'm'])
    expect(conflictHotspots(entries)).toEqual([
      { path: 'x', refs: ['b', 'a'] },
      { path: 'y', refs: ['a'] }
    ])
    expect(filterEntries(entries, 'conflict', 'y').map((e) => e.ref)).toEqual(['a'])
    expect(filterEntries(entries, 'all', 'M').map((e) => e.ref)).toEqual(['m'])
  })
})

describe('conflict radar — symbol names from hunk headers', () => {
  it('names the function, class or binding git found above the hunk', () => {
    expect(getSymbolName('export function addItem(cart: Line[], sku: string): Line[] {')).toBe('addItem()')
    expect(getSymbolName('export async function* walk(dir) {')).toBe('walk()')
    expect(getSymbolName('def parse_config(path):')).toBe('parse_config()')
    expect(getSymbolName('pub fn merge_tree(&self) -> Tree {')).toBe('merge_tree()')
    expect(getSymbolName('func (r *Repo) Status() error {')).toBe('Status()')
    expect(getSymbolName('export class CartStore extends Base {')).toBe('CartStore')
    expect(getSymbolName('  public void run() {')).toBe('run()')
    expect(getSymbolName('export const MAX_PERCENT = 50')).toBe('MAX_PERCENT')
  })

  it('skips control words and falls back to the trimmed line, cut short', () => {
    expect(getSymbolName('if (ready) {')).toBe('if (ready) {')
    expect(getSymbolName('  ## Steps  ')).toBe('## Steps')
    const long = getSymbolName('# '.padEnd(80, 'x'))
    expect(long.length).toBe(40)
    expect(long.endsWith('…')).toBe(true)
  })

  it('names a hunk once even when both sides report it', () => {
    const a = assessFile(file('a', [hunk(5, 1, 5, 1, 'export function addItem(x) {')], [hunk(5, 1, 5, 1, 'export function addItem(x) {')]))
    expect(hotspots(a)).toEqual([{ name: 'addItem()', context: 'export function addItem(x) {' }])
  })
})
