/**
 * Every page's side column — a list beside a detail, a nav beside a document —
 * shares one rule: it starts narrow and the user drags it wider. One table here
 * so the sizes stay consistent from page to page and the clamping is testable.
 */
export type SidePaneId =
  | 'rangeDiff'
  | 'rangeDiffFiles'
  | 'ciRuns'
  | 'aiReviews'
  | 'branchCompare'
  | 'branchCleanup'
  | 'conflictRadar'
  | 'conflictRadarBranches'
  | 'verticalTabs'
  | 'localCi'
  | 'prPreview'
  | 'bisect'
  | 'todos'
  | 'snapshots'
  | 'snapshotFiles'
  | 'teammateRadar'
  | 'teammateRadarFiles'
  | 'codeSearch'
  | 'timeMachine'
  | 'timeMachineFiles'
  | 'prFiles'
  | 'prSide'
  | 'issueSide'
  | 'objects'
  | 'wiki'

export interface SidePaneSize {
  /** Width in px the pane opens at, and returns to on a double-click. */
  def: number
  min: number
  max: number
  /** The pane sits right of its handle (a details column), so dragging right shrinks it. */
  end?: boolean
}

export const SIDE_PANES: Record<SidePaneId, SidePaneSize> = {
  rangeDiff: { def: 360, min: 260, max: 560 },
  rangeDiffFiles: { def: 240, min: 180, max: 420 },
  ciRuns: { def: 320, min: 240, max: 520 },
  branchCompare: { def: 300, min: 240, max: 480 },
  aiReviews: { def: 340, min: 260, max: 520 },
  branchCleanup: { def: 400, min: 280, max: 620 },
  conflictRadar: { def: 340, min: 260, max: 520 },
  // The branch list beside a pair, to switch branch without going back.
  conflictRadarBranches: { def: 300, min: 300, max: 560 },
  verticalTabs: { def: 200, min: 200, max: 420 },
  localCi: { def: 320, min: 240, max: 520 },
  prPreview: { def: 340, min: 260, max: 540 },
  bisect: { def: 340, min: 240, max: 540 },
  todos: { def: 380, min: 260, max: 620 },
  snapshots: { def: 300, min: 220, max: 480 },
  snapshotFiles: { def: 280, min: 200, max: 520 },
  // The radar's two columns open at their minimum: the detail is what the page is for.
  teammateRadar: { def: 300, min: 300, max: 560 },
  teammateRadarFiles: { def: 200, min: 200, max: 560 },
  codeSearch: { def: 420, min: 280, max: 700 },
  timeMachine: { def: 300, min: 240, max: 480 },
  timeMachineFiles: { def: 280, min: 200, max: 520 },
  prFiles: { def: 260, min: 200, max: 480 },
  prSide: { def: 320, min: 260, max: 480, end: true },
  issueSide: { def: 220, min: 180, max: 360, end: true },
  objects: { def: 220, min: 180, max: 400 },
  wiki: { def: 200, min: 160, max: 360 }
}

/**
 * The bounds of the right panel (details, chat). "Split commit" and "Edit this
 * commit" draw their right column at the same stored width, so it matches the
 * panel it stands in for and a drag in any of them resizes all three.
 */
export const DETAILS_PANEL_BOUNDS = { min: 300, max: 720 } as const

/**
 * The width to draw `id` at: the stored one when it is a usable number, held
 * inside the pane's bounds (they may have tightened since it was saved), else
 * the default.
 */
export function getSidePaneWidth(id: SidePaneId, stored: unknown): number {
  const { def, min, max } = SIDE_PANES[id]
  if (typeof stored !== 'number' || !Number.isFinite(stored)) return def
  return Math.min(max, Math.max(min, Math.round(stored)))
}
