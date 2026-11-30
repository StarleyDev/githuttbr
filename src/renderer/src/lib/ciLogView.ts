import type { CiRunStep } from '../../../shared/types'
import type { AnsiSpan } from './ansi'
import { isFailureLine } from './testFailures'

// The CI log page's arithmetic, kept out of the component so it can be tested
// at the size that froze the old inline log (50,000 lines): the log split into
// lines once, each line classified once, the steps found by the runner's own
// markers, search positions, and the rows a virtual list draws. Nothing here
// parses colours — the page does that per drawn line, never for the whole log.

// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()#][0-9A-Z]|\x1b[=>DM78E-HLMNPXZ\\^_]/g
// GitHub Actions and Azure Pipelines stamp every line of a downloaded log with its time.
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z ?/
// The runners' line commands: `##[group]`, `##[error]`, `##[section]`… read by the page, not printed.
const MARKER = /^##\[([a-z]+)\]/

export const LINE_PLAIN = 0
export const LINE_ERROR = 1
export const LINE_WARNING = 2
export type LogLineKind = typeof LINE_PLAIN | typeof LINE_ERROR | typeof LINE_WARNING

export interface CiLogLines {
  /** As printed — colours kept, the runner's timestamp gone. */
  raw: string[]
  /** What the page shows of each line, without colours or runner markers: what search reads. */
  plain: string[]
  /** LINE_PLAIN, LINE_ERROR or LINE_WARNING per line. */
  kinds: Uint8Array
}

/**
 * The log as lines, numbered as the host numbers them: split on newlines only.
 * A carriage return inside a line is a progress bar redrawing itself, so only
 * what was drawn last is kept, as a terminal would show it.
 */
export function splitLogLines(text: string): string[] {
  if (!text) return []
  const lines = text.split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]
    if (line.endsWith('\r')) line = line.slice(0, -1)
    const cr = line.lastIndexOf('\r')
    if (cr >= 0 && cr < line.length - 1) line = line.slice(cr + 1)
    lines[i] = line.replace(TIMESTAMP, '')
  }
  return lines
}

/** The runner marker a line opens with (`group`, `error`, `section`…), or null. */
export function getLineMarker(line: string): string | null {
  return MARKER.exec(line)?.[1] ?? null
}

/** A line without its runner marker, which the page reads but never shows. */
export function stripLineMarker(line: string): string {
  return line.replace(MARKER, '')
}

/** A line as the page shows it, as text: no colours, no marker. */
export function getPlainLine(raw: string): string {
  return stripLineMarker(raw.replace(ANSI, ''))
}

const ERROR_START =
  /^\s*(?:Error:|ERROR[:\s]|error(?:\[\w+\])?:|npm ERR!|fatal:|Traceback \(most recent call last\)|[A-Z]\w*(?:Error|Exception)(?::|$))/
const ERROR_ANYWHERE = /\berror TS\d+:|: error\b/
const WARNING_START = /^\s*(?:[Ww]arning:|WARN(?:ING)?\b|npm WARN|⚠|\([Nn]ode:\d+\) \w*Warning)/
const WARNING_ANYWHERE = /\bwarning TS\d+:|: warning\b|DeprecationWarning/

/**
 * Whether a line reports an error or a warning. `marker` is the runner's own
 * word for it (`##[error]`, `##[warning]`), which wins over reading the text.
 */
export function classifyLogLine(plain: string, marker: string | null = null): LogLineKind {
  if (marker === 'error') return LINE_ERROR
  if (marker === 'warning') return LINE_WARNING
  if (isFailureLine(plain) || ERROR_START.test(plain) || ERROR_ANYWHERE.test(plain)) return LINE_ERROR
  if (WARNING_START.test(plain) || WARNING_ANYWHERE.test(plain)) return LINE_WARNING
  return LINE_PLAIN
}

/** Lines already split, read once each: their text and their kind. */
export function buildLogLines(raw: string[]): CiLogLines {
  const plain = new Array<string>(raw.length)
  const kinds = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) {
    plain[i] = getPlainLine(raw[i])
    kinds[i] = classifyLogLine(plain[i], getLineMarker(raw[i]))
  }
  return { raw, plain, kinds }
}

/** The log text read into lines. */
export function readLog(text: string): CiLogLines {
  return buildLogLines(splitLogLines(text))
}

/** `lines` with `more` after them; only the new lines are read. */
export function appendLogLines(lines: CiLogLines, more: string[]): CiLogLines {
  if (more.length === 0) return lines
  const extra = buildLogLines(more)
  const kinds = new Uint8Array(lines.kinds.length + extra.kinds.length)
  kinds.set(lines.kinds)
  kinds.set(extra.kinds, lines.kinds.length)
  return { raw: lines.raw.concat(extra.raw), plain: lines.plain.concat(extra.plain), kinds }
}

/**
 * A whole log fetched again, against the lines already held. Hosts that only
 * hand out the whole log (GitHub, GitLab, Forgejo) send everything each time;
 * when the old lines are still there, only what follows them is new. The last
 * held line may have been half-written, so it is taken again. When the start
 * changed (a job that was re-run), the log is replaced.
 */
export function getRefetchedLines(
  held: readonly string[],
  next: readonly string[]
): { append: string[]; keep: number } | null {
  if (next.length < held.length) return null
  const keep = Math.max(0, held.length - 1)
  for (let i = 0; i < keep; i++) if (held[i] !== next[i]) return null
  return { append: next.slice(keep), keep }
}

/**
 * The held lines updated with a whole log fetched again, and how many lines
 * are new. Unchanged, the held object comes back as it is, so nothing redraws.
 */
export function mergeWholeLog(held: CiLogLines | null, next: string[]): { lines: CiLogLines; added: number } {
  if (!held) return { lines: buildLogLines(next), added: next.length }
  const n = held.raw.length
  const fit = getRefetchedLines(held.raw, next)
  if (!fit) return { lines: buildLogLines(next), added: Math.max(0, next.length - n) }
  if (next.length === n && (n === 0 || next[n - 1] === held.raw[n - 1])) return { lines: held, added: 0 }
  const base: CiLogLines = { raw: held.raw.slice(0, fit.keep), plain: held.plain.slice(0, fit.keep), kinds: held.kinds.slice(0, fit.keep) }
  return { lines: appendLogLines(base, fit.append), added: next.length - n }
}

/**
 * The lines from a host asked to start at a line (Azure's `startLine`), without
 * the ones already held. Asked from the last held line, the host answers with
 * that line again when it counts from 1, and without it when it counts from 0:
 * whichever it did, the overlap is found and dropped.
 */
export function getNewChunkLines(held: readonly string[], chunk: readonly string[]): string[] {
  for (let k = Math.min(2, chunk.length, held.length); k > 0; k--) {
    let same = true
    for (let i = 0; i < k; i++) {
      if (chunk[i] !== held[held.length - k + i]) {
        same = false
        break
      }
    }
    if (same) return chunk.slice(k)
  }
  return chunk.slice()
}

// ─── steps ───────────────────────────────────────────────────────────────

export interface LogSection {
  title: string
  /** 0-based line index. */
  line: number
  /** `run`: a step's command opening (GitHub, Forgejo); `azure`: `##[section]Starting:`; `post` / `complete`: GitHub's closing steps. */
  kind: 'run' | 'azure' | 'post' | 'complete'
}

/** The places in a log where the runner says a step starts. */
export function findLogSections(raw: readonly string[], plain: readonly string[]): LogSection[] {
  const out: LogSection[] = []
  for (let i = 0; i < raw.length; i++) {
    const marker = getLineMarker(raw[i])
    const text = plain[i]
    if (marker === 'group' && text.startsWith('Run ')) out.push({ title: text, line: i, kind: 'run' })
    else if (marker === 'section' && text.startsWith('Starting: ')) out.push({ title: text.slice(10).trim(), line: i, kind: 'azure' })
    else if (!marker && text.startsWith('⭐ Run ')) out.push({ title: text.slice(2).trim(), line: i, kind: 'run' })
    else if (!marker && text === 'Post job cleanup.') out.push({ title: text, line: i, kind: 'post' })
    else if (!marker && text === 'Cleaning up orphan processes') out.push({ title: text, line: i, kind: 'complete' })
  }
  return out
}

export interface RailStep {
  name: string
  /** Where the step starts in the log (0-based), or null when the log has no line for it. */
  line: number | null
  /** The host's step, with its state and times; null for a section read from the log alone. */
  step: CiRunStep | null
}

function wroteLog(step: CiRunStep): boolean {
  return step.outcome !== 'skipped' && step.phase !== 'queued'
}

/**
 * The host's steps placed on the log. Azure prints each task's name
 * (`Starting: <name>`), so it is matched by name. GitHub prints the step's
 * command, not its name, so steps take the command openings in order: the
 * first step ("Set up job") the top of the log, "Post …" steps the cleanup
 * lines, "Complete job" the last. A skipped step wrote nothing and gets no line.
 * A host with no steps (GitLab, Forgejo) gets the sections the log itself shows.
 */
export function getRailSteps(steps: readonly CiRunStep[], sections: readonly LogSection[]): RailStep[] {
  if (steps.length === 0) {
    return sections
      .filter((s) => s.kind === 'run' || s.kind === 'azure')
      .map((s) => ({ name: s.title, line: s.line, step: null }))
  }
  const azure = sections.filter((s) => s.kind === 'azure')
  if (azure.length > 0) {
    const used = new Set<number>()
    return steps.map((step) => {
      const at = azure.findIndex((s, k) => !used.has(k) && s.title === step.name)
      if (at >= 0) used.add(at)
      return { name: step.name, line: at >= 0 ? azure[at].line : null, step }
    })
  }
  let cursor = -1
  const next = (kind: LogSection['kind']): number | null => sections.find((s) => s.kind === kind && s.line > cursor)?.line ?? null
  return steps.map((step, i) => {
    let line: number | null = null
    if (wroteLog(step)) {
      if (step.name.startsWith('Post ')) line = next('post')
      else if (step.name === 'Complete job') line = next('complete')
      else if (i === 0) line = 0
      else line = next('run')
    }
    if (line !== null) cursor = line
    return { name: step.name, line, step }
  })
}

/** The lines a step spans: from its start to the line before the next step that has one. */
export function getStepRange(rail: readonly RailStep[], index: number, total: number): { from: number; to: number } | null {
  const from = rail[index]?.line
  if (from == null) return null
  let to = total - 1
  for (const s of rail) if (s.line !== null && s.line > from && s.line - 1 < to) to = s.line - 1
  return { from, to: Math.max(from, to) }
}

/** The step a line belongs to: the last one starting at or before it. -1 when none does. */
export function getStepAtLine(rail: readonly RailStep[], line: number): number {
  let best = -1
  let bestLine = -1
  rail.forEach((s, i) => {
    if (s.line !== null && s.line <= line && s.line >= bestLine) {
      best = i
      bestLine = s.line
    }
  })
  return best
}

/** The plain text of lines `from`..`to`, inclusive: what "Copy the step" puts on the clipboard. */
export function getLinesText(plain: readonly string[], from: number, to: number): string {
  return plain.slice(Math.max(0, from), Math.max(0, to + 1)).join('\n')
}

// ─── errors and search ───────────────────────────────────────────────────

/** The indices of the error and warning lines, in order: the rows "Only error and warning lines" draws. */
export function getProblemLines(kinds: Uint8Array): number[] {
  const out: number[] = []
  for (let i = 0; i < kinds.length; i++) if (kinds[i] !== LINE_PLAIN) out.push(i)
  return out
}

/** The first error line in `from`..`to` (inclusive), or -1. */
export function getFirstErrorLine(kinds: Uint8Array, from = 0, to = kinds.length - 1): number {
  for (let i = Math.max(0, from); i <= Math.min(to, kinds.length - 1); i++) if (kinds[i] === LINE_ERROR) return i
  return -1
}

/** The next error line after `after`, wrapping to the top; -1 when the log has none. */
export function getNextErrorLine(kinds: Uint8Array, after: number): number {
  const below = getFirstErrorLine(kinds, after + 1)
  return below >= 0 ? below : getFirstErrorLine(kinds, 0, after)
}

export interface LogMatch {
  line: number
  /** Which occurrence on its line, counted from 0. */
  nth: number
}

/** Where `needle` occurs in `hay`, case aside: the start of each occurrence. */
export function findInLine(hay: string, needle: string): number[] {
  const out: number[] = []
  if (!needle) return out
  const h = hay.toLowerCase()
  const n = needle.toLowerCase()
  for (let at = h.indexOf(n); at >= 0; at = h.indexOf(n, at + n.length)) out.push(at)
  return out
}

/**
 * Every occurrence of `query` in the log, case aside, in reading order — up to
 * `limit`, so a one-letter search in a huge log stays a list worth holding.
 */
export function searchLog(plain: readonly string[], query: string, limit = 50_000): LogMatch[] {
  const out: LogMatch[] = []
  const q = query.toLowerCase()
  if (!q) return out
  for (let line = 0; line < plain.length && out.length < limit; line++) {
    const text = plain[line]
    if (text.length < q.length) continue
    const lower = text.toLowerCase()
    let nth = 0
    for (let at = lower.indexOf(q); at >= 0 && out.length < limit; at = lower.indexOf(q, at + q.length)) out.push({ line, nth: nth++ })
  }
  return out
}

/** The first match at or after line `from`, wrapping to the top; -1 when there is none. */
export function getMatchFrom(matches: readonly LogMatch[], from: number): number {
  if (matches.length === 0) return -1
  let lo = 0
  let hi = matches.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (matches[mid].line < from) lo = mid + 1
    else hi = mid
  }
  return lo < matches.length ? lo : 0
}

// ─── the virtual list ────────────────────────────────────────────────────

/**
 * Where each drawn line starts, in visual rows, when long lines wrap: entry i
 * is the row line i starts on, the last entry the total. Monospace text wraps
 * every `cols` characters, so the height is known without measuring the DOM.
 */
export function getWrapRowStarts(lengths: ArrayLike<number>, cols: number): Int32Array {
  const width = Math.max(1, Math.floor(cols))
  const starts = new Int32Array(lengths.length + 1)
  let row = 0
  for (let i = 0; i < lengths.length; i++) {
    starts[i] = row
    row += Math.max(1, Math.ceil(lengths[i] / width))
  }
  starts[lengths.length] = row
  return starts
}

/** The drawn line a visual row falls in (binary search over `getWrapRowStarts`). */
export function getLineAtRow(starts: Int32Array, row: number): number {
  const count = starts.length - 1
  if (count <= 0) return 0
  let lo = 0
  let hi = count - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= row) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** The slice of drawn lines a viewport shows, with a few extra above and below so a fast scroll does not flash. */
export function getVisibleRange(
  scrollTop: number,
  viewHeight: number,
  lineHeight: number,
  count: number,
  starts: Int32Array | null,
  overscan = 12
): { first: number; last: number } {
  if (count === 0) return { first: 0, last: -1 }
  const topRow = Math.max(0, Math.floor(scrollTop / lineHeight))
  const bottomRow = Math.ceil((scrollTop + viewHeight) / lineHeight)
  const first = starts ? getLineAtRow(starts, topRow) : Math.min(count - 1, topRow)
  const last = starts ? getLineAtRow(starts, bottomRow) : Math.min(count - 1, bottomRow)
  return { first: Math.max(0, first - overscan), last: Math.min(count - 1, last + overscan) }
}

// ─── drawing one line ────────────────────────────────────────────────────

export interface MarkedSpan extends AnsiSpan {
  /** 0: plain text; 1: a search match; 2: the match the search is on. */
  mark: 0 | 1 | 2
}

/**
 * One line's coloured spans cut where `needle` occurs, so each match can be
 * marked whatever colours it crosses. `current` is the occurrence (counted
 * from 0) the search is on, or -1.
 */
export function markSpans(spans: readonly AnsiSpan[], needle: string, current: number): MarkedSpan[] {
  const text = spans.map((s) => s.text).join('')
  const hits = findInLine(text, needle)
  if (hits.length === 0) return spans.map((s) => ({ ...s, mark: 0 }))
  const out: MarkedSpan[] = []
  let pos = 0
  for (const span of spans) {
    const end = pos + span.text.length
    let cut = pos
    while (cut < end) {
      // The match covering `cut`, or the next one starting after it.
      const k = hits.findIndex((h) => h + needle.length > cut)
      const start = k >= 0 ? hits[k] : Infinity
      if (start > cut) {
        const stop = Math.min(end, start)
        out.push({ text: span.text.slice(cut - pos, stop - pos), style: span.style, mark: 0 })
        cut = stop
      } else {
        const stop = Math.min(end, start + needle.length)
        out.push({ text: span.text.slice(cut - pos, stop - pos), style: span.style, mark: k === current ? 2 : 1 })
        cut = stop
      }
    }
    pos = end
  }
  return out
}
