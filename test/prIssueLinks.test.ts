import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings, type CreatePrResult, type ItemCommentFailure } from '../src/shared/types'
import { addIssueLinks, applyIssueLinkChange, getIssueLinkLine, getLinkedIssues, hasIssueLinks, removeIssueLinks } from '../src/shared/issueLinks'
import { parseIssueNumber } from '../src/renderer/src/lib/issueLink'
import { validateRepoConfig } from '../src/shared/repoConfig'

// Issues linked from a pull request's description (GitHub, GitLab, Forgejo):
// the pure line rules, the repository's keyword, and the edit on an open pull
// request through the real IPC handlers against a fake fetch.

const dir = mkdtempSync(join(tmpdir(), 'githuttbr-pr-issue-links-'))
const handlers = new Map<string, (...args: unknown[]) => unknown>()
vi.mock('electron', () => ({
  app: { getPath: () => dir, isPackaged: false },
  ipcMain: { handle: (channel: string, fn: (...args: unknown[]) => unknown) => handlers.set(channel, fn), on: () => undefined },
  dialog: {},
  shell: { openExternal: () => undefined },
  BrowserWindow: { getFocusedWindow: () => null, getAllWindows: () => [] },
  safeStorage: {
    isAsyncEncryptionAvailable: async () => false,
    encryptStringAsync: async () => Promise.reject(new Error('stubbed')),
    decryptStringAsync: async () => Promise.reject(new Error('stubbed'))
  }
}))

const GITLAB = 'https://gitlab.example.corp'
const BBS = 'https://bitbucket.example.corp'
const FORGEJO = 'https://forgejo.example.corp'
const REMOTE = {
  github: 'https://github.com/team/app.git',
  gitlab: `${GITLAB}/group/app.git`,
  azure: 'https://dev.azure.com/acme/Proj/_git/app',
  bitbucket: 'https://bitbucket.org/ws/app.git',
  bbs: `${BBS}/scm/proj/app.git`,
  forgejo: `${FORGEJO}/team/app.git`
}

const calls: Array<{ method: string; path: string; body?: unknown }> = []
/** The queries of the same calls, in order. */
const searches: string[] = []
let route: (method: string, path: string, body: unknown) => unknown = () => undefined
const refusal = (status: number, body: unknown = {}): Response => new Response(JSON.stringify(body), { status })

const call = <R>(channel: string, remote: string, ...args: unknown[]): Promise<R> =>
  Promise.resolve(handlers.get(channel)!({}, '', remote, { github: 'gh', bitbucket: 'bb', azure: 'az' }, ...args)) as Promise<R>
const edit = (remote: string, change: unknown, keyword: unknown = 'refs'): Promise<void> =>
  call('hosting:editPrIssueLinks', remote, 7, change, keyword)
const writes = (): string[] => calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path} ${JSON.stringify(c.body ?? null)}`)

beforeAll(async () => {
  writeFileSync(join(dir, 'githuttbr-keychain.json'), JSON.stringify({ consent: 'declined', explained: true }))
  const base = defaultSettings()
  writeFileSync(
    join(dir, 'githuttbr-settings.json'),
    JSON.stringify({
      ...base,
      onboardingCompleted: true,
      profiles: [
        {
          ...base.profiles[0],
          githubToken: 'gh',
          gitlabServers: [{ url: GITLAB, token: 'gl' }],
          bitbucketToken: 'bb',
          bitbucketServers: [{ url: BBS, token: 'bbs', username: 'me' }],
          azureToken: 'az',
          azureOrg: 'acme',
          forgejoUrl: FORGEJO,
          forgejoToken: 'fj',
          forgejoTokenIssuer: FORGEJO
        }
      ]
    })
  )
  await (await import('../src/main/settings')).readSettings()
  ;(await import('../src/main/hosting')).registerHostingHandlers()
  vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    const method = init?.method ?? 'GET'
    const body = init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined
    calls.push({ method, path: url.pathname, ...(body !== undefined ? { body } : {}) })
    searches.push(url.search)
    const r = route(method, url.pathname, body)
    return r instanceof Response ? r : new Response(JSON.stringify(r ?? {}), { status: 200 })
  })
})
beforeEach(() => {
  calls.length = 0
  searches.length = 0
  route = () => undefined
})
afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})


describe('link lines in a description', () => {
  it('reads whole link lines, once each, with the word that links them', () => {
    const body = 'Fixes the login.\n\nCloses #12\n- Refs: #13\nRelated to #14\nfixes #12\nSee the notes in #15 for more'
    expect(getLinkedIssues(body)).toEqual([
      { id: 12, keyword: 'closes' },
      { id: 13, keyword: 'refs' },
      { id: 14, keyword: 'refs' }
    ])
    expect(getLinkedIssues(null)).toEqual([])
  })

  it('writes Refs, GitLab its own Related to, and Closes on every host', () => {
    expect(getIssueLinkLine('github', 'refs', 3)).toBe('Refs #3')
    expect(getIssueLinkLine('forgejo', 'refs', 3)).toBe('Refs #3')
    expect(getIssueLinkLine('gitlab', 'refs', 3)).toBe('Related to #3')
    expect(getIssueLinkLine('gitlab', 'closes', 3)).toBe('Closes #3')
    expect(hasIssueLinks('azure')).toBe(false)
    expect(hasIssueLinks('bitbucket')).toBe(false)
  })

  it('adds after prose with a blank line, under existing links without one, never twice', () => {
    expect(addIssueLinks('Body text\n\n', [1, 2], 'github', 'refs')).toBe('Body text\n\nRefs #1\nRefs #2')
    expect(addIssueLinks('Body\n\nCloses #1', [1, 2], 'github', 'refs')).toBe('Body\n\nCloses #1\nRefs #2')
    expect(addIssueLinks('', [5], 'github', 'closes')).toBe('Closes #5')
    expect(addIssueLinks('Body', [], 'github', 'refs')).toBe('Body')
  })

  it('removes only the link lines named, and leaves the rest byte for byte', () => {
    expect(removeIssueLinks('Body\r\n\r\nRefs #1\r\nCloses #2', [1])).toBe('Body\r\n\r\nCloses #2')
    expect(removeIssueLinks('Body mentions #1 inline', [1])).toBe('Body mentions #1 inline')
    expect(removeIssueLinks('Body  \n', [9])).toBe('Body  \n')
    expect(applyIssueLinkChange('Body\n\nRefs #1', { add: [2], remove: [1] }, 'gitlab', 'refs')).toBe('Body\n\nRelated to #2')
  })

  it('reads an issue number, #, and its page on each host, never a pull request page', () => {
    expect(parseIssueNumber('12')).toBe(12)
    expect(parseIssueNumber('#12')).toBe(12)
    expect(parseIssueNumber('https://github.com/team/app/issues/12')).toBe(12)
    expect(parseIssueNumber('https://gitlab.com/g/app/-/issues/12#note_1')).toBe(12)
    expect(parseIssueNumber('https://gitlab.com/g/app/-/work_items/12')).toBe(12)
    expect(parseIssueNumber('https://github.com/team/app/pull/12')).toBeNull()
    expect(parseIssueNumber('AB#12')).toBeNull()
  })
})

describe('.githuttbr.json pr.issueKeyword', () => {
  it('takes refs and closes, refuses anything else, and absent means nothing set', () => {
    expect(validateRepoConfig({ version: 1, pr: { issueKeyword: 'closes' } }).config?.pr).toEqual({ issueKeyword: 'closes' })
    expect(validateRepoConfig({ version: 1, pr: { issueKeyword: 'refs' } }).config?.pr).toEqual({ issueKeyword: 'refs' })
    const bad = validateRepoConfig({ version: 1, pr: { issueKeyword: 'fixes' } })
    expect(bad.config?.pr).toBeUndefined()
    expect(bad.issues.map((i) => i.field)).toEqual(['pr.issueKeyword'])
    expect(validateRepoConfig({ version: 1 }).issues).toEqual([])
  })
})

describe('editing the issues an open pull request links', () => {
  it('GitHub: reads the description, then writes it back with the line added and the other removed', async () => {
    route = (m) => (m === 'GET' ? { body: 'Fix it.\n\nCloses #1' } : {})
    await edit(REMOTE.github, { add: [2], remove: [1] })
    expect(writes()).toEqual(['PATCH /repos/team/app/pulls/7 {"body":"Fix it.\\n\\nRefs #2"}'])
  })

  it('GitLab: the description, under its own Related to; Closes when the repository says so', async () => {
    route = (m) => (m === 'GET' ? { description: null } : {})
    await edit(REMOTE.gitlab, { add: [3], remove: [] })
    await edit(REMOTE.gitlab, { add: [4], remove: [] }, 'closes')
    expect(writes()).toEqual([
      'PUT /api/v4/projects/group%2Fapp/merge_requests/7 {"description":"Related to #3"}',
      'PUT /api/v4/projects/group%2Fapp/merge_requests/7 {"description":"Closes #4"}'
    ])
  })

  it('Forgejo: the pull request body', async () => {
    route = (m) => (m === 'GET' ? { body: 'x' } : {})
    await edit(REMOTE.forgejo, { add: [5], remove: [] })
    expect(writes()).toEqual(['PATCH /api/v1/repos/team/app/pulls/7 {"body":"x\\n\\nRefs #5"}'])
  })

  it('writes nothing when the description already says it, on every host', async () => {
    route = (m) => (m === 'GET' ? { body: 'Fix it.\n\nCloses #1', description: 'Closes #1' } : {})
    await edit(REMOTE.github, { add: [1], remove: [] })
    await edit(REMOTE.gitlab, { add: [1], remove: [] })
    await edit(REMOTE.forgejo, { add: [1], remove: [9] })
    expect(calls.filter((c) => c.method === 'GET')).toHaveLength(3)
    expect(writes()).toEqual([])
  })

  it('a keyword it does not know is Refs', async () => {
    route = (m) => (m === 'GET' ? { body: '' } : {})
    await edit(REMOTE.github, { add: [6], remove: [] }, 'fixes')
    expect(writes()).toEqual(['PATCH /repos/team/app/pulls/7 {"body":"Refs #6"}'])
  })

  it('refuses Azure, Bitbucket, an empty change and a bad number, before any call', async () => {
    await expect(edit(REMOTE.azure, { add: [1], remove: [] })).rejects.toThrow(/do not link issues/)
    await expect(edit(REMOTE.bitbucket, { add: [1], remove: [] })).rejects.toThrow(/do not link issues/)
    await expect(edit(REMOTE.github, { add: [], remove: [] })).rejects.toThrow('Nothing to change.')
    await expect(call('hosting:editPrIssueLinks', REMOTE.github, 0, { add: [1], remove: [] }, 'refs')).rejects.toThrow(
      'Invalid pull request number.'
    )
    expect(calls).toEqual([])
  })
})

describe('creating a pull request with issues', () => {
  it('Forgejo sends the description it is given, link lines included', async () => {
    route = (m) => (m === 'POST' ? { number: 3, html_url: `${FORGEJO}/team/app/pulls/3` } : [])
    const res = await call<CreatePrResult>('hosting:createPR', REMOTE.forgejo, {
      title: 'T',
      body: addIssueLinks('B', [9], 'forgejo', 'refs'),
      source: 'f',
      target: 'main',
      draft: false
    })
    expect(res.number).toBe(3)
    const post = calls.find((c) => c.method === 'POST')!
    expect((post.body as { body?: string }).body).toBe('B\n\nRefs #9')
  })
})

describe('a comment on each linked item', () => {
  const comment = (remote: string, ids: unknown, body: unknown = 'PR: https://x/57'): Promise<ItemCommentFailure[]> =>
    call('hosting:commentOnLinkedItems', remote, ids, body)

  it.each([
    ['github', '/repos/team/app/issues/12/comments'],
    ['gitlab', '/api/v4/projects/group%2Fapp/issues/12/notes'],
    ['forgejo', '/api/v1/repos/team/app/issues/12/comments']
  ] as const)('%s: posts it on the issue', async (host, path) => {
    expect(await comment(REMOTE[host], [12, 12, -1, 'x'])).toEqual([])
    expect(writes()).toEqual([`POST ${path} ${JSON.stringify({ body: 'PR: https://x/57' })}`])
  })

  it("azure: posts Markdown in the work item's own project, not the repository's", async () => {
    route = (method) => (method === 'GET' ? { fields: { 'System.TeamProject': 'Other Team' } } : {})
    expect(await comment(REMOTE.azure, [12])).toEqual([])
    expect(writes()).toEqual([
      `POST /acme/Other%20Team/_apis/wit/workItems/12/comments ${JSON.stringify({ text: 'PR: https://x/57' })}`
    ])
    expect(searches.at(-1)).toBe('?format=markdown&api-version=7.1-preview.4')
  })

  it('goes on after a refusal, and says which one and why, once each', async () => {
    route = (_m, path) => (path.includes('/12/') ? refusal(403, { message: 'Resource not accessible by personal access token' }) : {})
    const failed = await comment(REMOTE.github, [12, 13])
    expect(failed).toHaveLength(1)
    expect(failed[0]).toMatchObject({ id: 12, isRefused: true })
    expect(failed[0].error).toContain('Resource not accessible')
    expect(writes()).toHaveLength(2)
  })

  it('a missing issue is not told as a permission problem', async () => {
    route = () => refusal(404, { message: 'Not Found' })
    expect((await comment(REMOTE.gitlab, [12]))[0].isRefused).toBeUndefined()
  })

  it('refuses a host without them, an empty text and an empty list', async () => {
    await expect(comment(REMOTE.bitbucket, [12])).rejects.toThrow(/link no work items/)
    await expect(comment(REMOTE.github, [12], '  ')).rejects.toThrow(/Nothing to comment/)
    await expect(comment(REMOTE.github, [])).rejects.toThrow(/Nothing to comment/)
    expect(writes()).toEqual([])
  })
})
