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
  getFirstErrorLine,
  getLineAtRow,
  getLinesText,
  getMatchFrom,
  getNewChunkLines,
  getNextErrorLine,
  getProblemLines,
  getRailSteps,
  getRefetchedLines,
  getStepAtLine,
  getStepRange,
  getVisibleRange,
  getWrapRowStarts,
  markSpans,
  mergeWholeLog,
  readLog,
  searchLog,
  splitLogLines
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

describe('ciLogView: the virtual list', () => {
  it('counts wrapped rows per line and finds the line under a row', () => {
    const starts = getWrapRowStarts([10, 0, 25, 5], 10)
    expect([...starts]).toEqual([0, 1, 2, 5, 6])
    expect(getLineAtRow(starts, 0)).toBe(0)
    expect(getLineAtRow(starts, 3)).toBe(2)
    expect(getLineAtRow(starts, 99)).toBe(3)
  })

  it('draws only the lines in view plus the overscan', () => {
    expect(getVisibleRange(2000, 400, 20, 50_000, null, 5)).toEqual({ first: 95, last: 125 })
    expect(getVisibleRange(0, 400, 20, 3, null)).toEqual({ first: 0, last: 2 })
    expect(getVisibleRange(0, 400, 20, 0, null)).toEqual({ first: 0, last: -1 })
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
    const starts = getWrapRowStarts(log.plain.map((l) => l.length), 120)
    const tAll = performance.now()

    expect(log.raw.length).toBeGreaterThan(50_000)
    expect(rail[3].line).toBe(11)
    expect(log.plain[first]).toContain('rejects an address without a domain')
    expect(matches.length).toBe(11) // file4999 and file49990…49999
    expect(problems.length).toBe(4)
    expect(starts[starts.length - 1]).toBeGreaterThanOrEqual(log.raw.length)
    // Generous bounds — a CI machine is slow — but far from the seconds the old page took.
    expect(tRead - t0).toBeLessThan(1500)
    expect(tAll - t0).toBeLessThan(3000)
  })

  it('colours only what is drawn: one screen of lines costs next to nothing', () => {
    const log = readLog(text)
    const { first, last } = getVisibleRange(25_000 * 20, 800, 20, log.raw.length, null)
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
