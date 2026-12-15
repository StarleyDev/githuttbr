import { afterAll, describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { gitService } from '../src/main/git'

// A merge commit's file list must hold what its diffs are made against — the
// first parent. Listing the second parent's differences too named files whose
// diff then said "No changes to display".
const dir = mkdtempSync(join(tmpdir(), 'githuttbr-merge-files-'))
const git = (...args: string[]): string =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], {
    cwd: dir,
    encoding: 'utf8'
  }).trim()
const commitFile = (name: string, text: string): void => {
  writeFileSync(join(dir, name), text)
  git('add', '.')
  git('commit', '-qm', `change ${name}`)
}

git('init', '-q', '-b', 'main')
commitFile('base.txt', 'base\n')
git('switch', '-qc', 'feature')
commitFile('sign-in.ts', 'feature\n')
git('switch', '-q', 'main')
commitFile('deploy.md', 'main\n')
git('switch', '-q', 'feature')
git('merge', '-q', '--no-ff', '-m', 'merge main into feature', 'main')
const merge = git('rev-parse', 'HEAD')
git('merge', '-q', '--no-ff', '-s', 'ours', '-m', 'keep ours', git('commit-tree', 'main^{tree}', '-p', 'main', '-m', 'other'))
const oursMerge = git('rev-parse', 'HEAD')

afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('the files of a merge commit', () => {
  it('are the ones the merge brought in, not those the branch already had', async () => {
    expect(await gitService.commitFiles(dir, merge)).toEqual([{ path: 'deploy.md', status: 'A' }])
  })

  it('all have a diff to show', async () => {
    for (const f of await gitService.commitFiles(dir, merge)) {
      expect(await gitService.commitFileDiff(dir, merge, f.path)).toContain('+main')
    }
  })

  it('are none when the merge changed nothing on this side', async () => {
    expect(await gitService.commitFiles(dir, oursMerge)).toEqual([])
  })

  it('leave an ordinary and a root commit as they were', async () => {
    expect((await gitService.commitFiles(dir, `${merge}^1`)).map((f) => f.path)).toEqual(['sign-in.ts'])
    expect((await gitService.commitFiles(dir, git('rev-list', '--max-parents=0', merge))).map((f) => f.path)).toEqual(['base.txt'])
  })
})
