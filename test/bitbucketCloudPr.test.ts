import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings, type PrLineAnchor } from '../src/shared/types'

// bitbucket.org's pull request page: the detail and its comments, files,
// checks, verdicts, merge and state, each through the real IPC handler against
// a fake fetch — and a Data Center remote never reaching api.bitbucket.org.

const dir = mkdtempSync(join(tmpdir(), 'githuttbr-bb-cloud-'))
const handlers = new Map<string, (...args: unknown[]) => unknown>()

vi.mock('electron', () => ({
  app: { getPath: () => dir, isPackaged: false },
  ipcMain: { handle: (channel: string, fn: (...args: unknown[]) => unknown) => handlers.set(channel, fn), on: () => undefined },
  dialog: {},
  shell: { openExternal: () => undefined },
  BrowserWindow: { getFocusedWindow: () => null, getAllWindows: () => [] },
  safeStorage: {
    isAsyncEncryptionAvailable: async () => false,
    encryptStringAsync: async () => {
      throw new Error('stubbed')
    },
    decryptStringAsync: async () => {
      throw new Error('stubbed')
    }
  }
}))

const GITHUB = 'https://github.com/team/app.git'
const GITLAB = 'https://gitlab.example.corp'
const FORGEJO = 'https://git.example.corp'
const AZURE = 'https://dev.azure.com/acme/proj/_git/app'
const BB_CLOUD = 'https://bitbucket.org/team/app.git'
const BBS = 'https://bitbucket.example.corp'

const ADDED: PrLineAnchor = { path: 'src/app.ts', kind: 'add', oldLine: null, newLine: 12 }

interface Sent {
  url: string
  method: string
  body: unknown
}
/** [method, URL prefix, status, body]. The first match answers; anything else is 200 {}. */
let routes: Array<[string, string, number, unknown]> = []
const sent: Sent[] = []

const posts = (): Sent[] => sent.filter((s) => s.method === 'POST')
const call = (channel: string, ...args: unknown[]): Promise<unknown> =>
  Promise.resolve().then(() => handlers.get(channel)!({}, '', BB_CLOUD, {}, 7, ...args))

describe('bitbucket.org pull request page — main', () => {
  beforeAll(async () => {
    writeFileSync(join(dir, 'githuttbr-keychain.json'), JSON.stringify({ consent: 'declined', explained: true }))
    writeFileSync(
      join(dir, 'githuttbr-settings.json'),
      JSON.stringify({
        ...defaultSettings(),
        onboardingCompleted: true,
        activeProfileId: 'work',
        profiles: [
          {
            ...defaultSettings().profiles[0],
            id: 'work',
            name: 'Work',
            githubToken: 'gh-token',
            gitlabServers: [{ url: GITLAB, token: 'gl-token' }],
            forgejoUrl: FORGEJO,
            forgejoToken: 'fj-token',
            forgejoTokenIssuer: FORGEJO,
            azureToken: 'az-token',
            azureOrg: 'acme',
            bitbucketToken: 'bb-token',
            bitbucketServers: [{ url: BBS, token: 'bbs-token', username: 'work' }]
          }
        ]
      })
    )
    const { readSettings } = await import('../src/main/settings')
    await readSettings()
    const hosting = await import('../src/main/hosting')
    hosting.registerHostingHandlers()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input)
        const method = (init?.method ?? 'GET').toUpperCase()
        sent.push({ url, method, body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined })
        const hit = routes.find(([m, prefix]) => m === method && url.startsWith(prefix))
        const [, , status, body] = hit ?? ['', '', 200, {}]
        if (status >= 300 && status < 400) return new Response(null, { status, headers: { location: String(body) } })
        return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
      })
    )
  })
  afterEach(() => {
    routes = []
    sent.length = 0
  })
  afterAll(() => vi.unstubAllGlobals())


  // The file list reads the clone first; the host's own list is what this checks.
  const loadFiles = async (): Promise<Array<Record<string, unknown>>> => {
    const { bbCloudPullFiles } = await import('../src/main/bitbucketCloud')
    return (await bbCloudPullFiles({ owner: 'team', repo: 'app', authorization: 'Bearer x' }, 7)) as unknown as Array<
      Record<string, unknown>
    >
  }
  const PR = 'https://api.bitbucket.org/2.0/repositories/team/app/pullrequests/7'
  const REPO = 'https://api.bitbucket.org/2.0/repositories/team/app'
  const user = (name: string, uuid: string): Record<string, unknown> => ({
    display_name: name,
    uuid,
    links: { avatar: { href: `https://avatars.example/${uuid}` } }
  })
  const pull = {
    id: 7,
    title: 'Add the thing',
    description: 'Body',
    state: 'OPEN',
    draft: false,
    author: user('Ana', '{a}'),
    source: { branch: { name: 'feature' }, commit: { hash: 'aaaaaaaaaaaa' }, repository: { full_name: 'team/app' } },
    destination: { branch: { name: 'main' }, commit: { hash: 'bbbbbbbbbbbb' }, repository: { full_name: 'team/app' } },
    created_on: '2026-01-01T10:00:00Z',
    updated_on: '2026-01-02T10:00:00Z',
    reviewers: [user('Bruno', '{b}'), user('Caio', '{c}')],
    participants: [
      { user: user('Bruno', '{b}'), role: 'REVIEWER', approved: true, state: 'approved', participated_on: '2026-01-02T09:00:00Z' },
      { user: user('Dani', '{d}'), role: 'PARTICIPANT', approved: false, state: 'changes_requested', participated_on: '2026-01-02T09:30:00Z' }
    ],
    links: { html: { href: 'https://bitbucket.org/team/app/pull-requests/7' } }
  }
  const comments = {
    values: [
      { id: 1, content: { raw: 'Looks fine' }, user: user('Bruno', '{b}'), created_on: '2026-01-01T11:00:00Z', updated_on: '2026-01-01T11:00:00Z' },
      { id: 2, content: { raw: 'Why?' }, user: user('Dani', '{d}'), created_on: '2026-01-01T12:00:00Z', inline: { path: 'src/a.ts', to: 12, from: null } },
      { id: 3, content: { raw: 'Because.' }, user: user('Ana', '{a}'), created_on: '2026-01-01T13:00:00Z', parent: { id: 2 } },
      { id: 4, content: { raw: 'Old line' }, user: user('Dani', '{d}'), created_on: '2026-01-01T12:30:00Z', inline: { path: 'src/a.ts', from: 4, to: null } },
      { id: 5, content: { raw: 'gone' }, user: user('Dani', '{d}'), created_on: '2026-01-01T12:40:00Z', deleted: true },
      { id: 6, content: { raw: 'draft' }, user: user('Dani', '{d}'), created_on: '2026-01-01T12:50:00Z', pending: true },
      { id: 7, content: { raw: 'Moved' }, user: user('Dani', '{d}'), created_on: '2026-01-01T12:55:00Z', inline: { path: 'src/a.ts', to: 3, outdated: true } },
      { id: 8, content: { raw: 'Edited reply' }, user: user('Bruno', '{b}'), created_on: '2026-01-01T14:00:00Z', updated_on: '2026-01-01T15:00:00Z', parent: { id: 1 } }
    ]
  }

  it('the detail: state, verdicts, reviewers still asked, comments and line threads', async () => {
    routes = [
      ['GET', `${PR}/comments`, 200, comments],
      ['GET', PR, 200, pull]
    ]
    const d = (await call('hosting:prDetail')) as Record<string, unknown> & {
      comments: Array<Record<string, unknown>>
      reviewThreads: Array<Record<string, unknown> & { comments: Array<Record<string, unknown>> }>
    }
    expect(d).toMatchObject({
      number: 7,
      title: 'Add the thing',
      body: 'Body',
      author: 'Ana',
      source: 'feature',
      target: 'main',
      state: 'open',
      merged: false,
      mergeable: null,
      url: 'https://bitbucket.org/team/app/pull-requests/7',
      reviews: [
        { author: 'Bruno', state: 'APPROVED', submittedAt: '2026-01-02T09:00:00Z' },
        { author: 'Dani', state: 'CHANGES_REQUESTED', submittedAt: '2026-01-02T09:30:00Z' }
      ],
      requestedReviewers: [{ login: 'Caio' }]
    })
    expect(d.comments.map((c) => c.body)).toEqual(['Looks fine', 'Edited reply'])
    expect(d.comments[0]).toMatchObject({ authorId: '{b}', handle: { id: 1, kind: 'conversation' }, hasReplies: true })
    expect(d.comments[1]).toMatchObject({ edited: true })
    expect(d.reviewThreads).toHaveLength(3)
    const [onNew, onOld, outdated] = d.reviewThreads
    expect(onNew).toMatchObject({ path: 'src/a.ts', line: 12, side: 'new', rootId: 2 })
    expect(onNew.comments.map((c) => c.body)).toEqual(['Why?', 'Because.'])
    expect(onOld).toMatchObject({ line: 4, side: 'old' })
    expect(outdated).not.toHaveProperty('side')
  })

  it('a merged pull request is closed and merged, by who closed it', async () => {
    routes = [
      ['GET', `${PR}/comments`, 200, { values: [] }],
      ['GET', PR, 200, { ...pull, state: 'MERGED', closed_by: user('Bruno', '{b}') }]
    ]
    expect(await call('hosting:prDetail')).toMatchObject({ state: 'closed', merged: true, mergedBy: 'Bruno' })
  })

  it('files: every diffstat row, with its patch from the diff, through its redirect on the API', async () => {
    const diff = [
      'diff --git a/src/a.ts b/src/a.ts',
      '--- a/src/a.ts',
      '+++ b/src/a.ts',
      '@@ -1 +1 @@',
      '-old',
      '+new',
      ''
    ].join('\n')
    routes = [
      ['GET', `${PR}/diffstat`, 200, {
        values: [
          { status: 'modified', lines_added: 1, lines_removed: 1, old: { path: 'src/a.ts' }, new: { path: 'src/a.ts' } },
          { status: 'renamed', lines_added: 0, lines_removed: 0, old: { path: 'img/old.png' }, new: { path: 'img/new.png' } }
        ]
      }],
      ['GET', `${PR}/diff`, 302, `${REPO}/diff/team/app:aaaa%0Dbbbb`],
      ['GET', `${REPO}/diff/`, 200, diff]
    ]
    const files = await loadFiles()
    expect(files).toEqual([
      { filename: 'src/a.ts', status: 'modified', additions: 1, deletions: 1, patch: expect.stringContaining('+new') },
      { filename: 'img/new.png', status: 'renamed', additions: 0, deletions: 0, previousFilename: 'img/old.png' }
    ])
    expect(sent.filter((s) => s.url.includes('/diff/')).length).toBe(1)
  })

  it('a redirect off the API is not followed', async () => {
    routes = [
      ['GET', `${PR}/diffstat`, 200, { values: [{ status: 'modified', lines_added: 1, lines_removed: 0, new: { path: 'a' }, old: { path: 'a' } }] }],
      ['GET', `${PR}/diff`, 302, 'https://evil.example/steal']
    ]
    const files = await loadFiles()
    expect(files.map((f) => f.patch)).toEqual([undefined])
    expect(sent.some((s) => s.url.startsWith('https://evil.example'))).toBe(false)
  })

  it('checks: each build status, its state as the page reads it', async () => {
    routes = [
      ['GET', `${PR}/statuses`, 200, {
        values: [
          { key: 'ci', name: 'Pipeline', state: 'SUCCESSFUL', url: 'https://ci.example/1', created_on: '2026-01-01T10:00:00Z', updated_on: '2026-01-01T10:05:00Z', commit: { hash: 'abc' } },
          { key: 'lint', state: 'FAILED', url: 'http://plain.example' },
          { key: 'e2e', state: 'INPROGRESS' },
          { key: 'old', state: 'STOPPED' }
        ]
      }]
    ]
    const checks = (await call('hosting:prChecks')) as Array<Record<string, unknown>>
    expect(checks.map((c) => [c.name, c.status, c.conclusion])).toEqual([
      ['Pipeline', 'completed', 'success'],
      ['lint', 'completed', 'failure'],
      ['e2e', 'in_progress', null],
      ['old', 'completed', 'cancelled']
    ])
    expect(checks[0]).toMatchObject({ url: 'https://ci.example/1', sha: 'abc', startedAt: Date.parse('2026-01-01T10:00:00Z') })
    expect(checks[1].url).toBe('')
  })

  it('approve clears a change request first; request changes clears an approval; the summary is a comment', async () => {
    routes = [['DELETE', `${PR}/request-changes`, 404, { error: { message: 'not found' } }]]
    await call('hosting:prReview', 'APPROVE', 'Ship it')
    expect(sent.map((s) => `${s.method} ${s.url}`)).toEqual([
      `DELETE ${PR}/request-changes`,
      `POST ${PR}/approve`,
      `POST ${PR}/comments`
    ])
    expect(sent[2].body).toEqual({ content: { raw: 'Ship it' } })
    sent.length = 0
    await call('hosting:prReview', 'REQUEST_CHANGES', '')
    expect(sent.map((s) => `${s.method} ${s.url}`)).toEqual([`DELETE ${PR}/approve`, `POST ${PR}/request-changes`])
  })

  it('a reply nests under its thread root', async () => {
    await call('hosting:prReplyReviewComment', 2, 'Agreed')
    expect(posts().at(-1)).toMatchObject({ url: `${PR}/comments`, body: { content: { raw: 'Agreed' }, parent: { id: 2 } } })
  })

  it('merge methods in bitbucket.org words; decline; no reopen; draft and target by PUT', async () => {
    await call('hosting:prMerge', 'squash')
    expect(posts()[0]).toMatchObject({ url: `${PR}/merge`, body: { merge_strategy: 'squash' } })
    sent.length = 0
    await call('hosting:prMerge', 'rebase')
    expect(posts()[0].body).toMatchObject({ merge_strategy: 'fast_forward' })
    sent.length = 0
    await call('hosting:prSetState', 'closed')
    expect(posts()[0].url).toBe(`${PR}/decline`)
    sent.length = 0
    await expect(call('hosting:prSetState', 'open')).rejects.toThrow(/cannot reopen/)
    expect(sent).toEqual([])
    await call('hosting:prSetDraft', true)
    expect(sent[0]).toMatchObject({ method: 'PUT', url: PR, body: { draft: true } })
    sent.length = 0
    await call('hosting:prSetTarget', 'develop')
    expect(sent[0]).toMatchObject({ method: 'PUT', url: PR, body: { destination: { branch: { name: 'develop' } } } })
  })

  it.each([
    ['GitLab', GITLAB, 'merged', 'opened', 'Draft: feat: x'],
    ['Forgejo', FORGEJO, 'closed', 'open', 'WIP: feat: x']
  ])('%s, where draft is a title: one that was merged meanwhile is not renamed', async (_host, base, over, open, title) => {
    const setDraft = (): Promise<unknown> =>
      Promise.resolve().then(() => handlers.get('hosting:prSetDraft')!({}, '', `${base}/team/app.git`, {}, 7, true))
    routes = [['GET', base, 200, { title: 'feat: x', state: over }]]
    await expect(setDraft()).rejects.toThrow(/no longer open/)
    expect(sent.filter((r) => r.method !== 'GET')).toEqual([])
    routes = [['GET', base, 200, { title: 'feat: x', state: open }]]
    await setDraft()
    expect(sent.filter((r) => r.method !== 'GET').map((r) => r.body)).toEqual([{ title }])
  })

  it('a line comment written before a push is refused, not posted on other code', async () => {
    routes = [
      ['GET', `${REPO}/commit/cccccccccccc`, 200, { hash: 'c'.repeat(40) }],
      ['GET', PR, 200, { ...pull, source: { ...pull.source, commit: { hash: 'cccccccccccc' } } }]
    ]
    const anchor = { path: 'src/a.ts', kind: 'add', oldLine: null, newLine: 3 }
    await expect(call('hosting:prCommentOnLine', anchor, 'Hm.', { headSha: 'a'.repeat(40) })).rejects.toThrow(/\[stale\]/)
    expect(posts()).toEqual([])
  })

  it('a full commit id is read once per prefix', async () => {
    routes = [
      ['GET', `${REPO}/commit/dddddddddddd`, 200, { hash: 'd'.repeat(40) }],
      ['GET', PR, 200, { ...pull, source: { ...pull.source, commit: { hash: 'dddddddddddd' } } }]
    ]
    const { bbCloudPullRevision } = await import('../src/main/bitbucketCloud')
    const r = { owner: 'team', repo: 'app', authorization: 'Bearer x' }
    expect(await bbCloudPullRevision(r, 7)).toEqual({ headSha: 'd'.repeat(40) })
    expect(await bbCloudPullRevision(r, 7)).toEqual({ headSha: 'd'.repeat(40) })
    expect(sent.filter((s) => s.url.includes('/commit/'))).toHaveLength(1)
  })

  it('a merge accepted for later (202) is waited for until the host says merged', async () => {
    let reads = 0
    routes = [['POST', `${PR}/merge`, 202, {}]]
    const { bbCloudMerge } = await import('../src/main/bitbucketCloud')
    routes.push(['GET', PR, 200, { ...pull, state: 'OPEN' }])
    const r = { owner: 'team', repo: 'app', authorization: 'Bearer x' }
    const done = bbCloudMerge(r, 7, 'merge', { tries: 3, ms: 1 }).then(() => (reads = sent.filter((s) => s.method === 'GET').length))
    await done
    // Still open after every try: it gives up after its tries, without failing.
    expect(reads).toBe(3)
    sent.length = 0
    routes = [['POST', `${PR}/merge`, 202, {}], ['GET', PR, 200, { ...pull, state: 'MERGED' }]]
    await bbCloudMerge(r, 7, 'merge', { tries: 3, ms: 1 })
    expect(sent.filter((s) => s.method === 'GET')).toHaveLength(1)
  })

  it('a Data Center remote that does not parse never reaches api.bitbucket.org', async () => {
    await expect(
      Promise.resolve().then(() => handlers.get('hosting:prDetail')!({}, '', `${BBS}/not-a-repo-path`, {}, 7))
    ).rejects.toThrow()
    expect(sent.some((s) => s.url.startsWith('https://api.bitbucket.org'))).toBe(false)
  })
})
