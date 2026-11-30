import { afterAll, describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { gitService, parseNameStatusZ } from '../src/main/git'

// A commit whose files have accents in their names: git escapes those paths
// unless asked for -z, and the escaped path then matched no file, so the
// diff came back empty — "No changes to display".
const dir = mkdtempSync(join(tmpdir(), 'githuttbr-quoted-'))
const git = (...args: string[]): string =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], {
    cwd: dir,
    encoding: 'utf8'
  })

git('init', '-q')
writeFileSync(join(dir, 'relatório.txt'), 'um\n')
writeFileSync(join(dir, 'plain.txt'), 'a\n')
writeFileSync(join(dir, 'antigo nome.md'), 'texto longo o bastante para o git ver um renome\n'.repeat(5))
git('add', '.')
git('commit', '-qm', 'one')
writeFileSync(join(dir, 'relatório.txt'), 'um\ndois\n')
writeFileSync(join(dir, 'plain.txt'), 'a\nb\n')
git('mv', 'antigo nome.md', 'novo-nome é.md')
git('commit', '-qam', 'two')
const head = git('rev-parse', 'HEAD').trim()

afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('a commit whose file names have accents', () => {
  it('lists the paths as they are, not escaped', async () => {
    const files = await gitService.commitFiles(dir, head)
    expect(files.map((f) => f.path).sort()).toEqual(['novo-nome é.md', 'plain.txt', 'relatório.txt'])
    expect(files.find((f) => f.path === 'novo-nome é.md')?.status).toBe('R')
  })

  it('shows the change of an accented file, not an empty diff', async () => {
    const diff = await gitService.commitFileDiff(dir, head, 'relatório.txt')
    expect(diff).toContain('+dois')
  })

  it('lists a stash with accented files as they are', async () => {
    writeFileSync(join(dir, 'relatório.txt'), 'um\ndois\ntrês\n')
    chmodSync(join(dir, 'plain.txt'), 0o644)
    git('stash', 'push', '-q')
    const sha = git('rev-parse', 'stash@{0}').trim()
    const files = await gitService.stashFiles(dir, sha)
    expect(files.map((f) => f.path)).toContain('relatório.txt')
  })
})

describe('reading --name-status -z', () => {
  it('takes the new path of a rename and the one path of the rest', () => {
    expect(parseNameStatusZ('M\0a b.txt\0R087\0old.md\0new é.md\0')).toEqual([
      { code: 'M', path: 'a b.txt' },
      { code: 'R087', path: 'new é.md', oldPath: 'old.md' }
    ])
  })
})

describe('other readers of paths with accents', () => {
  it('insights count the accented file under its real name', async () => {
    const insights = await gitService.repoInsights(dir)
    expect(JSON.stringify(insights)).toContain('relatório.txt')
    expect(JSON.stringify(insights)).not.toContain('\\\\303')
  })
})
