import { afterEach, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('window', { api: { platform: 'linux' }, addEventListener: () => undefined })
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
const { runAppCommand } = await import('../src/renderer/src/appCommands')
const { useUIStore } = await import('../src/renderer/src/stores/ui')
const { useSettingsStore } = await import('../src/renderer/src/stores/settings')

describe('commands that change tabs, under a dialog', () => {
  const openPageTab = vi.fn()
  useSettingsStore.setState({ openPageTab })
  afterEach(() => {
    openPageTab.mockClear()
    useUIStore.setState({ dialog: null, modal: null })
    vi.stubGlobal('document', undefined)
  })

  it('run when nothing is over the app', () => {
    expect(runAppCommand('vault')).toBe(true)
    expect(openPageTab).toHaveBeenCalledOnce()
  })

  it('do nothing while a dialog of the app is open', () => {
    useUIStore.setState({ dialog: { kind: 'confirm', title: '', message: '', confirmLabel: '', onConfirm: () => undefined } })
    expect(runAppCommand('vault')).toBe(false)
    expect(openPageTab).not.toHaveBeenCalled()
  })

  it('do nothing while a page has its own dialog open', () => {
    vi.stubGlobal('document', { querySelector: (s: string) => (s === '.modal-backdrop' ? {} : null) })
    expect(runAppCommand('repositories')).toBe(false)
    expect(openPageTab).not.toHaveBeenCalled()
  })
})
