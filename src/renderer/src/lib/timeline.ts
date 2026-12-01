import type { TimelineKind, TimelineSources, TimelineSourceEntry } from '../../../shared/types'
import type { TranslationKey } from '../i18n'

/**
 * The Time Machine's pure logic: merging git's four sources into one
 * chronology, filtering it, resolving "jump to", and deciding which dots and
 * labels the track has room for. No React, no IPC — tested in pureLogic.test.ts.
 */

/** One point on the Time Machine's track. */
export interface TimelineEvent {
  /** Stable per point: kind, ref and sha — a sha alone repeats across sources. */
  id: string
  kind: TimelineKind
  sha: string
  shortSha: string
  /** `HEAD@{3}`, `stash@{0}`, a tag's name; '' for a commit HEAD's reflog no longer names. */
  ref: string
  /** Git's word: `commit`, `merge`, `reset`, `commit (amend)`, `checkout`, `stash`, `tag`. */
  action: string
  note: string
  subject: string
  author: string
  /** Unix seconds. */
  date: number
  additions: number
  deletions: number
  /** The paths it changed (capped in main). Empty when unknown. */
  files: string[]
  /** It changed the tracked file — always true outside file mode. */
  touches: boolean
}

export type TimelineFilter = 'all' | 'commit' | 'reflog' | 'stash'

/** The filter tabs, oldest-first in reading order. Keys, not strings: see §3 rule 4. */
export const TIMELINE_FILTERS: { id: TimelineFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'timeMachine.filterAll' },
  { id: 'commit', labelKey: 'timeMachine.filterCommits' },
  { id: 'reflog', labelKey: 'timeMachine.filterReflog' },
  { id: 'stash', labelKey: 'timeMachine.filterStashes' }
]

/** The legend, in the order the dots are explained. */
export const TIMELINE_KINDS: { kind: TimelineKind; labelKey: TranslationKey }[] = [
  { kind: 'commit', labelKey: 'timeMachine.kindCommit' },
  { kind: 'reflog', labelKey: 'timeMachine.kindReflog' },
  { kind: 'stash', labelKey: 'timeMachine.kindStash' },
  { kind: 'tag', labelKey: 'timeMachine.kindTag' }
]

/** Reflog entries that only repeat a commit already on the track: HEAD moved
 *  forward by committing or merging. Their ref is folded onto the commit. */
const FOLDED_ACTION = /^(commit|commit \(initial\)|commit \(merge\)|merge\b.*)$/

/** When two points share a second, the one git did first reads first. */
const KIND_RANK: Record<TimelineKind, number> = { commit: 0, reflog: 1, stash: 2, tag: 3 }

/**
 * Merge git's sources into one track, oldest first, keeping the newest
 * `limit` points. A reflog entry that only records a commit (or a merge) being
 * made is not a point of its own: its `HEAD@{n}` goes onto that commit. One
 * that records a reset, an amend or a checkout stays — that is the history no
 * branch remembers. In file mode (`file` set), git already chose the commits
 * by that file; any other point stays only when its commit changed the file and
 * is not one of those commits.
 */
export function buildTimeline(
  sources: TimelineSources,
  limit: number,
  file?: string
): { events: TimelineEvent[]; more: boolean } {
  const commits = new Map<string, TimelineSourceEntry>()
  for (const e of sources.entries) if (e.kind === 'commit') commits.set(e.sha, e)
  const refOf = new Map<string, string>()
  const kept: { e: TimelineSourceEntry; seq: number }[] = []
  sources.entries.forEach((e, seq) => {
    if (e.kind === 'reflog' && FOLDED_ACTION.test(e.action) && commits.has(e.sha)) {
      // The newest reflog entry naming the commit wins: entries arrive newest first.
      if (!refOf.has(e.sha)) refOf.set(e.sha, e.ref)
      return
    }
    kept.push({ e, seq })
  })
  const events: TimelineEvent[] = []
  for (const { e } of kept) {
    const stat = sources.stats[e.sha]
    // In file mode a point without a stat did not change the file, and one
    // standing on a commit already on the track (a checkout to it, its tag)
    // would only show the same file again.
    if (file && e.kind !== 'commit' && (!stat || commits.has(e.sha))) continue
    events.push({
      id: `${e.kind}:${e.ref}:${e.sha}`,
      kind: e.kind,
      sha: e.sha,
      shortSha: e.sha.slice(0, 7),
      ref: e.kind === 'commit' ? (refOf.get(e.sha) ?? '') : e.ref,
      action: e.action,
      note: e.note,
      subject: e.subject,
      author: e.author,
      date: e.date,
      additions: stat?.additions ?? 0,
      deletions: stat?.deletions ?? 0,
      files: stat?.files ?? [],
      touches: true
    })
  }
  const seqOf = new Map(kept.map(({ e, seq }) => [`${e.kind}:${e.ref}:${e.sha}`, seq]))
  // Sources list newest first, so within one second a higher seq happened earlier.
  events.sort(
    (a, b) =>
      a.date - b.date ||
      KIND_RANK[a.kind] - KIND_RANK[b.kind] ||
      (seqOf.get(b.id) ?? 0) - (seqOf.get(a.id) ?? 0)
  )
  const more = sources.more || events.length > limit
  return { events: events.length > limit ? events.slice(events.length - limit) : events, more }
}

/** Which side of the filter tabs a point falls on. A tag counts under All only. */
function passesKind(e: TimelineEvent, kind: TimelineFilter): boolean {
  return kind === 'all' || e.kind === kind
}

/**
 * The points matching the filter tab and the search box — message, sha, ref,
 * author, git's action word or a file it changed. Case-insensitive. Returns
 * indices into `events`, so the track and the list keep pointing at one array.
 */
export function filterTimeline(events: readonly TimelineEvent[], kind: TimelineFilter, query: string): number[] {
  const q = query.trim().toLowerCase()
  const out: number[] = []
  events.forEach((e, i) => {
    if (!passesKind(e, kind)) return
    if (q && !matchesQuery(e, q)) return
    out.push(i)
  })
  return out
}

function matchesQuery(e: TimelineEvent, q: string): boolean {
  return (
    e.subject.toLowerCase().includes(q) ||
    e.note.toLowerCase().includes(q) ||
    e.sha.startsWith(q) ||
    e.ref.toLowerCase().includes(q) ||
    e.author.toLowerCase().includes(q) ||
    e.action.toLowerCase().includes(q) ||
    e.files.some((f) => f.toLowerCase().includes(q))
  )
}

/** Shapes "jump to" understands. */
const REFLOG_SELECTOR = /^(head|stash)@\{\d+\}$/i
const HEX = /^[0-9a-f]{4,64}$/i
const DATE_LIKE = /^\d{4}-\d{1,2}-\d{1,2}([ t]\d{1,2}:\d{2}(:\d{2})?)?$/i

/**
 * Where "jump to" lands, as an index into `events`, or -1.
 *
 * - `HEAD@{3}` / `stash@{0}` — the point carrying that ref.
 * - A hex prefix of 4+ characters — the newest point on that commit.
 * - A tag's name — that tag.
 * - A date (`2026-11-28`, `2026-11-28 14:00`) — the state the repository was
 *   in at that moment: the newest point at or before it, or the oldest point
 *   when the date predates the track.
 */
export function resolveJump(events: readonly TimelineEvent[], input: string, now = Date.now()): number {
  const q = input.trim()
  if (!q || events.length === 0) return -1
  if (REFLOG_SELECTOR.test(q)) return events.findIndex((e) => e.ref.toLowerCase() === q.toLowerCase())
  const tag = events.findIndex((e) => e.kind === 'tag' && e.ref === q)
  if (tag >= 0) return tag
  if (HEX.test(q)) {
    const lower = q.toLowerCase()
    for (let i = events.length - 1; i >= 0; i--) if (events[i].sha.startsWith(lower)) return i
    // A date is never all hex, so a miss here is a miss.
    if (!DATE_LIKE.test(q)) return -1
  }
  if (DATE_LIKE.test(q)) {
    const when = Date.parse(q.replace(' ', 'T'))
    if (Number.isNaN(when) || when > now + 86400_000 * 365 * 100) return -1
    // A bare day means the end of that day: "how was it on the 28th".
    const end = /^\d{4}-\d{1,2}-\d{1,2}$/.test(q) ? when + 86400_000 - 1 : when
    const secs = Math.floor(end / 1000)
    for (let i = events.length - 1; i >= 0; i--) if (events[i].date <= secs) return i
    return 0
  }
  return -1
}

/** Which points matter most when there is room for only some: the rare kinds. */
const KEEP_RANK: Record<TimelineKind, number> = { tag: 3, stash: 2, reflog: 1, commit: 0 }

/**
 * Which of `kinds.length` evenly spaced points the track can draw without two
 * closer than `minGap` pixels, on a track `width` pixels wide. The selected
 * point and both ends are always kept; elsewhere one point per gap-sized slot
 * survives, preferring tags, then stashes, then reflog entries — the points a
 * reader scans the track for. Anything left too close to a forced point goes.
 * Returns indices in ascending order.
 */
export function thinTrack(kinds: readonly TimelineKind[], width: number, minGap: number, selected: number): number[] {
  const n = kinds.length
  if (n === 0) return []
  if (n === 1) return [0]
  const step = width / (n - 1)
  if (step >= minGap) return kinds.map((_, i) => i)
  const forced = new Set([0, n - 1, selected].filter((i) => i >= 0 && i < n))
  const x = (i: number): number => i * step
  const slots = new Map<number, number>()
  for (let i = 0; i < n; i++) {
    if (forced.has(i)) continue
    const slot = Math.floor(x(i) / minGap)
    const held = slots.get(slot)
    // Higher rank wins; on a tie the newer (higher index) point.
    if (held === undefined || KEEP_RANK[kinds[i]] >= KEEP_RANK[kinds[held]]) slots.set(slot, i)
  }
  const forcedX = [...forced].map(x)
  const kept = [...slots.values()].filter((i) => forcedX.every((fx) => Math.abs(fx - x(i)) >= minGap))
  // Slots are minGap wide, so two winners in neighbouring slots can still sit
  const all = [...kept, ...forced].sort((a, b) => a - b)
  const out: number[] = []
  // closer than minGap: walk left to right and, of two that crowd, keep the
  // forced one, else the rarer kind.
  for (const i of all) {
    const prev = out[out.length - 1]
    if (prev === undefined || x(i) - x(prev) >= minGap) out.push(i)
    else if (forced.has(i)) {
      if (forced.has(prev)) out.push(i)
      else out[out.length - 1] = i
    } else if (!forced.has(prev) && KEEP_RANK[kinds[i]] > KEEP_RANK[kinds[prev]]) out[out.length - 1] = i
  }
  return out
}

/** One step through the track; clamps at both ends. */
export function stepCursor(cursor: number, delta: number, count: number): number {
  if (count === 0) return 0
  return Math.min(count - 1, Math.max(0, cursor + delta))
}

/** The branch name "Create branch from here" proposes. */
export function recoveryBranchName(sha: string): string {
  return `recovery/${sha.slice(0, 7)}`
}

/**
 * What a list row's badge says: git's own word for the point. A commit that
 * only the reflog still has is marked as such, so it never reads like a
 * commit on the track (green) under an amber badge.
 */
export function getBadgeText(e: Pick<TimelineEvent, 'kind' | 'action' | 'ref'>): string {
  if (e.kind === 'tag') return `tag: ${e.ref}`
  if (e.kind === 'reflog' && /^commit\b/.test(e.action) && !e.action.includes('amend')) return `reflog · ${e.action}`
  return e.action
}

/** Where each of `heights` starts, plus the total at the end (length + 1). */
export function getRowOffsets(heights: readonly number[]): number[] {
  const out = new Array<number>(heights.length + 1)
  out[0] = 0
  for (let i = 0; i < heights.length; i++) out[i + 1] = out[i] + heights[i]
  return out
}

/** The rows a viewport over `offsets` shows, with `overscan` extra each side. */
export function getRowsInView(
  offsets: readonly number[],
  scrollTop: number,
  viewHeight: number,
  overscan = 6
): { first: number; last: number } {
  const count = offsets.length - 1
  if (count <= 0) return { first: 0, last: -1 }
  // The last row starting at or above y.
  const rowAt = (y: number): number => {
    let lo = 0
    let hi = count - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (offsets[mid] <= y) lo = mid
      else hi = mid - 1
    }
    return lo
  }
  const first = rowAt(Math.max(0, scrollTop))
  const last = rowAt(scrollTop + viewHeight)
  return { first: Math.max(0, first - overscan), last: Math.min(count - 1, last + overscan) }
}

/** Lines a unified diff removes and adds, its file headers left out. */
export function countDiffLines(diff: string): { additions: number; deletions: number } {
  let additions = 0
  let deletions = 0
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ') || line.startsWith('--- ')) continue
    if (line[0] === '+') additions++
    else if (line[0] === '-') deletions++
  }
  return { additions, deletions }
}

/**
 * A translated sentence cut around its `{placeholders}`, so a caller can style
 * the values without concatenating copy: `'{file} as of {date}'` →
 * `[{ var: 'file' }, { text: ' as of ' }, { var: 'date' }]`. Word order stays
 * the translation's.
 */
export function splitTemplate(template: string): ({ text: string } | { var: string })[] {
  const parts: ({ text: string } | { var: string })[] = []
  let at = 0
  for (const m of template.matchAll(/\{(\w+)\}/g)) {
    if (m.index > at) parts.push({ text: template.slice(at, m.index) })
    parts.push({ var: m[1] })
    at = m.index + m[0].length
  }
  if (at < template.length) parts.push({ text: template.slice(at) })
  return parts
}
