import { describe, it, expect } from 'vitest'
import type { MergePreviewEntry } from '../src/shared/types'
import {
  getContestedFiles,
  getEntryFiles,
  getListedEntries,
  getMonorepoScopes,
  getPathScope,
  getScopedEntries,
  truncateMiddle,
  type RadarView
} from '../src/renderer/src/lib/conflictRadar'

const DAY = 86_400_000
const NOW = 100 * DAY
const e = (ref: string, status: MergePreviewEntry['status'], files: string[], daysAgo?: number, lastAuthor?: string): MergePreviewEntry => ({
  ref,
  status,
  files,
  lastCommitAt: daysAgo === undefined ? undefined : NOW - daysAgo * DAY,
  lastAuthor
})
const view = (over: Partial<RadarView> = {}): RadarView => ({
  scope: null, verdict: 'all', file: null, query: '', sort: 'conflicts', ...over
})

const entries = [
  e('origin/a', 'conflict', ['apps/web/src/x.ts', 'package-lock.json', 'libs/core/y.ts'], 2, 'Ana'),
  e('origin/b', 'conflict', ['apps/web/src/x.ts'], 40, 'Bruno'),
  e('c', 'clean', [], 5),
  e('d', 'merged', [], 200),
  e('e', 'conflict', ['libs/core/y.ts'])
]

describe('monorepo scope', () => {
  it('names the project a path sits in, and lists the contested ones when there are two or more', () => {
    expect(getPathScope('apps/web/src/x.ts')).toBe('apps/web')
    expect(getPathScope('README.md')).toBeNull()
    expect(getPathScope('src/apps/x.ts')).toBeNull()
    expect(getMonorepoScopes(entries)).toEqual(['apps/web', 'libs/core'])
    expect(getMonorepoScopes([entries[1]])).toEqual([])
  })
})

describe('all-branches view', () => {
  it('scopes counts by project, then filters the list by verdict, file and text', () => {
    // Every branch counts, however old: the age is shown, never used to hide one.
    expect(getScopedEntries(entries, view())).toHaveLength(entries.length)
    const web = getScopedEntries(entries, view({ scope: 'apps/web' }))
    expect(web.map((x) => x.ref)).toEqual(['origin/a', 'origin/b'])
    const all = getScopedEntries(entries, view())
    expect(getListedEntries(all, view({ verdict: 'clean' })).map((x) => x.ref)).toEqual(['c'])
    expect(getListedEntries(all, view({ file: 'libs/core/y.ts' })).map((x) => x.ref)).toEqual(['origin/a', 'e'])
    expect(getListedEntries(all, view({ query: 'bruno' })).map((x) => x.ref)).toEqual(['origin/b'])
    expect(getListedEntries(all, view({ sort: 'recent' }))[0].ref).toBe('origin/a')
  })

  it('ranks contested files by how many branches fight over them, following the project', () => {
    const all = getScopedEntries(entries, view())
    const files = getContestedFiles(all, view())
    expect(files[0]).toEqual({ path: 'apps/web/src/x.ts', refs: ['origin/a', 'origin/b'] })
    expect(getContestedFiles(all, view({ scope: 'libs/core' })).map((f) => f.path)).toEqual(['libs/core/y.ts'])
    expect(getEntryFiles(entries[0], { scope: 'libs/core' })).toEqual(['libs/core/y.ts'])
    expect(getEntryFiles(entries[0], { scope: null })).toHaveLength(3)
  })

  it('shortens long refs in the middle', () => {
    expect(truncateMiddle('short', 10)).toBe('short')
    const t = truncateMiddle('origin/feature/11906-basic-token-remote-config', 24)
    expect(t).toHaveLength(24)
    expect(t.startsWith('origin/feat')).toBe(true)
    expect(t.endsWith('config')).toBe(true)
  })
})
