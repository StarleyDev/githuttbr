import { execFileSync } from 'node:child_process'
import { afterAll, describe, expect, it } from 'vitest'
import { gitService } from '../src/main/git'
import { cleanupFixtures, cloneFixture } from './fixtures'
import { getPushLabel, isBranchOnServer } from '../src/renderer/src/lib/branchSync'

const branch = (over: object = {}): { name: string; upstream: string | null; ahead: number; behind: number } => ({
  name: 'main', upstream: 'origin/main', ahead: 0, behind: 0, ...over
})

afterAll(cleanupFixtures)

describe('getPushLabel', () => {
  it('says what is pending, and nothing it cannot know', () => {
    expect(getPushLabel(branch({ ahead: 1 }), true, false)).toEqual({ key: 'toolbar.pushOne', vars: { n: 1 }, pending: true })
    expect(getPushLabel(branch({ ahead: 4 }), true, false).key).toBe('toolbar.pushMany')
    expect(getPushLabel(branch(), true, false)).toMatchObject({ key: 'toolbar.pushDone', pending: false })
    expect(getPushLabel(branch({ upstream: null }), true, false)).toMatchObject({ key: 'toolbar.publish', pending: true })
    expect(getPushLabel(branch({ upstream: null }), false, false)).toMatchObject({ key: 'toolbar.push', pending: false })
    expect(getPushLabel(undefined, true, false)).toMatchObject({ key: 'toolbar.push', pending: false })
  })

  it('does not say "all pushed" when the server deleted the branch, nor "publish" when it has one of that name', () => {
    expect(getPushLabel({ ...branch(), upstreamGone: true }, true, false)).toMatchObject({ key: 'toolbar.publish', pending: true })
    expect(getPushLabel({ ...branch(), upstreamGone: true }, true, true)).toMatchObject({ key: 'toolbar.push', pending: false })
    expect(getPushLabel(branch({ upstream: null }), true, true)).toMatchObject({ key: 'toolbar.push', pending: false })
    expect(isBranchOnServer('main', [{ name: 'main' }])).toBe(true)
    expect(isBranchOnServer(undefined, [{ name: 'main' }])).toBe(false)
  })
})

describe('a branch deleted on the server', () => {
  it('is told apart from one that is level with it', async () => {
    const server = cloneFixture('graph-showcase')
    const local = cloneFixture('graph-showcase')
    const git = (dir: string, ...args: string[]): void => void execFileSync('git', ['-C', dir, ...args], { stdio: 'ignore' })
    git(server, 'branch', 'short-lived')
    git(local, 'remote', 'add', 'other', server)
    git(local, 'fetch', 'other')
    git(local, 'branch', '--track', 'mine', 'other/short-lived')
    const read = async (): Promise<unknown> => (await gitService.branches(local)).locals.find((b) => b.name === 'mine')
    expect(await read()).not.toHaveProperty('upstreamGone')
    git(server, 'branch', '-D', 'short-lived')
    git(local, 'fetch', '--prune', 'other')
    expect(await read()).toMatchObject({ upstream: 'other/short-lived', upstreamGone: true, ahead: 0, behind: 0 })
  })
})
