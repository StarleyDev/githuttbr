// The branch cleanup's rules, kept out of the dialog so they can be tested
// against plain data: which reasons a branch has, which rows are listed, which
// are ticked when the dialog opens, and what the confirm has to warn about.
//
// The main process reports facts (gone, merged, last commit, unique commits,
// squash-merged on request); everything that depends on a choice the user
// makes lives here.

import type { TranslationKey } from '../i18n'
import type {
  BranchCleanupCandidate,
  BranchDeleteRequest,
  BranchDeleteResult,
  BranchRestoreRequest
} from '../../../shared/types'

export type CleanupReason = 'gone' | 'merged' | 'squash' | 'stale'

export interface CleanupRow {
  branch: BranchCleanupCandidate
  reasons: CleanupReason[]
  /** The default-branch ref holding its content as a squash merge, once checked. */
  squashedInto: string | null
  /** Commits that would exist nowhere once the branch is gone — and not squash-merged either. */
  risky: boolean
  /** Ticked when the dialog opens. */
  recommended: boolean
}

export const DEFAULT_STALE_MONTHS = 3

/** The newest commit date that still counts as stale, `months` calendar months before `now`. */
export function getStaleCutoff(now: number, months: number): number {
  const d = new Date(now)
  d.setMonth(d.getMonth() - Math.max(1, Math.floor(months)))
  return d.getTime()
}

/** The reasons a branch is a cleanup candidate, in display order. */
export function getCleanupReasons(
  branch: BranchCleanupCandidate,
  staleCutoff: number,
  squashedInto: string | null = null
): CleanupReason[] {
  const reasons: CleanupReason[] = []
  if (branch.gone) reasons.push('gone')
  if (branch.merged) reasons.push('merged')
  else if (squashedInto && branch.uniqueCommits > 0) reasons.push('squash')
  if (branch.lastCommitAt > 0 && branch.lastCommitAt < staleCutoff) reasons.push('stale')
  return reasons
}

/** Whether deleting the branch loses commits nothing else holds, content included. */
export function isCleanupRisky(branch: BranchCleanupCandidate, squashedInto: string | null): boolean {
  return branch.uniqueCommits > 0 && !squashedInto
}

/**
 * Ticked on open: gone, merged or squash-merged, and nothing to lose. Stale
 * alone is only a date — never a reason to delete without looking. A branch
 * sitting exactly on the default branch's tip is merged in git's eyes, but it
 * is far more often one somebody just created and has not committed on yet.
 */
export function isCleanupRecommended(
  branch: BranchCleanupCandidate,
  reasons: CleanupReason[],
  squashedInto: string | null = null
): boolean {
  if (isCleanupRisky(branch, squashedInto)) return false
  if (branch.atMainTip && !branch.gone) return false
  return reasons.includes('gone') || reasons.includes('merged') || reasons.includes('squash')
}

const ORDER: Record<CleanupReason, number> = { gone: 0, merged: 1, squash: 2, stale: 3 }

/**
 * The rows the dialog lists: every gone or merged branch, plus stale ones when
 * the stale filter is on. Recommended rows first, then by name. `squashed`
 * holds what the opt-in squash check found, branch name → ref.
 */
export function getCleanupRows(
  candidates: BranchCleanupCandidate[],
  opts: { now: number; staleMonths: number; includeStale: boolean; squashed?: Map<string, string> }
): CleanupRow[] {
  const cutoff = getStaleCutoff(opts.now, opts.staleMonths)
  const rows: CleanupRow[] = []
  for (const branch of candidates) {
    const squashedInto = opts.squashed?.get(branch.name) ?? null
    const reasons = getCleanupReasons(branch, cutoff, squashedInto)
    const listed = reasons.some((r) => r !== 'stale') || (opts.includeStale && reasons.includes('stale'))
    if (!listed) continue
    rows.push({
      branch,
      reasons,
      squashedInto,
      risky: isCleanupRisky(branch, squashedInto),
      recommended: isCleanupRecommended(branch, reasons, squashedInto)
    })
  }
  return rows.sort(
    (a, b) =>
      Number(b.recommended) - Number(a.recommended) ||
      ORDER[a.reasons[0]] - ORDER[b.reasons[0]] ||
      a.branch.name.localeCompare(b.branch.name)
  )
}

/** The ticks the dialog opens with. */
export function getDefaultCleanupSelection(rows: CleanupRow[]): Set<string> {
  return new Set(rows.filter((r) => r.recommended).map((r) => r.branch.name))
}

/**
 * The rows a "select all" may tick. Never a risky one: losing commits that
 * exist nowhere else takes a tick of its own, row by row.
 */
export function getBulkSelectableRows(rows: CleanupRow[]): CleanupRow[] {
  return rows.filter((r) => !r.risky)
}

/** The gone branches with commits of their own: what a squash check can clear. */
export function getSquashCheckNames(rows: CleanupRow[]): string[] {
  return rows.filter((r) => r.branch.gone && r.risky).map((r) => r.branch.name)
}

/**
 * Rows where every word of the query appears in the name, the upstream, the
 * tip's subject or its sha, case-insensitive.
 */
export function filterCleanupRows(rows: CleanupRow[], query: string): CleanupRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return rows
  return rows.filter((r) => {
    const b = r.branch
    const text = [b.name, b.upstream ?? '', b.subject ?? '', b.sha.slice(0, 12)].join('\n').toLowerCase()
    return words.every((w) => text.includes(w))
  })
}

/**
 * What gets sent to the main process for the ticked rows still listed. A risky
 * row carries the commit count the confirm showed, which is all the main
 * process will let go; a squash-merged one asks it to check the squash again.
 */
export function getDeleteRequests(rows: CleanupRow[], selected: Set<string>): BranchDeleteRequest[] {
  return rows
    .filter((r) => selected.has(r.branch.name))
    .map((r) => ({
      name: r.branch.name,
      sha: r.branch.sha,
      acceptedUnique: r.risky ? r.branch.uniqueCommits : 0,
      ...(r.squashedInto ? { squashMerged: true } : {})
    }))
}

export interface CleanupConfirmSummary {
  count: number
  /** Branches whose commits exist only here, with how many. */
  risky: { name: string; commits: number; capped: boolean }[]
  /**
   * A floor on the commits lost: the largest single branch. Stacked branches
   * share commits, so adding the counts up would overstate it.
   */
  riskyCommitsAtLeast: number
  /** Some branch stopped counting at the cap. */
  riskyCapped: boolean
  /** Squash-merged branches: their content is in the default branch, their commits are not. */
  squashed: number
  /** Everything else: every commit already in the default branch or on a remote branch. */
  safe: number
  /** Ticked rows the list is not showing right now (filtered out, or past the rendered rows). */
  hidden: number
}

/** What the confirm dialog has to say: how many go, and what is lost with them. */
export function getCleanupConfirmSummary(
  rows: CleanupRow[],
  selected: Set<string>,
  visible: Set<string>
): CleanupConfirmSummary {
  const chosen = rows.filter((r) => selected.has(r.branch.name))
  const risky = chosen
    .filter((r) => r.risky)
    .map((r) => ({ name: r.branch.name, commits: r.branch.uniqueCommits, capped: r.branch.uniqueCapped }))
  return {
    count: chosen.length,
    risky,
    riskyCommitsAtLeast: risky.reduce((n, r) => Math.max(n, r.commits), 0),
    riskyCapped: risky.some((r) => r.capped),
    squashed: chosen.filter((r) => r.squashedInto).length,
    safe: chosen.filter((r) => !r.risky && !r.squashedInto).length,
    hidden: chosen.filter((r) => !visible.has(r.branch.name)).length
  }
}

/** Every deleted branch, as the undo has to recreate it. */
export function getRestoreRequests(results: BranchDeleteResult[]): BranchRestoreRequest[] {
  return results
    .filter((r) => r.status === 'deleted')
    .map((r) => ({
      name: r.name,
      sha: r.sha,
      ...(r.upstreamRemote ? { upstreamRemote: r.upstreamRemote } : {}),
      ...(r.upstreamMerge ? { upstreamMerge: r.upstreamMerge } : {})
    }))
}

/** How a cleanup came out, for the toast. */
export function tallyDeleteResults(results: BranchDeleteResult[]): { deleted: number; refused: number; failed: number } {
  let deleted = 0
  let refused = 0
  let failed = 0
  for (const r of results) {
    if (r.status === 'deleted') deleted++
    else if (r.status === 'refused') refused++
    else failed++
  }
  return { deleted, refused, failed }
}

/**
 * The deleted branches with the commit each pointed at, as `git branch -D`
 * prints them — the undo lives in memory only, so this is the record a user
 * can recreate a branch from by hand. At most `limit` entries, plus how many
 * more there were.
 */
export function getDeletedShaList(
  results: BranchDeleteResult[],
  limit = 5
): { entries: { branch: string; sha: string }[]; more: number } {
  const deleted = results.filter((r) => r.status === 'deleted')
  return {
    entries: deleted.slice(0, limit).map((r) => ({ branch: r.name, sha: r.sha.slice(0, 7) })),
    more: Math.max(0, deleted.length - limit)
  }
}

// ─── The cleanup page ────────────────────────────────────────────────────
// The summary strip, the filter pills, the list's order and the inspector's
// verdict. Everything here is counted from the rows the page lists, so the
// numbers on screen and the rows under them always agree.

/** The filter pills above the list. */
export type CleanupPill = 'all' | 'safe' | 'gone' | 'merged' | 'squash' | 'stale' | 'risky'

export const CLEANUP_PILLS: { id: CleanupPill; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'branchCleanup.pillAll' },
  { id: 'safe', labelKey: 'branchCleanup.pillSafe' },
  // Plural: a pill names a group, unlike the chip on a single row.
  { id: 'gone', labelKey: 'branchCleanup.pillGone' },
  { id: 'merged', labelKey: 'branchCleanup.pillMerged' },
  { id: 'squash', labelKey: 'branchCleanup.pillSquash' },
  { id: 'stale', labelKey: 'branchCleanup.pillStale' },
  { id: 'risky', labelKey: 'branchCleanup.pillRisky' }
]

/**
 * Where a row falls in the "what goes / what stays" bar. Each row lands in
 * exactly one: risky first (it holds work), then squash-merged, then safe
 * (gone or merged with nothing to lose), and whatever is left is only stale.
 */
export type CleanupBucket = 'safe' | 'squash' | 'stale' | 'risky'

export function getCleanupBucket(row: CleanupRow): CleanupBucket {
  if (row.risky) return 'risky'
  if (row.reasons.includes('squash')) return 'squash'
  if (row.reasons.includes('gone') || row.reasons.includes('merged')) return 'safe'
  return 'stale'
}

/** Whether a row shows under a pill. "Safe" is every row deleting loses nothing from, squash included. */
export function matchesCleanupPill(row: CleanupRow, pill: CleanupPill): boolean {
  switch (pill) {
    case 'all':
      return true
    case 'safe': {
      const bucket = getCleanupBucket(row)
      return bucket === 'safe' || bucket === 'squash'
    }
    case 'risky':
      return row.risky
    default:
      return row.reasons.includes(pill)
  }
}

export function getCleanupPillCounts(rows: CleanupRow[]): Record<CleanupPill, number> {
  const counts = { all: 0, safe: 0, gone: 0, merged: 0, squash: 0, stale: 0, risky: 0 }
  for (const row of rows) for (const p of CLEANUP_PILLS) if (matchesCleanupPill(row, p.id)) counts[p.id]++
  return counts
}

export interface CleanupSummary {
  /** Rows listed. */
  total: number
  /** Ticked rows still listed. */
  selected: number
  /** Rows per reason; a row with two reasons counts under both. */
  gone: number
  merged: number
  squash: number
  stale: number
  /** The distribution bar: each row in exactly one bucket, summing to `total`. */
  buckets: Record<CleanupBucket, number>
  /** Rows holding commits that exist only here. */
  risky: number
  /** A floor on what those hold: the largest single branch, as the confirm says it. */
  riskyCommitsAtLeast: number
  riskyCapped: boolean
}

/** The summary strip's numbers, from the rows the page lists. */
export function getCleanupSummary(rows: CleanupRow[], selected: Set<string>): CleanupSummary {
  const buckets: Record<CleanupBucket, number> = { safe: 0, squash: 0, stale: 0, risky: 0 }
  let riskyCommitsAtLeast = 0
  let riskyCapped = false
  for (const row of rows) {
    buckets[getCleanupBucket(row)]++
    if (row.risky) {
      riskyCommitsAtLeast = Math.max(riskyCommitsAtLeast, row.branch.uniqueCommits)
      riskyCapped ||= row.branch.uniqueCapped
    }
  }
  const has = (reason: CleanupReason): number => rows.filter((r) => r.reasons.includes(reason)).length
  return {
    total: rows.length,
    selected: rows.filter((r) => selected.has(r.branch.name)).length,
    gone: has('gone'),
    merged: has('merged'),
    squash: has('squash'),
    stale: has('stale'),
    buckets,
    risky: buckets.risky,
    riskyCommitsAtLeast,
    riskyCapped
  }
}

/**
 * The page's order: rows holding work first, so what is held back is the
 * first thing seen, then everything else in `getCleanupRows`' order. Stable.
 */
export function orderCleanupRowsRiskyFirst(rows: CleanupRow[]): CleanupRow[] {
  return [...rows.filter((r) => r.risky), ...rows.filter((r) => !r.risky)]
}

/**
 * The ticks after the list is read again. A row whose branch did not move
 * keeps the tick the user gave it — unless it turned risky since (a squash
 * verdict does not survive a new scan), because a risky tick is only ever
 * given by hand, for the row as it was shown. A new or moved row takes the
 * recommendation.
 */
export function getNextCleanupSelection(
  prevRows: CleanupRow[],
  prevSelected: Set<string>,
  nextRows: CleanupRow[]
): Set<string> {
  const before = new Map(prevRows.map((r) => [r.branch.name, r]))
  const next = new Set<string>()
  for (const row of nextRows) {
    const was = before.get(row.branch.name)
    if (was && was.branch.sha === row.branch.sha) {
      if (prevSelected.has(row.branch.name) && (!row.risky || was.risky)) next.add(row.branch.name)
    } else if (row.recommended) {
      next.add(row.branch.name)
    }
  }
  return next
}

/** A sentence to render: `interp(t(key), vars)`. */
export interface CleanupMessage {
  key: TranslationKey
  vars: Record<string, string | number>
}

export type CleanupTone = 'risky' | 'caution' | 'safe'

/** The inspector's banner: why a branch is listed, and what deleting it costs. */
export interface CleanupVerdict {
  tone: CleanupTone
  title: CleanupMessage
  body: CleanupMessage
}

/**
 * Built from the row's facts alone, so the same branch always reads the same:
 * red when deleting it loses commits, amber when it is safe only in a weaker
 * sense (squash-merged content, a quiet date, a branch nobody used), green
 * when every commit is somewhere else.
 */
export function getCleanupVerdict(
  row: CleanupRow,
  ctx: { mainRef: string; staleMonths: number; squashChecked?: boolean }
): CleanupVerdict {
  const b = row.branch
  const ref = ctx.mainRef
  const upstream = b.upstream ?? ''
  const count = b.uniqueCapped ? `${b.uniqueCommits}+` : b.uniqueCommits
  if (row.risky) {
    return {
      tone: 'risky',
      title: { key: 'branchCleanup.verdictRiskyTitle', vars: { count } },
      // Once the squash check has looked at it and said no, the advice to run it is stale.
      body: b.gone
        ? ctx.squashChecked
          ? { key: 'branchCleanup.verdictRiskyGoneChecked', vars: { count, ref, upstream } }
          : { key: 'branchCleanup.verdictRiskyGone', vars: { count, ref, upstream } }
        : { key: 'branchCleanup.verdictRiskyLocal', vars: { count, ref } }
    }
  }
  if (row.squashedInto) {
    return {
      tone: 'caution',
      title: { key: 'branchCleanup.verdictSquashTitle', vars: { ref: row.squashedInto } },
      body: { key: 'branchCleanup.verdictSquash', vars: { count, ref: row.squashedInto } }
    }
  }
  if (b.atMainTip && !b.gone) {
    return {
      tone: 'caution',
      title: { key: 'branchCleanup.verdictTipTitle', vars: { ref } },
      body: { key: 'branchCleanup.verdictTip', vars: { ref } }
    }
  }
  if (!b.gone && !b.merged) {
    return {
      tone: 'caution',
      title: { key: 'branchCleanup.verdictStaleTitle', vars: { months: ctx.staleMonths } },
      body: { key: 'branchCleanup.verdictStale', vars: {} }
    }
  }
  const into = b.mergedInto ?? ref
  return {
    tone: 'safe',
    title: b.merged
      ? { key: 'branchCleanup.verdictSafeMergedTitle', vars: { ref: into } }
      : { key: 'branchCleanup.verdictSafeRemoteTitle', vars: {} },
    body: b.gone
      ? b.merged
        ? { key: 'branchCleanup.verdictGoneMerged', vars: { upstream, ref: into } }
        : { key: 'branchCleanup.verdictGoneElsewhere', vars: { upstream } }
      : b.mergedInto && b.mergedInto !== ref
        ? { key: 'branchCleanup.verdictMergedLocal', vars: { ref: into } }
        : { key: 'branchCleanup.verdictMerged', vars: { ref: into } }
  }
}

/**
 * The equivalent commands the confirm shows, as information. Every deletion is
 * `git branch -D` after the app's own check (`-d` would test against HEAD and
 * refuse a gone branch); each risky branch gets a line of its own with its sha.
 */
export function getCleanupGitCommands(
  rows: CleanupRow[],
  selected: Set<string>,
  maxNames = 4
): { risky: { name: string; sha: string }[]; safe: string[]; safeMore: number } {
  const chosen = rows.filter((r) => selected.has(r.branch.name))
  const safe = chosen.filter((r) => !r.risky).map((r) => r.branch.name)
  return {
    risky: chosen.filter((r) => r.risky).map((r) => ({ name: r.branch.name, sha: r.branch.sha.slice(0, 7) })),
    safe: safe.slice(0, maxNames),
    safeMore: Math.max(0, safe.length - maxNames)
  }
}

/**
 * The branches a repository can measure its cleanup against: every local
 * branch, then every remote one by its branch name (`origin/develop` offers
 * `develop`), each name once. The scan compares with both copies of the one
 * picked, as it does with the default branch.
 */
export function listCleanupBaseOptions(
  locals: string[],
  remotes: { remote: string; name: string }[]
): { value: string; kind: 'local' | 'remote' }[] {
  const seen = new Set<string>()
  const out: { value: string; kind: 'local' | 'remote' }[] = []
  for (const name of locals) {
    if (seen.has(name)) continue
    seen.add(name)
    out.push({ value: name, kind: 'local' })
  }
  for (const r of remotes) {
    if (r.name === 'HEAD' || seen.has(r.name)) continue
    seen.add(r.name)
    out.push({ value: r.name, kind: 'remote' })
  }
  return out
}
