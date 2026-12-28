import { describe, expect, it } from 'vitest'
import { getMergeChecklist, getMergeSummaryKey, getOpenMergeItems } from '../src/renderer/src/lib/prMergeChecklist'

const PR = { draft: false, mergeable: true, target: 'main' }
const NO_CHECKS = { pass: 0, fail: 0, pending: 0, neutral: 0 }
const states = (items: ReturnType<typeof getMergeChecklist>): string[] => items.map((i) => `${i.id}:${i.state}`)

describe('getMergeChecklist', () => {
  it('has nothing open for a clean, approved pull request with passing checks', () => {
    const items = getMergeChecklist(
      PR,
      [{ login: 'alex', state: 'APPROVED' }],
      { pass: 2, fail: 0, pending: 0, neutral: 0 },
      0,
      true
    )
    expect(states(items)).toEqual(['conflicts:done', 'approved:done', 'checks:done'])
    expect(getOpenMergeItems(items)).toEqual([])
  })

  it('names who asked for changes, who is awaited and what is unanswered', () => {
    const items = getMergeChecklist(
      { ...PR, draft: true, mergeable: false },
      [
        { login: 'kalani', state: 'CHANGES_REQUESTED' },
        { login: 'sam', state: 'PENDING' },
        { login: 'lee', state: 'PENDING' },
        { login: 'bo', state: 'COMMENTED' }
      ],
      { pass: 1, fail: 1, pending: 1, neutral: 0 },
      1,
      true
    )
    expect(states(items)).toEqual([
      'draft:blocked',
      'conflicts:blocked',
      'changes:blocked',
      'awaited:waiting',
      'checks:blocked',
      'threads:waiting'
    ])
    expect(items.find((i) => i.id === 'awaited')?.vars).toEqual({ names: 'sam, lee' })
    expect(items.find((i) => i.id === 'threads')?.key).toBe('prMerge.threadOne')
  })

  it('says nothing about checks the host did not report, and waits on an unknown conflict state', () => {
    expect(states(getMergeChecklist({ ...PR, mergeable: null }, [], NO_CHECKS, 0, true))).toEqual(['conflicts:waiting'])
    expect(
      states(getMergeChecklist(PR, [], { pass: 0, fail: 0, pending: 0, neutral: 1 }, 0, true))
    ).toEqual(['conflicts:done'])
  })

  it("keeps the server's own words for a veto, and lists refusals and unmet rules", () => {
    const items = getMergeChecklist(
      { ...PR, mergeBlockers: ['Needs 2 approvals'], mergeRefused: true, requirementsUnmet: true },
      [],
      NO_CHECKS,
      0,
      true
    )
    expect(items.find((i) => i.id === 'blocker-0')).toMatchObject({ state: 'blocked', text: 'Needs 2 approvals' })
    expect(getOpenMergeItems(items).map((i) => i.id)).toEqual(['blocker-0', 'refused', 'unmet'])
  })

  it('waits for checks not read yet, and says when they could not be', () => {
    expect(getOpenMergeItems(getMergeChecklist(PR, [], 'loading', 0, true)).map((i) => i.key)).toEqual(['prMerge.checksLoading'])
    expect(getOpenMergeItems(getMergeChecklist(PR, [], 'failed', 0, true)).map((i) => i.key)).toEqual(['prMerge.checksUnread'])
  })

  it('leaves conflicts out where the host never reports them', () => {
    expect(getMergeChecklist({ ...PR, mergeable: null }, [], NO_CHECKS, 0, false)).toEqual([])
  })

  it('says the server allows the merge only when it did', () => {
    expect(getMergeSummaryKey(PR, 0, false)).toBe('prMerge.summaryReady')
    expect(getMergeSummaryKey(PR, 2, false)).toBe('prMerge.summaryOpen')
    expect(getMergeSummaryKey({ ...PR, mergeable: null }, 0, false)).toBe('prMerge.summaryUnknown')
    expect(getMergeSummaryKey({ ...PR, draft: true }, 1, false)).toBe('prMerge.summaryOpenBlocked')
    expect(getMergeSummaryKey(PR, 0, true)).toBe('prMerge.summaryBlocked')
  })
})
