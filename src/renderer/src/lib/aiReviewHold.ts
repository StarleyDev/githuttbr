import type { PrPendingComment } from '../../../shared/types'
import type { HeldReview, PrViewState } from './prViewState'

/**
 * An AI review kept in the user's own pull request review: which of its
 * findings wait there, and which went when that review was sent. Without it
 * the same finding could be kept twice, or kept and then published as well.
 */

type HoldState = Pick<PrViewState, 'pending' | 'editingPending' | 'heldReviews' | 'comment'>

/** The findings of a review waiting in the pull request's page; one removed there is free again. */
export function getHeldFindingIds(state: HoldState | undefined, reviewId: string): Set<string> {
  const ids = new Set<string>()
  if (!state) return ids
  for (const c of [...state.pending, ...(state.editingPending ? [state.editingPending] : [])])
    if (c.aiFinding?.reviewId === reviewId) ids.add(c.aiFinding.findingId)
  for (const held of getHeldInText(state.heldReviews, state.comment))
    if (held.reviewId === reviewId) for (const id of held.findingIds) ids.add(id)
  return ids
}

const getTextLines = (text: string): string[] => text.split('\n').map((l) => l.trim()).filter((l) => /[\p{L}\p{N}]/u.test(l))

/**
 * The reviews whose text is still in the box. It may have been edited, so one
 * line left is enough; the user's own words alone hold no review.
 */
export function getHeldInText(held: readonly HeldReview[], text: string): HeldReview[] {
  const lines = new Set(getTextLines(text))
  const own = held.map((h) => ({ held: h, lines: getTextLines(h.text) }))
  // A line two reviews share (the same author and verdict) does not say which one is there.
  return own
    .filter((x) => x.lines.some((l) => lines.has(l) && !own.some((o) => o !== x && o.held.reviewId !== x.held.reviewId && o.lines.includes(l))))
    .map((x) => x.held)
}

/** Its general comment is in the comment box. Taking it out lets it go. */
export function isGeneralHeld(state: HoldState | undefined, reviewId: string): boolean {
  return !!state && getHeldInText(state.heldReviews, state.comment).some((h) => h.reviewId === reviewId)
}

export interface SentFindings {
  reviewId: string
  publishedIds: string[]
  /** The general comment went too: the review counts as published. */
  isGeneral: boolean
}

/** What to record on each AI review after these comments (and the comment box, when `sentText` is not null) reached the host. */
export function getSentFindings(
  comments: readonly Pick<PrPendingComment, 'aiFinding'>[],
  held: readonly HeldReview[],
  sentText: string | null
): SentFindings[] {
  const byReview = new Map<string, SentFindings>()
  const entryOf = (reviewId: string): SentFindings => {
    const entry = byReview.get(reviewId) ?? { reviewId, publishedIds: [], isGeneral: false }
    byReview.set(reviewId, entry)
    return entry
  }
  for (const { aiFinding } of comments) if (aiFinding) entryOf(aiFinding.reviewId).publishedIds.push(aiFinding.findingId)
  for (const h of sentText === null ? [] : getHeldInText(held, sentText)) {
    const entry = entryOf(h.reviewId)
    entry.publishedIds.push(...h.findingIds)
    entry.isGeneral = true
  }
  return [...byReview.values()]
}
