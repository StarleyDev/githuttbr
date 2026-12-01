import { describe, it, expect, vi } from 'vitest'
import { getAutoProfileId, getAzureOrgOfRemote } from '../src/shared/autoProfile'
import { effectiveProfileId } from '../src/renderer/src/lib/repoProfile'

const PROFILES = [
  { id: 'personal', azureOrg: '' },
  { id: 'acme', azureOrg: 'Acme-Corp' },
  { id: 'globex', azureOrg: 'Globex' }
]

describe('Azure organization of a remote', () => {
  it('reads every spelling git accepts', () => {
    expect(getAzureOrgOfRemote('https://dev.azure.com/Acme-Corp/App/_git/app')).toBe('Acme-Corp')
    expect(getAzureOrgOfRemote('https://Acme-Corp@dev.azure.com/Acme-Corp/App/_git/app')).toBe('Acme-Corp')
    expect(getAzureOrgOfRemote('https://acme.visualstudio.com/App/_git/app')).toBe('acme')
    expect(getAzureOrgOfRemote('git@ssh.dev.azure.com:v3/Acme-Corp/App/app')).toBe('Acme-Corp')
    expect(getAzureOrgOfRemote('https://dev.azure.com/Acme%20Corp/App/_git/app')).toBe('Acme Corp')
  })

  it('is none for any other host', () => {
    expect(getAzureOrgOfRemote('https://github.com/acme/app.git')).toBeNull()
    expect(getAzureOrgOfRemote(undefined)).toBeNull()
  })
})

describe('Auto profile', () => {
  it('picks the one profile of the remote organization over the active one', () => {
    expect(getAutoProfileId(PROFILES, 'globex', 'https://acme-corp@dev.azure.com/Acme-Corp/App/_git/app')).toBe('acme')
  })

  it('keeps the active profile when it already belongs to that organization', () => {
    const twice = [...PROFILES, { id: 'acme-2', azureOrg: 'acme-corp' }]
    expect(getAutoProfileId(twice, 'acme-2', 'https://dev.azure.com/Acme-Corp/App/_git/app')).toBe('acme-2')
  })

  it('keeps the active profile when the remote cannot tell', () => {
    expect(getAutoProfileId(PROFILES, 'globex', 'https://github.com/acme/app.git')).toBe('globex')
    expect(getAutoProfileId(PROFILES, 'globex', 'https://dev.azure.com/Initech/App/_git/app')).toBe('globex')
    const twice = [...PROFILES, { id: 'acme-2', azureOrg: 'Acme-Corp' }]
    expect(getAutoProfileId(twice, 'globex', 'https://dev.azure.com/Acme-Corp/App/_git/app')).toBe('globex')
  })

  it('never overrides a bound repository', () => {
    const s = { activeProfileId: 'personal', profiles: PROFILES, repoProfiles: { '/bound': 'globex' } }
    const url = 'https://dev.azure.com/Acme-Corp/App/_git/app'
    expect(effectiveProfileId(s, '/bound', url)).toBe('globex')
    expect(effectiveProfileId(s, '/free', url)).toBe('acme')
    expect(effectiveProfileId(s, '/free')).toBe('personal')
  })
})

describe('push credential on Auto (main)', () => {
  // The reported failure: an unbound Azure repository pushed as whichever
  // profile the last bound repository had made active, which held no
  // credential for its organization — "could not read Password".
  it("sends the remote organization's profile token, not the active one's", async () => {
    const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { app } = await import('electron')
    const { readSettings } = await import('../src/main/settings')
    const { defaultSettings } = await import('../src/shared/types')
    const { profileCredentialForUrl } = await import('../src/main/remoteAuthCheck')

    const dir = mkdtempSync(join(tmpdir(), 'githuttbr-auto-profile-'))
    const getPath = vi.spyOn(app, 'getPath').mockReturnValue(dir)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })))
    try {
      const s = defaultSettings()
      const base = s.profiles[0]
      const profiles = [
        { ...base, id: 'acme', name: 'Acme', azureOrg: 'Acme-Corp', azureToken: 'acme-token' },
        { ...base, id: 'globex', name: 'Globex', azureOrg: 'Globex', azureToken: 'globex-token' }
      ]
      writeFileSync(join(dir, 'githuttbr-keychain.json'), JSON.stringify({ consent: 'declined', explained: true }))
      writeFileSync(
        join(dir, 'githuttbr-settings.json'),
        JSON.stringify({ ...s, onboardingCompleted: true, profiles, activeProfileId: 'globex', repoProfiles: { '/bound': 'globex' } })
      )
      await readSettings()
      const remote = 'https://Acme-Corp@dev.azure.com/Acme-Corp/App/_git/app'
      const free = await profileCredentialForUrl('/free', remote)
      expect(free.credential?.token).toBe('acme-token')
      // A binding still wins, even to a profile of another organization.
      const bound = await profileCredentialForUrl('/bound', remote)
      expect(bound.credential?.token).not.toBe('acme-token')
    } finally {
      vi.unstubAllGlobals()
      getPath.mockRestore()
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('commit signature', async () => {
  const { getCommitIdentity } = await import('../src/renderer/src/lib/repoProfile')
  const s = {
    activeProfileId: 'acme',
    profiles: [
      { id: 'acme', name: 'Acme', gitName: 'Dev', gitEmail: 'dev@acme.example' },
      { id: 'bare', name: 'Bare', gitName: '', gitEmail: '' }
    ],
    repoProfiles: { '/bound': 'bare' },
    repoIdentities: { '/own': { name: 'Dev', email: 'dev@team.acme.example' } }
  }

  it("prefers the repository's own signature over its profile's", () => {
    expect(getCommitIdentity(s, '/own')).toEqual({ name: 'Dev', email: 'dev@team.acme.example', source: 'repo', profileName: 'Acme' })
    // Stored without a trailing slash, found with one.
    expect(getCommitIdentity(s, '/own/')?.source).toBe('repo')
  })

  it("ignores a signature kept but switched off, and keeps it stored", () => {
    const off = { ...s, repoIdentities: { '/own': { name: 'Dev', email: 'dev@team.acme.example', off: true as const } } }
    expect(getCommitIdentity(off, '/own')).toEqual({ name: 'Dev', email: 'dev@acme.example', source: 'profile', profileName: 'Acme' })
  })

  it("falls back to the profile's, and to nothing when neither is complete", () => {
    expect(getCommitIdentity(s, '/other')).toEqual({ name: 'Dev', email: 'dev@acme.example', source: 'profile', profileName: 'Acme' })
    expect(getCommitIdentity(s, '/bound')).toBeNull()
  })
})
