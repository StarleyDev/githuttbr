import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { gitService } from '../src/main/git'
import { collectAttachmentEvidence } from '../src/main/repoChat'
import { scanTodos } from '../src/main/todoScan'
import { hideSecretFiles, splitDiff } from '../src/shared/splitDiff'
import { parsePatchFiles } from '../src/renderer/src/lib/splitPatch'
import { countDaysPastRetention, getDaysInRetention } from '../src/shared/analyticsDays'

// Git writes a name with an accent in code ("relat\303\263rio.md") unless told not to.
const REPORT = 'relatório.md'
const SECRET = 'senhas ção.log'
let repo = ''
const git = (...args: string[]): string => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' })

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), 'githuttbr-accent-'))
  execFileSync('git', ['init', '-q', repo])
  git('config', 'user.email', 'ana@example.com')
  git('config', 'user.name', 'Ana')
  git('config', 'core.autocrlf', 'false')
  writeFileSync(join(repo, REPORT), 'x'.repeat(2048))
  writeFileSync(join(repo, SECRET), 'segredo')
  git('add', '.')
  git('commit', '-qm', 'add files')
  // Tracked first, ignored later: the AI must still not read it.
  writeFileSync(join(repo, '.gitignore'), '*.log\n')
})
afterAll(() => rmSync(repo, { recursive: true, force: true }))

describe('files with an accent in the name', () => {
  it('keeps an ignored one from the AI', async () => {
    expect(await gitService.ignoredTrackedFiles(repo, [REPORT, SECRET])).toEqual([SECRET])
    expect(await gitService.ignoredTrackedFiles(repo, [REPORT])).toEqual([])
  })

  it('does not call one that is still there deleted', async () => {
    const entry = (await gitService.historyPaths(repo)).find((e) => e.path === REPORT)
    expect(entry?.deleted).toBe(false)
  })

  it('sees that one already goes through LFS', async () => {
    expect((await gitService.lfsLargeFiles(repo, 1024)).map((f) => f.path)).toEqual([REPORT])
    writeFileSync(join(repo, '.gitattributes'), '*.md filter=lfs\n')
    expect(await gitService.lfsLargeFiles(repo, 1024)).toEqual([])
  })

  it('reads the commit a submodule is pinned to', async () => {
    const sha = git('rev-parse', 'HEAD').trim()
    writeFileSync(join(repo, '.gitmodules'), '[submodule "m"]\n\tpath = módulo\n\turl = https://example.com/m.git\n')
    git('update-index', '--add', '--cacheinfo', `160000,${sha},módulo`)
    git('commit', '-qm', 'pin the submodule')
    const [sub] = await gitService.submodules(repo)
    expect(sub.path).toBe('módulo')
    expect(sub).toMatchObject({ recordedSha: sha })
  })
})

describe('what the chat reads of a commit', () => {
  const read = async (ref: string): Promise<{ paths: string[]; text: string }> => {
    const hash = git('rev-parse', ref).trim()
    const { evidence } = await collectAttachmentEvidence(
      repo, [{ kind: 'commit', hash }], new Set(), { staged: [], unstaged: [], conflicted: [] } as never, []
    )
    return { paths: evidence.map((e) => e.path), text: evidence.map((e) => e.text).join('\n') }
  }

  it('leaves out ignored and secret files, added, deleted or renamed', async () => {
    mkdirSync(join(repo, 'ção'))
    writeFileSync(join(repo, 'ção', '.env'), 'TOKEN=hush\n')
    writeFileSync(join(repo, 'a.txt'), 'plain\n')
    writeFileSync(join(repo, 'anotações.log'), 'hush\n')
    writeFileSync(join(repo, 'olá.txt'), '++ not a header\n')
    git('add', '-f', 'ção/.env', 'a.txt', 'anotações.log', 'olá.txt')
    git('commit', '-qm', 'add them')
    let seen = await read('HEAD')
    expect(seen.paths.sort()).toEqual(['a.txt', 'olá.txt'])
    expect(seen.text).not.toContain('hush')

    git('mv', 'ção/.env', 'settings.txt')
    writeFileSync(join(repo, 'settings.txt'), 'TOKEN=hush\nMORE=1\n')
    git('add', 'settings.txt')
    git('commit', '-qm', 'rename it')
    seen = await read('HEAD')
    expect(seen.text).not.toContain('hush')

    git('rm', '-q', '-f', 'anotações.log', 'a.txt')
    git('commit', '-qm', 'delete them')
    seen = await read('HEAD')
    expect(seen.paths).toEqual(['a.txt'])
    expect(seen.text).not.toContain('hush')
  })

  it('refuses a pinned file that is ignored, whatever the list it was given', async () => {
    const skipped: { reason: string }[] = []
    const { evidence } = await collectAttachmentEvidence(
      repo, [{ kind: 'file', path: SECRET }], new Set(), { staged: [], unstaged: [], conflicted: [] } as never, skipped as never
    )
    expect(evidence).toEqual([])
    expect(skipped).toHaveLength(1)
  })
})

describe('searches and diffs', () => {
  it('finds text in a file with an accent, also with Windows line ends', async () => {
    writeFileSync(join(repo, 'código.ts'), '// TODO: rever\r\nconst agulha = 1\r\n')
    git('add', 'código.ts')
    git('commit', '-qm', 'code')
    const hit = { file: 'código.ts', line: 2, text: 'const agulha = 1' }
    expect(await gitService.grepWorkingTree(repo, 'agulha')).toEqual([hit])
    expect(await gitService.searchCommitMatches(repo, 'HEAD', 'agulha')).toEqual([hit])
    expect((await scanTodos(repo)).todos.map((t) => t.file)).toEqual(['código.ts'])
    expect(parsePatchFiles(git('show', '--format=', 'HEAD'))[0].path).toBe('código.ts')
  })

  it('keeps a name that begins with a space in the list to purge', async () => {
    writeFileSync(join(repo, ' lead.txt'), 'x')
    git('add', '.')
    git('commit', '-qm', 'space')
    expect((await gitService.historyPaths(repo)).find((e) => e.path === ' lead.txt')?.deleted).toBe(false)
  })

  it('names a secret file in a prompt without its content', () => {
    const env = 'diff --git "a/\\303\\247/.env" "b/\\303\\247/.env"\n--- "a/\\303\\247/.env"\n+++ "b/\\303\\247/.env"\n@@ -1 +1 @@\n-A=old\n+A=hush\rdiff --git a/x b/x\n'
    const open = 'diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-1\n+2\n'
    const shown = hideSecretFiles(env + open)
    expect(shown).not.toMatch(/hush|A=/)
    expect(shown).toContain('may hold secrets')
    expect(shown.endsWith(open)).toBe(true)
    expect(splitDiff(env + open).map((f) => f.path)).toEqual(['ç/.env', 'a.ts'])
    expect(hideSecretFiles('')).toBe('')
    // Not a diff git wrote for reading: nothing says whose lines these are.
    expect(hideSecretFiles('.env --- Text\nA=hush\n')).toBe('')
  })

  it('reads diffs and searches the same whatever the git config says', async () => {
    writeFileSync(join(repo, 'cor.txt'), 'agulha azul\n')
    git('add', 'cor.txt')
    for (const [key, value] of [['color.ui', 'always'], ['diff.external', 'echo'], ['grep.column', 'true']]) git('config', key, value)
    try {
      expect(splitDiff(await gitService.stagedDiff(repo)).map((f) => f.path)).toEqual(['cor.txt'])
      expect(await gitService.grepWorkingTree(repo, 'azul')).toEqual([{ file: 'cor.txt', line: 1, text: 'agulha azul' }])
    } finally {
      for (const key of ['color.ui', 'diff.external', 'grep.column']) git('config', '--unset', key)
    }
  })

  it('knows the old name of a renamed file', () => {
    const diff = 'diff --git a/.env b/cfg.txt\nsimilarity index 60%\nrename from .env\nrename to cfg.txt\n--- a/.env\n+++ b/cfg.txt\n@@ -1 +1 @@\n-A=hush\n+A=1\n'
    expect(parsePatchFiles(diff)[0]).toMatchObject({ path: 'cfg.txt', oldPath: '.env' })
  })

  it('answers for every file when one is behind a link or named like a pattern', async () => {
    symlinkSync(tmpdir(), join(repo, 'atalho'), 'junction')
    // Tracked under a folder that is a plain file now.
    expect(await gitService.ignoredTrackedFiles(repo, [`${REPORT}/d/f.txt`, `${REPORT}/d/f.log`])).toEqual([`${REPORT}/d/f.log`])
    const asked = ['atalho/x/y.txt', ':!nota.log', ':!nota.txt', SECRET, REPORT]
    expect((await gitService.ignoredTrackedFiles(repo, asked)).sort()).toEqual(['atalho/x/y.txt', ':!nota.log', SECRET].sort())
  })
})

describe('the history period of the analytics', () => {
  const now = new Date(2026, 11, 28, 12).getTime()
  const days = ['2026-09-01', '2026-11-28', '2026-12-28'].map((date) => ({ date, events: {}, ai: {} })) as never

  it('counts the days a shorter one would erase', () => {
    expect(countDaysPastRetention(days, 30, now)).toBe(1)
    expect(countDaysPastRetention(days, 7, now)).toBe(2)
    expect(countDaysPastRetention(days, 0, now)).toBe(0)
    expect(getDaysInRetention(days, 30, now).map((d) => d.date)).toEqual(['2026-11-28', '2026-12-28'])
  })
})
