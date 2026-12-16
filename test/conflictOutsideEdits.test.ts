import { afterAll, describe, expect, it } from 'vitest'
import { execFileSync } from 'child_process'
import { chmodSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { gitService } from '../src/main/git'
import { conflictProgress, getDiskChangeAction, getSettledPaths, stripEntries } from '../src/renderer/src/lib/conflictWorkspace'
import { cleanupFixtures, cloneFixture } from './fixtures'

afterAll(cleanupFixtures)

// An editor (VS Code's "Accept Incoming", say) that saves the file without
// staging it: git still lists the path as unmerged, with the same code.
describe('a conflict settled in another editor', () => {
  const startMerge = async (): Promise<string> => {
    const R = cloneFixture('merge-conflict')
    await expect(gitService.merge(R, 'feature')).rejects.toThrow()
    return R
  }
  const settled = async (R: string): Promise<string[]> => getSettledPaths((await gitService.conflictOverview(R)).files)

  it('is told apart from one still holding markers', async () => {
    const R = await startMerge()
    expect(await settled(R)).toEqual([])
    writeFileSync(join(R, 'app.js'), 'settled outside\n')
    expect((await gitService.status(R)).conflicted.map((f) => f.path)).toContain('app.js')
    expect(await settled(R)).toEqual(['app.js'])
  })

  it('is not assumed while any marker is left, nor for a deleted or binary file', async () => {
    const R = await startMerge()
    const text = readFileSync(join(R, 'app.js'), 'utf8')
    // The opening marker removed by hand, the closing one forgotten.
    writeFileSync(join(R, 'app.js'), text.replace(/^<<<<<<<.*\n/m, ''))
    writeFileSync(join(R, 'greeting.txt'), Buffer.from([1, 0, 2, 3]))
    expect(await settled(R)).toEqual([])
  })

  it('is not assumed for a file git never writes markers into', async () => {
    const R = cloneFixture('merge-conflict')
    writeFileSync(join(R, '.git', 'info', 'attributes'), 'app.js -merge\n')
    await expect(gitService.merge(R, 'feature')).rejects.toThrow()
    expect(readFileSync(join(R, 'app.js'), 'utf8')).not.toContain('<<<<<<<')
    expect(await settled(R)).toEqual([])
  })

  it('is not assumed when the markers have another length', async () => {
    const R = cloneFixture('merge-conflict')
    writeFileSync(join(R, '.git', 'info', 'attributes'), 'app.js conflict-marker-size=5\n')
    await expect(gitService.merge(R, 'feature')).rejects.toThrow()
    expect(readFileSync(join(R, 'app.js'), 'utf8')).toMatch(/^<{5} /m)
    expect(await settled(R)).toEqual([])
  })

  // Windows keeps no executable bit in the working tree.
  it.skipIf(process.platform === 'win32')('is not assumed when only the file mode conflicts', async () => {
    const R = cloneFixture('merge-conflict')
    const git = (...args: string[]): void => {
      execFileSync('git', ['-C', R, '-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'ignore' })
    }
    const addOn = (branch: string, mode: number): void => {
      git('checkout', '-q', '-b', branch, 'main')
      writeFileSync(join(R, 'run.sh'), 'same\n')
      chmodSync(join(R, 'run.sh'), mode)
      git('add', 'run.sh')
      git('commit', '-q', '-m', branch)
    }
    addOn('plain', 0o644)
    addOn('executable', 0o755)
    await expect(gitService.merge(R, 'plain')).rejects.toThrow()
    const { files } = await gitService.conflictOverview(R)
    expect(files.map((f) => f.path)).toEqual(['run.sh'])
    expect(getSettledPaths(files)).toEqual([])
  })

  it('stages what is on disk, and the conflict leaves the list', async () => {
    const R = await startMerge()
    writeFileSync(join(R, 'app.js'), 'settled outside\n')
    await gitService.conflictResolvePaths(R, await settled(R), [])
    expect(execFileSync('git', ['-C', R, 'show', ':app.js'], { encoding: 'utf8' })).toBe('settled outside\n')
    expect((await gitService.status(R)).conflicted.map((f) => f.path)).not.toContain('app.js')
  })

  it('counts no conflict left for it, though the file is still open', () => {
    const files = [
      { path: 'a', code: 'UU', kind: 'both-modified' as const, conflicts: 0, settled: true },
      { path: 'b', code: 'UU', kind: 'both-modified' as const, conflicts: 2 }
    ]
    expect(conflictProgress(stripEntries(undefined, files))).toEqual({ total: 2, resolved: 0, left: 2 })
  })

  it('reloads an untouched resolver, and asks before dropping choices made in it', async () => {
    const R = await startMerge()
    const opened = (await gitService.conflictVersions(R, 'app.js')).content
    expect(getDiskChangeAction(opened, await gitService.conflictVersions(R, 'app.js'), true)).toBe('none')
    writeFileSync(join(R, 'app.js'), 'settled outside\n')
    const disk = await gitService.conflictVersions(R, 'app.js')
    expect(getDiskChangeAction(opened, disk, false)).toBe('reload')
    expect(getDiskChangeAction(opened, disk, true)).toBe('ask')
    // Staged there as well: the file is leaving the workspace, nothing to ask.
    execFileSync('git', ['-C', R, 'add', 'app.js'])
    expect(getDiskChangeAction(opened, await gitService.conflictVersions(R, 'app.js'), true)).toBe('none')
  })
})
