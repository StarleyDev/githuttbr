import type { MergePreviewResult, PrComparison } from '../../../shared/types'
import { splitDiffByFile } from './diffFiles'
import { getCommitSubjectParts, getCommitTypeTone, type CommitTypeTone } from './prCommitSummary'

/**
 * The Create pull request dialog's read-outs, kept apart from the component so
 * they are tested on plain values: the title's type chip and counter, what the
 * pull request brings in, and whether it would merge cleanly.
 */

/** Where a title starts to be cut in lists and notifications — a hint, never a limit. */
export const PR_TITLE_SOFT_LIMIT = 72

export interface PrTitleInfo {
  /** The Conventional Commits type the title starts with; '' when it has none. */
  type: string
  tone: CommitTypeTone
  /** Characters as the host counts them: the trimmed title, an emoji as one. */
  length: number
  limit: number
  over: boolean
}

export function getPrTitleInfo(title: string, limit = PR_TITLE_SOFT_LIMIT): PrTitleInfo {
  const trimmed = title.trim()
  const { type } = getCommitSubjectParts(trimmed)
  const length = [...trimmed].length
  return { type, tone: getCommitTypeTone(type), length, limit, over: length > limit }
}

export interface PrChangeSummary {
  commits: number
  files: number
  additions: number
  deletions: number
}

/** What goes in: the comparison the dialog already ran for its prefill, counted. */
export function getPrChangeSummary(cmp: Pick<PrComparison, 'commits' | 'diff'>): PrChangeSummary {
  let additions = 0
  let deletions = 0
  const files = splitDiffByFile(cmp.diff)
  for (const f of files) {
    additions += f.additions
    deletions += f.deletions
  }
  return { commits: cmp.commits.length, files: files.length, additions, deletions }
}

/**
 * Whether merging the source into the target would conflict, from Conflict
 * Radar's in-memory merge: `merged` when the target already holds it all,
 * `unknown` when git could not tell (an old git, an unknown ref).
 */
export type PrMergeOutlook = 'clean' | 'conflict' | 'merged' | 'unknown'

export function getPrMergeOutlook(
  result: Pick<MergePreviewResult, 'entries'> | null,
  ref: string
): { outlook: PrMergeOutlook; files: string[] } {
  const entry = result?.entries.find((e) => e.ref === ref)
  if (!entry || entry.status === 'error') return { outlook: 'unknown', files: [] }
  return { outlook: entry.status, files: entry.status === 'conflict' ? entry.files : [] }
}
