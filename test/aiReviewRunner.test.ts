import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const dirs = vi.hoisted(() => ({ userData: '' }))
vi.mock('electron', () => ({
  app: { getPath: () => dirs.userData, on: () => undefined, isPackaged: false, getVersion: () => '0' },
  BrowserWindow: { getAllWindows: () => [] },
  ipcMain: { handle: () => undefined },
  safeStorage: { isEncryptionAvailable: () => false }
}))
vi.stubGlobal('window', { api: {} })

import { saveReviewToRepo } from '../src/main/aiReviewFile'
import { cancelReview, continueReview, deleteReview, listReviews, startReview } from '../src/main/aiReviews'
import type { ReviewPartInput } from '../src/main/aiReviewParts'
import { getChangedNames, readRepoRules, readReviewCommits } from '../src/main/aiReviewUsage'
import { checkReferences } from '../src/main/aiReviewReferences'
import { BUILTIN_REVIEW_TEMPLATES, type AIReview, type ReviewFinding, type ReviewRequest } from '../src/shared/aiReview'
import { newAccount, resolveAI } from '../src/shared/aiAccounts'
import { defaultAIConfig, type AIConfig } from '../src/shared/types'

const { getReviewLabels } = await import('../src/renderer/src/lib/aiReviewLabels')

/** The engine whole, against a server that answers like a model: background run, stop, continue, next round. */
let server: Server
let cfg: AIConfig
let repo = ''
let asked: string[] = []
/** Held answers: the call waits until the test lets it go. */
let isHolding = false
let isOutOfPlan = false

const reply = (body: string): unknown => {
  if (body.includes('part_review') || body.includes('evidenceId'))
    return {
      summary: 'Changes a value.',
      findings: [{ severity: 'blocking', evidenceId: 'E1', line: 'N1', title: 'Too big', problem: 'No limit.', scenario: '', suggestion: '' }],
      files: [{ evidenceId: 'E1', result: 'Read' }],
      positives: [],
      previous: [...new Set([...body.matchAll(/- (P\d+) /g)].map((m) => m[1]))].map((id) => ({ id, status: 'open' }))
    }
  return { summary: 'All of it.' }
}

beforeAll(async () => {
  dirs.userData = mkdtempSync(join(tmpdir(), 'air-data-'))
  repo = mkdtempSync(join(tmpdir(), 'air-repo-'))
  execFileSync('git', ['init', '-q', repo])
  server = createServer((req, res) => {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      asked.push(body)
      if (isHolding) return
      if (isOutOfPlan) {
        res.writeHead(429, { 'content-type': 'application/json' })
        return void res.end('{"error":{"message":"You exceeded your current quota"}}')
      }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply(body)) }, finish_reason: 'stop' }] }))
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`
  cfg = resolveAI({
    ...defaultAIConfig(),
    accounts: [{ ...newAccount([], 'custom'), endpoint, apiKey: 'sk-very-secret-key', model: 'm' }],
    defaultAccountId: 'custom'
  })
  // A wrong field here would send the made-up review to the default provider.
  if (cfg.endpoint !== endpoint) throw new Error('The test must talk to its own server')
})
beforeEach(() => {
  asked = []
  isHolding = false
  isOutOfPlan = false
})
afterAll(() => {
  server.closeAllConnections()
  server.close()
  rmSync(dirs.userData, { recursive: true, force: true })
  rmSync(repo, { recursive: true, force: true })
})

const big = ['@@ -0,0 +1,260 @@', ...Array.from({ length: 260 }, (_, i) => `+const value${i} = '${'x'.repeat(80)}'`)].join('\n')
const request = (title: string, over: Partial<ReviewRequest> = {}): ReviewRequest => ({
  target: { repoPath: repo, title, source: title, target: 'main' },
  files: ['a', 'b'].map((n) => ({ path: `src/${n}.ts`, patch: big })),
  template: { ...BUILTIN_REVIEW_TEMPLATES[0], steps: ['allParts', 'previous'] },
  templateLabel: 'Full', labels: getReviewLabels('en'), accountLabel: 'Fake', languageName: 'English', saveToRepo: false, ...over
})
const get = async (id: string): Promise<AIReview | undefined> => (await listReviews()).find((r) => r.id === id)
const waitFor = (id: string, status: AIReview['status']): Promise<AIReview> =>
  vi.waitFor(async () => {
    const r = await get(id)
    expect(r?.status, r?.error).toBe(status)
    return r as AIReview
  }, { timeout: 8000, interval: 10 })

describe('the review engine', () => {
  it('reads every part, keeps what it found, and writes no key to disk', async () => {
    const started = await startReview(request('whole', { saveToRepo: true }), cfg)
    expect(started.parts.length).toBeGreaterThan(1)
    const done = await waitFor(started.id, 'done')
    expect(done.findings).toHaveLength(done.parts.length)
    expect(done.summary).toBe('All of it.')
    expect(done.readFiles?.map((f) => [f.path, f.from, f.note])).toEqual([['src/a.ts', 1, 'Read'], ['src/b.ts', 1, 'Read']])
    expect(done.savedFile && existsSync(join(repo, done.savedFile))).toBe(true)
    // The copy is out of git through the project's own file, which is all that changed.
    expect(execFileSync('git', ['-C', repo, 'status', '--porcelain']).toString()).toBe('?? .gitignore\n')
    expect(readFileSync(join(repo, '.gitignore'), 'utf-8')).toBe('.reviews/\n')
    const dir = join(dirs.userData, 'ai-reviews')
    const readDisk = (): string => readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf-8')).join('')
    // The diff goes with the review's end, which is known here a moment before it is written.
    await vi.waitFor(() => expect(readDisk()).not.toContain('value259'))
    expect(readDisk()).not.toContain('sk-very-secret-key')
  })

  it('adds the reviews folder to .gitignore once, and leaves a rule of the project alone', async () => {
    const own = mkdtempSync(join(tmpdir(), 'githuttbr-ignore-'))
    execFileSync('git', ['init', '-q', own])
    const done = await waitFor((await startReview(request('ignored'), cfg)).id, 'done')
    const review = { ...done, target: { repoPath: own, title: 'b', source: 'b', target: 'main' } }
    const read = (): string => readFileSync(join(own, '.gitignore'), 'utf-8')
    // Hidden on this computer only: the project still has to say it.
    appendFileSync(join(own, '.git', 'info', 'exclude'), '.reviews/\n')
    writeFileSync(join(own, '.gitignore'), 'dist\r\nout')
    await saveReviewToRepo(review)
    await saveReviewToRepo(review)
    expect(read()).toBe('dist\r\nout\r\n.reviews/\r\n')
    writeFileSync(join(own, '.gitignore'), '!.reviews/\n')
    await saveReviewToRepo(review)
    expect(read()).toBe('!.reviews/\n')
    // Committed there, as such a project has them.
    execFileSync('git', ['-C', own, 'add', '-A'])
    await saveReviewToRepo(review)
    expect(read()).toBe('!.reviews/\n')
    rmSync(own, { recursive: true, force: true })
  })

  it('takes two clicks as one review, stops at once, and goes on from the same part', async () => {
    isHolding = true
    const first = await startReview(request('twice'), cfg)
    expect((await startReview(request('twice'), cfg)).id).toBe(first.id)
    await vi.waitFor(() => expect(asked.length).toBe(1))
    await cancelReview(first.id)
    const stopped = await waitFor(first.id, 'stopped')
    expect([stopped.stopReason, stopped.seen]).toEqual(['cancelled', true])
    isHolding = false
    await continueReview(first.id, cfg, 'Other', { ...getReviewLabels('en'), blocking: 'Must fix' })
    const done = await waitFor(first.id, 'done')
    expect(done.labels.blocking).toBe('Must fix')
    expect(done.accountLabel).toBe('Other')
    expect(done.findings).toHaveLength(done.parts.length)
  })

  it('goes on with the own rules as they are now, not as they were at the start', async () => {
    isHolding = true
    const r = await startReview(request('rules', { ownRules: 'No commented code.' }), cfg)
    await vi.waitFor(() => expect(asked.length).toBe(1))
    expect(asked[0]).toContain('No commented code.')
    await cancelReview(r.id)
    await waitFor(r.id, 'stopped')
    isHolding = false
    asked = []
    await continueReview(r.id, cfg, 'Fake')
    await waitFor(r.id, 'done')
    expect(asked.join('')).not.toContain('No commented code.')
  })

  it('says the plan ran out, and finishes once it is back', async () => {
    isOutOfPlan = true
    const r = await startReview(request('plan'), cfg)
    expect((await waitFor(r.id, 'stopped')).stopReason).toBe('planLimit')
    isOutOfPlan = false
    asked = []
    const done = (await continueReview(r.id, cfg, 'Fake'), await waitFor(r.id, 'done'))
    // One call per part and the summary.
    expect(asked).toHaveLength(done.parts.length + 1)
  })

  it('checks the last round again in the next one', async () => {
    const a = await startReview(request('rounds'), cfg)
    const one = await waitFor(a.id, 'done')
    const b = await startReview(request('rounds'), cfg)
    const two = await waitFor(b.id, 'done')
    expect(two.round).toBe(2)
    expect(two.previous.map((p) => p.status)).toEqual(one.findings.map(() => 'open'))
  })

  it('stops when Cancel comes before the review is saved', async () => {
    isHolding = true
    const starting = startReview(request('early'), cfg)
    const early = await vi.waitFor(async () => {
      const r = (await listReviews()).find((x) => x.target.title === 'early')
      expect(r).toBeDefined()
      return r as AIReview
    }, { interval: 1 })
    await cancelReview(early.id)
    await starting
    expect((await waitFor(early.id, 'stopped')).stopReason).toBe('cancelled')
  })

  it('stops an early Cancel at once, with every slot taken', async () => {
    isHolding = true
    const taken = await Promise.all(['slot1', 'slot2'].map((title) => startReview(request(title), cfg)))
    await vi.waitFor(() => expect(asked.length).toBeGreaterThanOrEqual(2))
    const starting = startReview(request('third'), cfg)
    const third = await vi.waitFor(async () => {
      const r = (await listReviews()).find((x) => x.target.title === 'third')
      expect(r).toBeDefined()
      return r as AIReview
    }, { interval: 1 })
    await cancelReview(third.id)
    await starting
    expect((await get(third.id))?.stopReason).toBe('cancelled')
    for (const r of taken) await deleteReview(r.id)
  })

  it('leaves nothing behind when deleted while running', async () => {
    isHolding = true
    const r = await startReview(request('gone'), cfg)
    await vi.waitFor(() => expect(asked.length).toBe(1))
    await deleteReview(r.id)
    await new Promise((x) => setTimeout(x, 50))
    expect(await get(r.id)).toBeUndefined()
    expect(existsSync(join(dirs.userData, 'ai-reviews', `${r.id}.json`))).toBe(false)
  })

  it('reads the rules of the folders it touches, and tells cherry-picked commits apart', async () => {
    const git = (...args: string[]): string =>
      execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args]).toString()
    const write = (path: string, text: string): void => {
      mkdirSync(dirname(join(repo, path)), { recursive: true })
      writeFileSync(join(repo, path), text)
    }
    git('checkout', '-q', '-b', 'base')
    write('CLAUDE.md', 'Root rule.')
    write('src/CLAUDE.md', 'Folder rule.')
    write('lib/CLAUDE.md', 'Another folder.')
    symlinkSync('CLAUDE.md', join(repo, 'src/AGENTS.md'))
    git('add', '-A')
    git('commit', '-qm', 'base')
    git('checkout', '-q', '-b', 'topic')
    write('src/a.ts', "store.setItem('cart.total', 1)")
    git('add', '-A')
    git('commit', '-qm', 'picked')
    write('src/b.ts', 'b')
    git('add', '-A')
    git('commit', '-qm', 'own')
    git('checkout', '-q', 'base')
    write('other.ts', 'moves the base')
    git('add', '-A')
    git('commit', '-qm', 'moved')
    git('cherry-pick', 'topic~1')
    git('checkout', '-q', 'topic')

    expect(await readReviewCommits(repo, 'base', 'topic')).toEqual({ own: 1, inBase: ['picked'], inBaseCount: 1 })
    expect(await readReviewCommits(repo, 'base', '--output=x')).toBeUndefined()
    const rules = await readRepoRules(repo, new AbortController().signal, ['src/a.ts'])
    expect(rules).toContain('Root rule.')
    expect(rules).toContain('src/CLAUDE.md:\nFolder rule.')
    expect(rules).not.toContain('Another folder.')
    expect(rules).not.toContain('AGENTS.md')
    const lines = [{ kind: 'add', text: "store.setItem('cart.total', 1)" }]
    expect(getChangedNames({ chunks: [{ path: 'src/a.ts', lines }] } as unknown as ReviewPartInput)).toContain('cart.total')
    const many = Array.from({ length: 15 }, (_, i) => ({ kind: 'add', text: `const value${i} = 1` }))
    many.push({ kind: 'add', text: "storage.get<User>('current_user')" })
    const names = getChangedNames({ chunks: [{ path: 'src/a.ts', lines: many }] } as unknown as ReviewPartInput)
    expect(names).toHaveLength(12)
    expect(names).toContain('current_user')
  })

  it('looks up the places a finding names', async () => {
    writeFileSync(join(repo, 'places.ts'), 'one\ntwo\n')
    const f = { id: '1.1', part: 0, severity: 'minor', path: 'a', line: 1, side: 'new', code: '', title: 'T', scenario: '', suggestion: '',
      problem: '`places.ts:1-2`, `places.ts:3`, `gone.ts:1`, `../places.ts:1`' } as ReviewFinding
    const signal = new AbortController().signal
    const target = { repoPath: repo, title: 't', source: 'topic', target: 'HEAD' }
    const [local] = await checkReferences([f], { ...target, uncommitted: true }, signal)
    expect(local.problem).toBe('`places.ts:1-2`, `places.ts`, `gone.ts:1`, `../places.ts:1`')
    expect(local.references).toEqual(['places.ts:1-2'])
    // Not in the branch's last commit.
    expect((await checkReferences([f], target, signal))[0].references).toBeUndefined()
  })

  it('refuses a change with nothing to read', async () => {
    await expect(startReview(request('empty', { files: [{ path: 'logo.png' }] }), cfg)).rejects.toThrow('[review:empty]')
  })
})
