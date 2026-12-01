import { describe, it, expect, afterAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitService } from '../src/main/git'

// A push refused for its author ("Author '…' is not a member of team"): only
// the commits no remote has are re-authored, the pushed ones keep theirs.
const dirs: string[] = []
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim()
}

function setup(): { repo: string } {
  const root = mkdtempSync(join(tmpdir(), 'githuttbr-authors-'))
  dirs.push(root)
  const remote = join(root, 'remote.git')
  const repo = join(root, 'work')
  execFileSync('git', ['init', '-q', '--bare', remote])
  execFileSync('git', ['init', '-q', '-b', 'main', repo])
  git(repo, 'config', 'user.name', 'Old Name')
  git(repo, 'config', 'user.email', 'old@example.com')
  git(repo, 'config', 'commit.gpgsign', 'false')
  git(repo, 'remote', 'add', 'origin', remote)
  writeFileSync(join(repo, 'a.txt'), 'a\n')
  git(repo, 'add', '-A')
  git(repo, 'commit', '-q', '-m', 'pushed')
  git(repo, 'push', '-q', 'origin', 'main')
  for (const f of ['b', 'c']) {
    writeFileSync(join(repo, `${f}.txt`), `${f}\n`)
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', `local ${f}`)
  }
  return { repo }
}

describe('resetUnpushedAuthors', () => {
  it('re-authors only the unpushed commits, keeping work in progress', async () => {
    const { repo } = setup()
    writeFileSync(join(repo, 'wip.txt'), 'not committed\n')
    await gitService.setUser(repo, 'Team Member', 'member@corp.example')
    const r = await gitService.resetUnpushedAuthors(repo)
    expect(r.count).toBe(2)
    expect(r.previousHead).toMatch(/^[0-9a-f]{40}$/)
    expect(git(repo, 'log', '--format=%ae %s', '-3').split('\n')).toEqual([
      'member@corp.example local c',
      'member@corp.example local b',
      'old@example.com pushed'
    ])
    // The uncommitted file came back from the autostash.
    expect(git(repo, 'status', '--porcelain')).toContain('wip.txt')
  })

  it('lists the unpushed commits with who wrote and committed them, newest first', async () => {
    const { repo } = setup()
    const r = await gitService.listUnpushedCommits(repo)
    expect(r.total).toBe(2)
    expect(r.commits.map((c) => [c.subject, c.authorEmail, c.committerEmail])).toEqual([
      ['local c', 'old@example.com', 'old@example.com'],
      ['local b', 'old@example.com', 'old@example.com']
    ])
  })

  it('does nothing when every commit is already on a remote', async () => {
    const { repo } = setup()
    git(repo, 'push', '-q', 'origin', 'main')
    const head = git(repo, 'rev-parse', 'HEAD')
    expect(await gitService.resetUnpushedAuthors(repo)).toEqual({ previousHead: head, count: 0 })
    expect(git(repo, 'rev-parse', 'HEAD')).toBe(head)
  })
})

describe('push refused for its author', async () => {
  const { isAuthorRejectedPush } = await import('../src/renderer/src/lib/pushAuthorError')
  it('recognises the hosts that say so', () => {
    expect(isAuthorRejectedPush("remote: GitLab: Author 'me@example.com' is not a member of team")).toBe(true)
    expect(isAuthorRejectedPush("remote: GitLab: Committer's email 'x@y.z' does not match your user account.")).toBe(true)
    expect(isAuthorRejectedPush('remote: error: GH007: Your push would publish a private email address.')).toBe(true)
    expect(
      isAuthorRejectedPush(
        "remote: GitLab: You cannot push commits for 'me@example.com'. You can only push commits if the committer email is one of your own verified emails."
      )
    ).toBe(true)
  })
  it('leaves other refusals alone', () => {
    expect(isAuthorRejectedPush("fatal: could not read Password for 'https://***@dev.azure.com'")).toBe(false)
    expect(isAuthorRejectedPush('! [rejected] main -> main (non-fast-forward)')).toBe(false)
  })
})
