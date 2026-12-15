import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitMethodIsRead, gitService, readRemoteBranchTipQuietly } from '../src/main/git'
import { clearPrFetchAttempts, readConflictsFrom, readPrConflicts } from '../src/main/prLocalFiles'
import { CONFLICT_BLOCKS_PER_FILE, CONFLICT_LINES_PER_SIDE, buildConflictBlock, findUniqueRun, parseMergedConflictBlocks } from '../src/shared/prConflicts'
import { getConflictReason, matchPrConflicts } from '../src/renderer/src/lib/prConflicts'
import { filterPrFiles } from '../src/renderer/src/lib/prFilesProgress'
import type { PrConflictFile, PrConflictReport, PrFile } from '../src/shared/types'

// Which files of a pull request conflict with its target, worked out in the
// clone. A real remote and two clones: `theirs` pushes the pull request and
// then moves the target, so `mine` starts without either commit — the state a
// reviewer who has not fetched is in.

const dirs: string[] = []
const tmp = (prefix: string): string => {
  const d = mkdtempSync(join(tmpdir(), prefix))
  dirs.push(d)
  return d
}
const gitIn =
  (repo: string) =>
  (...args: string[]): string =>
    execFileSync('git', ['-C', repo, '-c', 'user.name=Ana Example', '-c', 'user.email=ana@example.com', ...args], { encoding: 'utf8' }).trim()

const body = (n: number, edit: Record<number, string> = {}): string =>
  Array.from({ length: n }, (_, i) => edit[i + 1] ?? `line ${i + 1}`).join('\n') + '\n'

afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

describe('readPrConflicts', () => {
  let remote = ''
  let theirs = ''
  let mine = ''
  let head = ''
  let target = ''
  let cleanHead = ''
  const write = (path: string, data: string | Buffer): void => writeFileSync(join(theirs, path), data)

  beforeAll(() => {
    remote = tmp('githuttbr-prc-remote-')
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote])
    execFileSync('git', ['-C', remote, 'config', 'uploadpack.allowAnySHA1InWant', 'true'])
    theirs = tmp('githuttbr-prc-theirs-')
    execFileSync('git', ['init', '-q', '-b', 'main', theirs])
    const git = gitIn(theirs)
    git('remote', 'add', 'origin', remote)
    mkdirSync(join(theirs, 'src'))
    write('src/twice.ts', body(40))
    write('src/ação.ts', body(5))
    write('src/gone.ts', body(10))
    write('src/dropped.ts', body(10))
    write('src/clean.ts', body(40))
    write('src/old name.ts', body(30))
    write('logo.bin', Buffer.from([0, 1, 2, 3]))
    git('add', '-A')
    git('commit', '-qm', 'chore: start')
    git('push', '-q', 'origin', 'main')

    mine = tmp('githuttbr-prc-mine-')
    execFileSync('git', ['clone', '-q', remote, mine])

    git('switch', '-q', '-c', 'tidy')
    write('src/only.ts', 'export {}\n')
    git('add', '-A')
    git('commit', '-qm', 'feat: only here')
    cleanHead = git('rev-parse', 'HEAD')

    git('switch', '-q', '-c', 'feature', 'main')
    write('src/twice.ts', body(40, { 5: 'pr five', 30: 'pr thirty' }))
    write('src/ação.ts', body(5, { 3: 'pr três' }))
    write('src/gone.ts', body(10, { 2: 'pr keeps working on it' }))
    git('rm', '-q', 'src/dropped.ts')
    write('src/clean.ts', body(40, { 2: 'pr two' }))
    git('mv', 'src/old name.ts', 'src/new name.ts')
    write('src/new name.ts', body(30, { 15: 'pr fifteen' }))
    write('logo.bin', Buffer.from([0, 9, 9, 9]))
    git('add', '-A')
    git('commit', '-qm', 'feat: the pull request')
    head = git('rev-parse', 'HEAD')

    git('switch', '-q', 'main')
    write('src/twice.ts', body(40, { 5: 'main five', 30: 'main thirty' }))
    write('src/ação.ts', body(5, { 3: 'main três' }))
    git('rm', '-q', 'src/gone.ts')
    write('src/dropped.ts', body(10, { 2: 'main keeps working on it' }))
    write('src/clean.ts', body(40, { 38: 'main thirty-eight' }))
    write('src/old name.ts', body(30, { 15: 'main fifteen' }))
    write('logo.bin', Buffer.from([0, 7, 7, 7]))
    git('add', '-A')
    git('commit', '-qm', 'feat: main moves on')
    target = git('rev-parse', 'HEAD')
    git('push', '-q', 'origin', 'main', 'feature', 'tidy')
  })
  beforeEach(() => clearPrFetchAttempts())

  const conflictsOf = (r: PrConflictReport): Map<string, PrConflictFile> => {
    if (r.status !== 'conflicts') throw new Error(`expected conflicts, got ${JSON.stringify(r)}`)
    return new Map(r.files.map((f) => [f.path, f]))
  }

  it('never fetches on a reload after a write', async () => {
    expect(await readConflictsFrom(mine, 'origin', head, 'main', 'none')).toEqual({ status: 'unavailable', reason: 'noCommits' })
  })

  it('brings both commits here and names every file in conflict, touching nothing', async () => {
    const before = { status: gitIn(mine)('status', '--porcelain'), head: gitIn(mine)('rev-parse', 'HEAD'), refs: gitIn(mine)('for-each-ref') }
    const report = await readConflictsFrom(mine, 'origin', head, 'main', 'once')
    expect(report).toMatchObject({ status: 'conflicts', headSha: head, targetSha: target })
    expect([...conflictsOf(report).keys()].sort()).toEqual(
      ['logo.bin', 'src/ação.ts', 'src/dropped.ts', 'src/gone.ts', 'src/new name.ts', 'src/twice.ts'].sort()
    )
    expect({ status: gitIn(mine)('status', '--porcelain'), head: gitIn(mine)('rev-parse', 'HEAD'), refs: gitIn(mine)('for-each-ref') }).toEqual(before)
  })

  it('gives both sides of each place, and its line in the pull request', async () => {
    const files = conflictsOf(await readConflictsFrom(mine, 'origin', head, 'main', 'once'))
    expect(files.get('src/twice.ts')).toMatchObject({
      blockCount: 2,
      blocks: [
        { source: ['pr five'], target: ['main five'], sourceLine: 5 },
        { source: ['pr thirty'], target: ['main thirty'], sourceLine: 30 }
      ]
    })
    expect(files.get('src/ação.ts')!.blocks).toMatchObject([{ source: ['pr três'], target: ['main três'], sourceLine: 3 }])
    // Renamed here, edited there: the conflict is under the new name.
    expect(files.get('src/new name.ts')!.blocks).toMatchObject([{ source: ['pr fifteen'], target: ['main fifteen'] }])
  })

  it('says which side deleted the file, and does not read a binary one', async () => {
    const files = conflictsOf(await readConflictsFrom(mine, 'origin', head, 'main', 'once'))
    const why = (path: string): string => getConflictReason(files.get(path)!).key
    expect(why('src/gone.ts')).toBe('prConflicts.why.deletedInTarget')
    expect(why('src/dropped.ts')).toBe('prConflicts.why.deletedInSource')
    expect(why('logo.bin')).toBe('prConflicts.why.binary')
    expect(files.get('logo.bin')).toMatchObject({ blocks: [], blockCount: null })
    expect(getConflictReason(files.get('src/twice.ts')!)).toEqual({ key: 'prConflicts.why.lines', vars: { n: '2' } })
    expect(why('src/ação.ts')).toBe('prConflicts.why.linesOne')
  })

  it('reads the same places whatever conflict style the user has', async () => {
    gitIn(mine)('config', 'merge.conflictStyle', 'diff3')
    try {
      const files = conflictsOf(await readConflictsFrom(mine, 'origin', head, 'main', 'once'))
      expect(files.get('src/twice.ts')!.blocks[0]).toMatchObject({ source: ['pr five'], target: ['main five'] })
    } finally {
      gitIn(mine)('config', '--unset', 'merge.conflictStyle')
    }
  })

  it('says it merges clean, and what stopped it when there is no answer', async () => {
    expect(await readConflictsFrom(mine, 'origin', cleanHead, 'main', 'once')).toEqual({ status: 'clean', headSha: cleanHead, targetSha: target })
    expect(await readConflictsFrom(mine, 'origin', null, 'main', 'once')).toEqual({ status: 'unavailable', reason: 'noHead' })
    expect(await readPrConflicts(mine, 'https://host.example/other/app', head, 'main', 'once')).toEqual({ status: 'unavailable', reason: 'noRemote' })
    expect(await readConflictsFrom(mine, 'origin', head, 'no-such-branch', 'once')).toEqual({ status: 'unavailable', reason: 'noTarget' })
    expect(await readConflictsFrom(mine, 'origin', 'a'.repeat(40), 'main', 'once')).toEqual({ status: 'unavailable', reason: 'noCommits' })
  })

  it('asks the remote for the target’s tip, not what was last fetched, and for that branch only', async () => {
    expect(gitIn(mine)('rev-parse', 'origin/main')).not.toBe(target)
    expect(await readRemoteBranchTipQuietly(mine, 'origin', 'main')).toBe(target)
    // ls-remote patterns: neither a glob nor a suffix is the branch asked for.
    expect(await readRemoteBranchTipQuietly(mine, 'origin', 'mai*')).toBeNull()
    expect(await readRemoteBranchTipQuietly(mine, 'origin', '')).toBeNull()
    await expect(readRemoteBranchTipQuietly(mine, '--upload-pack=x', 'main')).rejects.toThrow()
  })

  it('is a read, by full ids only', async () => {
    expect(gitMethodIsRead('getMergeConflicts')).toBe(true)
    await expect(gitService.getMergeConflicts(mine, 'feature', 'main')).rejects.toThrow()
  })
})

describe('conflict blocks', () => {
  const T = 'a'.repeat(40)
  const S = 'b'.repeat(40)
  it('reads only git’s own markers, CRLF and renamed labels included', () => {
    const text = ['<<<<<<< HEAD', 'an example in the docs', '=======', 'x', '>>>>>>> feature',
      `<<<<<<< ${T}:old.md\r`, 'theirs\r', '=======\r', '>>>>>>> ' + S + ':new.md\r', 'end'].join('\n')
    expect(parseMergedConflictBlocks(text, T, S)).toEqual([{ target: ['theirs'], source: [] }])
  })
  it('drops a block that never closes', () => {
    expect(parseMergedConflictBlocks(`<<<<<<< ${T}\na\n=======\nb\n`, T, S)).toEqual([])
  })
  it('places a run only where it is certain', () => {
    expect(findUniqueRun(['a', 'b', 'a'], ['b'])).toBe(2)
    expect(findUniqueRun(['a', 'b', 'a'], ['a'])).toBeNull()
    expect(findUniqueRun(['a'], [])).toBeNull()
    expect(findUniqueRun(['a'], ['a', 'b'])).toBeNull()
  })
  it('cuts a long side and says how much', () => {
    const long = Array.from({ length: CONFLICT_LINES_PER_SIDE + 7 }, (_, i) => `l${i}`)
    expect(buildConflictBlock({ target: long, source: ['x'] }, ['x'])).toMatchObject({ targetMore: 7, sourceMore: 0, sourceLine: 1 })
    expect(CONFLICT_BLOCKS_PER_FILE).toBeGreaterThan(0)
  })
})

describe('matching conflicts to the listed files', () => {
  const conflict = (path: string, over: Partial<PrConflictFile> = {}): PrConflictFile => ({
    path, kinds: ['contents'], inSource: true, inTarget: true, blocks: [], blockCount: null, ...over
  })
  const row = (filename: string, previousFilename?: string): PrFile =>
    ({ filename, status: 'modified', additions: 1, deletions: 1, ...(previousFilename ? { previousFilename } : {}) }) as PrFile
  const report = (files: PrConflictFile[]): PrConflictReport => ({ status: 'conflicts', headSha: 'h', targetSha: 't', files })

  it('finds a renamed file by its old name, and keeps the rest apart', () => {
    const m = matchPrConflicts([row('a.ts'), row('new.ts', 'old.ts')], report([conflict('a.ts'), conflict('old.ts'), conflict('elsewhere.ts')]))
    expect([...m.byFile.keys()]).toEqual(['a.ts', 'new.ts'])
    expect(m.outside.map((c) => c.path)).toEqual(['elsewhere.ts'])
  })
  it('a file’s own name wins over another’s old one', () => {
    const m = matchPrConflicts([row('a.ts'), row('b.ts', 'a.ts')], report([conflict('a.ts')]))
    expect([...m.byFile.keys()]).toEqual(['a.ts'])
  })
  it('has nothing to mark without conflicts', () => {
    expect(matchPrConflicts([row('a.ts')], null).byFile.size).toBe(0)
    expect(matchPrConflicts([row('a.ts')], { status: 'clean', headSha: 'h', targetSha: 't' }).byFile.size).toBe(0)
  })
  it('filters the list to them', () => {
    const files = [row('a.ts'), row('b.ts')]
    const { byFile } = matchPrConflicts(files, report([conflict('b.ts')]))
    expect(filterPrFiles(files, 'conflicts', new Set(), new Map(), byFile).map((f) => f.filename)).toEqual(['b.ts'])
  })
  it('falls back to git’s own word', () => {
    expect(getConflictReason(conflict('x', { kinds: ['file/directory'] }))).toEqual({ key: 'prConflicts.why.other', vars: { kind: 'file/directory' } })
    expect(getConflictReason(conflict('x', { kinds: ['rename/rename'] })).key).toBe('prConflicts.why.renamed')
    expect(getConflictReason(conflict('x', { kinds: [] })).key).toBe('prConflicts.why.contents')
  })
})
