import { homedir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { isPackaged: true }, ipcMain: { handle: () => undefined } }))
const { isListedKeyPath } = await import('../src/main/ssh')

describe('the key path the renderer names', () => {
  const inSsh = (file: string): string => join(homedir(), '.ssh', file)

  it('takes a public key directly inside the SSH folder', () => {
    expect(isListedKeyPath(inSsh('id_ed25519.pub'))).toBe(true)
  })

  it('refuses options, private keys and files elsewhere', () => {
    expect(isListedKeyPath('-D')).toBe(false)
    expect(isListedKeyPath('-D.pub')).toBe(false)
    expect(isListedKeyPath(inSsh('id_ed25519'))).toBe(false)
    expect(isListedKeyPath(inSsh('sub/id.pub'))).toBe(false)
    expect(isListedKeyPath(`${homedir()}/.ssh/../id.pub`)).toBe(false)
  })
})
