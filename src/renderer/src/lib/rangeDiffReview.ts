import type { TranslationKey } from '../i18n'
import type { RangeDiffEntry, RangeDiffKind, RefTip } from '../../../shared/types'

/**
 * The "What changed since" page's logic, kept out of React so it can be tested
 * against real `git range-diff` output: what each pair changed, the interdiff
 * split per file, the list's filters and review progress, the reflog track's
 * colours and labels, and the copyable summary.
 */

// ─── The interdiff ──────────────────────────────────────────────────────────

/** One line of an interdiff. `mark` is range-diff's own (+ entered the patch,
 *  − left it); `text` is the patch line it marks, with that patch's own marker.
 *  A `gap` marks lines range-diff skipped between two stretches of one section. */
export type InterdiffLine = { mark: ' ' | '+' | '-'; text: string } | { mark: 'gap'; text: '' }

/** A section of the interdiff: the commit's metadata, its message, or one file. */
export interface InterdiffSection {
  kind: 'metadata' | 'message' | 'file'
  /** The file's path as range-diff spells it, without "(new)"/"(deleted)". Empty for the other kinds. */
  path: string
  lines: InterdiffLine[]
  added: number
  removed: number
  /** The section itself entered or left (a file renamed, added or dropped from the patch). */
  headerChanged: boolean
  /** Any line in or out, counted before blank edges are trimmed for display. */
  changed: boolean
}

const SECTION_LINE = /^ ## (.+) ##$/

function sectionFor(name: string): { kind: InterdiffSection['kind']; path: string } {
  if (name === 'Metadata') return { kind: 'metadata', path: '' }
  if (name === 'Commit message') return { kind: 'message', path: '' }
  // range-diff names a file's section after its path, with the file's status.
  return { kind: 'file', path: name.replace(/ \((?:new|deleted|mode change[^)]*)\)$/, '') }
}

/**
 * Split a pair's interdiff (RangeDiffEntry.body) by section. range-diff gives
 * each pair one diff of two patches: section lines (` ## path ##`) say where a
 * stretch belongs, and each hunk header (`@@ path`) names the section it opens
 * in — so a hunk inside one file carries no section line of its own.
 */
export function parseInterdiff(body: string): InterdiffSection[] {
  const sections: InterdiffSection[] = []
  let cur: InterdiffSection | null = null
  const open = (name: string): InterdiffSection => {
    const { kind, path } = sectionFor(name)
    let s = sections.find((x) => x.kind === kind && x.path === path)
    if (!s) {
      s = { kind, path, lines: [], added: 0, removed: 0, headerChanged: false, changed: false }
      sections.push(s)
    } else if (s.lines.length && s.lines[s.lines.length - 1].mark !== 'gap') {
      s.lines.push({ mark: 'gap', text: '' })
    }
    return s
  }
  for (const raw of body.split('\n')) {
    const hunk = /^@@(?: (.*))?$/.exec(raw)
    if (hunk) {
      cur = open((hunk[1] ?? '').trim() || 'Metadata')
      continue
    }
    const mark = raw[0] === '+' || raw[0] === '-' ? raw[0] : ' '
    const text = raw.slice(1)
    const sec = SECTION_LINE.exec(text)
    if (sec) {
      const next = sectionFor(sec[1])
      // The same section opened by its hunk header just above: no gap needed.
      if (!(cur && cur.kind === next.kind && cur.path === next.path && cur.lines.length === 0)) {
        cur = sections.find((x) => x.kind === next.kind && x.path === next.path) ?? null
        if (!cur) {
          cur = { ...next, lines: [], added: 0, removed: 0, headerChanged: false, changed: false }
          sections.push(cur)
        }
      }
      if (mark !== ' ') cur.headerChanged = cur.changed = true
      continue
    }
    if (!cur) cur = open('Metadata')
    // A patch hunk header with no function context names nothing: drop it.
    if (cur.kind === 'file' && mark === ' ' && text.trim() === '@@') continue
    // range-diff indents the message and metadata by four spaces; read them flush.
    cur.lines.push({ mark, text: cur.kind === 'file' ? text : text.replace(/^ {4}/, '') })
    if (mark === '+') cur.added++
    else if (mark === '-') cur.removed++
    if (mark !== ' ') cur.changed = true
  }
  for (const s of sections) {
    // Trailing blank lines and gaps say nothing; in the message a blank line in
    // or out (the paragraph break git adds) is noise too, so it goes and is uncounted.
    const isFiller = (l: InterdiffLine | undefined): boolean =>
      !!l && (l.mark === 'gap' || (!l.text.trim() && (l.mark === ' ' || s.kind !== 'file')))
    for (let l = s.lines[s.lines.length - 1]; isFiller(l); l = s.lines[s.lines.length - 1]) {
      if (l.mark === '+') s.added--
      else if (l.mark === '-') s.removed--
      s.lines.pop()
    }
    // A gap right at the top, left by a dropped empty hunk header, separates nothing.
    while (s.lines[0]?.mark === 'gap') s.lines.shift()
  }
  return sections
}

/** What a pair changed: nothing but its SHA, its code, its message, or both. */
export type PairChange = 'sha' | 'code' | 'message' | 'both'

/**
 * What changed in a pair, from range-diff's own output. An unchanged pair only
 * got a new SHA. A rewritten one changed its code when a file section of the
 * interdiff has a line in or out, and its message when the message (or the
 * metadata, the author) does. A new or dropped commit has nothing to compare.
 */
export function getPairChange(entry: RangeDiffEntry): PairChange | null {
  if (entry.kind === 'unchanged') return 'sha'
  if (entry.kind !== 'modified') return null
  let code = false
  let message = false
  for (const s of parseInterdiff(entry.body)) {
    if (!s.changed) continue
    if (s.kind === 'file') code = true
    else message = true
  }
  if (code && message) return 'both'
  if (message) return 'message'
  // A rewrite range-diff paired but whose difference sits nowhere we can name
  // is still a change to the patch.
  return 'code'
}

/** A pair's kind as its badge says it. */
export const RANGE_DIFF_KIND_KEY: Record<RangeDiffKind, TranslationKey> = {
  modified: 'rangeDiff.kind.modified',
  added: 'rangeDiff.kind.added',
  removed: 'rangeDiff.kind.removed',
  unchanged: 'rangeDiff.kind.unchanged'
}

export const PAIR_CHANGE_KEY: Record<PairChange, TranslationKey> = {
  sha: 'rangeDiff.change.sha',
  code: 'rangeDiff.change.code',
  message: 'rangeDiff.change.message',
  both: 'rangeDiff.change.both'
}

export interface InterdiffStats {
  /** Files whose patch changed. */
  files: number
  added: number
  removed: number
}

/** The interdiff's size, files only: the message has a tab of its own. */
export function getInterdiffStats(sections: InterdiffSection[]): InterdiffStats {
  const files = sections.filter((s) => s.kind === 'file' && (s.added + s.removed > 0 || s.headerChanged))
  return {
    files: files.length,
    added: files.reduce((n, s) => n + s.added, 0),
    removed: files.reduce((n, s) => n + s.removed, 0)
  }
}

// ─── Pairs, filters and review progress ────────────────────────────────────

/** A pair's identity within one comparison: its two SHAs. */
export function getPairKey(entry: Pick<RangeDiffEntry, 'oldSha' | 'newSha'>): string {
  return `${entry.oldSha ?? '-'}..${entry.newSha ?? '-'}`
}

/** Only these ask for a review: an unchanged commit was read before the push. */
export function needsReview(kind: RangeDiffKind): boolean {
  return kind !== 'unchanged'
}

export type PairFilter = 'all' | 'review' | 'modified' | 'added' | 'removed'

export const PAIR_FILTERS: { id: PairFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'rangeDiff.filter.all' },
  { id: 'review', labelKey: 'rangeDiff.filter.review' },
  { id: 'modified', labelKey: 'rangeDiff.filter.modified' },
  { id: 'added', labelKey: 'rangeDiff.filter.added' },
  { id: 'removed', labelKey: 'rangeDiff.filter.removed' }
]

/** Does a pair pass the filter? "Needs review" is a changed pair not yet ticked. */
export function matchesPairFilter(entry: RangeDiffEntry, filter: PairFilter, reviewed: ReadonlySet<string>): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'review':
      return needsReview(entry.kind) && !reviewed.has(getPairKey(entry))
    default:
      return entry.kind === filter
  }
}

/** How many pairs each filter would show — the numbers on the pills. */
export function getPairFilterCounts(
  entries: RangeDiffEntry[],
  reviewed: ReadonlySet<string>
): Record<PairFilter, number> {
  const out: Record<PairFilter, number> = { all: 0, review: 0, modified: 0, added: 0, removed: 0 }
  for (const e of entries) for (const f of PAIR_FILTERS) if (matchesPairFilter(e, f.id, reviewed)) out[f.id]++
  return out
}

export interface ReviewProgress {
  done: number
  total: number
}

/** "X of Y pairs that changed": rewritten, new and dropped pairs only. */
export function getReviewProgress(entries: RangeDiffEntry[], reviewed: ReadonlySet<string>): ReviewProgress {
  const changed = entries.filter((e) => needsReview(e.kind))
  return { done: changed.filter((e) => reviewed.has(getPairKey(e))).length, total: changed.length }
}

/**
 * The pair to go to after `fromKey` is ticked: the next one down that still
 * needs review, wrapping round to the top; null when none is left.
 */
export function getNextPairToReview(
  entries: RangeDiffEntry[],
  fromKey: string,
  reviewed: ReadonlySet<string>
): RangeDiffEntry | null {
  const at = entries.findIndex((e) => getPairKey(e) === fromKey)
  for (let step = 1; step <= entries.length; step++) {
    const e = entries[(at + step + entries.length) % entries.length]
    if (needsReview(e.kind) && !reviewed.has(getPairKey(e)) && getPairKey(e) !== fromKey) return e
  }
  return null
}

// ─── Reviewed marks in storage ──────────────────────────────────────────────

/**
 * The storage key of one comparison's reviewed pairs: repo + branch + the two
 * tips compared. A new Before or After is a new key, so marks start over by
 * themselves. A key of its own — nothing else is stored under this prefix.
 */
export function getReviewedPairsKey(repoPath: string, branch: string, beforeSha: string, afterSha: string): string {
  return `githuttbr-range-diff-reviewed:${repoPath}\n${branch}\n${beforeSha}..${afterSha}`
}

/** Pair keys from storage; anything unreadable is no marks at all. */
export function parseReviewedPairs(raw: string | null): Set<string> {
  if (!raw) return new Set()
  try {
    const data: unknown = JSON.parse(raw)
    return new Set(Array.isArray(data) ? data.filter((k): k is string => typeof k === 'string') : [])
  } catch {
    return new Set()
  }
}

// ─── The reflog track ───────────────────────────────────────────────────────

/** How a reflog entry moved the branch — the dot's colour on the track. */
export type ReflogKind = 'forced' | 'rebase' | 'reset' | 'move'

export const REFLOG_KINDS: { id: ReflogKind; labelKey: TranslationKey }[] = [
  { id: 'forced', labelKey: 'rangeDiff.legend.forced' },
  { id: 'rebase', labelKey: 'rangeDiff.legend.rebase' },
  { id: 'move', labelKey: 'rangeDiff.legend.move' },
  { id: 'reset', labelKey: 'rangeDiff.legend.reset' }
]

/** The kind of move behind a reflog message (`%gs`). An amend rewrites the
 *  commit it sits on, so it counts with the rebases. */
export function getReflogKind(reason: string): ReflogKind {
  if (/forced-update/.test(reason)) return 'forced'
  if (/^rebase\b/.test(reason) || /^commit \(amend\)/.test(reason)) return 'rebase'
  if (/^reset\b/.test(reason)) return 'reset'
  return 'move'
}

const WHAT: [RegExp, TranslationKey][] = [
  [/forced-update/, 'rangeDiff.what.forced'],
  [/^commit \(amend\)/, 'rangeDiff.what.amend'],
  [/^commit \(merge\)|^merge\b/, 'rangeDiff.what.merge'],
  [/^commit\b/, 'rangeDiff.what.commit'],
  [/^rebase\b/, 'rangeDiff.what.rebase'],
  [/^reset\b/, 'rangeDiff.what.reset'],
  [/^fetch\b/, 'rangeDiff.what.fetch'],
  [/^pull\b/, 'rangeDiff.what.pull'],
  [/^update by push/, 'rangeDiff.what.push'],
  [/^branch: Created/, 'rangeDiff.what.created'],
  [/^cherry-pick\b/, 'rangeDiff.what.cherryPick']
]

/** The few words a track dot says about its move: a key, or null when git
 *  wrote something this list does not know — the caller shows git's own verb. */
export function getReflogWhatKey(reason: string): TranslationKey | null {
  return WHAT.find(([re]) => re.test(reason))?.[1] ?? null
}

/** git's own verb, for a move getReflogWhatKey does not name. */
export function getReflogVerb(reason: string): string {
  return reason.replace(/:.*$/, '').trim()
}

/** Previous positions shown on the track, besides where the branch is now —
 *  the cap the chips had. */
export const TRACK_PREVIOUS_CAP = 5

/** The track's dots, oldest on the left, the branch's current position last. */
export function getTrackTips(tips: RefTip[]): RefTip[] {
  return tips.slice(0, TRACK_PREVIOUS_CAP + 1).reverse()
}

/** `@{n}` — the short form of a reflog selector, as the dot labels it. */
export function getSelectorSuffix(selector: string): string {
  return /@\{\d+\}$/.exec(selector)?.[0] ?? selector
}

/**
 * Which dots get a label when the track is too narrow for all of them. Labels
 * are about `minGap` px wide; `keep` (the current Before, the branch now) are
 * always labelled, then the rest from the right, each at least a label's width
 * from any other. All of them when they fit.
 */
export function getTrackLabelIndices(count: number, width: number, minGap: number, keep: number[]): Set<number> {
  const all = new Set(Array.from({ length: count }, (_, i) => i))
  if (count === 0 || width <= 0 || width / count >= minGap) return all
  const step = Math.ceil(minGap / (width / count))
  const chosen = [...new Set(keep.filter((i) => i >= 0 && i < count))]
  for (let i = count - 1; i >= 0; i--) {
    if (chosen.every((c) => Math.abs(c - i) >= step)) chosen.push(i)
  }
  return new Set(chosen)
}

/** The latest rewrite the reflog knows of — a forced update, a rebase, an
 *  amend — for the page's subtitle. Null when it records none. */
export function getLatestRewrite(tips: RefTip[]): RefTip | null {
  return tips.find((t) => {
    const k = getReflogKind(t.reason)
    return k === 'forced' || k === 'rebase'
  }) ?? null
}

// ─── Message and patch comparison ───────────────────────────────────────────

export interface MessageLine {
  text: string
  /** Not on the other side. */
  changed: boolean
}

/** The two messages line by line, each line marked when the other side lacks it. */
export function getMessageLines(before: string, after: string): { before: MessageLine[]; after: MessageLine[] } {
  const side = (mine: string, theirs: string): MessageLine[] => {
    const pool = new Map<string, number>()
    for (const l of theirs.split('\n')) pool.set(l, (pool.get(l) ?? 0) + 1)
    return mine.split('\n').map((text) => {
      const left = pool.get(text) ?? 0
      if (left > 0) pool.set(text, left - 1)
      return { text, changed: left === 0 }
    })
  }
  return { before: side(before, after), after: side(after, before) }
}

export interface PatchPair {
  path: string
  before?: string
  after?: string
}

/** The files of two patches (as `splitDiffByFile` cuts them) lined up by path,
 *  in the order they first appear. */
export function pairPatchFiles(before: { path: string; patch: string }[], after: { path: string; patch: string }[]): PatchPair[] {
  const order: string[] = []
  const rows = new Map<string, PatchPair>()
  for (const [side, files] of [['before', before], ['after', after]] as const) {
    for (const f of files) {
      if (!rows.has(f.path)) {
        rows.set(f.path, { path: f.path })
        order.push(f.path)
      }
      rows.get(f.path)![side] = f.patch
    }
  }
  return order.map((p) => rows.get(p)!)
}

// ─── The copyable summary ───────────────────────────────────────────────────

export interface RangeDiffMessage {
  key: TranslationKey
  vars: Record<string, string | number>
  /** A key whose text fills `{change}`. */
  changeKey?: TranslationKey
}

/**
 * One pair, said in a line a reviewer can paste into a pull request comment —
 * as a key and its variables, so it is copied in the reader's language.
 */
export function getPairSummaryMessage(entry: RangeDiffEntry): RangeDiffMessage {
  const subject = entry.subject
  const before = entry.oldSha ?? ''
  const after = entry.newSha ?? ''
  switch (entry.kind) {
    case 'added':
      return { key: 'rangeDiff.copy.added', vars: { subject, after } }
    case 'removed':
      return { key: 'rangeDiff.copy.removed', vars: { subject, before } }
    case 'unchanged':
      return { key: 'rangeDiff.copy.unchanged', vars: { subject, before, after } }
    default: {
      const change = getPairChange(entry) ?? 'code'
      const stats = getInterdiffStats(parseInterdiff(entry.body))
      return {
        key: 'rangeDiff.copy.modified',
        vars: { subject, before, after, files: stats.files, added: stats.added, removed: stats.removed },
        changeKey: PAIR_CHANGE_KEY[change]
      }
    }
  }
}
