import { afterAll, describe, expect, it } from 'vitest'
import { readFileSync, rmSync, writeFileSync } from 'fs'
import { execFileSync } from 'child_process'
import { join } from 'path'
import { gitService } from '../src/main/git'
import { cleanupFixtures, cloneFixture } from './fixtures'

afterAll(cleanupFixtures)

describe('marking every conflicted file as resolved', () => {
  it('takes each as it is on disk, and undo brings every conflict back', async () => {
    const R = cloneFixture('merge-conflict')
    await expect(gitService.merge(R, 'feature')).rejects.toThrow()
    const files = (await gitService.status(R)).conflicted.map((f) => f.path)
    const before = await gitService.conflictSnapshot(R, files)
    const text = readFileSync(join(R, 'app.js'), 'utf8')

    await gitService.conflictResolvePaths(R, files, [])
    expect((await gitService.status(R)).conflicted).toEqual([])

    await gitService.conflictRestore(R, before)
    expect((await gitService.status(R)).conflicted.map((f) => f.path).sort()).toEqual([...files].sort())
    expect(readFileSync(join(R, 'app.js'), 'utf8')).toBe(text)
  })

  it('accepts the removal of a path that is gone from disk', async () => {
    const R = cloneFixture('merge-conflict')
    const git = (...args: string[]): void => {
      execFileSync('git', ['-C', R, '-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'ignore' })
    }
    git('checkout', '-q', '-b', 'one', 'main')
    git('mv', 'greeting.txt', 'one.txt')
    git('commit', '-q', '-m', 'one')
    git('checkout', '-q', '-b', 'two', 'main')
    git('mv', 'greeting.txt', 'two.txt')
    git('commit', '-q', '-m', 'two')
    await expect(gitService.merge(R, 'one')).rejects.toThrow()
    const files = (await gitService.status(R)).conflicted.map((f) => f.path)
    expect(files).toContain('greeting.txt')
    await gitService.conflictResolvePaths(R, files, [])
    expect((await gitService.status(R)).conflicted).toEqual([])
  })

  it('"Stage all" leaves conflicted files alone', async () => {
    const R = cloneFixture('merge-conflict')
    await expect(gitService.merge(R, 'feature')).rejects.toThrow()
    const before = (await gitService.status(R)).conflicted.length
    writeFileSync(join(R, 'new [1].txt'), 'x\n')
    rmSync(join(R, 'feature-notes.md'))
    await gitService.stageAll(R)
    const st = await gitService.status(R)
    expect(st.conflicted.length).toBe(before)
    expect(st.unstaged).toEqual([])
    // The file the merge had added, deleted again: staged as gone, so no change is left of it.
    expect(st.staged.map((f) => f.path)).toEqual(['new [1].txt'])
  })

  it('"Stage all" takes hundreds of paths in one go, conflicts still left alone', async () => {
    const R = cloneFixture('merge-conflict')
    await expect(gitService.merge(R, 'feature')).rejects.toThrow()
    const before = (await gitService.status(R)).conflicted.length
    for (let i = 0; i < 300; i++) writeFileSync(join(R, `gen-${i} (copy).txt`), `${i}\n`)
    await gitService.stageAll(R)
    const st = await gitService.status(R)
    expect(st.conflicted.length).toBe(before)
    expect(st.staged.filter((f) => f.path.startsWith('gen-'))).toHaveLength(300)
  })
})
