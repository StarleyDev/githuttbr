import { describe, expect, it } from 'vitest'
import { getMergeDialogOptions, PLAIN_MERGE } from '../src/renderer/src/lib/mergeDialogOptions'

describe('getMergeDialogOptions', () => {
  const last = { commit: 'squash', favour: 'ours', ignoreSpace: 'all', strategy: 'ours' } as Parameters<typeof getMergeDialogOptions>[0]
  it('opens with the last switches used in the repository', () => {
    expect(getMergeDialogOptions(last, false)).toEqual(last)
    expect(getMergeDialogOptions(undefined, false)).toEqual(PLAIN_MERGE)
  })
  it('ignores them when resolving a pull request: a real merge, no side favoured', () => {
    expect(getMergeDialogOptions(last, true)).toEqual({ ...PLAIN_MERGE, commit: 'noFf' })
  })
})
