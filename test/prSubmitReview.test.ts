import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings, type PrLineAnchor } from '../src/shared/types'

// A review with the line comments held for it, per host: GitHub in one request
// (all or nothing), the others comment by comment and then the verdict, saying
// how far they got when the host stops. A range is native on GitHub and Azure
// DevOps, written into the text elsewhere. The real IPC handler runs against a
// fake fetch and a real settings file.

const dir = mkdtempSync(join(tmpdir(), 'githuttbr-pr-review-'))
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
const submit = (
  remote: string,
  event: string,
  summary: string,
  comments: unknown,
  revision: unknown = null
): Promise<{ posted: number; reviewed: boolean; error?: string }> =>
  Promise.resolve().then(
    () =>
      handlers.get('hosting:prSubmitReview')!({}, '', remote, {}, 7, event, summary, comments, revision) as Promise<{
        posted: number
        reviewed: boolean
        error?: string
      }>
  )

describe('a review sent with its line comments — main', () => {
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
        return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
      })
    )
  })
  afterEach(() => {
    routes = []
    sent.length = 0
  })
  afterAll(() => vi.unstubAllGlobals())

  const RANGE: PrLineAnchor = { ...ADDED, startLine: 9 }
  const two = [
    { anchor: ADDED, body: 'First.' },
    { anchor: RANGE, body: 'Second.' }
  ]

  describe('GitHub', () => {
    const PR = 'https://api.github.com/repos/team/app/pulls/7'

    it('one request: the verdict, the summary and every comment, at the commit the diff was read at', async () => {
      const res = await submit(GITHUB, 'REQUEST_CHANGES', 'See inline.', two, { headSha: 'read-at' })
      expect(res).toEqual({ posted: 2, reviewed: true })
      expect(sent.filter((s) => s.method === 'GET')).toEqual([])
      expect(posts()).toEqual([
        {
          url: `${PR}/reviews`,
          method: 'POST',
          body: {
            commit_id: 'read-at',
            event: 'REQUEST_CHANGES',
            body: 'See inline.',
            comments: [
              { path: 'src/app.ts', line: 12, side: 'RIGHT', body: 'First.' },
              { path: 'src/app.ts', line: 12, side: 'RIGHT', start_line: 9, start_side: 'RIGHT', body: 'Second.' }
            ]
          }
        }
      ])
    })

    it('a refusal posts nothing — no comment is half-sent', async () => {
      // GitHub's real shape: the headline says nothing, `errors` says what.
      routes = [['POST', `${PR}/reviews`, 422, { message: 'Unprocessable Entity', errors: ['Line could not be resolved'] }]]
      const res = await submit(GITHUB, 'COMMENT', '', two, { headSha: 'read-at' })
      expect(res.posted).toBe(0)
      expect(res.reviewed).toBe(false)
      expect(res.error).toMatch(/^Line comment \[outsideDiff\]: /)
    })

    it('a refusal that is not about lines keeps the host\'s words — approving your own pull request', async () => {
      routes = [['POST', `${PR}/reviews`, 422, { message: 'Unprocessable Entity', errors: ['Review Can not approve your own pull request'] }]]
      const res = await submit(GITHUB, 'APPROVE', '', two, { headSha: 'read-at' })
      expect(res.reviewed).toBe(false)
      expect(res.error).not.toMatch(/\[outsideDiff\]/)
      expect(res.error).toMatch(/approve your own pull request/)
    })

    it('a refusal\'s words come from `errors`, strings or objects', async () => {
      const { githubRefusalWords } = await import('../src/main/hosting')
      expect(githubRefusalWords({ message: 'Unprocessable Entity', errors: ['Line could not be resolved'] })).toBe(
        'Unprocessable Entity — Line could not be resolved'
      )
      expect(
        githubRefusalWords({
          message: 'Validation Failed',
          errors: [{ resource: 'PullRequestReviewComment', field: 'pull_request_review_thread.line', message: 'must be part of the diff' }]
        })
      ).toBe('Validation Failed — pull_request_review_thread.line: must be part of the diff')
      expect(githubRefusalWords({ message: 'Not Found' })).toBe('Not Found')
      expect(githubRefusalWords({ errors: [null, 3, ''] })).toBeNull()
      expect(githubRefusalWords(null)).toBeNull()
    })

    it('without a diff revision it asks for the head', async () => {
      routes = [['GET', PR, 200, { head: { sha: 'abc123' } }]]
      await submit(GITHUB, 'APPROVE', '', [{ anchor: ADDED, body: 'Ok.' }])
      expect(posts()[0].body).toMatchObject({ commit_id: 'abc123', event: 'APPROVE' })
      expect(posts()[0].body).not.toHaveProperty('body')
    })
  })

  describe('GitLab', () => {
    const MR = `${GITLAB}/api/v4/projects/team%2Fapp/merge_requests/7`
    const refs: Array<[string, string, number, unknown]> = [
      ['GET', MR, 200, { diff_refs: { base_sha: 'b1', start_sha: 's1', head_sha: 'h1' } }]
    ]

    it('each comment, then the approval; a range is named at the top of its text', async () => {
      routes = refs
      const res = await submit(`${GITLAB}/team/app.git`, 'APPROVE', '', two)
      expect(res).toEqual({ posted: 2, reviewed: true })
      expect(posts().map((p) => p.url)).toEqual([`${MR}/discussions`, `${MR}/discussions`, `${MR}/approve`])
      expect((posts()[1].body as { body: string }).body).toBe('`L9–L12`\n\nSecond.')
    })

    it('a plain comment with only line comments posts no empty note', async () => {
      routes = refs
      await submit(`${GITLAB}/team/app.git`, 'COMMENT', '', [{ anchor: ADDED, body: 'Only.' }])
      expect(posts().map((p) => p.url)).toEqual([`${MR}/discussions`])
    })

    it('stops at the first refusal and says none went — no verdict without its comments', async () => {
      routes = [...refs, ['POST', `${MR}/discussions`, 403, { message: 'forbidden' }]]
      const res = await submit(`${GITLAB}/team/app.git`, 'APPROVE', '', two)
      expect(res.posted).toBe(0)
      expect(res.reviewed).toBe(false)
      expect(posts().map((p) => p.url)).toEqual([`${MR}/discussions`])
    })
  })

  describe('Azure DevOps', () => {
    const PR = 'https://dev.azure.com/acme/proj/_apis/git/repositories/app/pullrequests/7'

    it('a range spans rightFileStart to rightFileEnd', async () => {
      routes = [['GET', `${PR}/iterations`, 200, { value: [{ id: 3 }] }]]
      await submit(AZURE, 'COMMENT', '', [{ anchor: RANGE, body: 'Range.' }])
      const ctx = (posts()[0].body as { threadContext: Record<string, unknown> }).threadContext
      expect(ctx).toEqual({ filePath: '/src/app.ts', rightFileStart: { line: 9, offset: 1 }, rightFileEnd: { line: 12, offset: 1 } })
    })

    it('comments that went are counted when the vote is refused', async () => {
      routes = [
        ['GET', `${PR}/iterations`, 200, { value: [{ id: 3 }] }],
        ['GET', 'https://dev.azure.com/acme/_apis/connectionData', 200, { authenticatedUser: { id: 'me' } }],
        ['PUT', `${PR}/reviewers/me`, 403, { message: 'TF401027' }]
      ]
      const res = await submit(AZURE, 'APPROVE', '', two)
      expect(res.posted).toBe(2)
      expect(res.reviewed).toBe(false)
      expect(res.error).toBeTruthy()
      // One review reads the iteration once, not once per comment.
      expect(sent.filter((s) => s.method === 'GET' && s.url.startsWith(`${PR}/iterations?`))).toHaveLength(1)
    })
  })

  it('refuses what is not a review before anything is sent', async () => {
    await expect(submit(GITHUB, 'MERGE', '', [])).rejects.toThrow()
    await expect(submit(GITHUB, 'COMMENT', '', [])).rejects.toThrow()
    await expect(submit(GITHUB, 'COMMENT', '', [{ anchor: { ...ADDED, startLine: 20 }, body: 'x' }])).rejects.toThrow()
    await expect(submit(GITHUB, 'COMMENT', '', [{ anchor: ADDED, body: '  ' }])).rejects.toThrow()
    expect(sent).toEqual([])
  })
})

describe('a write the host never answered', () => {
  it('is told from a refusal', async () => {
    const { isUnansweredWrite } = await import('../src/main/hosting')
    expect(isUnansweredWrite(new TypeError('fetch failed'))).toBe(true)
    expect(isUnansweredWrite(new DOMException('late', 'TimeoutError'))).toBe(true)
    expect(isUnansweredWrite(new Error('GitHub API error (502)'))).toBe(true)
    expect(isUnansweredWrite(Object.assign(new Error('Azure DevOps: busy'), { status: 503 }))).toBe(true)
    expect(isUnansweredWrite(Object.assign(new Error('no'), { status: 403 }))).toBe(false)
    expect(isUnansweredWrite(new Error('GitHub API error (422): line must be part of the diff'))).toBe(false)
  })
})
