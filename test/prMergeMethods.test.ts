import { describe, it, expect } from 'vitest'
import { getAllowedMergeMethods, getEffectiveMergeMethod, getOfferedMergeMethods } from '../src/shared/prMergeMethods'
import { getMergeOverride, type GithubGraphqlPost } from '../src/main/githubGraphql'

describe('merge methods a repository allows', () => {
  it('keeps the allowed ones, and knows nothing when the host left one out', () => {
    expect(getAllowedMergeMethods({ merge: false, squash: true, rebase: false })).toEqual(['squash'])
    expect(getAllowedMergeMethods({ merge: true, squash: true, rebase: true })).toEqual(['merge', 'squash', 'rebase'])
    expect(getAllowedMergeMethods({ merge: false, squash: true })).toBeUndefined()
    expect(getAllowedMergeMethods({ merge: false, squash: false, rebase: false })).toBeUndefined()
  })

  it('offers every method when unknown, never rebase on GitLab', () => {
    expect(getOfferedMergeMethods(undefined, 'github')).toEqual(['merge', 'squash', 'rebase'])
    expect(getOfferedMergeMethods(undefined, 'gitlab')).toEqual(['merge', 'squash'])
  })

  it('starts on the first offered method and drops a pick that is no longer offered', () => {
    expect(getEffectiveMergeMethod(null, ['squash', 'rebase'])).toBe('squash')
    expect(getEffectiveMergeMethod('rebase', ['squash', 'rebase'])).toBe('rebase')
    expect(getEffectiveMergeMethod('merge', ['squash'])).toBe('squash')
  })

  it('reads them from the GitHub answer that carries the bypass', async () => {
    const answer = {
      repository: {
        mergeCommitAllowed: false,
        squashMergeAllowed: true,
        rebaseMergeAllowed: false,
        pullRequest: { mergeStateStatus: 'CLEAN', viewerCanMergeAsAdmin: true }
      }
    }
    const post = (async () => answer) as unknown as GithubGraphqlPost
    expect(await getMergeOverride(post, 'o', 'r', 1)).toEqual({
      requirementsUnmet: false,
      canBypassRules: false,
      mergeMethods: ['squash']
    })
  })
})
