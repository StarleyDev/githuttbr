import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defaultSettings } from '../src/shared/types'

// A file pasted or dropped into a pull request comment, per host: GitLab,
// Forgejo and Azure DevOps upload it and answer with the Markdown that shows
// it; GitHub and Bitbucket refuse without a request. The real IPC handler runs
// against a fake fetch and a real settings file.

const dir = mkdtempSync(join(tmpdir(), 'githuttbr-pr-attach-'))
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

interface Sent {
  url: string
  method: string
  init?: RequestInit
}
/** [method, URL prefix, status, body]. The first match answers; anything else is 200 {}. */
let routes: Array<[string, string, number, unknown]> = []
const sent: Sent[] = []

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])
const upload = (remote: string, name: unknown, bytes: unknown): Promise<string> =>
  Promise.resolve().then(() => handlers.get('hosting:prUploadAttachment')!({}, '', remote, {}, 7, name, bytes) as Promise<string>)

describe('a file attached to a pull request comment — main', () => {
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
        sent.push({ url, method, init })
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

  const contentType = (s: Sent): string | undefined => (s.init?.headers as Record<string, string> | undefined)?.['Content-Type']

  it('GitLab: a multipart upload to the project, answered with its own Markdown', async () => {
    const at = `${GITLAB}/api/v4/projects/team%2Fapp/uploads`
    routes = [['POST', at, 201, { markdown: '![shot.png](/uploads/abc/shot.png)', url: '/uploads/abc/shot.png' }]]
    expect(await upload(`${GITLAB}/team/app.git`, 'shot.png', PNG)).toBe('![shot.png](/uploads/abc/shot.png)')
    expect(sent).toHaveLength(1)
    const form = sent[0].init?.body as FormData
    expect(form).toBeInstanceOf(FormData)
    expect((form.get('file') as File).name).toBe('shot.png')
    expect((form.get('file') as File).size).toBe(PNG.byteLength)
    // fetch writes the multipart boundary itself; a JSON type would break the upload.
    expect(contentType(sent[0])).toBeUndefined()
  })

  it('Forgejo: attached to the pull request, linked by its download address', async () => {
    const at = `${FORGEJO}/api/v1/repos/team/app/issues/7/assets`
    routes = [['POST', at, 201, { browser_download_url: `${FORGEJO}/attachments/u-1`, name: 'notes.txt' }]]
    expect(await upload(`${FORGEJO}/team/app.git`, 'notes.txt', PNG)).toBe(`[notes.txt](${FORGEJO}/attachments/u-1)`)
    expect(sent[0].url).toBe(`${at}?name=notes.txt`)
    expect(((sent[0].init?.body as FormData).get('attachment') as File).name).toBe('notes.txt')
    expect(contentType(sent[0])).toBeUndefined()
  })

  it('Azure DevOps: the bytes as the body, the name in the path; an image shows inline', async () => {
    const at = 'https://dev.azure.com/acme/proj/_apis/git/repositories/app/pullRequests/7/attachments/'
    routes = [['POST', at, 201, { url: 'https://dev.azure.com/acme/_apis/att/1' }]]
    expect(await upload(AZURE, 'my shot.png', PNG)).toBe('![my shot.png](https://dev.azure.com/acme/_apis/att/1)')
    expect(sent[0].url).toBe(`${at}my%20shot.png?api-version=7.1-preview.1`)
    expect(sent[0].init?.body).toEqual(PNG)
    expect(contentType(sent[0])).toBe('application/octet-stream')
  })

  it('a name from the page is cut to its last part before it is sent', async () => {
    routes = [['POST', `${FORGEJO}/api/v1/`, 201, { browser_download_url: 'https://x/a' }]]
    await upload(`${FORGEJO}/team/app.git`, '../../etc/passwd', PNG)
    expect(sent[0].url).toMatch(/\?name=passwd$/)
  })

  it('GitHub and Bitbucket refuse without a request', async () => {
    await expect(upload(GITHUB, 'a.png', PNG)).rejects.toThrow(/no API to attach/)
    await expect(upload(BB_CLOUD, 'a.png', PNG)).rejects.toThrow(/no API to attach/)
    await expect(upload(`${BBS}/scm/team/app.git`, 'a.png', PNG)).rejects.toThrow(/no API to attach/)
    expect(sent).toEqual([])
  })

  it('what crosses IPC is checked: bytes, not empty, within the bound', async () => {
    await expect(upload(AZURE, 'a.png', 'not bytes')).rejects.toThrow(/Not a file/)
    await expect(upload(AZURE, 'a.png', new Uint8Array())).rejects.toThrow(/empty/)
    await expect(upload(AZURE, 'a.png', new Uint8Array(25 * 1024 * 1024 + 1))).rejects.toThrow(/25 MB/)
    expect(sent).toEqual([])
  })

  it("the host's refusal comes back in its words", async () => {
    routes = [['POST', `${GITLAB}/api/v4/`, 413, { message: 'File is too big (max 10 MB)' }]]
    await expect(upload(`${GITLAB}/team/app.git`, 'big.png', PNG)).rejects.toThrow(/GitLab: File is too big/)
  })
})
