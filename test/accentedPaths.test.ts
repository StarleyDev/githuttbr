import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { gitService } from '../src/main/git'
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
