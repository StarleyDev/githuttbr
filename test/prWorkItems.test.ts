import { describe, it, expect, vi, beforeAll, beforeEach, afterAll, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings, type CreatePrResult, type PrPickerOptions } from '../src/shared/types'

// Azure Boards work items on a pull request: linked in the create request, and
// linked or unlinked on an open one through the work item's relations. Real IPC
// handlers, a fake fetch, a borrowed git credential (no token in Settings).

const dir = mkdtempSync(join(tmpdir(), 'githuttbr-pr-work-items-'))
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

/** The tokens the credential helper hands out, in order; the last one repeats. */
let minted: string[] = ['borrowed-pat']
let mintCount = 0
const forgetCredential = vi.fn(async () => undefined)
vi.mock('../src/main/credentials', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/main/credentials')>()
  return {
    ...real,
    apiToken: vi.fn(async () => {
      const token = minted[Math.min(mintCount++, minted.length - 1)]
      return { token, source: 'git', login: 'ana', cred: { protocol: 'https', host: 'example', username: 'ana', password: token } }
    }),
    forgetCredential
  }
})

const BBS = 'https://bitbucket.example.corp'
const REMOTE = {
  github: 'https://github.com/team/app.git',
  azure: 'https://dev.azure.com/acme/proj/_git/app',
  bitbucket: 'https://bitbucket.org/ws/app.git',
  bbs: `${BBS}/scm/proj/app.git`,
  // On the Data Center's server, but not a path any of its repositories has.
  bbsBadPath: `${BBS}/scm/only-one-segment.git`
}

interface Call {
  method: string
  url: string
  auth?: string
  type?: string
  body?: unknown
}
const calls: Call[] = []
type Reply = Response | Record<string, unknown> | unknown[] | undefined
let route: (c: Call, url: URL) => Reply = () => undefined
const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } })

const BASE = { title: 'T', body: 'B', source: 'feature', target: 'main', draft: false }
const call = <R>(channel: string, remote: string, ...args: unknown[]): Promise<R> =>
  Promise.resolve(handlers.get(channel)!({}, '', remote, {}, ...args)) as Promise<R>
const options = (remote: string): Promise<PrPickerOptions> => call('hosting:prPickerOptions', remote)
const create = (remote: string, extra: Record<string, unknown> = {}): Promise<CreatePrResult> =>
  call('hosting:createPR', remote, { ...BASE, ...extra })
/** The PAT inside an Azure Basic header. */
const azToken = (auth?: string): string => Buffer.from((auth ?? '').replace(/^Basic /, ''), 'base64').toString().slice(1)

beforeAll(async () => {
  writeFileSync(join(dir, 'githuttbr-keychain.json'), JSON.stringify({ consent: 'declined', explained: true }))
  const base = defaultSettings()
  writeFileSync(
    join(dir, 'githuttbr-settings.json'),
    JSON.stringify({
      ...base,
      onboardingCompleted: true,
      profiles: [{ ...base.profiles[0], bitbucketServers: [{ url: BBS, token: 'tok-bbs', username: 'me' }] }]
    })
  )
  const { readSettings } = await import('../src/main/settings')
  await readSettings()
  const { registerHostingHandlers } = await import('../src/main/hosting')
  registerHostingHandlers()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input)
      const headers = (init?.headers ?? {}) as Record<string, string>
      const c: Call = {
        method: init?.method ?? 'GET',
        url,
        ...(headers.Authorization ? { auth: headers.Authorization } : {}),
        ...(headers['Content-Type'] ? { type: headers['Content-Type'] } : {}),
        ...(init?.body ? { body: JSON.parse(String(init.body)) } : {})
      }
      calls.push(c)
      const r = route(c, new URL(url))
      return r instanceof Response ? r : json(r ?? {})
    })
  )
})
beforeEach(() => {
  forgetCredential.mockClear()
  minted = ['borrowed-pat']
  mintCount = 0
})
afterEach(() => {
  calls.length = 0
  route = () => undefined
})
afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})


const REPO = 'https://dev.azure.com/acme/proj/_apis/git/repositories/app'
const WIT = 'https://dev.azure.com/acme/_apis/wit/workitems'
const ARTIFACT = 'vstfs:///Git/PullRequestId/p-1%2Fr-1%2F7'
const edit = (number: unknown, change: unknown): Promise<number[]> => call('hosting:editPrWorkItems', REMOTE.azure, number, change)

describe('creating an Azure DevOps pull request with work items', () => {
  it('sends them as workItemRefs, ids as strings, bad ones dropped', async () => {
    route = (c, u) => (c.method === 'POST' && u.pathname.endsWith('/pullrequests') ? { pullRequestId: 5 } : undefined)
    const res = await create(REMOTE.azure, { workItems: [12, 12, 0, -3, 1.5, '9', 34] })
    expect(res.number).toBe(5)
    const post = calls.find((c) => c.method === 'POST')!
    expect((post.body as { workItemRefs?: unknown }).workItemRefs).toEqual([{ id: '12' }, { id: '34' }])
  })

  it('without work items the request carries no workItemRefs at all', async () => {
    route = (c, u) => (c.method === 'POST' && u.pathname.endsWith('/pullrequests') ? { pullRequestId: 5 } : undefined)
    await create(REMOTE.azure)
    expect(calls.find((c) => c.method === 'POST')!.body).not.toHaveProperty('workItemRefs')
  })

  it('GitHub ignores them', async () => {
    route = () => ({ html_url: 'https://github.com/team/app/pull/1', number: 1 })
    await create(REMOTE.github, { workItems: [12] })
    expect(JSON.stringify(calls.map((c) => c.body))).not.toContain('12')
  })
})

describe('linking work items to an open Azure DevOps pull request', () => {
  const relations: Record<number, Array<{ rel: string; url: string }>> = {}
  beforeEach(() => {
    relations[12] = []
    relations[34] = [
      { rel: 'Hyperlink', url: 'https://example.com' },
      { rel: 'ArtifactLink', url: 'vstfs:///Git/PullRequestId/p-1/r-1/7' }
    ]
    route = (c, u) => {
      if (u.href.startsWith(`${REPO}/pullrequests/7`)) return { artifactId: ARTIFACT }
      const m = /\/workitems\/(\d+)$/.exec(u.pathname)
      if (m && c.method === 'GET') return { id: Number(m[1]), rev: 3, relations: relations[Number(m[1])] }
      return {}
    }
  })

  it('adds an ArtifactLink with the artifact id from the pull request, as JSON Patch', async () => {
    expect(await edit(7, { add: [12], remove: [] })).toEqual([])
    const patch = calls.find((c) => c.method === 'PATCH')!
    expect(patch.url).toBe(`${WIT}/12?api-version=7.1`)
    expect(patch.type).toBe('application/json-patch+json')
    expect(patch.body).toEqual([
      { op: 'add', path: '/relations/-', value: { rel: 'ArtifactLink', url: ARTIFACT, attributes: { name: 'Pull Request' } } }
    ])
  })

  it('an item already linked is not linked twice', async () => {
    expect(await edit(7, { add: [34], remove: [] })).toEqual([])
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false)
  })

  it('removes the link by its index, guarded by the revision read, matching %2F and / alike', async () => {
    expect(await edit(7, { add: [], remove: [34] })).toEqual([])
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual([
      { op: 'test', path: '/rev', value: 3 },
      { op: 'remove', path: '/relations/1' }
    ])
  })

  it('names the ids refused when some went through', async () => {
    const base = route
    route = (c, u) => (c.method === 'PATCH' && u.pathname.endsWith('/12') ? json({ message: 'no' }, 403) : base(c, u))
    expect(await edit(7, { add: [12], remove: [34] })).toEqual([12])
  })

  it('throws the reason when every one was refused, and forgets no credential', async () => {
    const base = route
    route = (c, u) => (c.method === 'PATCH' ? json({ message: 'TF401027: needs Work Items write' }, 403) : base(c, u))
    await expect(edit(7, { add: [12], remove: [] })).rejects.toThrow()
    expect(forgetCredential).not.toHaveBeenCalled()
  })

  it('refuses an empty change and a bad number before any call', async () => {
    await expect(edit(7, { add: [], remove: [] })).rejects.toThrow('Nothing to change.')
    await expect(edit('7', { add: [12], remove: [] })).rejects.toThrow('Invalid pull request number.')
    expect(calls).toEqual([])
  })
})
