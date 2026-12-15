import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings, type CreatePrResult, type PrMetaChange, type PrMetaPicks, type PrPickerOptions } from '../src/shared/types'
import { canEditPrMeta, editItems, getLostVerdicts, getPrMetaChange, getUndoChange } from '../src/renderer/src/lib/prMetaEdit'

// Editing reviewers, assignees and labels of an open pull request, per host,
// through the real IPC handlers against a fake fetch: what is read, what each
// edit sends, and that nobody already there is lost along the way.

const dir = mkdtempSync(join(tmpdir(), 'githuttbr-pr-meta-edit-'))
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
let route: (method: string, path: string, body: unknown) => unknown = () => undefined
const refusal = (status: number, body: unknown = {}): Response => new Response(JSON.stringify(body), { status })

const call = <R>(channel: string, remote: string, ...args: unknown[]): Promise<R> =>
  Promise.resolve(handlers.get(channel)!({}, '', remote, { github: 'gh', bitbucket: 'bb', azure: 'az' }, ...args)) as Promise<R>
const read = (remote: string): Promise<PrMetaPicks> => call('hosting:getPrMeta', remote, 7)
const edit = (remote: string, change: PrMetaChange): Promise<string[]> => call('hosting:editPrMeta', remote, 7, change)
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
    const r = route(method, url.pathname, body)
    return r instanceof Response ? r : new Response(JSON.stringify(r ?? {}), { status: 200 })
  })
})
beforeEach(() => {
  calls.length = 0
  route = () => undefined
})
afterAll(() => {
  vi.unstubAllGlobals()
  rmSync(dir, { recursive: true, force: true })
})

describe('GitHub', () => {
  const API = '/repos/team/app'
  it('reads people, teams and labels, with the author', async () => {
    route = () => ({
      user: { login: 'me' },
      requested_reviewers: [{ login: 'ana' }],
      requested_teams: [{ slug: 'core' }],
      assignees: [{ login: 'bob' }],
      labels: [{ name: 'bug', color: 'd73a4a' }]
    })
    expect(await read(REMOTE.github)).toEqual({
      reviewers: [{ id: 'ana', login: 'ana' }, { id: 'team/core', login: 'team/core' }],
      assignees: [{ id: 'bob', login: 'bob' }],
      labels: [{ id: 'bug', name: 'bug', color: '#d73a4a' }],
      authorId: 'me'
    })
  })
  it('asks and takes off reviewers, a team by its slug', async () => {
    await edit(REMOTE.github, { field: 'reviewers', add: ['ana'], remove: ['team/core'] })
    expect(writes()).toEqual([
      `POST ${API}/pulls/7/requested_reviewers {"reviewers":["ana"]}`,
      `DELETE ${API}/pulls/7/requested_reviewers {"reviewers":[],"team_reviewers":["core"]}`
    ])
  })
  it('names an assignee GitHub silently skipped', async () => {
    route = (m) => (m === 'POST' ? { assignees: [{ login: 'Bob' }] } : undefined)
    expect(await edit(REMOTE.github, { field: 'assignees', add: ['bob', 'ghost'], remove: [] })).toEqual(['ghost'])
  })
  it('edits labels, and one already gone is not a failure', async () => {
    route = (m) => (m === 'DELETE' ? refusal(404) : [])
    await edit(REMOTE.github, { field: 'labels', add: ['new'], remove: ['a/b c'] })
    expect(writes()).toEqual([`POST ${API}/issues/7/labels {"labels":["new"]}`, `DELETE ${API}/issues/7/labels/a%2Fb%20c null`])
  })
  it('removes nobody when the new reviewer is refused', async () => {
    route = (m) => (m === 'POST' ? refusal(422, { message: 'Reviews may only be requested from collaborators' }) : undefined)
    await expect(edit(REMOTE.github, { field: 'reviewers', add: ['x'], remove: ['ana'] })).rejects.toThrow(/collaborators/)
    expect(writes()).toHaveLength(1)
  })
})

describe('GitLab', () => {
  it('keeps who was added meanwhile and reports who the plan left out', async () => {
    route = (m) => (m === 'GET' ? { reviewers: [{ id: 1, username: 'a' }, { id: 9, username: 'late' }] } : { reviewers: [{ id: 2, username: 'b' }] })
    expect(await edit(REMOTE.gitlab, { field: 'reviewers', add: ['2'], remove: ['1'] })).toEqual(['9'])
    expect(writes()[0]).toContain('{"reviewer_ids":[9,2]}')
  })
  it('clears the assignees with an empty list', async () => {
    route = (m) => (m === 'GET' ? { assignees: [{ id: 1, username: 'a' }] } : { assignees: [] })
    await edit(REMOTE.gitlab, { field: 'assignees', add: [], remove: ['1'] })
    expect(writes()[0]).toContain('{"assignee_ids":[]}')
  })
  it('sends labels as a difference', async () => {
    await edit(REMOTE.gitlab, { field: 'labels', add: ['x', 'y'], remove: ['z'] })
    expect(writes()[0]).toContain('{"add_labels":"x,y","remove_labels":"z"}')
  })
})

describe('Azure DevOps', () => {
  it('never sends a reviewer who is already there, which would reset their vote', async () => {
    route = (m) => (m === 'GET' ? { value: [{ id: 'r1', vote: 10 }, { id: 'r2' }] } : undefined)
    await edit(REMOTE.azure, { field: 'reviewers', add: ['r1', 'r3'], remove: ['r2'] })
    expect(writes().map((w) => w.replace(/^(\w+) .*\/reviewers/, '$1 '))).toEqual(['PUT /r3 {"id":"r3","vote":0}', 'DELETE /r2 null'])
  })
  it('says whose verdict a removal would lose', async () => {
    route = (_m, p) => (p.endsWith('/reviewers') ? { value: [{ id: 'r1', displayName: 'Ana', vote: -5 }] } : { value: [] })
    expect((await read(REMOTE.azure)).answered).toEqual(['r1'])
  })
  it('has no assignees to edit', async () => {
    await expect(edit(REMOTE.azure, { field: 'assignees', add: ['x'], remove: [] })).rejects.toThrow(/no assignees/)
    expect(calls).toEqual([])
  })
})

describe('Bitbucket', () => {
  it('cloud: sends the whole list read just before', async () => {
    route = (m) => (m === 'GET' ? { title: 'T', reviewers: [{ uuid: '{a}' }, { uuid: '{b}' }] } : undefined)
    await edit(REMOTE.bitbucket, { field: 'reviewers', add: ['{c}'], remove: ['{a}'] })
    expect(writes()).toEqual(['PUT /2.0/repositories/ws/app/pullrequests/7 {"title":"T","reviewers":[{"uuid":"{b}"},{"uuid":"{c}"}]}'])
  })
  it('Data Center: keeps title and description, at the version read', async () => {
    route = (m) => (m === 'GET' ? { version: 4, title: 'T', description: 'D', reviewers: [{ user: { name: 'ana' }, status: 'APPROVED' }] } : undefined)
    expect((await read(REMOTE.bbs)).answered).toEqual(['ana'])
    await edit(REMOTE.bbs, { field: 'reviewers', add: ['bob'], remove: [] })
    expect(calls.at(-1)?.body).toEqual({ version: 4, title: 'T', description: 'D', reviewers: [{ user: { name: 'ana' } }, { user: { name: 'bob' } }] })
  })
})

describe('Forgejo', () => {
  const API = '/api/v1/repos/team/app'
  it('edits all three fields', async () => {
    route = (m) => (m === 'GET' ? { assignees: [{ login: 'a' }] } : undefined)
    await edit(REMOTE.forgejo, { field: 'labels', add: ['3'], remove: ['4'] })
    await edit(REMOTE.forgejo, { field: 'assignees', add: [], remove: ['a'] })
    await edit(REMOTE.forgejo, { field: 'reviewers', add: ['b'], remove: ['c'] })
    expect(writes()).toEqual([
      `POST ${API}/issues/7/labels {"labels":[3]}`,
      `DELETE ${API}/issues/7/labels/4 null`,
      `PATCH ${API}/issues/7 {"assignees":[]}`,
      `POST ${API}/pulls/7/requested_reviewers {"reviewers":["b"]}`,
      `DELETE ${API}/pulls/7/requested_reviewers {"reviewers":["c"]}`
    ])
  })
  it('offers the choices, without the organization labels when the owner is a user', async () => {
    route = (_m, p) => {
      if (p === `${API}/reviewers`) return [{ login: 'me' }, { login: 'ana' }]
      if (p === `${API}/assignees`) return [{ login: 'me' }]
      // With the total, as the server sends it: without one the walk asks for another page.
      if (p === `${API}/labels`)
        return new Response(JSON.stringify([{ id: 3, name: 'bug', color: 'ee0701' }]), { headers: { 'x-total-count': '1' } })
      if (p.endsWith('/user')) return { login: 'me' }
      return refusal(404)
    }
    const o = await call<PrPickerOptions>('hosting:prPickerOptions', REMOTE.forgejo)
    expect(o.partial).toBeUndefined()
    expect(o).toMatchObject({ reviewers: [{ id: 'ana' }], viewer: { id: 'me' }, assignees: [{ id: 'me' }], labels: [{ id: '3', name: 'bug', color: '#ee0701' }], failed: [] })
  })
  it('says the list is short when the organization labels could not be read', async () => {
    route = (_m, p) => (p.includes('/orgs/') ? refusal(403) : p.endsWith('/user') ? { login: 'me' } : [])
    expect((await call<PrPickerOptions>('hosting:prPickerOptions', REMOTE.forgejo)).partial).toEqual(['labels'])
  })
  it('sets the picks of a new pull request, and a refusal does not undo it', async () => {
    route = (m, p) => (p === `${API}/pulls` ? { number: 7, html_url: 'u' } : p.endsWith('/labels') && m === 'POST' ? refusal(403) : undefined)
    const res = await call<CreatePrResult>('hosting:createPR', REMOTE.forgejo, {
      title: 'T', body: '', source: 's', target: 'main', draft: false, reviewers: ['ana'], labels: ['3']
    })
    expect(res).toEqual({ url: 'u', number: 7, metaFailed: ['labels'] })
  })
})

describe('what crosses the process boundary', () => {
  it('refuses an unknown field, an empty edit and a number that is none', async () => {
    await expect(edit(REMOTE.github, { field: 'title' as never, add: ['x'], remove: [] })).rejects.toThrow()
    await expect(edit(REMOTE.github, { field: 'labels', add: [], remove: [] })).rejects.toThrow()
    await expect(call('hosting:getPrMeta', REMOTE.github, '7/../8')).rejects.toThrow()
    expect(calls).toEqual([])
  })
})

describe('the editor’s logic', () => {
  const now: PrMetaPicks = { reviewers: [{ id: 'team/core', login: 'team/core' }], assignees: [], labels: [], authorId: 'bob', answered: ['team/core'] }
  const options = (viewer: string): PrPickerOptions => ({
    supports: { reviewers: true, assignees: true, labels: true },
    reviewers: [{ id: 'ana', login: 'ana' }, { id: 'bob', login: 'bob' }],
    assignees: [], labels: [], failed: [], viewer: { id: viewer, login: viewer }
  })
  it('offers you on someone else’s PR, never the author, and keeps who is there', () => {
    expect(editItems(options('me'), now, 'reviewers').map((i) => i.id)).toEqual(['team/core', 'me', 'ana'])
    expect(editItems(options('bob'), now, 'reviewers').map((i) => i.id)).toEqual(['team/core', 'ana'])
  })
  it('sends only the difference, and knows how to take it back', () => {
    const change = getPrMetaChange('labels', ['a', 'b'], ['b', 'c', 'd'])!
    expect(change).toEqual({ field: 'labels', add: ['c', 'd'], remove: ['a'] })
    expect(getUndoChange(change, ['d'])).toEqual({ field: 'labels', add: ['a'], remove: ['c'] })
    expect(getPrMetaChange('labels', ['a'], ['a'])).toBeNull()
    // GitLab Free kept the new reviewer and dropped the one who was there.
    expect(getUndoChange({ field: 'reviewers', add: ['2'], remove: [] }, ['9'])).toEqual({ field: 'reviewers', add: ['9'], remove: ['2'] })
  })
  it('warns only about a verdict that would be lost', () => {
    expect(getLostVerdicts(now, { field: 'reviewers', add: [], remove: ['team/core'] })).toEqual(['team/core'])
    expect(getLostVerdicts(now, { field: 'reviewers', add: ['x'], remove: [] })).toEqual([])
  })
  it('closes reviewers with the PR, and everything on a finished Azure one', () => {
    const done = { state: 'closed' as const, merged: true }
    const open = { state: 'open' as const, merged: false }
    expect(canEditPrMeta('github', 'reviewers', open)).toBe(true)
    expect(canEditPrMeta('github', 'reviewers', done)).toBe(false)
    expect(canEditPrMeta('github', 'labels', done)).toBe(true)
    expect(canEditPrMeta('azure', 'labels', done)).toBe(false)
    expect(canEditPrMeta('bitbucket', 'labels', open)).toBe(false)
  })
})
