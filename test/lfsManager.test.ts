import { describe, it, expect, afterAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitService } from '../src/main/git'
import {
  filterLfsFiles,
  getLfsFilesUnder,
  getLfsSelection,
  getLfsSummary,
  getTrackingPattern,
  getLfsSuggestions,
  isStaleLock
} from '../src/renderer/src/lib/lfsView'
import type { LfsFile } from '../src/shared/types'

const files: LfsFile[] = [
  { path: 'art/hero.psd', oid: 'a', downloaded: true, size: 100 },
  { path: 'art/sheet.psd', oid: 'b', downloaded: false, size: 300 },
  { path: 'video/intro.mp4', oid: 'c', downloaded: true, size: 1000 }
]

describe('LFS manager logic', () => {
  it('sums what is in the repository, downloaded and pointer only', () => {
    expect(getLfsSummary(files)).toEqual({
      count: 3,
      bytes: 1400,
      downloadedCount: 2,
      downloadedBytes: 1100,
      pointerCount: 1,
      pointerBytes: 300,
      hasSizes: true
    })
    expect(getLfsSummary([{ path: 'x', oid: 'x', downloaded: true }]).hasSizes).toBe(false)
  })

  it('filters by state, by lock and by text', () => {
    expect(filterLfsFiles(files, 'pointer', '', null).map((f) => f.path)).toEqual(['art/sheet.psd'])
    expect(filterLfsFiles(files, 'downloaded', 'MP4', null).map((f) => f.path)).toEqual(['video/intro.mp4'])
    const locks = [{ id: '1', path: 'art/hero.psd', owner: 'R', lockedAt: '', ours: false }]
    expect(filterLfsFiles(files, 'locked', '', locks).map((f) => f.path)).toEqual(['art/hero.psd'])
    expect(filterLfsFiles(files, 'locked', '', null)).toEqual([])
  })

  it('names the pattern that tracks a file, the last match winning', () => {
    const patterns = ['*.psd', 'video/**', 'art/sheet.psd', '/root.bin']
    expect(getTrackingPattern(patterns, 'deep/a/x.psd')).toBe('*.psd')
    expect(getTrackingPattern(patterns, 'art/sheet.psd')).toBe('art/sheet.psd')
    expect(getTrackingPattern(patterns, 'video/a/b.mp4')).toBe('video/**')
    expect(getTrackingPattern(patterns, 'root.bin')).toBe('/root.bin')
    expect(getTrackingPattern(patterns, 'sub/root.bin')).toBeNull()
  })

  it('suggests one pattern per binary type, biggest first, and skips text', () => {
    const out = getLfsSuggestions([
      { path: 'models/a.fbx', bytes: 600 },
      { path: 'models/b.FBX', bytes: 900 },
      { path: 'audio/x.wav', bytes: 2000 },
      { path: 'data/huge.json', bytes: 9000 },
      { path: 'bin/tool', bytes: 700 }
    ])
    expect(out.map((s) => [s.pattern, s.count, s.bytes])).toEqual([
      ['*.wav', 1, 2000],
      ['*.fbx', 2, 1500],
      ['bin/tool', 1, 700]
    ])
    expect(out[1].largest.path).toBe('models/b.FBX')
  })

  it('marks a lock older than two weeks as stale', () => {
    const now = Date.parse('2026-12-20T00:00:00Z')
    expect(isStaleLock('2026-12-01T00:00:00Z', now)).toBe(true)
    expect(isStaleLock('2026-12-10T00:00:00Z', now)).toBe(false)
    expect(isStaleLock('', now)).toBe(false)
  })

  it('says what a selection holds and what still has to be downloaded', () => {
    const sel = getLfsSelection(files, new Set(['art/hero.psd', 'art/sheet.psd']))
    expect(sel).toEqual({ count: 2, bytes: 400, pointerPaths: ['art/sheet.psd'], pointerBytes: 300 })
    expect(getLfsFilesUnder(files, 'art').length).toBe(2)
    expect(getLfsFilesUnder(files, 'ar').length).toBe(0)
  })
})

// git-lfs is on every CI runner; a machine without it skips the git half.
const hasLfs = (() => {
  try {
    execFileSync('git', ['lfs', 'version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})()

const dirs: string[] = []
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))
const git = (dir: string, ...args: string[]): string =>
  execFileSync('git', ['-C', dir, '-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], {
    encoding: 'utf8'
  }).trim()

/**
 * A repository whose LFS content lives on a file:// remote and is only a
 * pointer here, as after a clone with GIT_LFS_SKIP_SMUDGE=1.
 */
function pointerClone(): string {
  const base = mkdtempSync(join(tmpdir(), 'githuttbr-lfs-'))
  dirs.push(base)
  const src = join(base, 'src')
  const origin = join(base, 'origin.git')
  const clone = join(base, 'clone')
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin])
  execFileSync('git', ['init', '-q', '-b', 'main', src])
  git(src, 'lfs', 'install', '--local')
  git(src, 'lfs', 'track', '*.bin')
  mkdirSync(join(src, 'art'))
  writeFileSync(join(src, 'art', 'a.bin'), 'A'.repeat(4096))
  writeFileSync(join(src, 'art', 'b.bin'), 'B'.repeat(2048))
  writeFileSync(join(src, 'c.bin'), 'C'.repeat(1024))
  git(src, 'add', '.')
  git(src, 'commit', '-qm', 'assets')
  git(src, 'remote', 'add', 'origin', `file://${origin}`)
  git(src, 'push', '-q', 'origin', 'main')
  execFileSync('git', ['clone', '-q', `file://${origin}`, clone], { env: { ...process.env, GIT_LFS_SKIP_SMUDGE: '1' } })
  git(clone, 'lfs', 'install', '--local')
  return clone
}

describe.skipIf(!hasLfs)('LFS manager with real git-lfs', () => {
  it('lists sizes and which files are only pointers', async () => {
    const dir = pointerClone()
    const info = await gitService.lfsInfo(dir)
    const byPath = Object.fromEntries(info.files.map((f) => [f.path, f]))
    expect(info.patterns).toEqual(['*.bin'])
    expect(byPath['art/a.bin']).toMatchObject({ size: 4096, downloaded: false })
    expect(byPath['c.bin']).toMatchObject({ size: 1024, downloaded: false })
  })

  it('downloads only the picked files', async () => {
    const dir = pointerClone()
    await gitService.lfsPullPaths(dir, ['art/a.bin', 'c.bin'])
    const info = await gitService.lfsInfo(dir)
    const state = Object.fromEntries(info.files.map((f) => [f.path, f.downloaded]))
    expect(state).toEqual({ 'art/a.bin': true, 'art/b.bin': false, 'c.bin': true })
    expect(readFileSync(join(dir, 'art', 'a.bin'), 'utf8')).toBe('A'.repeat(4096))
    expect(git(dir, 'status', '--porcelain')).toBe('')
  })

  it('finds no lock conflict without LFS files or a locking server, and does not throw', async () => {
    const dir = pointerClone()
    writeFileSync(join(dir, 'notes.txt'), 'x')
    expect(await gitService.lfsLockConflicts(dir, ['notes.txt'])).toEqual([])
    // file:// remotes have no locking API: the check stays quiet.
    expect(await gitService.lfsLockConflicts(dir, ['c.bin'])).toEqual([])
  })

  it('measures the local store and what the next push still has to upload', async () => {
    const dir = pointerClone()
    await gitService.lfsPullPaths(dir, ['c.bin'])
    writeFileSync(join(dir, 'new.bin'), 'N'.repeat(3000))
    git(dir, 'add', 'new.bin')
    git(dir, 'commit', '-qm', 'new asset')
    const st = await gitService.lfsStorage(dir)
    expect(st.remote).toBe('origin')
    expect(st.pending?.map((p) => p.path)).toEqual(['new.bin'])
    expect(st.pending?.[0].bytes).toBe(3000)
    expect(st.localObjects).toBe(2)
    expect(st.localBytes).toBe(4024)
  })

  it('writes the download preferences to the repository config', async () => {
    const dir = pointerClone()
    // A pre-push hook of the repository's own must survive.
    writeFileSync(join(dir, '.git', 'hooks', 'pre-push'), '#!/bin/sh\necho mine\n')
    await gitService.lfsSetFetchSettings(dir, { fetchExclude: 'vendor/**', skipSmudge: true })
    expect(readFileSync(join(dir, '.git', 'hooks', 'pre-push'), 'utf8')).toContain('echo mine')
    let st = await gitService.lfsStorage(dir)
    expect(st.fetchExclude).toBe('vendor/**')
    expect(st.skipSmudge).toBe(true)
    await gitService.lfsSetFetchSettings(dir, { fetchExclude: '', skipSmudge: false })
    st = await gitService.lfsStorage(dir)
    expect(st.fetchExclude).toBe('')
    expect(st.skipSmudge).toBe(false)
  })

  it('finds big files outside LFS and moves them into it across the branch history', async () => {
    const dir = pointerClone()
    mkdirSync(join(dir, 'models'))
    writeFileSync(join(dir, 'models', 'hero.fbx'), 'F'.repeat(600 * 1024))
    writeFileSync(join(dir, 'small.fbx'), 'f')
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', 'models')
    writeFileSync(join(dir, 'models', 'hero.fbx'), 'G'.repeat(600 * 1024))
    git(dir, 'commit', '-qam', 'models v2')
    const big = await gitService.lfsLargeFiles(dir)
    expect(big.map((b) => b.path)).toEqual(['models/hero.fbx'])

    const preview = await gitService.lfsMigratePreview(dir, ['*.fbx'])
    expect(preview.commits).toBe(2)
    expect(preview.bytes).toBe(2 * 600 * 1024 + 1)
    expect(preview.pushed).toBe(false)

    const { oldHead, newTip } = await gitService.lfsMigrateImport(dir, ['*.fbx'])
    expect(newTip).not.toBe(oldHead)
    expect(git(dir, 'cat-file', '-p', 'HEAD:models/hero.fbx')).toMatch(/^version https:\/\/git-lfs/)
    expect(git(dir, 'cat-file', '-p', 'HEAD~1:models/hero.fbx')).toMatch(/^version https:\/\/git-lfs/)
    expect(await gitService.lfsLargeFiles(dir)).toEqual([])
    expect(git(dir, 'status', '--porcelain')).toBe('')
  })

  it('will not migrate over uncommitted changes', async () => {
    const dir = pointerClone()
    writeFileSync(join(dir, 'dirty.txt'), 'x')
    await expect(gitService.lfsMigrateImport(dir, ['*.fbx'])).rejects.toThrow(/Commit or stash/)
  })

  it('refuses a path it cannot pass through the include list', async () => {
    const dir = pointerClone()
    await expect(gitService.lfsPullPaths(dir, ['a,b.bin'])).rejects.toThrow(/comma/)
  })
})
