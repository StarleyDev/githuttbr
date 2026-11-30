import { describe, expect, it } from 'vitest'
import type { PrDetail, PrFile } from '../src/shared/types'
import { filterFilesByQuery } from '../src/renderer/src/lib/prFileSearch'
import { applyPrStateChange, isPrStateChangeSettled, type PrStateChange } from '../src/renderer/src/lib/prStateChange'
import {
  getAutoViewedSeconds,
  getFileFingerprint,
  getViewedState,
  keepFileFingerprint,
  setViewedMarks
} from '../src/renderer/src/lib/prViewed'

const file = (filename: string, extra: Partial<PrFile> = {}): PrFile =>
  ({ filename, status: 'modified', additions: 0, deletions: 0, ...extra }) as PrFile

describe('searching the files of a pull request', () => {
  const files = [file('src/api/client.ts'), file('src/api/client.test.ts'), file('docs/readme.md', { previousFilename: 'README.md' })]

  it('keeps every file for an empty query', () => {
    expect(filterFilesByQuery(files, '  ')).toHaveLength(3)
  })

  it('needs every word, in any order and case', () => {
    expect(filterFilesByQuery(files, 'TEST api').map((f) => f.filename)).toEqual(['src/api/client.test.ts'])
  })

  it('finds a renamed file by its old path', () => {
    expect(filterFilesByQuery(files, 'README').map((f) => f.filename)).toEqual(['docs/readme.md'])
  })
})

describe('a pull request right after a write', () => {
  const pr = { state: 'open', merged: false, draft: false } as PrDetail
  const cases: [PrStateChange, Partial<PrDetail>][] = [
    ['merged', { state: 'closed', merged: true }],
    ['closed', { state: 'closed', merged: false }],
    ['draft', { draft: true }]
  ]

  it.each(cases)('shows %s at once, and knows when the host agrees', (change, after) => {
    const shown = applyPrStateChange(pr, change)
    expect(shown).toMatchObject(after)
    expect(isPrStateChangeSettled(pr, change)).toBe(false)
    expect(isPrStateChangeSettled(shown, change)).toBe(true)
  })

  it('reopened and ready undo closed and draft', () => {
    const closedDraft = { ...pr, state: 'closed', draft: true } as PrDetail
    expect(applyPrStateChange(closedDraft, 'reopened').state).toBe('open')
    expect(applyPrStateChange(closedDraft, 'ready').draft).toBe(false)
  })
})

describe('a viewed tick on a diff read on this machine', () => {
  it('still counts once the host list comes back without that diff', () => {
    // Azure DevOps lists no patch; the page reads one locally and swaps the file.
    const fromHost = file('src/app.ts')
    const read = file('src/app.ts', { patch: '@@ -1 +1 @@\n-a\n+b', additions: 1, deletions: 1 })
    keepFileFingerprint(fromHost, read)
    expect(getFileFingerprint(read)).toBe(getFileFingerprint(fromHost))
    const marks = setViewedMarks({}, [read], true)
    // A refresh brings a new object from the host, as it was before the read.
    expect(getViewedState(marks, [file('src/app.ts')]).viewed.has('src/app.ts')).toBe(true)
  })
})

describe('the seconds before a file is marked viewed', () => {
  it('is 5 when unset, and stays between 3 and 300', () => {
    expect(getAutoViewedSeconds(undefined)).toBe(5)
    expect(getAutoViewedSeconds(Number.NaN)).toBe(5)
    expect(getAutoViewedSeconds(1)).toBe(3)
    expect(getAutoViewedSeconds(12.4)).toBe(12)
    expect(getAutoViewedSeconds(9999)).toBe(300)
  })
})
