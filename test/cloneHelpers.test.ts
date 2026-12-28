import { describe, it, expect } from 'vitest'
import { getAzureOrgChoices } from '../src/renderer/src/lib/azureOrgs'
import { getMissingCloneTarget } from '../src/renderer/src/lib/missingRepository'
import { isIntegrationLinked } from '../src/renderer/src/lib/integrationLinked'
import { defaultProfile } from '../src/shared/types'

describe('getAzureOrgChoices', () => {
  it("puts the profile's organization first and lists the rest once, ignoring case", () => {
    expect(getAzureOrgChoices('contoso', ['Alpha', 'Contoso', 'beta'])).toEqual(['contoso', 'Alpha', 'beta'])
    expect(getAzureOrgChoices(undefined, ['b', 'a'])).toEqual(['b', 'a'])
    expect(getAzureOrgChoices('  ', [])).toEqual([])
  })
})

describe('getMissingCloneTarget', () => {
  it('clones back into the same parent folder, under the same name', () => {
    expect(getMissingCloneTarget('/home/me/work/app')).toEqual({ dir: '/home/me/work', name: 'app' })
    expect(getMissingCloneTarget('/home/me/work/app/')).toEqual({ dir: '/home/me/work', name: 'app' })
    expect(getMissingCloneTarget('C:\\work\\app')).toEqual({ dir: 'C:\\work', name: 'app' })
  })

  it('keeps the root for a repository right under it', () => {
    expect(getMissingCloneTarget('/app')).toEqual({ dir: '/', name: 'app' })
    expect(getMissingCloneTarget('C:\\app')).toEqual({ dir: 'C:\\', name: 'app' })
  })
})

describe('isIntegrationLinked', () => {
  it('reads a token, a credential link, or a GitLab server with one', () => {
    const p = defaultProfile()
    expect(isIntegrationLinked(p, 'azure')).toBe(false)
    expect(isIntegrationLinked({ ...p, azureToken: 'pat' }, 'azure')).toBe(true)
    expect(isIntegrationLinked({ ...p, azureToken: '  ' }, 'azure')).toBe(false)
    expect(isIntegrationLinked({ ...p, links: { github: { source: 'gh' } } } as never, 'github')).toBe(true)
    expect(isIntegrationLinked({ ...p, gitlabServers: [{ url: 'https://git.example', token: 't' }] } as never, 'gitlab')).toBe(true)
  })
})
