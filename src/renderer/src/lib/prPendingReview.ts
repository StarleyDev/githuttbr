import type { PrDiffRevision, PrLineAnchor, PrPendingComment, PrReviewSubmitResult } from '../../../shared/types'
import { getAnchorLine, getAnchorSide, getAnchorStartLine } from '../../../shared/prLineAnchor'
import type { DiffLine } from './diff'

let seq = 0

/** A comment held for the review, with an id nothing else in the list shares, and the diff it was written on. */
export function createPendingComment(
  anchor: PrLineAnchor,
  body: string,
  revision: PrDiffRevision | null = null,
  patch?: string,
  aiFinding?: PrPendingComment['aiFinding']
): PrPendingComment {
  return {
    id: `p${Date.now().toString(36)}${(++seq).toString(36)}`,
    anchor,
    body: body.trim(),
    revision,
    ...(patch !== undefined ? { patch } : {}),
    ...(aiFinding ? { aiFinding } : {})
  }
}

/** The pending comments of one file, in line order — what its diff draws under its lines. */
export function getPendingForFile(pending: readonly PrPendingComment[], path: string): PrPendingComment[] {
  return pending
    .filter((c) => c.anchor.path === path)
    .sort((a, b) => getAnchorLine(a.anchor) - getAnchorLine(b.anchor))
}

/**
 * What stays pending after a submit: the comments the host did not take. The
 * result's `posted` counts from the front of the list sent, so those are the
 * ones gone — a retry never posts a comment twice.
 */
export function getPendingAfterSubmit(
  sent: readonly PrPendingComment[],
  result: PrReviewSubmitResult
): PrPendingComment[] {
  return result.reviewed ? [] : sent.slice(result.posted)
}

/**
 * A range from where a draft was opened to a line clicked with Shift, on the
 * same file and side; null when the click cannot make one (another file,
 * the other side of the diff, or the same line). The anchor of the range is
 * its last line — where every host hangs the comment.
 */
export function extendAnchorToRange(draft: PrLineAnchor, clicked: PrLineAnchor): PrLineAnchor | null {
  if (draft.path !== clicked.path || getAnchorSide(draft) !== getAnchorSide(clicked)) return null
  const first = Math.min(getAnchorStartLine(draft), getAnchorLine(clicked))
  const ends = [getAnchorLine(draft), getAnchorLine(clicked)]
  const lastIsClicked = getAnchorLine(clicked) >= getAnchorLine(draft)
  const last = lastIsClicked ? clicked : draft
  if (first === Math.max(...ends)) return null
  return { path: last.path, ...(last.oldPath ? { oldPath: last.oldPath } : {}), kind: last.kind, oldLine: last.oldLine, newLine: last.newLine, startLine: first }
}

/**
 * Whether a range stays inside one hunk of the file's diff. GitHub refuses a
 * comment whose first and last lines are in different hunks — and in a review
 * sent as one, that refusal takes every other comment down with it. A single
 * line, or a range whose lines are not in this diff, answers as it can: true
 * for the first, false for the second.
 */
export function isRangeInOneHunk(lines: readonly DiffLine[], range: PrLineAnchor): boolean {
  if (range.startLine === undefined) return true
  const old = getAnchorSide(range) === 'old'
  const hunkOf = (n: number): number | undefined =>
    lines.find((l) => (old ? (l.kind === 'del' || l.kind === 'ctx') && l.oldNo === n : (l.kind === 'add' || l.kind === 'ctx') && l.newNo === n))
      ?.hunkIdx
  const first = hunkOf(range.startLine)
  return first !== undefined && first === hunkOf(getAnchorLine(range))
}
