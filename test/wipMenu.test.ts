import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FileEntry } from '../src/shared/types'

const ui = vi.hoisted(() => ({ openModal: vi.fn() }))
const actions = vi.hoisted(() => ({
  stash: vi.fn(),
  stageAll: vi.fn(),
  unstageAll: vi.fn(),
  discardChanges: vi.fn()
}))

vi.mock('../src/renderer/src/stores/ui', () => ({ useUIStore: { getState: () => ui } }))
vi.mock('../src/renderer/src/stores/repo', () => ({ repoActions: actions }))
vi.mock('../src/renderer/src/i18n', () => ({ t: (key: string) => key }))

const { getWipMenu } = await import('../src/renderer/src/components/wipMenu')

const file = (path: string): FileEntry => ({ path, index: 'M', workingDir: ' ' }) as unknown as FileEntry

describe('the graph’s right-click on the WIP row', () => {
  beforeEach(() => vi.clearAllMocks())
  const items = (staged: FileEntry[], unstaged: FileEntry[], conflicted: FileEntry[] = []) =>
    getWipMenu('/r', staged, unstaged, conflicted, 'main').filter((i) => !i.separator)

  it('offers stash, stage, unstage, branch and discard, discard last and marked dangerous', () => {
    const menu = items([file('a')], [file('b')])
    expect(menu).toHaveLength(6)
    expect(menu[menu.length - 1].danger).toBe(true)
    expect(menu.every((i) => !i.disabled)).toBe(true)
  })

  it('disables what has nothing to act on', () => {
    const [, , stage, unstage] = items([], [file('b')])
    expect(stage.disabled).toBe(false)
    expect(unstage.disabled).toBe(true)
    const [, , stage2, unstage2] = items([file('a')], [])
    expect(stage2.disabled).toBe(true)
    expect(unstage2.disabled).toBe(false)
  })

  it('discards staged and unstaged changes together, through the confirming action', () => {
    const menu = items([file('a')], [file('b')])
    menu[menu.length - 1].onClick?.()
    expect(actions.discardChanges).toHaveBeenCalledWith('/r', [file('a'), file('b')], { all: true })
  })

  it('creates the branch from the current one, through the usual dialog', () => {
    items([], [file('b')])[4].onClick?.()
    expect(ui.openModal).toHaveBeenCalledWith({ kind: 'create-branch', path: '/r', currentBranch: 'main' })
  })

  it('blocks stashing while a conflict is open, and says why', () => {
    const [all, picked] = items([], [file('b')], [file('c')])
    expect(all.disabled).toBe(true)
    expect(picked.disabled).toBe(true)
    expect(all.title).toBe('wip.stashBlockedByConflicts')
  })
})
