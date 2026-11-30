import { describe, expect, it } from 'vitest'
import { getPrBranchOptions, getPrSourceState } from '../src/renderer/src/lib/prSourceBranch'

const local = (name: string, upstream: string | null = null, ahead = 0) => ({ name, upstream, ahead })
const remote = (r: string, name: string) => ({ remote: r, name, fullName: `${r}/${name}` })

describe('branches a pull request can name', () => {
  it('lists the local ones, then those only on the remote, without the remote prefix', () => {
    const options = getPrBranchOptions(
      [local('main'), local('feat/a')],
      [remote('origin', 'main'), remote('origin', 'feat/b'), remote('upstream', 'feat/c')],
      'origin'
    )
    expect(options).toEqual([
      { value: 'main', kind: 'local' },
      { value: 'feat/a', kind: 'local' },
      { value: 'feat/b', kind: 'remote' }
    ])
  })
})

describe('where the source branch stands', () => {
  const remotes = [remote('origin', 'main'), remote('origin', 'feat/remote'), remote('origin', 'feat/ahead')]
  const locals = [local('main', 'origin/main'), local('feat/local'), local('feat/ahead', 'origin/feat/ahead', 2)]

  it('reads a branch only on the remote from the remote, nothing to pull', () => {
    expect(getPrSourceState('feat/remote', locals, remotes, 'origin')).toEqual({
      state: 'remoteOnly',
      ref: 'origin/feat/remote',
      ahead: 0
    })
  })

  it('says a branch only here needs a push', () => {
    expect(getPrSourceState('feat/local', locals, remotes, 'origin').state).toBe('notPushed')
  })

  it('counts commits not pushed against that same remote branch', () => {
    expect(getPrSourceState('feat/ahead', locals, remotes, 'origin')).toMatchObject({ state: 'ahead', ahead: 2 })
    expect(getPrSourceState('main', locals, remotes, 'origin').state).toBe('synced')
  })
})
