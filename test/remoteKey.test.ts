import { describe, it, expect } from 'vitest'
import { getRemoteKey } from '../src/renderer/src/lib/remoteKey'

describe('getRemoteKey', () => {
  it('keys https and ssh spellings of one GitHub repository the same', () => {
    const k = 'github.com/acme/app'
    expect(getRemoteKey('https://github.com/acme/app.git')).toBe(k)
    expect(getRemoteKey('https://user:tok@github.com/Acme/App')).toBe(k)
    expect(getRemoteKey('git@github.com:acme/app.git')).toBe(k)
    expect(getRemoteKey('ssh://git@github.com:22/acme/app.git')).toBe(k)
  })

  it('keys the three Azure DevOps spellings of one repository the same, decoding spaces', () => {
    const k = 'dev.azure.com/org/my project/_git/repo'
    expect(getRemoteKey('https://org@dev.azure.com/org/My%20Project/_git/repo')).toBe(k)
    expect(getRemoteKey('git@ssh.dev.azure.com:v3/org/My%20Project/repo')).toBe(k)
    expect(getRemoteKey('https://org.visualstudio.com/DefaultCollection/My%20Project/_git/repo')).toBe(k)
    expect(getRemoteKey('https://org.visualstudio.com/My%20Project/_git/repo')).toBe(k)
  })

  it('tells different repositories apart and refuses what is not a URL', () => {
    expect(getRemoteKey('git@github.com:acme/app.git')).not.toBe(getRemoteKey('git@github.com:acme/app2.git'))
    expect(getRemoteKey('')).toBeNull()
    expect(getRemoteKey('not a url')).toBeNull()
  })
})
