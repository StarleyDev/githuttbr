import { describe, it, expect, afterAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitService } from '../src/main/git'
import { isMergeWithoutMainline } from '../src/renderer/src/lib/mergeCommitPick'

// A selection crossing a merge ("is a merge but no -m option was given"):
// picking several leaves the merges out, picking one merge takes -m.
const dirs: string[] = []
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim()
}
function commit(repo: string, file: string, msg: string): string {
  writeFileSync(join(repo, file), `${msg}\n`)
  git(repo, 'add', '-A')
  git(repo, 'commit', '-q', '-m', msg)
  return git(repo, 'rev-parse', 'HEAD')
}

/** main: base; feature: f1, merge of side (s1), f2; target branch from base. */
function setup(): { repo: string; f1: string; merge: string; f2: string } {
  const repo = mkdtempSync(join(tmpdir(), 'githuttbr-pick-merges-'))
  dirs.push(repo)
  execFileSync('git', ['init', '-q', '-b', 'main', repo])
  git(repo, 'config', 'user.name', 'T')
  git(repo, 'config', 'user.email', 't@example.com')
  git(repo, 'config', 'commit.gpgsign', 'false')
  commit(repo, 'base.txt', 'base')
  git(repo, 'branch', 'target')
  git(repo, 'checkout', '-q', '-b', 'side')
  commit(repo, 'side.txt', 's1')
  git(repo, 'checkout', '-q', '-b', 'feature', 'main')
  const f1 = commit(repo, 'f1.txt', 'f1')
  git(repo, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  const merge = git(repo, 'rev-parse', 'HEAD')
  const f2 = commit(repo, 'f2.txt', 'f2')
  git(repo, 'checkout', '-q', 'target')
  return { repo, f1, merge, f2 }
}

describe('cherry-picking across merge commits', () => {
  it('picks the commits of a range and leaves its merges out', async () => {
    const { repo, f1, merge, f2 } = setup()
    const before = git(repo, 'rev-parse', 'HEAD')
    const r = await gitService.cherryPickMany(repo, [f1, merge, f2])
    expect(r).toEqual({ previousHead: before, applied: 2, skippedMerges: [merge] })
    expect(git(repo, 'log', '--format=%s', '-3').split('\n')).toEqual(['f2', 'f1', 'base'])
    // The merged branch's file did not come along.
    expect(git(repo, 'ls-files')).not.toContain('side.txt')
  })

  it('picks a single merge against its first parent when told to', async () => {
    const { repo, merge } = setup()
    let refused = ''
    await gitService.cherryPick(repo, merge).catch((e: Error) => (refused = e.message))
    expect(isMergeWithoutMainline(refused)).toBe(true)
    // Refused before it started: nothing to abort, the branch did not move.
    await gitService.cherryPick(repo, merge, false, 1)
    expect(git(repo, 'ls-files')).toContain('side.txt')
  })

  it('reverts a merge against its first parent when told to', async () => {
    const { repo } = setup()
    git(repo, 'checkout', '-q', 'feature')
    const merge = git(repo, 'rev-parse', 'HEAD~1')
    await gitService.revertCommit(repo, merge, 1)
    expect(git(repo, 'ls-files')).not.toContain('side.txt')
  })
})
