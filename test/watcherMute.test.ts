import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { execFileSync } from 'child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { WebContents } from 'electron'
import { clearWatch, muteRepoWatch, setWatch } from '../src/main/watcher'
import { getMutedRefresh } from '../src/renderer/src/lib/mutedChanges'
import type { MutedChanges } from '../src/shared/types'

describe('a watch muted for the app’s own git write', () => {
  let repo: string
  const events: Array<{ light: boolean; muted?: MutedChanges }> = []
  const sender = {
    id: 9003,
    once: () => undefined,
    isDestroyed: () => false,
    send: (_channel: string, payload: { light: boolean; muted?: MutedChanges }) => events.push(payload)
  } as unknown as WebContents
  const git = (...args: string[]): void => {
    execFileSync('git', ['-C', repo, '-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { stdio: 'ignore' })
  }
  const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

  beforeAll(async () => {
    repo = mkdtempSync(join(tmpdir(), 'githuttbr-watch-mute-'))
    execFileSync('git', ['init', '-q', '-b', 'main', repo])
    writeFileSync(join(repo, 'app.ts'), 'one\n')
    git('add', '.')
    git('commit', '-q', '-m', 'one')
    setWatch(sender, repo)
    await wait(1800)
  })
  afterAll(() => {
    clearWatch(sender.id)
    rmSync(repo, { recursive: true, force: true })
  })

  it('says nothing until the mute ends, then reports an outside edit once, with its time', async () => {
    events.length = 0
    muteRepoWatch(sender.id, repo, 600)
    const before = Date.now()
    writeFileSync(join(repo, 'app.ts'), 'two\n')
    await wait(300)
    expect(events).toEqual([])
    await wait(700)
    expect(events).toHaveLength(1)
    expect(events[0].light).toBe(true)
    expect(events[0].muted?.tree).toBeGreaterThanOrEqual(before)
    expect(events[0].muted?.git).toBeUndefined()
  })

  it('tells a commit from a change to the index alone', async () => {
    events.length = 0
    muteRepoWatch(sender.id, repo, 500)
    git('add', 'app.ts')
    await wait(900)
    expect(events[0].muted?.index).toBeDefined()
    expect(events[0].muted?.git).toBeUndefined()
    events.length = 0
    muteRepoWatch(sender.id, repo, 500)
    git('commit', '-q', '-m', 'two')
    await wait(900)
    expect(events[0].muted?.git).toBeDefined()
  })

  it('sends nothing at the end of a quiet mute', async () => {
    await wait(1200)
    events.length = 0
    muteRepoWatch(sender.id, repo, 200)
    await wait(500)
    expect(events).toEqual([])
  })
})

describe('what a muted change still needs', () => {
  const ctx = { statusReadAt: 200, refsReadAt: 200 }

  it('is nothing when a refresh that read it began later', () => {
    expect(getMutedRefresh({ tree: 150, index: 150, git: 150 }, ctx)).toBe('none')
  })
  it('is a refresh for what came after that refresh began, as wide as the change', () => {
    expect(getMutedRefresh({ git: 250 }, ctx)).toBe('full')
    expect(getMutedRefresh({ git: 150, tree: 250 }, ctx)).toBe('light')
    expect(getMutedRefresh({ git: 150, index: 250 }, ctx)).toBe('status')
  })
  it('does not take a status-only refresh for one that read the refs', () => {
    // "Stage all" ends in a status-only refresh; a commit made meanwhile in a terminal is not in it.
    expect(getMutedRefresh({ git: 150, index: 150 }, { statusReadAt: 200, refsReadAt: 50 })).toBe('full')
    expect(getMutedRefresh({ tree: 150 }, { statusReadAt: 200, refsReadAt: 50 })).toBe('none')
  })
})
