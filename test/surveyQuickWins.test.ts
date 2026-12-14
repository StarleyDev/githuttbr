import { describe, it, expect, afterAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitService } from '../src/main/git'

// A throwaway stack (main ← c1 ← c2 [mid] ← c3), built here rather than in the
// playground: the rebase rewrites it, so no other test may share it.
const dirs: string[] = []
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

const git = (dir: string, ...args: string[]): string =>
  execFileSync('git', ['-C', dir, '-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' }).trim()

function stack(): string {
  const dir = mkdtempSync(join(tmpdir(), 'githuttbr-stack-'))
  dirs.push(dir)
  git(dir, 'init', '-q', '-b', 'main')
  // In the repo's own config, not only in `-c` on this helper's calls: the
  // rebase under test commits through gitService (a reword amends), and the
  // suite's hermetic git refuses to guess an identity (user.useConfigOnly).
  git(dir, 'config', 'user.name', 'T')
  git(dir, 'config', 'user.email', 't@example.com')
  for (const n of ['0', '1', '2', '3']) {
    writeFileSync(join(dir, `f${n}`), n)
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', `c${n}`)
  }
  git(dir, 'branch', 'mid', 'HEAD~1')
  return dir
}

describe('interactive rebase with --update-refs', () => {
  it('lists the other branches each step carries', async () => {
    const dir = stack()
    const steps = await gitService.interactiveRebaseSteps(dir, 'HEAD~3')
    expect(steps.map((s) => s.branches)).toEqual([[], ['mid'], []])
  })

  it('moves a stacked branch onto its rewritten commit', async () => {
    const dir = stack()
    const steps = await gitService.interactiveRebaseSteps(dir, 'HEAD~3')
    // Reword c1, so every commit above it is rewritten.
    const plan = steps.map((s, i) => ({ action: i === 0 ? ('reword' as const) : ('pick' as const), hash: s.hash, subject: s.subject, ...(i === 0 ? { newMessage: 'c1 reworded' } : {}) }))
    await gitService.runInteractiveRebase(dir, 'HEAD~3', plan, ['mid'])
    expect(git(dir, 'log', '-1', '--format=%s', 'mid')).toBe('c2')
    expect(git(dir, 'merge-base', '--is-ancestor', 'mid', 'main') === '').toBe(true)
    expect(git(dir, 'log', '--format=%s', 'mid')).toContain('c1 reworded')
  })

  it('leaves the branch behind when not asked to carry it', async () => {
    const dir = stack()
    const before = git(dir, 'rev-parse', 'mid')
    const steps = await gitService.interactiveRebaseSteps(dir, 'HEAD~3')
    const plan = steps.map((s, i) => ({ action: i === 0 ? ('reword' as const) : ('pick' as const), hash: s.hash, subject: s.subject, ...(i === 0 ? { newMessage: 'x' } : {}) }))
    await gitService.runInteractiveRebase(dir, 'HEAD~3', plan)
    expect(git(dir, 'rev-parse', 'mid')).toBe(before)
  })
})

describe('LFS locks', () => {
  it('refuses a path that would read as an option', async () => {
    const dir = stack()
    await expect(gitService.lfsLock(dir, '--force')).rejects.toThrow()
    await expect(gitService.lfsUnlock(dir, '-x')).rejects.toThrow()
  })
})

describe('workflow_dispatch inputs', () => {
  it('reads each typed input, with its default as text', async () => {
    const { parseDispatchInputs } = await import('../src/main/ciDispatchInputs')
    const yaml = [
      'name: deploy',
      'on:',
      '  workflow_dispatch:',
      '    inputs:',
      '      env:',
      '        description: Where to',
      '        type: choice',
      '        required: true',
      '        options: [staging, prod]',
      '      dry:',
      '        type: boolean',
      '        default: true',
      '      note: {}',
      'jobs: {}'
    ].join('\n')
    expect(parseDispatchInputs(yaml)).toEqual([
      { name: 'env', type: 'choice', required: true, description: 'Where to', options: ['staging', 'prod'] },
      { name: 'dry', type: 'boolean', required: false, default: 'true' },
      { name: 'note', type: 'string', required: false }
    ])
  })

  it('asks for nothing when there is no manual trigger, or the file does not parse', async () => {
    const { parseDispatchInputs } = await import('../src/main/ciDispatchInputs')
    expect(parseDispatchInputs('on: [push]\n')).toEqual([])
    expect(parseDispatchInputs('on:\n  workflow_dispatch:\n')).toEqual([])
    expect(parseDispatchInputs(': : :\n  - [')).toEqual([])
  })

  it('reads only workflow files, from the ref asked for', async () => {
    const dir = stack()
    expect(await gitService.workflowDispatchInputs(dir, 'HEAD', 'f0')).toEqual([])
    await expect(gitService.workflowDispatchInputs(dir, '--output=x', '.github/workflows/a.yml')).rejects.toThrow()
  })
})

describe('time machine file history across a rename', () => {
  it('lists the commits from before the rename, each with the name the file had', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'githuttbr-rename-'))
    dirs.push(dir)
    git(dir, 'init', '-q', '-b', 'main')
    writeFileSync(join(dir, 'old.txt'), 'one\ntwo\nthree\nfour\nfive\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', 'add old')
    git(dir, 'mv', 'old.txt', 'new.txt')
    git(dir, 'commit', '-qm', 'rename')
    writeFileSync(join(dir, 'new.txt'), 'one\ntwo\nthree\nfour\nfive\nsix\n')
    git(dir, 'commit', '-qam', 'edit new')
    const first = git(dir, 'rev-list', '--max-parents=0', 'HEAD')
    const s = await gitService.timelineSources(dir, 300, 'new.txt')
    const subjects = s.entries.filter((e) => e.kind === 'commit').map((e) => e.subject)
    expect(subjects).toEqual(['edit new', 'rename', 'add old'])
    expect(s.paths?.[first]).toBe('old.txt')
    expect(s.stats[first]).toBeTruthy()
  })
})

describe('--update-refs and worktrees', () => {
  it('never offers a branch checked out in another worktree', async () => {
    const dir = stack()
    const wt = mkdtempSync(join(tmpdir(), 'githuttbr-wt-'))
    dirs.push(wt)
    rmSync(wt, { recursive: true, force: true })
    git(dir, 'worktree', 'add', '-q', wt, 'mid')
    const steps = await gitService.interactiveRebaseSteps(dir, 'HEAD~3')
    expect(steps.flatMap((s) => s.branches)).toEqual([])
  })
})

describe('service search from the toolbar', () => {
  it('finds a service by the start of its words, title matches first', async () => {
    const { getServiceMatches } = await import('../src/renderer/src/lib/serviceSearch')
    const list = [
      { title: 'Abrir execuções de CI', keywords: 'ci runs actions workflow pipeline' },
      { title: 'Rodar CI local', keywords: 'act local ci workflow' },
      { title: 'Fixup das alterações', keywords: 'fixup commit' },
      { title: 'Limpar branches', keywords: 'cleanup merged gone' }
    ]
    expect(getServiceMatches('ci run', list).map((s) => s.title)).toEqual(['Abrir execuções de CI'])
    expect(getServiceMatches('execucoes', list).map((s) => s.title)).toEqual(['Abrir execuções de CI'])
    expect(getServiceMatches('ci', list).map((s) => s.title)).toEqual(['Rodar CI local', 'Abrir execuções de CI'])
    expect(getServiceMatches('x', list)).toEqual([])
    expect(getServiceMatches('zzz', list)).toEqual([])
  })
})

describe('external diff between two commits', () => {
  it('refuses a revision that would read as an option', async () => {
    const { openDiffToolRange } = await import('../src/main/difftool')
    expect(await openDiffToolRange('/nowhere', '--output=/tmp/x', 'HEAD')).toBe('Not a revision.')
    expect(await openDiffToolRange('/nowhere', 'HEAD', 'a b')).toBe('Not a revision.')
  })
})

describe('remove a piece of text from the whole history', () => {
  it('masks the text in every version and keeps a backup to restore', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'githuttbr-purgetext-'))
    dirs.push(dir)
    git(dir, 'init', '-q', '-b', 'main')
    writeFileSync(join(dir, '.env'), 'API_KEY=sk-live-0123456789\nDEBUG=1\n')
    writeFileSync(join(dir, 'readme.md'), 'hello\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', 'add env')
    writeFileSync(join(dir, '.env'), 'API_KEY=sk-live-0123456789\nDEBUG=0\n')
    git(dir, 'commit', '-qam', 'tweak env')
    git(dir, 'tag', 'v1')

    const preview = await gitService.historyPurgeTextPreview(dir, 'sk-live-0123456789')
    expect(preview.commits).toBe(2)
    expect(preview.blocked).toBe('')

    const result = await gitService.historyPurgeText(dir, 'sk-live-0123456789')
    expect(result.rewritten).toBe(2)
    for (const rev of ['main', 'main~1', 'v1']) {
      expect(git(dir, 'show', `${rev}:.env`)).toContain('API_KEY=***REMOVED***')
    }
    expect(git(dir, 'log', '--branches', '--tags', '-p')).not.toContain('sk-live-0123456789')
    expect(git(dir, 'show', 'main:readme.md')).toBe('hello')
    expect(await gitService.historyPurgeBackups(dir)).toHaveLength(1)
  })

  it('asks for at least four characters', async () => {
    const dir = stack()
    expect((await gitService.historyPurgeTextPreview(dir, 'abc')).blocked).not.toBe('')
  })
})

describe('conflict radar across a rename', () => {
  it('shows a file renamed on one side and edited on the other as one row', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'githuttbr-radar-rename-'))
    dirs.push(dir)
    git(dir, 'init', '-q', '-b', 'main')
    const body = Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n') + '\n'
    writeFileSync(join(dir, 'old.ts'), body)
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', 'base')
    git(dir, 'checkout', '-q', '-b', 'feature')
    git(dir, 'mv', 'old.ts', 'new.ts')
    writeFileSync(join(dir, 'new.ts'), body.replace('line 3', 'line three'))
    git(dir, 'commit', '-qam', 'rename and edit')
    git(dir, 'checkout', '-q', 'main')
    writeFileSync(join(dir, 'old.ts'), body.replace('line 3', 'line 3!'))
    git(dir, 'commit', '-qam', 'edit old')
    const r = await gitService.scanConflictPair(dir, 'feature', 'main')
    expect(r.files.map((f) => f.path)).toEqual(['new.ts'])
    expect(r.files[0].source?.renamedFrom).toBe('old.ts')
    expect(r.files[0].target).not.toBeNull()
    expect(r.files[0].conflicts.length).toBeGreaterThan(0)
  })
})

describe('where a renamed file went', () => {
  it('follows a chain of renames, committed and staged', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'githuttbr-renamed-'))
    dirs.push(dir)
    git(dir, 'init', '-q', '-b', 'main')
    writeFileSync(join(dir, 'a.txt'), 'some content that stays the same\nacross every rename here\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', 'add a')
    git(dir, 'mv', 'a.txt', 'b.txt')
    git(dir, 'commit', '-qm', 'a to b')
    git(dir, 'mv', 'b.txt', 'c.txt')
    expect(await gitService.renamedPathOf(dir, 'a.txt')).toBe('c.txt')
    expect(await gitService.renamedPathOf(dir, 'c.txt')).toBeNull()
    expect(await gitService.renamedPathOf(dir, 'never.txt')).toBeNull()
  })
})

describe('history search by contents', () => {
  it('finds the commits that added or removed a piece of code', async () => {
    const dir = stack()
    writeFileSync(join(dir, 'f1'), 'function addItem() {}\n')
    git(dir, 'commit', '-qam', 'add addItem')
    const hits = await gitService.commitsWithContent(dir, 'addItem')
    expect(hits).toHaveLength(1)
    expect(git(dir, 'log', '-1', '--format=%s', hits[0])).toBe('add addItem')
    expect(await gitService.commitsWithContent(dir, '--output=/tmp/x')).toEqual([])
  })
})

describe('split a commit', () => {
  it('moves the picked hunks into a new commit before it, the rest stays, later commits keep their trees', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'githuttbr-split-'))
    dirs.push(dir)
    git(dir, 'init', '-q', '-b', 'main')
    git(dir, 'config', 'user.name', 'T')
    git(dir, 'config', 'user.email', 't@example.com')
    const lines = Array.from({ length: 30 }, (_, i) => `line ${i}`)
    writeFileSync(join(dir, 'a.txt'), lines.join('\n') + '\n')
    writeFileSync(join(dir, 'b.txt'), 'b\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', 'base')
    const edited = [...lines]
    edited[2] = 'line two (fix)'
    edited[25] = 'line 25 (feature)'
    writeFileSync(join(dir, 'a.txt'), edited.join('\n') + '\n')
    writeFileSync(join(dir, 'b.txt'), 'b changed\n')
    git(dir, 'commit', '-qam', 'mixed change')
    writeFileSync(join(dir, 'c.txt'), 'later\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', 'later commit')
    const target = git(dir, 'rev-parse', 'HEAD~1')
    const headTree = git(dir, 'rev-parse', 'HEAD^{tree}')

    const { parsePatchFiles, buildPartialPatch } = await import('../src/renderer/src/lib/splitPatch')
    const files = parsePatchFiles(await gitService.commitDiff(dir, target))
    expect(files.map((f) => [f.path, f.hunks.length])).toEqual([['a.txt', 2], ['b.txt', 1]])
    // Only the first hunk of a.txt goes into the new commit.
    const patch = buildPartialPatch(files, new Set([files[0].hunks[0].id]))
    const res = await gitService.splitCommit(dir, target, patch, 'fix: line two')

    expect(git(dir, 'log', '--format=%s', '-4').split('\n')).toEqual(['later commit', 'mixed change', 'fix: line two', 'base'])
    expect(git(dir, 'rev-parse', 'HEAD^{tree}')).toBe(headTree)
    expect(git(dir, 'show', 'HEAD~2:a.txt')).toContain('line two (fix)')
    expect(git(dir, 'show', 'HEAD~2:a.txt')).not.toContain('(feature)')
    expect(git(dir, 'show', 'HEAD~2:b.txt')).toBe('b')
    expect(res.oldHead).not.toBe(res.newTip)
    // The part that kept the message: where a selection on the original moves.
    expect(res.edited).toBe(git(dir, 'rev-parse', 'HEAD~1'))
    expect(git(dir, 'status', '--porcelain')).toBe('')
  })

  it('refuses taking nothing or everything', async () => {
    const dir = stack()
    git(dir, 'config', 'user.name', 'T')
    git(dir, 'config', 'user.email', 't@example.com')
    const files = (await import('../src/renderer/src/lib/splitPatch')).parsePatchFiles(await gitService.commitDiff(dir, 'HEAD~1'))
    const { buildPartialPatch } = await import('../src/renderer/src/lib/splitPatch')
    const all = buildPartialPatch(files, new Set(files.flatMap((f) => f.hunks.map((h) => h.id))))
    await expect(gitService.splitCommit(dir, 'HEAD~1', all, 'all')).rejects.toThrow(/Leave at least one/)
  })
})

describe('compose uncommitted work into several commits', () => {
  it('commits each group of hunks and new files in order, leaving the tree as it was', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'githuttbr-compose-'))
    dirs.push(dir)
    git(dir, 'init', '-q', '-b', 'main')
    git(dir, 'config', 'user.name', 'T')
    git(dir, 'config', 'user.email', 't@example.com')
    const lines = Array.from({ length: 30 }, (_, i) => `line ${i}`)
    writeFileSync(join(dir, 'a.txt'), lines.join('\n') + '\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-qm', 'base')
    const edited = [...lines]
    edited[1] = 'line one (fix)'
    edited[27] = 'line 27 (feature)'
    writeFileSync(join(dir, 'a.txt'), edited.join('\n') + '\n')
    writeFileSync(join(dir, 'new.txt'), 'brand new\n')
    git(dir, 'add', 'a.txt')

    const { parsePatchFiles, buildPartialPatch } = await import('../src/renderer/src/lib/splitPatch')
    const files = parsePatchFiles(await gitService.workingDiffVsHead(dir))
    const [h0, h1] = files[0].hunks
    const res = await gitService.composeCommitsApply(dir, [
      { message: 'fix: line one', patch: buildPartialPatch(files, new Set([h0.id])), newFiles: [] },
      { message: 'feat: line 27 and a new file', patch: buildPartialPatch(files, new Set([h1.id])), newFiles: ['new.txt'] }
    ])
    expect(res.created).toBe(2)
    expect(git(dir, 'log', '--format=%s', '-3').split('\n')).toEqual(['feat: line 27 and a new file', 'fix: line one', 'base'])
    expect(git(dir, 'show', 'HEAD~1:a.txt')).toContain('line one (fix)')
    expect(git(dir, 'show', 'HEAD~1:a.txt')).not.toContain('(feature)')
    expect(git(dir, 'status', '--porcelain')).toBe('')
  })
})

describe('compose commits: the model answer is checked', () => {
  it('requires every unit placed exactly once and nothing invented', async () => {
    const { validateComposeCommits } = await import('../src/main/aiSchemas')
    const known = new Set(['0:0', '0:1', 'new:x'])
    expect(validateComposeCommits({ commits: [{ message: 'a', units: ['0:0', '0:1', 'new:x'] }] }, known)).toEqual([])
    expect(validateComposeCommits({ commits: [{ message: 'a', units: ['0:0'] }] }, known).join(' ')).toMatch(/no commit/)
    expect(validateComposeCommits({ commits: [{ message: 'a', units: ['0:0', '0:0', '0:1', 'new:x'] }] }, known).join(' ')).toMatch(/more than one/)
    expect(validateComposeCommits({ commits: [{ message: 'a', units: ['9:9', '0:0', '0:1', 'new:x'] }] }, known).join(' ')).toMatch(/not one of/)
  })
})

describe('git flow overview', () => {
  it('lists the open flow branches with their distance from their base', async () => {
    const { cloneFixture } = await import('./fixtures')
    const dir = cloneFixture('gitflow')
    const o = await gitService.gitflowOverview(dir)
    const names = o.branches.map((b) => b.name).sort()
    expect(names).toEqual(expect.arrayContaining(['feature/search', 'release/1.1.0']))
    const release = o.branches.find((b) => b.name === 'release/1.1.0')
    expect(release?.kind).toBe('release')
    expect(release?.base).toBe('develop')
    expect(release?.ahead).toBeGreaterThan(0)
  })
})

afterAll(async () => (await import('./fixtures')).cleanupFixtures())
