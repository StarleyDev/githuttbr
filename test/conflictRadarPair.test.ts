import { describe, it, expect, afterAll, beforeAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { gitService } from '../src/main/git'
import { repoPath } from './helpers'
import { cloneFixture, cleanupFixtures } from './fixtures'
import { assessFile, buildRows, sortRows, summarizeRows } from '../src/renderer/src/lib/conflictRadar'
import type { RadarPairResult } from '../src/shared/types'

// The Conflict radar's pair view and rebase simulation against real git. The
// fixture is stopped mid-merge (src/cart.ts conflicted on disk), so the scan
// also has live markers to count — and must leave that state exactly as it was.
afterAll(cleanupFixtures)

const git = (dir: string, ...args: string[]): string => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' })
const SOURCE = 'feature/checkout-flow'

describe('scanConflictPair (conflict-radar-pair playground)', () => {
  let R = ''
  let result: RadarPairResult
  let before = { status: '', head: '', index: '' }

  beforeAll(async () => {
    R = cloneFixture('conflict-radar-pair')
    before = { status: git(R, 'status', '--porcelain=v1', '-z'), head: git(R, 'rev-parse', 'HEAD'), index: git(R, 'ls-files', '-s', '-z') }
    result = await gitService.scanConflictPair(R, SOURCE, 'main')
  })

  it('lists every file the branch changed, with an accented name exact', () => {
    expect(result.status).toBe('ok')
    expect(result.mergeBase).toMatch(/^[0-9a-f]{40}$/)
    expect(result.files.map((f) => f.path).sort()).toEqual([
      'docs/relatório.md',
      'src/cart.ts',
      'src/checkout.ts',
      'src/format.ts',
      'src/pricing.ts'
    ])
  })

  it('takes the verdict from merge-tree and the positions from each side', () => {
    const by = new Map(result.files.map((f) => [f.path, f]))
    expect(by.get('src/cart.ts')!.conflicts).toContain('contents')
    expect(by.get('src/pricing.ts')!.conflicts).toEqual([])
    expect(by.get('src/pricing.ts')!.target).not.toBeNull()
    expect(by.get('src/checkout.ts')!.target).toBeNull()
    expect(by.get('src/checkout.ts')!.source!.status).toBe('A')
    expect(by.get('docs/relatório.md')!.target).toBeNull()
    // git's own function context, from the hunk headers.
    expect(by.get('src/cart.ts')!.source!.hunks.map((h) => h.context)).toEqual(
      expect.arrayContaining([expect.stringContaining('addItem')])
    )
  })

  it('derives one file per risk level', () => {
    const level = new Map(result.files.map((f) => [f.path, assessFile(f)]))
    expect(level.get('src/cart.ts')!.level).toBe('high')
    expect(level.get('src/pricing.ts')!.level).toBe('medium')
    expect(level.get('src/pricing.ts')!.relation).toBe('near')
    expect(level.get('src/format.ts')!.level).toBe('medium')
    expect(level.get('src/format.ts')!.relation).toBe('apart')
    expect(level.get('src/checkout.ts')!.level).toBe('safe')
    expect(level.get('docs/relatório.md')!.level).toBe('safe')
    const summary = summarizeRows(sortRows(buildRows(result, () => false)))
    expect([summary.high, summary.medium, summary.safe, summary.worst]).toEqual([1, 2, 2, 'high'])
  })

  it('counts the markers a stopped merge left on disk', () => {
    expect(result.active).toEqual([{ path: 'src/cart.ts', markers: 2 }])
  })

  it('reads both sides’ commits since the merge base', () => {
    expect(result.commits.filter((c) => c.side === 'source')).toHaveLength(3)
    expect(result.commits.filter((c) => c.side === 'target')).toHaveLength(2)
    const touching = result.commits.filter((c) => c.files.some((f) => f.path === 'docs/relatório.md'))
    expect(touching.map((c) => c.subject)).toEqual(['checkout: order total and review step'])
  })

  it('moves nothing: status, HEAD, index and the stopped merge stay as they were', () => {
    expect(git(R, 'status', '--porcelain=v1', '-z')).toBe(before.status)
    expect(git(R, 'rev-parse', 'HEAD')).toBe(before.head)
    expect(git(R, 'ls-files', '-s', '-z')).toBe(before.index)
    expect(existsSync(join(R, '.git', 'MERGE_HEAD'))).toBe(true)
  })

  it('reads a file’s three versions by blob id and diffs target to source', async () => {
    const pricing = result.files.find((f) => f.path === 'src/pricing.ts')!
    const c = await gitService.getConflictPairFile(R, {
      base: pricing.source!.baseBlob,
      source: pricing.source!.blob,
      target: pricing.target!.blob
    })
    expect(c.source).toContain('Math.max(0, discount.percent)')
    expect(c.target).toContain('Math.min(percent, MAX_PERCENT)')
    expect(c.base).toContain('const capped = percent')
    expect(c.diff).toMatch(/^@@ /m)
    await expect(gitService.getConflictPairFile(R, { base: '--output=x', source: '', target: '' })).rejects.toThrow()
  })

  it('finds no active conflicts once the merge is aborted', async () => {
    const clean = cloneFixture('conflict-radar-pair')
    git(clean, 'reset', '-q', '--hard') // a copied index has stale stat data; reset also ends the merge
    const r = await gitService.scanConflictPair(clean, SOURCE, 'main')
    expect(r.active).toEqual([])
    expect(r.files.find((f) => f.path === 'src/cart.ts')!.conflicts.length).toBeGreaterThan(0)
  })

  it('reports unrelated histories and refuses an option for a ref', async () => {
    const r = await gitService.scanConflictPair(repoPath('conflict-radar'), 'legacy/import', 'main')
    expect(r.status).toBe('unrelated')
    await expect(gitService.scanConflictPair(R, '--output=/tmp/x', 'main')).rejects.toThrow()
  })
})

describe('simulateRebase (conflict-radar-pair playground)', () => {
  const R = repoPath('conflict-radar-pair')

  it('stops at the first commit a real rebase would stop on', async () => {
    const r = await gitService.simulateRebase(R, SOURCE, 'main')
    expect(r.status).toBe('ok')
    expect(r.total).toBe(3)
    expect(r.applied).toBe(0)
    expect(r.stoppedAt?.subject).toBe('cart: quantity guard in addItem')
    expect(r.stoppedAt?.files).toEqual(['src/cart.ts'])
  })

  it('replays a branch that meets nothing', async () => {
    const r = await gitService.simulateRebase(R, 'feature/receipts', 'main')
    expect(r).toMatchObject({ status: 'ok', total: 1, applied: 1, stoppedAt: null, skipped: 0 })
  })

  it('agrees with a real rebase', async () => {
    const tmp = cloneFixture('conflict-radar-pair')
    git(tmp, 'reset', '-q', '--hard')
    git(tmp, 'checkout', '-q', SOURCE)
    let stopped = ''
    try {
      execFileSync('git', ['-C', tmp, '-c', 'user.name=T', '-c', 'user.email=t@example.com', 'rebase', 'main'], { stdio: 'pipe' })
    } catch {
      stopped = git(tmp, 'rev-parse', 'REBASE_HEAD').trim()
    }
    const sim = await gitService.simulateRebase(R, SOURCE, 'main')
    expect(stopped).toBe(sim.stoppedAt?.sha)
  })
})

describe('predictApplyConflicts (conflict-radar-pair playground)', () => {
  let R = ''
  const stopSha = (): string => git(R, 'log', '--format=%H', '--grep=quantity guard in addItem', SOURCE).trim()

  beforeAll(() => {
    R = cloneFixture('conflict-radar-pair')
    git(R, 'reset', '-q', '--hard')
    git(R, 'checkout', '-q', 'main')
  })

  it('foresees a cherry-pick that would conflict, and on which files', async () => {
    const r = await gitService.predictApplyConflicts(R, [stopSha()], 'pick')
    expect(r.conflict?.subject).toBe('cart: quantity guard in addItem')
    expect(r.conflict?.files).toEqual(['src/cart.ts'])
  })

  it('lets a clean pick and a clean revert through', async () => {
    expect((await gitService.predictApplyConflicts(R, ['feature/receipts'], 'pick')).conflict).toBeNull()
    expect((await gitService.predictApplyConflicts(R, ['HEAD'], 'revert')).conflict).toBeNull()
  })

  it('agrees with a real cherry-pick and leaves the repository untouched', async () => {
    const head = git(R, 'rev-parse', 'HEAD')
    await gitService.predictApplyConflicts(R, [stopSha()], 'pick')
    expect(git(R, 'rev-parse', 'HEAD')).toBe(head)
    expect(git(R, 'status', '--porcelain')).toBe('')
    let conflicted = ''
    try {
      execFileSync('git', ['-C', R, '-c', 'user.name=T', '-c', 'user.email=t@example.com', 'cherry-pick', stopSha()], { stdio: 'pipe' })
    } catch {
      conflicted = git(R, 'diff', '--name-only', '--diff-filter=U').trim()
    }
    expect(conflicted).toBe('src/cart.ts')
  })

  it('refuses an option smuggled in as a commit', async () => {
    await expect(gitService.predictApplyConflicts(R, ['--output=/tmp/x'], 'pick')).rejects.toThrow()
  })
})

describe('lineHistory (conflict-radar-pair playground)', () => {
  const R = repoPath('conflict-radar-pair')

  it('lists the commits that touched a block, each with that block’s diff only', async () => {
    const entries = await gitService.lineHistory(R, 'src/cart.ts', 1, 3, 'main')
    expect(entries.length).toBeGreaterThan(0)
    const oldest = entries[entries.length - 1]
    expect(oldest.hash).toMatch(/^[0-9a-f]{40}$/)
    expect(oldest.patch).toContain('@@')
    expect(oldest.patch).toContain('src/cart.ts')
  })

  it('refuses a range that is not one, and an option as the revision', async () => {
    await expect(gitService.lineHistory(R, 'src/cart.ts', 3, 1)).rejects.toThrow()
    await expect(gitService.lineHistory(R, 'src/cart.ts', 1, 2, '--output=/tmp/x')).rejects.toThrow()
  })
})
