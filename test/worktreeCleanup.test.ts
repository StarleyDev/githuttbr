import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execFileSync } from 'child_process'
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { gitService } from '../src/main/git'
import {
  getDefaultWorktreeSelection,
  getWorktreeCleanupRequests,
  getWorktreeCleanupRows,
  getWorktreeConfirmSummary,
  getWorktreeFolderName,
  normalizeWorktreePath,
  tallyWorktreeResults,
  countMergedWorktrees
} from '../src/renderer/src/lib/worktreeCleanup'
import { getPaneWeight, getSplitWeights, parsePaneWeights } from '../src/renderer/src/lib/paneSplit'
import type { BranchInfo, WorktreeCleanupCandidate, WorktreeInfo } from '../src/shared/types'

// ── Pure logic ───────────────────────────────────────────────────────────────

const wt = (over: Partial<WorktreeCleanupCandidate>): WorktreeCleanupCandidate => ({
  path: '/w/done',
  branch: 'pr/done',
  head: 'a'.repeat(40),
  missing: false,
  locked: false,
  lockReason: null,
  gone: true,
  merged: true,
  mergedInto: 'origin/main',
  uniqueCommits: 0,
  uniqueCapped: false,
  changes: 0,
  lastCommitAt: 0,
  subject: '',
  ...over
})

describe('worktree cleanup rows', () => {
  it('ticks a clean, unlocked, closed worktree whose branch has nothing of its own, branch included', () => {
    const { removable } = getWorktreeCleanupRows([wt({})], new Set())
    expect(removable[0]).toMatchObject({ hold: null, recommended: true, deletesBranch: true })
    expect(getDefaultWorktreeSelection(removable)).toEqual(new Set(['/w/done']))
  })

  it('holds back a locked, an open and a dirty worktree, in that order', () => {
    const { removable } = getWorktreeCleanupRows(
      [
        wt({ path: '/w/locked', locked: true, changes: 3 }),
        wt({ path: '/w/open/', changes: 2 }),
        wt({ path: '/w/dirty', changes: 1 })
      ],
      new Set(['/w/open'])
    )
    expect(removable.map((r) => r.hold)).toEqual(['locked', 'open', 'changes'])
    expect(removable.every((r) => !r.recommended && !r.deletesBranch)).toBe(true)
  })

  it('offers a worktree whose branch has commits of its own, unticked and keeping the branch', () => {
    const { removable } = getWorktreeCleanupRows([wt({ uniqueCommits: 2 })], new Set())
    expect(removable[0]).toMatchObject({ hold: null, recommended: false, deletesBranch: false })
  })

  it('lists missing folders apart, and leaves a locked one out (an unplugged drive looks the same)', () => {
    const { removable, missing } = getWorktreeCleanupRows(
      [wt({ path: '/w/gone', missing: true }), wt({ path: '/w/usb', missing: true, locked: true })],
      new Set()
    )
    expect(removable).toEqual([])
    expect(missing.map((m) => m.path)).toEqual(['/w/gone'])
  })

  it('orders what can go first: ticked, then branch kept, then held', () => {
    const { removable } = getWorktreeCleanupRows(
      [wt({ path: '/w/held', changes: 1 }), wt({ path: '/w/keep', uniqueCommits: 1 }), wt({ path: '/w/go' })],
      new Set()
    )
    expect(removable.map((r) => r.worktree.path)).toEqual(['/w/go', '/w/keep', '/w/held'])
  })

  it('never sends a held row, even ticked, and sums up the confirm', () => {
    const { removable } = getWorktreeCleanupRows(
      [wt({}), wt({ path: '/w/keep', branch: 'pr/keep', uniqueCommits: 1 }), wt({ path: '/w/dirty', changes: 1 })],
      new Set()
    )
    const all = new Set(['/w/done', '/w/keep', '/w/dirty'])
    expect(getWorktreeCleanupRequests(removable, all).map((r) => [r.path, r.deleteBranch])).toEqual([
      ['/w/done', true],
      ['/w/keep', false]
    ])
    expect(getWorktreeConfirmSummary(removable, all)).toEqual({ worktrees: 2, branches: 1, keptBranches: ['pr/keep'] })
  })

  it('names and normalises paths, and tallies results', () => {
    expect(getWorktreeFolderName('/a/b/repo.wt-x/')).toBe('repo.wt-x')
    expect(normalizeWorktreePath('C:\\a\\b\\')).toBe('C:\\a\\b')
    expect(
      tallyWorktreeResults([
        { path: 'a', branch: 'x', head: 'h', status: 'removed', branchDeleted: true },
        { path: 'b', branch: 'y', head: 'h', status: 'removed', branchDeleted: false },
        { path: 'c', branch: 'z', head: 'h', status: 'refused', refusal: 'changes', branchDeleted: false }
      ])
    ).toEqual({ removed: 2, branches: 1, refused: 1, failed: 0 })
  })
})

// ── Real git ─────────────────────────────────────────────────────────────────

let root = ''
let repo = ''
const git = (dir: string, ...args: string[]): string => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim()
const commit = (dir: string, file: string, msg: string): void => {
  writeFileSync(join(dir, file), `${msg}\n`, { flag: 'a' })
  git(dir, 'add', '-A')
  git(dir, 'commit', '-qm', msg)
}
const wtPath = (name: string): string => join(root, name)

/**
 * A repository whose linked worktrees cover every state the section tells
 * apart: done, dirty, with a commit of its own, locked, live, and missing.
 */
beforeAll(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'githuttbr-wtc-')))
  repo = join(root, 'repo')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(root, 'origin.git')])
  execFileSync('git', ['init', '-q', '-b', 'main', repo])
  git(repo, 'config', 'user.name', 'Test')
  git(repo, 'config', 'user.email', 'test@example.com')
  git(repo, 'config', 'commit.gpgsign', 'false')
  commit(repo, 'README.md', 'init')
  git(repo, 'remote', 'add', 'origin', join(root, 'origin.git'))
  git(repo, 'push', '-q', '-u', 'origin', 'main')

  // A pull request branch: pushed, merged into main, deleted on the server.
  const mergedPr = (branch: string, file: string): void => {
    git(repo, 'checkout', '-q', '-b', branch, 'main')
    commit(repo, file, branch)
    git(repo, 'push', '-q', '-u', 'origin', branch)
    git(repo, 'checkout', '-q', 'main')
    git(repo, 'merge', '-q', '--no-ff', '-m', `Merge ${branch}`, branch)
    git(repo, 'push', '-q', 'origin', 'main')
    git(repo, 'push', '-q', 'origin', '--delete', branch)
  }
  mergedPr('pr/done', 'done.txt')
  mergedPr('pr/dirty', 'dirty.txt')
  mergedPr('pr/unique', 'unique.txt')
  mergedPr('pr/locked', 'locked.txt')
  mergedPr('pr/missing', 'missing.txt')
  git(repo, 'checkout', '-q', '-b', 'feature/live', 'main')
  commit(repo, 'live.txt', 'live work')
  git(repo, 'push', '-q', '-u', 'origin', 'feature/live')
  git(repo, 'checkout', '-q', 'main')
  git(repo, 'fetch', '-q', '--prune', 'origin')

  for (const [name, branch] of [
    ['wt-done', 'pr/done'],
    ['wt-dirty', 'pr/dirty'],
    ['wt-unique', 'pr/unique'],
    ['wt-locked', 'pr/locked'],
    ['wt-missing', 'pr/missing'],
    ['wt-live', 'feature/live']
  ]) {
    git(repo, 'worktree', 'add', '-q', wtPath(name), branch)
  }
  writeFileSync(join(wtPath('wt-dirty'), 'notes.txt'), 'not committed\n')
  commit(wtPath('wt-unique'), 'unique.txt', 'one more, never pushed')
  git(repo, 'worktree', 'lock', '--reason', 'on the external drive', wtPath('wt-locked'))
  rmSync(wtPath('wt-missing'), { recursive: true, force: true })
})

afterAll(() => {
  if (root) rmSync(root, { recursive: true, force: true })
})

const scanWorktrees = async (): Promise<Map<string, WorktreeCleanupCandidate>> => {
  const scan = await gitService.getBranchCleanupCandidates(repo)
  return new Map((scan.worktrees ?? []).map((w) => [getWorktreeFolderName(w.path), w]))
}

describe('worktree cleanup against real git', () => {
  it('lists merged and gone worktrees with what removing them costs, and not the live one', async () => {
    const byName = await scanWorktrees()
    expect([...byName.keys()].sort()).toEqual(['wt-dirty', 'wt-done', 'wt-locked', 'wt-missing', 'wt-unique'])
    expect(byName.get('wt-done')).toMatchObject({ branch: 'pr/done', gone: true, merged: true, changes: 0, uniqueCommits: 0 })
    expect(byName.get('wt-dirty')?.changes).toBe(1)
    expect(byName.get('wt-unique')?.uniqueCommits).toBe(1)
    expect(byName.get('wt-locked')).toMatchObject({ locked: true, lockReason: 'on the external drive' })
    expect(byName.get('wt-missing')?.missing).toBe(true)
  })

  it('refuses a worktree that moved or gained changes, and never forces', async () => {
    const byName = await scanWorktrees()
    const dirty = byName.get('wt-dirty') as WorktreeCleanupCandidate
    const done = byName.get('wt-done') as WorktreeCleanupCandidate
    const results = await gitService.removeCleanupWorktrees(repo, [
      { path: dirty.path, branch: dirty.branch, head: dirty.head, deleteBranch: true },
      { path: done.path, branch: done.branch, head: 'b'.repeat(40), deleteBranch: true }
    ])
    expect(results.map((r) => [r.status, r.refusal])).toEqual([
      ['refused', 'changes'],
      ['refused', 'moved']
    ])
    expect(existsSync(dirty.path)).toBe(true)
    expect(existsSync(done.path)).toBe(true)
  })

  it('removes a done worktree with its branch, keeps a branch with commits of its own, and undo restores both', async () => {
    const byName = await scanWorktrees()
    const done = byName.get('wt-done') as WorktreeCleanupCandidate
    const unique = byName.get('wt-unique') as WorktreeCleanupCandidate
    const results = await gitService.removeCleanupWorktrees(repo, [
      { path: done.path, branch: done.branch, head: done.head, deleteBranch: true },
      // Asked to delete the branch too: kept anyway, its commit exists nowhere else.
      { path: unique.path, branch: unique.branch, head: unique.head, deleteBranch: true }
    ])
    expect(results.map((r) => [r.status, r.branchDeleted])).toEqual([
      ['removed', true],
      ['removed', false]
    ])
    expect(existsSync(done.path)).toBe(false)
    expect(existsSync(unique.path)).toBe(false)
    expect(git(repo, 'branch', '--list', 'pr/done')).toBe('')
    expect(git(repo, 'rev-parse', 'pr/unique')).toBe(unique.head)

    await gitService.restoreCleanupWorktrees(repo, results)
    expect(existsSync(join(done.path, 'done.txt'))).toBe(true)
    expect(git(repo, 'rev-parse', 'pr/done')).toBe(done.head)
    expect(git(done.path, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('pr/done')
    expect(git(unique.path, 'rev-parse', 'HEAD')).toBe(unique.head)
  })
})

// ── Sidebar hint and pane splits ─────────────────────────────────────────────

describe('merged worktrees hint', () => {
  const branch = (name: string, sha: string, over: Partial<BranchInfo> = {}): BranchInfo => ({
    name, sha, upstream: null, ahead: 0, behind: 0, isCurrent: false, mergedIntoCurrent: false, ...over
  })
  const tree = (branchName: string | null, over: Partial<WorktreeInfo> = {}): WorktreeInfo => ({
    path: `/w/${branchName}`, branch: branchName, head: 'h', isMain: false, isCurrent: false,
    locked: false, lockReason: null, detached: branchName === null, prunable: false, ...over
  })
  it('counts linked worktrees on merged branches, not fresh ones at the tip, the main one or missing folders', () => {
    const locals = [
      branch('main', 'tip', { isCurrent: true, mergedIntoCurrent: true }),
      branch('pr/done', 'old', { mergedIntoCurrent: true }),
      branch('pr/fresh', 'tip', { mergedIntoCurrent: true }),
      branch('feature/live', 'new')
    ]
    const worktrees = [
      tree('main', { isMain: true }),
      tree('pr/done'),
      tree('pr/fresh'),
      tree('feature/live'),
      tree('pr/done', { path: '/w/gone', prunable: true })
    ]
    expect(countMergedWorktrees(worktrees, locals)).toBe(1)
  })
})

describe('pane splits', () => {
  it('moves height between the two neighbours, keeping their combined weight', () => {
    expect(getSplitWeights([200, 200], [1, 1], 100)).toEqual([1.5, 0.5])
    expect(getSplitWeights([200, 200], [2, 2], -100)).toEqual([1, 3])
  })
  it('never squeezes a pane below the minimum, and splits evenly when both cannot fit it', () => {
    expect(getSplitWeights([200, 200], [1, 1], 1000)).toEqual([1.72, 0.28])
    expect(getSplitWeights([40, 40], [1, 1], 30)).toEqual([1, 1])
  })
  it('reads stored weights defensively', () => {
    expect(parsePaneWeights('{"a":2,"b":-1,"c":"x"}')).toEqual({ a: 2 })
    expect(parsePaneWeights('not json')).toEqual({})
    expect(getPaneWeight({ a: 2 }, 'a')).toBe(2)
    expect(getPaneWeight({ a: 2 }, 'z')).toBe(1)
  })
})
