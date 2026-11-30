import { describe, expect, it } from 'vitest'
import { getPrChangeSummary, getPrMergeOutlook, getPrTitleInfo } from '../src/renderer/src/lib/prCreateForm'

describe('the title read-out', () => {
  it('takes the Conventional Commits type with the list chip colour', () => {
    expect(getPrTitleInfo('feat(ui): export the ledger as CSV')).toMatchObject({ type: 'feat', tone: 'green' })
    expect(getPrTitleInfo('fix!: drop the old flag')).toMatchObject({ type: 'fix', tone: 'red' })
    expect(getPrTitleInfo('chore: bump')).toMatchObject({ type: 'chore', tone: 'neutral' })
  })

  it('has no type for a plain subject', () => {
    expect(getPrTitleInfo('Export the ledger')).toMatchObject({ type: '', tone: 'neutral' })
  })

  it('counts the trimmed title, an emoji as one character', () => {
    expect(getPrTitleInfo('  feat: export the ledger as CSV  ').length).toBe(30)
    expect(getPrTitleInfo('✨ feat: x').length).toBe(9)
  })

  it('flags a title past the soft limit without refusing it', () => {
    expect(getPrTitleInfo('a'.repeat(72))).toMatchObject({ over: false, limit: 72 })
    expect(getPrTitleInfo('a'.repeat(73)).over).toBe(true)
    expect(getPrTitleInfo('abcd', 3).over).toBe(true)
  })
})

describe('what goes in', () => {
  const diff = [
    'diff --git a/src/a.ts b/src/a.ts',
    'index 1111111..2222222 100644',
    '--- a/src/a.ts',
    '+++ b/src/a.ts',
    '@@ -1,2 +1,3 @@',
    ' keep',
    '-old',
    '+new',
    '+more',
    'diff --git a/docs/b.md b/docs/b.md',
    'new file mode 100644',
    '--- /dev/null',
    '+++ b/docs/b.md',
    '@@ -0,0 +1 @@',
    '+--- a front matter rule, not a header',
    ''
  ].join('\n')

  it('counts commits, files and lines, not the --- / +++ headers', () => {
    const commits = [{ subject: 'a' }, { subject: 'b' }] as Parameters<typeof getPrChangeSummary>[0]['commits']
    expect(getPrChangeSummary({ commits, diff })).toEqual({ commits: 2, files: 2, additions: 3, deletions: 1 })
  })

  it('is all zeros for an empty comparison', () => {
    expect(getPrChangeSummary({ commits: [], diff: '' })).toEqual({ commits: 0, files: 0, additions: 0, deletions: 0 })
  })
})

describe('the merge outlook', () => {
  const entry = (ref: string, status: 'clean' | 'conflict' | 'merged' | 'error', files: string[] = []) => ({
    ref,
    status,
    files
  })

  it('reads the source ref from the radar result', () => {
    expect(getPrMergeOutlook({ entries: [entry('feat/a', 'clean')] }, 'feat/a')).toEqual({ outlook: 'clean', files: [] })
    expect(getPrMergeOutlook({ entries: [entry('feat/a', 'conflict', ['x.ts'])] }, 'feat/a')).toEqual({
      outlook: 'conflict',
      files: ['x.ts']
    })
    expect(getPrMergeOutlook({ entries: [entry('feat/a', 'merged')] }, 'feat/a').outlook).toBe('merged')
  })

  it('says nothing when git could not tell, or nothing was read yet', () => {
    expect(getPrMergeOutlook({ entries: [entry('feat/a', 'error')] }, 'feat/a').outlook).toBe('unknown')
    expect(getPrMergeOutlook({ entries: [entry('feat/b', 'clean')] }, 'feat/a').outlook).toBe('unknown')
    expect(getPrMergeOutlook(null, 'feat/a').outlook).toBe('unknown')
  })
})
