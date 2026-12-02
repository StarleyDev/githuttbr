import { describe, it, expect, afterAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { parseBisectLog } from '../src/shared/bisectLog'
import { getContextWindow } from '../src/renderer/src/lib/codeSearchPreview'
import { hasToolTarget, isToolPage } from '../src/renderer/src/lib/toolPageTypes'
import { gitService } from '../src/main/git'
import { cloneFixture, cleanupFixtures } from './fixtures'

afterAll(cleanupFixtures)

const git = (repo: string, ...args: string[]): string =>
  execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim()

describe('reading git bisect log', () => {
  it('keeps the verdicts with their subjects and drops the status lines', () => {
    const log = [
      'git bisect start',
      "# status: waiting for both 'good' and 'bad' commits",
      '# bad: [feca4637cabdb19dd40db09b5db281d28dfa2592] chore: add .bisect-hint',
      'git bisect bad feca4637cabdb19dd40db09b5db281d28dfa2592',
      '# good: [f20ed0cc8d18e230c9033a6d57b6b67f68ae7bef] feat: addTax',
      'git bisect good f20ed0cc8d18e230c9033a6d57b6b67f68ae7bef',
      '# skip: [1065df987693f54a2a1a55ac7885a10e09320cd3] docs: README',
      '# first bad commit: [feca4637cabdb19dd40db09b5db281d28dfa2592] chore: add .bisect-hint'
    ].join('\n')
    expect(parseBisectLog(log)).toEqual([
      { term: 'bad', sha: 'feca4637cabdb19dd40db09b5db281d28dfa2592', subject: 'chore: add .bisect-hint' },
      { term: 'good', sha: 'f20ed0cc8d18e230c9033a6d57b6b67f68ae7bef', subject: 'feat: addTax' },
      { term: 'skip', sha: '1065df987693f54a2a1a55ac7885a10e09320cd3', subject: 'docs: README' }
    ])
    expect(parseBisectLog('')).toEqual([])
  })

  it('reads the bisect in progress, and nothing when none runs', async () => {
    const repo = cloneFixture('bisect-bug')
    expect(await gitService.bisectLog(repo)).toEqual([])
    git(repo, 'bisect', 'start')
    git(repo, 'bisect', 'bad', 'HEAD')
    git(repo, 'bisect', 'good', 'HEAD~6')
    const log = await gitService.bisectLog(repo)
    expect(log.map((e) => e.term)).toEqual(['bad', 'good'])
    expect(log[0].sha).toBe(git(repo, 'rev-parse', 'main'))
    expect(log[0].subject.length).toBeGreaterThan(0)
    git(repo, 'bisect', 'reset')
  })
})

describe('the code search preview window', () => {
  const text = Array.from({ length: 50 }, (_, i) => `line ${i + 1}`).join('\n') + '\n'

  it('shows the lines around a hit, clamped to the file', () => {
    expect(getContextWindow(text, 25, 2)).toEqual({ start: 23, lines: ['line 23', 'line 24', 'line 25', 'line 26', 'line 27'] })
    expect(getContextWindow(text, 1, 2)).toEqual({ start: 1, lines: ['line 1', 'line 2', 'line 3'] })
    expect(getContextWindow(text, 50, 2).lines).toEqual(['line 48', 'line 49', 'line 50'])
    // A line past the end (the file changed since the search) lands on the last one.
    expect(getContextWindow(text, 99, 1).lines).toEqual(['line 49', 'line 50'])
  })
})

describe('repository tool pages', () => {
  it('knows its own page types', () => {
    expect(isToolPage({ type: 'bisect', repoPath: '/r' })).toBe(true)
    expect(isToolPage({ type: 'compare', repoPath: '/r', branchA: 'a', branchB: 'b' })).toBe(false)
  })

  it('moves an open page only when the opener names something to show', () => {
    expect(hasToolTarget({ type: 'code-search', repoPath: '/r', query: 'TODO' })).toBe(true)
    expect(hasToolTarget({ type: 'code-search', repoPath: '/r' })).toBe(false)
    expect(hasToolTarget({ type: 'objects', repoPath: '/r', rev: 'HEAD~1' })).toBe(true)
    expect(hasToolTarget({ type: 'todos', repoPath: '/r', focusId: 'x' })).toBe(true)
    expect(hasToolTarget({ type: 'snapshots', repoPath: '/r' })).toBe(false)
  })
})
