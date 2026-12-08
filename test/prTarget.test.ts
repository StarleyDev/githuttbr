import { describe, expect, it } from 'vitest'
import { getPrTargetChoice, getPrTargetOptions } from '../src/renderer/src/lib/prTarget'

const remote = (r: string, name: string) => ({ remote: r, name })
const pr = { source: 'feat/login', target: 'develop' }

describe('branches a pull request can be pointed at', () => {
  it('lists the branches of its own remote, less its source and its current target', () => {
    const options = getPrTargetOptions(
      [
        remote('origin', 'HEAD'),
        remote('origin', 'main'),
        remote('origin', 'develop'),
        remote('origin', 'feat/login'),
        remote('origin', 'release/1.2'),
        remote('upstream', 'only-upstream')
      ],
      'origin',
      pr
    )
    expect(options).toEqual(['main', 'release/1.2'])
  })

  it('offers nothing when no configured remote is behind the pull request', () => {
    expect(getPrTargetOptions([remote('origin', 'main')], undefined, pr)).toEqual([])
  })

  it('lists a branch once even when the list repeats it', () => {
    expect(getPrTargetOptions([remote('origin', 'main'), remote('origin', 'main')], 'origin', pr)).toEqual(['main'])
  })
})

describe('what picking a target leads to', () => {
  it('asks to change to a different branch, trimmed', () => {
    expect(getPrTargetChoice('  main ', pr)).toEqual({ kind: 'change', target: 'main' })
  })

  it('does nothing for the current target or an empty field', () => {
    expect(getPrTargetChoice('develop', pr)).toEqual({ kind: 'unchanged' })
    expect(getPrTargetChoice('   ', pr)).toEqual({ kind: 'unchanged' })
  })

  it('refuses the pull request’s own source', () => {
    expect(getPrTargetChoice('feat/login', pr)).toEqual({ kind: 'refused', reason: 'prPage.targetIsSource' })
  })

  it('refuses a name that is not a plain branch name before it reaches the host', () => {
    for (const bad of ['-x', 'a..b', 'with space', 'refs:heads', '@{-1}']) {
      expect(getPrTargetChoice(bad, pr)).toEqual({ kind: 'refused', reason: 'prPage.targetInvalid' })
    }
  })
})
