import { describe, it, expect } from 'vitest'
import type { PullRequest, TeammateRadarEntry } from '../src/shared/types'
import {
  NO_CHIPS,
  getBranchOfRef,
  getDefaultDestination,
  getEntryLevel,
  groupFilesByLevel,
  filterRadarEntries,
  groupEntriesByPerson,
  findHotFiles,
  getPersonColor,
  findPrForRef
} from '../src/renderer/src/lib/teammateRadar'

const NOW = 1_800_000_000

function entry(over: Partial<TeammateRadarEntry>): TeammateRadarEntry {
  return {
    ref: 'origin/feat/x', sha: 'abc1234', author: 'Ana', time: NOW - 60, ahead: 1, behind: 0,
    authors: ['Ana'], filesTouched: 1, files: ['a.ts'], overlap: [], shared: [], risk: 'clean', conflictFiles: [], fileAuthors: {},
    ...over
  }
}

function pr(over: Partial<PullRequest>): PullRequest {
  return { id: 1, title: 't', author: 'ana', sourceBranch: 'feat/x', targetBranch: 'main', url: 'u', isDraft: false, ...over }
}

describe('teammate radar logic', () => {
  it('reads the branch out of a remote-tracking ref, and only for a known remote', () => {
    expect(getBranchOfRef('origin/feat/x', ['origin'])).toBe('feat/x')
    expect(getBranchOfRef('feat/x', ['origin'])).toBe('feat/x')
    expect(getBranchOfRef('team/feat/x', ['origin'])).toBe('team/feat/x')
  })

  it('finds the open pull request of a branch and ignores closed ones', () => {
    const open = pr({ id: 2 })
    expect(findPrForRef([pr({ id: 1, state: 'merged' }), open], 'origin/feat/x', ['origin'])).toBe(open)
    expect(findPrForRef([open], 'origin/feat/y', ['origin'])).toBeNull()
  })

  it('picks the remote main or master as the default destination', () => {
    expect(getDefaultDestination(['main'], ['origin/dev', 'origin/main'])).toBe('origin/main')
    expect(getDefaultDestination(['master'], ['upstream/master'])).toBe('upstream/master')
    expect(getDefaultDestination(['main'], [])).toBe('main')
    expect(getDefaultDestination(['dev'], ['origin/dev'])).toBe('')
  })

  it('ranks an entry by its worst collision with the origin', () => {
    expect(getEntryLevel(entry({ risk: 'conflict', shared: ['a.ts'] }))).toBe('conflict')
    expect(getEntryLevel(entry({ shared: ['a.ts'] }))).toBe('shared')
    expect(getEntryLevel(entry({ overlap: ['a.ts'] }))).toBe('shared')
    expect(getEntryLevel(entry({}))).toBe('clean')
  })

  it('filters by period, chips and a search over refs, people and files', () => {
    const fresh = entry({ ref: 'origin/a', shared: ['x.ts'] })
    const old = entry({ ref: 'origin/b', time: NOW - 10 * 86_400, files: ['docs/readme.md'], authors: ['Bruno'] })
    const conflict = entry({ ref: 'origin/c', risk: 'conflict' })
    const all = [fresh, old, conflict]
    const prOf = (e: TeammateRadarEntry): PullRequest | null => (e === conflict ? pr({ awaitingYou: true }) : null)
    const run = (o: Partial<Parameters<typeof filterRadarEntries>[1]>): string[] =>
      filterRadarEntries(all, { query: '', window: 'all', chips: NO_CHIPS, prOf, nowSec: NOW, ...o }).map((e) => e.ref)

    expect(run({ window: '7d' })).toEqual(['origin/a', 'origin/c'])
    expect(run({ chips: { ...NO_CHIPS, shared: true } })).toEqual(['origin/a', 'origin/c'])
    expect(run({ chips: { ...NO_CHIPS, conflict: true } })).toEqual(['origin/c'])
    expect(run({ chips: { ...NO_CHIPS, review: true } })).toEqual(['origin/c'])
    expect(run({ chips: { ...NO_CHIPS, pr: true } })).toEqual(['origin/c'])
    expect(run({ query: 'bruno' })).toEqual(['origin/b'])
    expect(run({ query: 'README' })).toEqual(['origin/b'])
  })

  it('groups each branch once, under its main author, newest person first', () => {
    const groups = groupEntriesByPerson([
      entry({ ref: 'origin/a', authors: ['Ana', 'Bruno'], time: NOW - 100 }),
      entry({ ref: 'origin/b', authors: ['Bruno'], time: NOW - 10 })
    ])
    expect(groups.map((g) => [g.name, g.entries.map((e) => e.ref)])).toEqual([
      ['Bruno', ['origin/b']],
      ['Ana', ['origin/a']]
    ])
  })

  it('reports files two people change, counting people and not the branches that carry them', () => {
    const hot = findHotFiles([
      // An integration branch carrying Ana's change: Ana is not counted twice.
      entry({ ref: 'origin/integration', files: ['a.ts', 'b.ts'], shared: ['a.ts'], fileAuthors: { 'a.ts': ['Ana'], 'b.ts': ['Ana'] } }),
      entry({ ref: 'origin/ana', files: ['b.ts'], fileAuthors: { 'b.ts': ['Ana'] } }),
      entry({ ref: 'origin/bruno', files: ['a.ts'], fileAuthors: { 'a.ts': ['Bruno'] } })
    ])
    expect(hot).toEqual([{ path: 'a.ts', people: ['Ana', 'Bruno'], branches: 2, origin: true }])
  })

  it('narrows the list to the branches changing one file', () => {
    const r = filterRadarEntries([entry({ ref: 'origin/a', files: ['x.ts'] }), entry({ ref: 'origin/b', files: ['y.ts'] })], {
      query: '', file: 'y.ts', window: 'all', chips: NO_CHIPS, prOf: () => null, nowSec: NOW
    })
    expect(r.map((e) => e.ref)).toEqual(['origin/b'])
  })

  it('gives each person a stable colour, and different people different ones', () => {
    expect(getPersonColor('Ana Souza')).toBe(getPersonColor(' ana souza '))
    const colours = new Set(['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio'].map(getPersonColor))
    expect(colours.size).toBeGreaterThan(3)
  })

  it('sorts the files of a branch by how they meet the origin, keeping conflicts it did not list', () => {
    const s = groupFilesByLevel(
      { files: ['b.ts', 'a.ts', 'c.ts', 'd.ts'], shared: ['a.ts', 'b.ts'], conflictFiles: ['z.ts', 'b.ts'] },
      new Set(['a.ts'])
    )
    expect(s).toEqual({ conflict: ['b.ts', 'z.ts'], lines: ['a.ts'], shared: [], other: ['c.ts', 'd.ts'] })
  })

})
