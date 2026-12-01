import { describe, expect, it } from 'vitest'
import type { CiRunStep } from '../src/shared/types'
import { CI_LOG_FULL_BYTES, readFullJobLog, type CiRunsAdapter } from '../src/main/ciRuns'
import {
  LINE_ERROR,
  LINE_PLAIN,
  LINE_WARNING,
  appendLogLines,
  classifyLogLine,
  findInLine,
  findLogSections,
  getDefaultOpenSteps,
  getFirstErrorLine,
  getHeaderRow,
  getLinesText,
  getLineNumber,
  getLogRows,
  getMatchFrom,
  getNewChunkLines,
  getNextErrorLine,
  getProblemLines,
  getRailSteps,
  getRefetchedLines,
  getRowAt,
  getRowStep,
  getRowTops,
  getStepAtLine,
  getStepExitCode,
  getStepMatchCounts,
  getStepRange,
  getVisibleRows,
  markSpans,
  mergeWholeLog,
  readLog,
  searchLog,
  splitLogLines,
  splitLogText
} from '../src/renderer/src/lib/ciLogView'
import { ansiToSpans } from '../src/renderer/src/lib/ansi'

const TS = '2026-11-30T12:00:00.0000000Z '

/** A GitHub job log as the API hands it over: timestamps, groups, a failed test at the end of "Run tests". */
function githubLog(filler = 0): string {
  const lines = [
    'Current runner version: 2.320.0',
    '##[group]Operating System',
    'Ubuntu 24.04',
    '##[endgroup]',
    '##[group]Run actions/checkout@v4',
    'with:',
    '##[endgroup]',
    'Syncing repository',
    '##[group]Run npm ci',
    'added 812 packages',
    '##[endgroup]',
    '##[group]Run npm test -- --reporter=dot',
    '\u001b[36m> vitest run\u001b[0m',
    ...Array.from({ length: filler }, (_, i) => ` \u001b[32m✓\u001b[0m test/file${i}.test.ts (3 tests) 12ms`),
    ' \u001b[31m✕\u001b[0m src/signup/signup.test.ts > rejects an address without a domain',
    'AssertionError: expected true to be false',
    '⚠ 3 tests used a deprecated matcher',
    '##[error]Process completed with exit code 1.',
    'Post job cleanup.',
    'Cleaning up orphan processes'
  ]
  return lines.map((l) => TS + l).join('\n') + '\n'
}

const step = (name: string, outcome: CiRunStep['outcome'] = 'success'): CiRunStep => ({
  name,
  phase: outcome === 'skipped' ? 'completed' : 'completed',
  outcome
})

describe('ciLogView: lines', () => {
  it('splits on newlines, drops the timestamp and the trailing empty line, keeps the last redraw of a line', () => {
    expect(splitLogLines(`${TS}a\r\n${TS}b\n\ndownloading 10%\rdownloading 100%\n`)).toEqual(['a', 'b', '', 'downloading 100%'])
    expect(splitLogLines('')).toEqual([])
  })

  it('keeps each line’s timestamp beside it, and none for a log without them', () => {
    const { lines, times } = splitLogText(`${TS}a\nb\n`)
    expect(lines).toEqual(['a', 'b'])
    expect(times).toEqual(['2026-11-30T12:00:00.0000000Z', ''])
    expect(splitLogText('a\nb\n').times).toBeNull()
    expect(readLog(`${TS}a\n`).times).toEqual(['2026-11-30T12:00:00.0000000Z'])
    // A merge keeps the times of the lines it keeps and takes the new ones'.
    const held = readLog(`${TS}a\n${TS}b\n`)
    const merged = mergeWholeLog(held, ['a', 'b', 'c'], ['t1', 't2', 't3']).lines
    expect(merged.times).toEqual(['2026-11-30T12:00:00.0000000Z', 't2', 't3'])
    expect(appendLogLines(readLog('a\n'), ['b'], ['t']).times).toEqual(['', 't'])
  })

  it('reads text without colours or runner markers, and classifies errors and warnings', () => {
    const log = readLog(githubLog())
    const at = (text: string): number => log.plain.findIndex((l) => l.includes(text))
    expect(log.plain[at('vitest run')]).toBe('> vitest run')
    expect(log.plain[at('Process completed')]).toBe('Process completed with exit code 1.')
    expect(log.kinds[at('rejects an address')]).toBe(LINE_ERROR)
    expect(log.kinds[at('AssertionError')]).toBe(LINE_ERROR)
    expect(log.kinds[at('Process completed')]).toBe(LINE_ERROR)
    expect(log.kinds[at('deprecated matcher')]).toBe(LINE_WARNING)
    expect(log.kinds[at('added 812')]).toBe(LINE_PLAIN)
  })

  it('classifies the usual compiler and package-manager lines', () => {
    expect(classifyLogLine('src/a.ts(3,1): error TS2322: Type mismatch')).toBe(LINE_ERROR)
    expect(classifyLogLine('npm ERR! code 1')).toBe(LINE_ERROR)
    expect(classifyLogLine('fatal: not a git repository')).toBe(LINE_ERROR)
    expect(classifyLogLine('npm WARN deprecated glob@7')).toBe(LINE_WARNING)
    expect(classifyLogLine('warning: LF will be replaced by CRLF')).toBe(LINE_WARNING)
    expect(classifyLogLine('anything', 'warning')).toBe(LINE_WARNING)
    expect(classifyLogLine('No errors found')).toBe(LINE_PLAIN)
  })

  it('appends only new lines, reading only those', () => {
    const log = readLog('a\nb\n')
    const more = appendLogLines(log, ['Error: c'])
    expect(more.plain).toEqual(['a', 'b', 'Error: c'])
    expect([...more.kinds]).toEqual([LINE_PLAIN, LINE_PLAIN, LINE_ERROR])
    expect(appendLogLines(log, [])).toBe(log)
  })

  it('lines up a whole log fetched again with the lines held, taking the last one again', () => {
    expect(getRefetchedLines(['a', 'b', 'c'], ['a', 'b', 'c!', 'd'])).toEqual({ keep: 2, append: ['c!', 'd'] })
    expect(getRefetchedLines(['a', 'b'], ['x', 'b', 'c'])).toBeNull()
    expect(getRefetchedLines(['a', 'b', 'c'], ['a'])).toBeNull()
    expect(getRefetchedLines([], ['a'])).toEqual({ keep: 0, append: ['a'] })
  })

  it('merges a whole log fetched again: the same object when nothing changed, a rebuild when the start did', () => {
    const held = readLog('a\nb\n')
    expect(mergeWholeLog(held, ['a', 'b']).lines).toBe(held)
    const grown = mergeWholeLog(held, ['a', 'b', 'Error: c'])
    expect(grown.added).toBe(1)
    expect(grown.lines.plain).toEqual(['a', 'b', 'Error: c'])
    expect(grown.lines.kinds[2]).toBe(LINE_ERROR)
    expect(mergeWholeLog(held, ['x', 'y', 'z']).lines.plain).toEqual(['x', 'y', 'z'])
    expect(mergeWholeLog(null, ['a']).added).toBe(1)
  })

  it('drops the overlap of a chunk asked from the last held line, whether the host counts from 0 or 1', () => {
    expect(getNewChunkLines(['a', 'b', 'c'], ['c', 'd'])).toEqual(['d'])
    expect(getNewChunkLines(['a', 'b', 'c'], ['d', 'e'])).toEqual(['d', 'e'])
    expect(getNewChunkLines(['a', 'b', 'c'], ['b', 'c', 'd'])).toEqual(['d'])
    expect(getNewChunkLines([], ['a'])).toEqual(['a'])
  })
})

describe('ciLogView: steps', () => {
  it('places GitHub steps on their command openings, skipping a step that wrote nothing', () => {
    const log = readLog(githubLog())
    const sections = findLogSections(log.raw, log.plain)
    const rail = getRailSteps(
      [
        step('Set up job'),
        step('Checkout'),
        step('Install dependencies'),
        step('Run tests', 'failure'),
        step('Upload coverage', 'skipped'),
        step('Post Checkout'),
        step('Complete job')
      ],
      sections
    )
    const line = (text: string): number => log.plain.findIndex((l) => l.startsWith(text))
    expect(rail.map((r) => r.line)).toEqual([
      0,
      line('Run actions/checkout'),
      line('Run npm ci'),
      line('Run npm test'),
      null,
      line('Post job cleanup.'),
      line('Cleaning up orphan')
    ])
    const tests = getStepRange(rail, 3, log.raw.length)
    expect(tests).toEqual({ from: line('Run npm test'), to: line('Post job cleanup.') - 1 })
    expect(getLinesText(log.plain, tests!.from, tests!.from + 1)).toBe('Run npm test -- --reporter=dot\n> vitest run')
    expect(getStepAtLine(rail, line('AssertionError'))).toBe(3)
    expect(getStepAtLine(rail, 0)).toBe(0)
  })

  it('matches Azure tasks by the name the log prints', () => {
    const log = readLog(['##[section]Starting: Initialize job', 'x', '##[section]Starting: npm test', 'y', '##[section]Finishing: npm test'].join('\n'))
    const rail = getRailSteps([step('Initialize job'), step('Checkout', 'skipped'), step('npm test', 'failure')], findLogSections(log.raw, log.plain))
    expect(rail.map((r) => r.line)).toEqual([0, null, 2])
  })

  it('shows the log’s own sections when the host reports no steps', () => {
    const log = readLog(['⭐ Run Main actions/checkout@v4', 'ok', '⭐ Run Main npm test', 'boom'].join('\n'))
    const rail = getRailSteps([], findLogSections(log.raw, log.plain))
    expect(rail).toEqual([
      { name: 'Run Main actions/checkout@v4', line: 0, step: null },
      { name: 'Run Main npm test', line: 2, step: null }
    ])
  })
})

describe('ciLogView: errors and search', () => {
  const log = readLog(['ok', 'Error: one', 'warning: two', 'ok', 'Error: three'].join('\n'))

  it('lists error and warning lines, and walks the errors with wrap-around', () => {
    expect(getProblemLines(log.kinds)).toEqual([1, 2, 4])
    expect(getFirstErrorLine(log.kinds)).toBe(1)
    expect(getFirstErrorLine(log.kinds, 2, 3)).toBe(-1)
    expect(getNextErrorLine(log.kinds, 1)).toBe(4)
    expect(getNextErrorLine(log.kinds, 4)).toBe(1)
  })

  it('finds every occurrence, case aside, and the first one from a line', () => {
    const matches = searchLog(['Error a error', 'none', 'ERROR'], 'error')
    expect(matches).toEqual([
      { line: 0, nth: 0 },
      { line: 0, nth: 1 },
      { line: 2, nth: 0 }
    ])
    expect(getMatchFrom(matches, 1)).toBe(2)
    expect(getMatchFrom(matches, 3)).toBe(0)
    expect(findInLine('aXa xa', 'xa')).toEqual([1, 4])
    expect(searchLog(['aaaa'], 'a', 2)).toHaveLength(2)
    expect(searchLog(['a'], '')).toEqual([])
  })
})

describe('ciLogView: marking matches', () => {
  it('cuts coloured spans where a match starts and ends, marking the current one', () => {
    const red = { color: '#f00' }
    const out = markSpans([{ text: 'Assert', style: red }, { text: 'ionError: assertion', style: {} }], 'assertion', 1)
    expect(out.map((s) => [s.text, s.mark])).toEqual([
      ['Assert', 1],
      ['ion', 1],
      ['Error: ', 0],
      ['assertion', 2]
    ])
    expect(out[0].style).toBe(red)
    expect(markSpans([{ text: 'plain', style: {} }], 'x', 0)).toEqual([{ text: 'plain', style: {}, mark: 0 }])
  })
})

describe('ciLogView: the step accordion', () => {
  const log = readLog(githubLog())
  const rail = getRailSteps(
    [step('Set up job'), step('Checkout'), step('Install dependencies'), step('Run tests', 'failure'), step('Upload coverage', 'skipped'), step('Post Checkout'), step('Complete job')],
    findLogSections(log.raw, log.plain)
  )
  const total = log.raw.length

  it('opens the failed step and the last one that wrote lines', () => {
    expect([...getDefaultOpenSteps(rail, log.kinds, true)].sort()).toEqual([3, 6])
    // No step states (GitLab, Forgejo): the step holding the first error opens.
    const sections = getRailSteps([], findLogSections(log.raw, log.plain))
    const open = getDefaultOpenSteps(sections, log.kinds, true)
    expect(open.has(getStepAtLine(sections, getFirstErrorLine(log.kinds)))).toBe(true)
  })

  it('reads the exit code a failed step reports', () => {
    expect(getStepExitCode(log.plain, log.kinds, getStepRange(rail, 3, total))).toBe('1')
    expect(getStepExitCode(log.plain, log.kinds, getStepRange(rail, 1, total))).toBeNull()
    const azure = readLog("##[error]Bash exited with code '2'.\n")
    expect(getStepExitCode(azure.plain, azure.kinds, { from: 0, to: 0 })).toBe('2')
  })

  it('draws a header per step and only the lines of the open ones', () => {
    const { rows, rowOfLine, rowOfStep } = getLogRows(log.kinds, rail, new Set([3]))
    const headers = [...rows].filter((r) => r < 0).map(getRowStep)
    expect(headers).toEqual([0, 1, 2, 3, 4, 5, 6])
    const tests = getStepRange(rail, 3, total)!
    // Step 3's header, then its lines, then the next header.
    expect(rows[rowOfStep[3]]).toBe(getHeaderRow(3))
    expect(rows[rowOfStep[3] + 1]).toBe(tests.from)
    expect(rows.length).toBe(rail.length + (tests.to - tests.from + 1))
    // A line in a closed step points at its header; one in the open step at itself.
    expect(rowOfLine[rail[1].line!]).toBe(rowOfStep[1])
    expect(rows[rowOfLine[tests.from + 2]]).toBe(tests.from + 2)
    // A step that wrote nothing has a header and no lines.
    expect(rowOfStep[5] - rowOfStep[4]).toBe(1)
  })

  it('numbers a step’s lines from 1, and a flat log from its first line', () => {
    const rows = getLogRows(log.kinds, rail, new Set([3]))
    const tests = getStepRange(rail, 3, total)!
    expect(getLineNumber(rows, tests.from)).toBe(1)
    expect(getLineNumber(rows, tests.from + 4)).toBe(5)
    const flat = getLogRows(log.kinds, null, new Set())
    expect(getLineNumber(flat, tests.from)).toBe(tests.from + 1)
  })

  it('keeps only error and warning lines when asked, headers included', () => {
    const { rows } = getLogRows(log.kinds, rail, new Set([0, 1, 2, 3, 5, 6]), true)
    const lines = [...rows].filter((r) => r >= 0)
    expect(lines).toEqual(getProblemLines(log.kinds))
  })

  it('draws the raw log flat, a filtered line pointing at the next one drawn', () => {
    const flat = getLogRows(log.kinds, null, new Set())
    expect(flat.rows.length).toBe(total)
    expect(flat.rowOfStep.length).toBe(0)
    const problems = getLogRows(log.kinds, null, new Set(), true)
    expect(problems.rows[problems.rowOfLine[0]]).toBe(getProblemLines(log.kinds)[0])
  })

  it('counts the matches in each step', () => {
    const counts = getStepMatchCounts(searchLog(log.plain, 'run'), rail)
    expect(counts[3]).toBeGreaterThan(0)
    expect(counts[4]).toBe(0)
  })
})

describe('ciLogView: the virtual list', () => {
  it('places rows by height: headers, single lines and wrapped ones', () => {
    const plain = ['0123456789', '', '0123456789012345678901234', '01234']
    const rows = Int32Array.from([getHeaderRow(0), 0, 1, 2, 3])
    expect([...getRowTops(rows, plain, null, 20, 28)]).toEqual([0, 28, 48, 68, 88, 108])
    const wrapped = getRowTops(rows, plain, 10, 20, 28)
    expect([...wrapped]).toEqual([0, 28, 48, 68, 128, 148])
    expect(getRowAt(wrapped, 0)).toBe(0)
    expect(getRowAt(wrapped, 100)).toBe(3)
    expect(getRowAt(wrapped, 9999)).toBe(4)
  })

  it('draws only the rows in view plus the overscan', () => {
    const tops = getRowTops(new Int32Array(50_000).map((_, i) => i), new Array(50_000).fill('x'), null, 20, 28)
    expect(getVisibleRows(tops, 2000, 400, 5)).toEqual({ first: 95, last: 125 })
    expect(getVisibleRows(getRowTops(Int32Array.from([0, 1, 2]), ['a', 'b', 'c'], null, 20, 28), 0, 400)).toEqual({ first: 0, last: 2 })
    expect(getVisibleRows(getRowTops(new Int32Array(0), [], null, 20, 28), 0, 400)).toEqual({ first: 0, last: -1 })
  })
})

describe('ciLogView: a 50,000-line log', () => {
  // The size that froze the inline log. Every step the page takes over the
  // whole log must stay well inside one frame budget's worth of work per action.
  const text = githubLog(50_000)

  it('reads, finds steps, searches and filters the whole log quickly', () => {
    const t0 = performance.now()
    const log = readLog(text)
    const tRead = performance.now()
    const sections = findLogSections(log.raw, log.plain)
    const rail = getRailSteps([step('Set up job'), step('Checkout'), step('Install'), step('Run tests', 'failure'), step('Post Checkout'), step('Complete job')], sections)
    const matches = searchLog(log.plain, 'file4999')
    const problems = getProblemLines(log.kinds)
    const first = getFirstErrorLine(log.kinds, rail[3].line ?? 0)
    const open = getDefaultOpenSteps(rail, log.kinds, true)
    const accordion = getLogRows(log.kinds, rail, open)
    const tops = getRowTops(accordion.rows, log.plain, 120, 20, 28)
    const raw = getLogRows(log.kinds, null, open)
    const rawTops = getRowTops(raw.rows, log.plain, null, 20, 28)
    const counts = getStepMatchCounts(matches, rail)
    const tAll = performance.now()

    expect(log.raw.length).toBeGreaterThan(50_000)
    expect(rail[3].line).toBe(11)
    expect(log.plain[first]).toContain('rejects an address without a domain')
    expect(matches.length).toBe(11) // file4999 and file49990…49999
    expect(problems.length).toBe(4)
    // The failed step holds the 50,000 lines, open: every one is a row, each header one more.
    expect(accordion.rows.length).toBeGreaterThan(50_000)
    expect(tops[tops.length - 1]).toBeGreaterThanOrEqual(50_000 * 20)
    expect(rawTops[rawTops.length - 1]).toBe(log.raw.length * 20)
    expect(counts[3]).toBe(11)
    // Generous bounds — a CI machine is slow — but far from the seconds the old page took.
    expect(tRead - t0).toBeLessThan(1500)
    expect(tAll - t0).toBeLessThan(3000)
  })

  it('closes and opens a 50,000-line step without redoing more than the rows', () => {
    const log = readLog(text)
    const rail = getRailSteps([step('Set up job'), step('Checkout'), step('Install'), step('Run tests', 'failure'), step('Post Checkout'), step('Complete job')], findLogSections(log.raw, log.plain))
    const t0 = performance.now()
    const closed = getLogRows(log.kinds, rail, new Set([5]))
    const closedTops = getRowTops(closed.rows, log.plain, null, 20, 28)
    const opened = getLogRows(log.kinds, rail, new Set([3, 5]))
    const openedTops = getRowTops(opened.rows, log.plain, null, 20, 28)
    const took = performance.now() - t0
    expect(closed.rows.length).toBeLessThan(20)
    expect(closedTops[closedTops.length - 1]).toBeLessThan(1000)
    expect(opened.rows.length).toBeGreaterThan(50_000)
    expect(getVisibleRows(openedTops, 25_000 * 20, 800).last - getVisibleRows(openedTops, 25_000 * 20, 800).first).toBeLessThan(100)
    expect(took).toBeLessThan(500)
  })

  it('colours only what is drawn: one screen of lines costs next to nothing', () => {
    const log = readLog(text)
    const { first, last } = getVisibleRows(getRowTops(getLogRows(log.kinds, null, new Set()).rows, log.plain, null, 20, 28), 25_000 * 20, 800)
    const t0 = performance.now()
    let spans = 0
    for (let i = first; i <= last; i++) spans += ansiToSpans(log.raw[i]).length
    const took = performance.now() - t0
    expect(last - first + 1).toBeLessThan(100)
    expect(spans).toBeGreaterThan(0)
    expect(took).toBeLessThan(50)
  })
})

describe('readFullJobLog', () => {
  const adapter = (over: Partial<CiRunsAdapter>): CiRunsAdapter =>
    ({ getJobLog: async () => 'whole', ...over }) as unknown as CiRunsAdapter

  it('reads the whole log with the page cap', async () => {
    let asked = 0
    const a = adapter({
      getJobLog: async (_r, _j, max) => {
        asked = max ?? 0
        return 'whole'
      }
    })
    expect(await readFullJobLog(a, '1', '2', undefined)).toEqual({ text: 'whole', startLine: 0, truncated: false })
    expect(asked).toBe(CI_LOG_FULL_BYTES)
  })

  it('asks a host that serves part of a log for the new lines only, and the others for all again', async () => {
    const partial = adapter({ getJobLogFrom: async (_r, _j, from) => `from ${from}` })
    expect(await readFullJobLog(partial, '1', '2', 40)).toEqual({ text: 'from 40', startLine: 40, truncated: false })
    expect(await readFullJobLog(adapter({}), '1', '2', 40)).toEqual({ text: 'whole', startLine: 0, truncated: false })
    // Anything but a positive whole number is no start line.
    expect((await readFullJobLog(partial, '1', '2', '40'))?.startLine).toBe(0)
    expect(await readFullJobLog(adapter({ getJobLog: async () => null }), '1', '2', 0)).toBeNull()
  })
})
