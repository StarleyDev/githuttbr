import { describe, it, expect, afterAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gitService } from '../src/main/git'
import { cloneFixture, cleanupFixtures } from './fixtures'
import { buildTimeline } from '../src/renderer/src/lib/timeline'

// The Time Machine page's reads and its two file writes, against real git.
// Every test works on a copy: the writes would otherwise change the shared
// playground repo under every later test.
const git = (dir: string, ...args: string[]): string => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim()
const REPORT = 'docs/relatório.md'

afterAll(() => cleanupFixtures())

describe('timelineSources (time-machine-events playground)', () => {
  const R = cloneFixture('time-machine-events')

  it('reads commits, the reflog, the stash and the tags in one call', async () => {
    const s = await gitService.timelineSources(R)
    expect(s.more).toBe(false)
    expect(s.head).toBe(git(R, 'rev-parse', 'HEAD'))

    const commits = s.entries.filter((e) => e.kind === 'commit')
    expect(commits.map((c) => c.subject)).toContain('chore: release 0.3.0')
    expect(commits.find((c) => c.subject === "Merge branch 'feature/tokens'")?.action).toBe('merge')

    const reflog = s.entries.filter((e) => e.kind === 'reflog')
    expect(reflog[0].ref).toBe('HEAD@{0}')
    const actions = reflog.map((e) => e.action)
    expect(actions).toEqual(expect.arrayContaining(['reset', 'commit (amend)', 'checkout']))
    const reset = reflog.find((e) => e.action === 'reset' && e.note === 'moving to HEAD~1')
    expect(reset).toBeDefined()
    // The reflog's own time, not the commit's: the reset happened after the commit it moved to.
    const resetTarget = commits.find((c) => c.sha === reset!.sha)!
    expect(reset!.date).toBeGreaterThan(resetTarget.date)

    expect(s.entries.filter((e) => e.kind === 'stash')).toEqual([
      expect.objectContaining({ ref: 'stash@{0}', note: 'On main: experiment: regex parser' })
    ])
    const tags = s.entries.filter((e) => e.kind === 'tag')
    expect(tags.map((t) => t.ref).sort()).toEqual(['v0.1.0', 'v0.2.0', 'v0.3.0'])
    // An annotated tag points at its commit, not at the tag object.
    expect(tags.find((t) => t.ref === 'v0.1.0')!.sha).toBe(git(R, 'rev-parse', 'v0.1.0^{commit}'))
    // A tag's row reads the commit's title; an annotated tag's message is its note.
    expect(tags.find((t) => t.ref === 'v0.1.0')).toMatchObject({
      subject: 'docs: add the coverage report',
      note: 'v0.1.0 — first parser'
    })
    expect(tags.find((t) => t.ref === 'v0.2.0')).toMatchObject({ subject: 'feat: feature flags', note: '' })
  })

  it('counts lines per commit and keeps accented paths as they are', async () => {
    const s = await gitService.timelineSources(R)
    const added = s.entries.find((e) => e.kind === 'commit' && e.subject === 'docs: add the coverage report')!
    expect(s.stats[added.sha]).toEqual({ additions: 3, deletions: 0, files: [REPORT] })
    // A stash counts the work it put away, against the HEAD it was taken on.
    const stash = s.entries.find((e) => e.kind === 'stash')!
    expect(s.stats[stash.sha].files).toEqual(['src/parser.ts'])
  })

  it('merges into one chronology where the hard-reset commit is a point of its own', async () => {
    const { events } = buildTimeline(await gitService.timelineSources(R), 300)
    for (let i = 1; i < events.length; i++) expect(events[i].date).toBeGreaterThanOrEqual(events[i - 1].date)
    const lost = events.find((e) => e.subject === 'wip: broken refactor')
    expect(lost?.kind).toBe('reflog')
    expect(events[events.length - 1].kind).toBe('tag')
  })

  it("reads a branch's reflog in place of HEAD's, and refuses a name that is not a branch", async () => {
    const s = await gitService.timelineSources(R, 300, undefined, 'main')
    const reflog = s.entries.filter((e) => e.kind === 'reflog')
    expect(reflog.length).toBeGreaterThan(0)
    expect(reflog[0].ref).toBe('main@{0}')
    expect(reflog[0].sha).toBe(git(R, 'rev-parse', 'main@{0}'))
    // No checkout: a branch's reflog has no HEAD moves in it.
    expect(reflog.some((e) => e.action === 'checkout')).toBe(false)
    await expect(gitService.timelineSources(R, 300, undefined, '--all')).rejects.toThrow(/plain branch name/)
    await expect(gitService.timelineSources(R, 300, undefined, 'main@{1}')).rejects.toThrow(/plain branch name/)
  })

  it('caps each source and says there is more', async () => {
    const s = await gitService.timelineSources(R, 3)
    expect(s.more).toBe(true)
    expect(s.entries.filter((e) => e.kind === 'reflog')).toHaveLength(3)
    expect(s.entries.filter((e) => e.kind === 'commit')).toHaveLength(3)
  })

  it('follows one file: its own history, and stats only where it changed', async () => {
    const s = await gitService.timelineSources(R, 300, REPORT)
    const commits = s.entries.filter((e) => e.kind === 'commit').map((e) => e.subject)
    expect(commits).toEqual(['docs: update the report', 'docs: add the coverage report'])
    for (const stat of Object.values(s.stats)) expect(stat.files).toEqual([REPORT])
    // Its name never changed: an accent git writes in code is not a rename.
    expect(s.paths).toBeUndefined()
    // The hotfix commit exists only in the reflog, and it changed the report too.
    const { events } = buildTimeline(s, 300, REPORT)
    expect(events.map((e) => e.subject)).toContain('fix: state the encoding in the report')
    expect(events.some((e) => e.kind === 'stash')).toBe(false)
  })
})

describe('timeline files, blobs and diffs (time-machine-events playground)', () => {
  const R = cloneFixture('time-machine-events')
  const shaOf = (subject: string): string => git(R, 'log', '--all', '--format=%H', `--grep=^${subject}$`).split('\n')[0]

  it('lists what a point changed, with counts and status', async () => {
    const files = await gitService.timelineFiles(R, shaOf('docs: add the coverage report'))
    expect(files).toEqual([{ path: REPORT, status: 'A', additions: 3, deletions: 0, binary: false }])
    const root = await gitService.timelineFiles(R, shaOf('init: parser for key = value lines'))
    expect(root.map((f) => f.path).sort()).toEqual(['README.md', 'src/parser.ts'])
    // A merge, against its first parent.
    const merge = await gitService.timelineFiles(R, shaOf("Merge branch 'feature/tokens'"))
    expect(merge.map((f) => f.path).sort()).toEqual(['README.md', 'src/tokens.ts'])
  })

  it('reads a file as it stood, and says when it did not exist', async () => {
    const first = shaOf('docs: add the coverage report')
    const blob = await gitService.timelineBlob(R, first, REPORT)
    expect(blob.content).toContain('Primeira versão')
    expect(blob.content).not.toContain('Segunda')
    const before = await gitService.timelineBlob(R, shaOf('init: parser for key = value lines'), REPORT)
    expect(before).toEqual({ content: null, tooLarge: false, binary: false })
  })

  it('diffs one file between two points, and a root commit against nothing', async () => {
    const updated = shaOf('docs: update the report')
    const diff = await gitService.timelineDiff(R, `${updated}^`, updated, REPORT)
    expect(diff).toContain(`+++ b/${REPORT}`)
    expect(diff).toContain('+Segunda versão: inclui o tokenizer.')
    const root = shaOf('init: parser for key = value lines')
    const fromNothing = await gitService.timelineDiff(R, `${root}^`, root, 'README.md')
    expect(fromNothing).toContain('new file mode')
  })

  it('refuses a revision that git would read as an option', async () => {
    await expect(gitService.timelineBlob(R, '--output=/tmp/x', REPORT)).rejects.toThrow()
    await expect(gitService.timelineDiff(R, 'HEAD', '-p', REPORT)).rejects.toThrow()
    await expect(gitService.timelineFiles(R, '--all')).rejects.toThrow()
    await expect(gitService.timelineBlob(R, 'HEAD', '../outside')).rejects.toThrow()
  })
})

describe('checkoutPathAt / restorePathFromHead (time-machine-events playground)', () => {
  it('takes a file back to a point and puts HEAD\'s copy back', async () => {
    const R = cloneFixture('time-machine-events')
    const first = git(R, 'log', '--format=%H', '--grep=^docs: add the coverage report$')
    const path = join(R, REPORT)
    const now = readFileSync(path, 'utf8')

    await gitService.checkoutPathAt(R, first, REPORT)
    expect(readFileSync(path, 'utf8')).not.toBe(now)
    expect(readFileSync(path, 'utf8')).toContain('Primeira versão')
    // `git checkout <sha> -- <path>` stages it too.
    expect(git(R, 'diff', '--cached', '--name-only', '-z').replace(/\0/g, '')).toBe(REPORT)

    await gitService.restorePathFromHead(R, REPORT)
    expect(readFileSync(path, 'utf8')).toBe(now)
    expect(git(R, 'status', '--porcelain')).toBe('')
  })

  it('removes, on undo, a file HEAD never had', async () => {
    const R = cloneFixture('time-machine-events')
    // A file committed once and then reset away: HEAD has never had it.
    writeFileSync(join(R, 'scratch.txt'), 'x\n')
    git(R, 'add', 'scratch.txt')
    git(R, 'commit', '-qm', 'scratch')
    const withScratch = git(R, 'rev-parse', 'HEAD')
    git(R, 'reset', '-q', '--hard', 'HEAD~1')
    expect(existsSync(join(R, 'scratch.txt'))).toBe(false)

    await gitService.checkoutPathAt(R, withScratch, 'scratch.txt')
    expect(existsSync(join(R, 'scratch.txt'))).toBe(true)
    await gitService.restorePathFromHead(R, 'scratch.txt')
    expect(existsSync(join(R, 'scratch.txt'))).toBe(false)
    expect(git(R, 'status', '--porcelain')).toBe('')
  })
})
