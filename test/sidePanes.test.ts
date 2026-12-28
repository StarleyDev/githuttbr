import { describe, it, expect } from 'vitest'
import { SIDE_PANES, getSidePaneWidth, type SidePaneId } from '../src/renderer/src/lib/sidePanes'
import { getChangedFileFromPrFile } from '../src/renderer/src/lib/diffFiles'

describe('side pane widths', () => {
  it('opens at the default until the user drags it', () => {
    expect(getSidePaneWidth('rangeDiff', undefined)).toBe(SIDE_PANES.rangeDiff.def)
    expect(getSidePaneWidth('ciRuns', 'wide')).toBe(SIDE_PANES.ciRuns.def)
    expect(getSidePaneWidth('ciRuns', Number.NaN)).toBe(SIDE_PANES.ciRuns.def)
  })

  it('keeps a stored width inside the pane bounds, which may have tightened since', () => {
    expect(getSidePaneWidth('rangeDiff', 9999)).toBe(SIDE_PANES.rangeDiff.max)
    expect(getSidePaneWidth('rangeDiff', 10)).toBe(SIDE_PANES.rangeDiff.min)
    expect(getSidePaneWidth('rangeDiff', 300.6)).toBe(301)
  })

  it('starts every pane narrower than the widths it replaced, inside its own bounds', () => {
    // The fixed widths before panes could be dragged (styles.css). Not prSide: it now holds the
    // merge checklist and its buttons, and opens wider on purpose.
    const before: Partial<Record<SidePaneId, number>> = {
      rangeDiff: 560, ciRuns: 420, branchCleanup: 620, conflictRadar: 430, timeMachine: 350,
      prFiles: 300, issueSide: 240, objects: 250, help: 240, wiki: 220
    }
    for (const [id, size] of Object.entries(SIDE_PANES) as [SidePaneId, (typeof SIDE_PANES)[SidePaneId]][]) {
      expect(size.min).toBeLessThanOrEqual(size.def)
      expect(size.def).toBeLessThanOrEqual(size.max)
      const old = before[id]
      if (old !== undefined) expect(size.def).toBeLessThan(old)
    }
  })
})

describe('changed-files rows from a PR-shaped file', () => {
  it("turns the host's words into git's kinds", () => {
    const row = (status: string): string =>
      getChangedFileFromPrFile({ filename: 'a.ts', status, additions: 3, deletions: 1 }).status
    expect(row('added')).toBe('A')
    expect(row('removed')).toBe('D')
    expect(row('renamed')).toBe('R')
    expect(row('copied')).toBe('C')
    expect(row('modified')).toBe('M')
    expect(row('changed')).toBe('M')
  })

  it('keeps where a renamed file came from, for its tooltip', () => {
    const row = getChangedFileFromPrFile({
      filename: 'src/b.ts', previousFilename: 'src/a.ts', status: 'renamed', additions: 0, deletions: 0
    })
    expect(row).toMatchObject({ path: 'src/b.ts', oldPath: 'src/a.ts', status: 'R' })
  })

  it('keeps the path and the line counts', () => {
    expect(getChangedFileFromPrFile({ filename: 'src/x.ts', status: 'modified', additions: 7, deletions: 2 })).toEqual({
      path: 'src/x.ts',
      status: 'M',
      additions: 7,
      deletions: 2
    })
  })
})
