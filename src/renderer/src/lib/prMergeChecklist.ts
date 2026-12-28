import type { PrDetail } from '../../../shared/types'
import type { TranslationKey } from '../i18n'
import type { CheckState, ReviewerRow } from './prSummary'

/** One line of "What is left to merge": done, in the way, or still being waited for. */
export interface MergeChecklistItem {
  id: string
  state: 'done' | 'blocked' | 'waiting'
  /** The line's copy, or the host's own words (`text`) when only it knows the reason. */
  key?: TranslationKey
  vars?: Record<string, string | number>
  text?: string
  hintKey?: TranslationKey
}

type ChecklistPr = Pick<
  PrDetail,
  'draft' | 'mergeable' | 'target' | 'mergeBlockers' | 'mergeRefused' | 'requirementsUnmet'
>

const getNames = (rows: readonly ReviewerRow[], state: ReviewerRow['state']): string =>
  rows
    .filter((r) => r.state === state)
    .map((r) => r.login)
    .join(', ')

/**
 * What stands between an open pull request and its merge, in the order it is
 * usually dealt with. It gathers what the page already knows and invents
 * nothing: a line shows only when the host said something about it — so an
 * item here may be advice (an unanswered conversation) rather than a rule.
 * Whether the merge is allowed stays the host's answer, never this list's.
 */
export function getMergeChecklist(
  pr: ChecklistPr,
  reviewers: readonly ReviewerRow[],
  /** The counts, or why there are none yet. */
  checks: Record<CheckState, number> | 'loading' | 'failed',
  openThreads: number,
  /** False for a host that never says whether the branches conflict: nothing is being checked there. */
  reportsConflicts: boolean
): MergeChecklistItem[] {
  const items: MergeChecklistItem[] = []
  if (pr.draft) items.push({ id: 'draft', state: 'blocked', key: 'prMerge.draft', hintKey: 'prMerge.draftHint' })

  const vars = { target: pr.target }
  if (pr.mergeable === true) items.push({ id: 'conflicts', state: 'done', key: 'prMerge.noConflicts', vars })
  else if (pr.mergeable === false)
    items.push({ id: 'conflicts', state: 'blocked', key: 'prMerge.conflicts', vars, hintKey: 'prMerge.conflictsHint' })
  else if (reportsConflicts) items.push({ id: 'conflicts', state: 'waiting', key: 'prMerge.conflictsUnknown', vars })

  const approved = getNames(reviewers, 'APPROVED')
  const refusing = getNames(reviewers, 'CHANGES_REQUESTED')
  const awaited = getNames(reviewers, 'PENDING')
  if (approved) items.push({ id: 'approved', state: 'done', key: 'prMerge.approvedBy', vars: { names: approved } })
  if (refusing)
    items.push({
      id: 'changes',
      state: 'blocked',
      key: 'prMerge.changesAskedBy',
      vars: { names: refusing },
      hintKey: 'prMerge.changesHint'
    })
  if (awaited) items.push({ id: 'awaited', state: 'waiting', key: 'prMerge.awaiting', vars: { names: awaited } })

  if (checks === 'loading') items.push({ id: 'checks', state: 'waiting', key: 'prMerge.checksLoading' })
  else if (checks === 'failed')
    items.push({ id: 'checks', state: 'waiting', key: 'prMerge.checksUnread', hintKey: 'prMerge.checksUnreadHint' })
  else {
    const { pass, fail, pending } = checks
    if (fail) items.push({ id: 'checks', state: 'blocked', key: 'prMerge.checksFailed', vars: { n: fail } })
    else if (pending) items.push({ id: 'checks', state: 'waiting', key: 'prMerge.checksRunning', vars: { n: pending } })
    else if (pass) items.push({ id: 'checks', state: 'done', key: 'prMerge.checksPassed', vars: { n: pass } })
  }
  if (openThreads)
    items.push({
      id: 'threads',
      state: 'waiting',
      key: openThreads === 1 ? 'prMerge.threadOne' : 'prMerge.threads',
      vars: { n: openThreads },
      hintKey: 'prMerge.threadsHint'
    })

  pr.mergeBlockers?.forEach((text, i) => items.push({ id: `blocker-${i}`, state: 'blocked', text }))
  if (pr.mergeRefused) items.push({ id: 'refused', state: 'blocked', key: 'prPage.mergeRefused' })
  if (pr.requirementsUnmet)
    items.push({ id: 'unmet', state: 'blocked', key: 'prPage.requirementsUnmet', hintKey: 'prPage.requirementsUnmetLong' })
  return items
}

/**
 * The sentence over the list. That the server allows the merge is said only
 * when it did say so: an unknown answer, or a draft, promises nothing.
 */
export function getMergeSummaryKey(
  pr: Pick<ChecklistPr, 'draft' | 'mergeable'>,
  openCount: number,
  blocked: boolean
): TranslationKey {
  const allowed = pr.mergeable === true && !pr.draft && !blocked
  if (openCount) return allowed ? 'prMerge.summaryOpen' : 'prMerge.summaryOpenBlocked'
  if (allowed) return 'prMerge.summaryReady'
  return blocked ? 'prMerge.summaryBlocked' : 'prMerge.summaryUnknown'
}

/** The lines still open, whatever keeps them so. */
export const getOpenMergeItems = (items: readonly MergeChecklistItem[]): MergeChecklistItem[] =>
  items.filter((i) => i.state !== 'done')
