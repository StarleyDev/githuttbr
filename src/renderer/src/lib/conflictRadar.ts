/**
 * The Conflict radar's judgement, as pure functions over what git reported.
 *
 * Every number the radar shows is derived here from git facts, with no
 * weights and no guesses:
 *  - **high**   — `git merge-tree` reports a conflict on the file;
 *  - **medium** — both branches changed the file and git still merges it
 *                 clean (split into overlapping, nearby and apart edits);
 *  - **safe**   — only one branch changed it.
 * Positions come from each side's `-U0` hunks against the merge base, so both
 * sides are measured in the same coordinates: the merge base's line numbers.
 * The levels are line-based, not semantic: two edits far apart can still break
 * each other, and the radar cannot see that.
 */
import type { MergePreviewEntry, MergeRiskKind, RadarCommit, RadarFile, RadarHunk, RadarPairResult } from '../../../shared/types'
import type { TranslationKey } from '../i18n'

export type RiskLevel = 'high' | 'medium' | 'safe'

/** How the two sides' edits sit relative to each other. */
export type Relation = 'conflict' | 'overlap' | 'near' | 'apart' | 'one-side'

/** Edits this many base lines apart, or fewer, count as nearby. */
export const NEAR_LINES = 3

export const LEVEL_RANK: Record<RiskLevel, number> = { high: 0, medium: 1, safe: 2 }
const RELATION_RANK: Record<Relation, number> = { conflict: 0, overlap: 1, near: 2, apart: 3, 'one-side': 4 }

/**
 * A hunk's footprint in the merge base, half-open: `[from, to)`. A pure
 * insertion after line n touches no line and sits at the point n + 1 —
 * `from === to` — so an insertion between two edits is still placed.
 */
export interface Span {
  from: number
  to: number
}

export function baseSpan(h: RadarHunk): Span {
  if (h.baseCount === 0) return { from: h.baseStart + 1, to: h.baseStart + 1 }
  return { from: h.baseStart, to: h.baseStart + h.baseCount }
}

/**
 * Two spans' relation and the unchanged base lines between them (0 when they
 * touch or overlap). Two points at the same place overlap: both sides inserted
 * at the same spot.
 */
export function spanRelation(a: Span, b: Span, near = NEAR_LINES): { relation: 'overlap' | 'near' | 'apart'; gap: number } {
  const aPoint = a.from === a.to
  const bPoint = b.from === b.to
  let overlap: boolean
  if (aPoint && bPoint) overlap = a.from === b.from
  else if (aPoint) overlap = a.from > b.from && a.from < b.to
  else if (bPoint) overlap = b.from > a.from && b.from < a.to
  else overlap = a.from < b.to && b.from < a.to
  if (overlap) return { relation: 'overlap', gap: 0 }
  const gap = Math.max(0, b.from - a.to, a.from - b.to)
  return { relation: gap <= near ? 'near' : 'apart', gap }
}

/** One source hunk against one target hunk that sit close enough to matter. */
export interface HunkPair {
  source: RadarHunk
  target: RadarHunk
  relation: 'overlap' | 'near' | 'apart'
  gap: number
  /** The base lines the two cover together. */
  span: Span
}

export interface FileAssessment {
  file: RadarFile
  /** What git and the hunks say, before any review mark. */
  level: RiskLevel
  relation: Relation
  /** Overlapping and nearby pairs, nearest first. */
  pairs: HunkPair[]
  /** The closest the two sides come, in base lines; null when one side is missing. */
  nearestGap: number | null
}

/** Every pair of hunks, nearest first; `apart` pairs are kept only for the gap. */
function pairHunks(source: RadarHunk[], target: RadarHunk[], near: number): HunkPair[] {
  const pairs: HunkPair[] = []
  for (const s of source) {
    for (const t of target) {
      const a = baseSpan(s)
      const b = baseSpan(t)
      const { relation, gap } = spanRelation(a, b, near)
      pairs.push({ source: s, target: t, relation, gap, span: { from: Math.min(a.from, b.from), to: Math.max(a.to, b.to) } })
    }
  }
  return pairs.sort((x, y) => x.gap - y.gap || x.span.from - y.span.from)
}

export function assessFile(file: RadarFile, near = NEAR_LINES): FileAssessment {
  const both = !!file.source && !!file.target
  const all = both ? pairHunks(file.source!.hunks, file.target!.hunks, near) : []
  const pairs = all.filter((p) => p.relation !== 'apart')
  const nearestGap = all.length ? all[0].gap : null
  if (file.conflicts.length) return { file, level: 'high', relation: 'conflict', pairs, nearestGap }
  if (!both) return { file, level: 'safe', relation: 'one-side', pairs: [], nearestGap: null }
  const relation: Relation = pairs.some((p) => p.relation === 'overlap') ? 'overlap' : pairs.length ? 'near' : 'apart'
  return { file, level: 'medium', relation, pairs, nearestGap }
}

/** A review mark turns a file safe for display; git's own verdict is untouched. */
export function effectiveLevel(a: FileAssessment, reviewed: boolean): RiskLevel {
  return reviewed ? 'safe' : a.level
}

/** The lines one side covers, first to last, on that side's own numbering. */
export function sideRange(hunks: RadarHunk[]): { from: number; to: number } | null {
  const shown = hunks.filter((h) => h.count > 0)
  if (!shown.length) return null
  return {
    from: Math.min(...shown.map((h) => h.start)),
    to: Math.max(...shown.map((h) => h.start + h.count - 1))
  }
}

/** Words that open a parenthesis without naming anything. */
const NOT_A_NAME = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'function', 'func', 'new', 'await', 'typeof', 'sizeof', 'elif', 'when'])
/** A long header with no name in it is cut to this. */
const SYMBOL_FALLBACK_MAX = 40

/**
 * The symbol a hunk header names: `export function addItem(cart) {` →
 * `addItem()`, `class Cart extends Base` → `Cart`. Heuristic over git's line,
 * no parser; when nothing reads as a name, the trimmed line (cut short).
 */
export function getSymbolName(context: string): string {
  const ctx = context.trim()
  const decl = /\b(?:function\*?|def|fn|sub|proc)\s+([A-Za-z_$][\w$.:]*)/.exec(ctx)
  if (decl) return `${decl[1]}()`
  const type = /\b(?:class|interface|struct|enum|trait|type|module|namespace|impl)\s+([A-Za-z_$][\w$.:]*)/.exec(ctx)
  if (type) return type[1]
  for (const m of ctx.matchAll(/([A-Za-z_$][\w$.]*)\s*(?:<[^<>()]*>)?\s*\(/g)) {
    if (!NOT_A_NAME.has(m[1])) return `${m[1]}()`
  }
  const bind = /\b(?:const|let|var|val)\s+([A-Za-z_$][\w$]*)/.exec(ctx)
  if (bind) return bind[1]
  return ctx.length > SYMBOL_FALLBACK_MAX ? `${ctx.slice(0, SYMBOL_FALLBACK_MAX - 1)}…` : ctx
}

/** A function git named in a hunk header: the short name, and git's whole line. */
export interface Hotspot {
  name: string
  context: string
}

/** Functions git named in the hunk headers, the colliding ones first. */
export function hotspots(a: FileAssessment, max = 4): Hotspot[] {
  const out: Hotspot[] = []
  const add = (ctx: string): void => {
    const c = ctx.trim()
    if (!c) return
    const name = getSymbolName(c)
    if (!out.some((h) => h.name === name)) out.push({ name, context: c })
  }
  for (const p of a.pairs) {
    add(p.source.context)
    add(p.target.context)
  }
  for (const h of [...(a.file.source?.hunks ?? []), ...(a.file.target?.hunks ?? [])]) add(h.context)
  return out.slice(0, max)
}

/** A translated message: the key and the values its placeholders take. */
export interface Message {
  key: TranslationKey
  vars: Record<string, string>
}

/** One base line (or a point between two): the sentence takes the singular. */
function oneLine(span: Span): boolean {
  return span.to - span.from <= 1
}

function lines(span: Span): string {
  const last = Math.max(span.from, span.to - 1)
  return last === span.from ? String(span.from) : `${span.from}–${last}`
}

/**
 * Why the file has its level, in words built only from what git reported.
 * `source`/`target` are the branch names, for the one-sided case.
 */
export function riskReason(a: FileAssessment, source: string, target: string): Message {
  const first = a.pairs[0]
  switch (a.relation) {
    case 'conflict':
      // Edits that touch count too: git conflicts on adjacent lines.
      if (first) {
        return oneLine(first.span)
          ? { key: 'radar.why.conflictLine', vars: { line: lines(first.span) } }
          : { key: 'radar.why.conflictLines', vars: { lines: lines(first.span) } }
      }
      return { key: 'radar.why.conflictKind', vars: { kind: a.file.conflicts.join(', ') } }
    case 'overlap':
      return oneLine(first.span)
        ? { key: 'radar.why.overlapLine', vars: { line: lines(first.span) } }
        : { key: 'radar.why.overlapClean', vars: { lines: lines(first.span) } }
    case 'near':
      return { key: 'radar.why.near', vars: { n: String(first.gap), source: lines(baseSpan(first.source)), target: lines(baseSpan(first.target)) } }
    case 'apart':
      return a.nearestGap === null
        ? { key: 'radar.why.bothNoLines', vars: {} }
        : { key: 'radar.why.apart', vars: { n: String(a.nearestGap) } }
    default:
      return { key: 'radar.why.oneSide', vars: { branch: a.file.source ? source : target } }
  }
}

/** One row of the file list: the assessment plus what the page adds to it. */
export interface RadarRow {
  a: FileAssessment
  level: RiskLevel
  reviewed: boolean
  /** Conflict markers on disk right now; 0 unless a merge stopped on this file. */
  markers: number
  active: boolean
  commits: RadarCommit[]
  authors: string[]
  hotspots: Hotspot[]
}

/** Commits from either side that touched `path`, newest first. */
export function commitsFor(commits: RadarCommit[], path: string): RadarCommit[] {
  return commits.filter((c) => c.files.some((f) => f.path === path))
}

export function buildRows(result: RadarPairResult, isReviewed: (file: RadarFile) => boolean): RadarRow[] {
  const active = new Map(result.active.map((x) => [x.path, x.markers]))
  return result.files.map((file) => {
    const a = assessFile(file)
    const reviewed = isReviewed(file)
    const commits = commitsFor(result.commits, file.path)
    return {
      a,
      level: effectiveLevel(a, reviewed),
      reviewed,
      markers: active.get(file.path) ?? 0,
      active: active.has(file.path),
      commits,
      authors: [...new Set(commits.map((c) => c.author))],
      hotspots: hotspots(a)
    }
  })
}

/** Worst first: level, then live markers, then how close the edits sit, then the path. */
export function sortRows(rows: RadarRow[]): RadarRow[] {
  return [...rows].sort(
    (x, y) =>
      LEVEL_RANK[x.level] - LEVEL_RANK[y.level] ||
      y.markers - x.markers ||
      RELATION_RANK[x.a.relation] - RELATION_RANK[y.a.relation] ||
      y.a.pairs.length - x.a.pairs.length ||
      x.a.file.path.localeCompare(y.a.file.path)
  )
}

export type RadarFilter = 'all' | RiskLevel | 'active'

/** The filter pill, then a case-insensitive search over path, hotspots and authors. */
export function filterRows(rows: RadarRow[], filter: RadarFilter, query: string): RadarRow[] {
  const q = query.trim().toLowerCase()
  return rows.filter((r) => {
    if (filter === 'active' ? !r.active : filter !== 'all' && r.level !== filter) return false
    if (!q) return true
    return (
      r.a.file.path.toLowerCase().includes(q) ||
      r.hotspots.some((h) => h.context.toLowerCase().includes(q)) ||
      r.authors.some((n) => n.toLowerCase().includes(q))
    )
  })
}

export interface RadarSummary {
  high: number
  medium: number
  safe: number
  total: number
  /** The collision risk tile: the worst level among the files, nothing averaged. */
  worst: RiskLevel
  activeFiles: number
  markers: number
}

export function summarizeRows(rows: RadarRow[]): RadarSummary {
  const s: RadarSummary = { high: 0, medium: 0, safe: 0, total: rows.length, worst: 'safe', activeFiles: 0, markers: 0 }
  for (const r of rows) {
    s[r.level]++
    if (r.active) s.activeFiles++
    s.markers += r.markers
  }
  s.worst = s.high ? 'high' : s.medium ? 'medium' : 'safe'
  return s
}

/** `count` lines of `text` from 1-based `start`, at most `max` of them. */
export function sliceLines(text: string | null, start: number, count: number, max = 14): { lines: string[]; more: number } {
  if (text === null || count <= 0) return { lines: [], more: 0 }
  const all = text.split('\n')
  const picked = all.slice(Math.max(0, start - 1), start - 1 + count)
  return { lines: picked.slice(0, max), more: Math.max(0, picked.length - max) }
}

/** Line count of a text the way an editor numbers it (a final newline adds no line). */
export function lineCount(text: string | null): number {
  if (!text) return 0
  const n = text.split('\n').length
  return text.endsWith('\n') ? n - 1 : n
}

/** A segment of the hunk-map bar, in percent of the base file. */
export interface BarSegment {
  left: number
  width: number
}

/**
 * Where hunks sit on a bar scaled to `total` base lines. An insertion covers
 * no line, so it gets a sliver rather than vanishing.
 */
export function barSegments(spans: Span[], total: number, minWidth = 0.6): BarSegment[] {
  const size = Math.max(1, total)
  return spans.map((s) => {
    const left = ((s.from - 1) / size) * 100
    const width = Math.max(minWidth, ((s.to - s.from) / size) * 100)
    return { left: Math.min(Math.max(0, left), 100 - minWidth), width: Math.min(width, 100) }
  })
}

/** The base lines a bar has to cover: the file, or every hunk, whichever reaches further. */
export function barTotal(a: FileAssessment, baseLines: number): number {
  const ends = [...(a.file.source?.hunks ?? []), ...(a.file.target?.hunks ?? [])].map((h) => baseSpan(h).to)
  return Math.max(baseLines, ...ends, 1)
}

// ── The all-branches overview ───────────────────────────────────────────────

const VERDICT_RANK: Record<MergeRiskKind, number> = { conflict: 0, error: 1, clean: 2, merged: 3 }

/** Conflicts first, the one touching most files on top; the rest alphabetical. */
export function sortEntries(entries: MergePreviewEntry[]): MergePreviewEntry[] {
  return [...entries].sort((a, b) => {
    if (VERDICT_RANK[a.status] !== VERDICT_RANK[b.status]) return VERDICT_RANK[a.status] - VERDICT_RANK[b.status]
    if (a.files.length !== b.files.length) return b.files.length - a.files.length
    return a.ref.localeCompare(b.ref)
  })
}


export type VerdictFilter = 'all' | MergeRiskKind

// ── Copy summary ────────────────────────────────────────────────────────────

const LEVEL_KEY: Record<RiskLevel, TranslationKey> = {
  high: 'radar.level.high',
  medium: 'radar.level.medium',
  safe: 'radar.level.safe'
}

export function levelKey(level: RiskLevel): TranslationKey {
  return LEVEL_KEY[level]
}

/**
 * The plain-text summary the Copy button puts on the clipboard. `tr` turns a
 * message into text — the dictionary in the app, anything in a test.
 */
export function copySummary(
  input: { source: string; target: string; rows: RadarRow[]; summary: RadarSummary },
  tr: (m: Message) => string
): string {
  const { source, target, rows, summary } = input
  const out = [
    tr({ key: 'radar.copy.header', vars: { source, target } }),
    tr({
      key: 'radar.copy.counts',
      vars: {
        level: tr({ key: levelKey(summary.worst), vars: {} }),
        high: String(summary.high),
        medium: String(summary.medium),
        safe: String(summary.safe)
      }
    })
  ]
  for (const r of rows) {
    const level = tr({ key: levelKey(r.level), vars: {} })
    out.push(tr({ key: 'radar.copy.file', vars: { path: r.a.file.path, level } }))
    out.push(`  ${tr(riskReason(r.a, source, target))}`)
    if (r.markers) out.push(`  ${tr({ key: r.markers === 1 ? 'radar.copy.markersOne' : 'radar.copy.markers', vars: { n: String(r.markers) } })}`)
    if (r.reviewed) out.push(`  ${tr({ key: 'radar.copy.reviewed', vars: {} })}`)
  }
  return out.join('\n')
}

// ── All-branches view: monorepo scope, sort, cross-filter ──────────────────

export type RadarSort = 'conflicts' | 'recent' | 'name'
export const RADAR_SORTS: readonly RadarSort[] = ['conflicts', 'recent', 'name']

export function sortRadarEntries(entries: MergePreviewEntry[], sort: RadarSort): MergePreviewEntry[] {
  if (sort === 'name') return [...entries].sort((a, b) => a.ref.localeCompare(b.ref))
  if (sort === 'recent') {
    return [...entries].sort((a, b) => (b.lastCommitAt ?? 0) - (a.lastCommitAt ?? 0) || a.ref.localeCompare(b.ref))
  }
  return sortEntries(entries)
}

/** Folders a monorepo keeps its projects in: `apps/web`, `libs/shared`. */
const MONOREPO_CONTAINERS = new Set(['apps', 'libs', 'packages', 'services', 'modules', 'projects', 'plugins'])

/** The monorepo project a path belongs to (`apps/web`), or null outside one. */
export function getPathScope(path: string): string | null {
  const segs = path.split('/')
  return segs.length >= 3 && MONOREPO_CONTAINERS.has(segs[0]) ? `${segs[0]}/${segs[1]}` : null
}

/**
 * The projects conflicts land in, most contested first. Empty unless there
 * are at least two — one project is not a monorepo worth narrowing.
 */
export function getMonorepoScopes(entries: MergePreviewEntry[]): string[] {
  const branches = new Map<string, number>()
  for (const e of entries) {
    const seen = new Set<string>()
    for (const f of e.files) {
      const scope = getPathScope(f)
      if (scope && !seen.has(scope)) {
        seen.add(scope)
        branches.set(scope, (branches.get(scope) ?? 0) + 1)
      }
    }
  }
  const scopes = [...branches.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([s]) => s)
  return scopes.length >= 2 ? scopes : []
}

/** What the all-branches view narrows the scan to. */
export interface RadarView {
  /** A monorepo project, or null for the whole repository. */
  scope: string | null
  verdict: VerdictFilter
  /** A contested file picked on the right, narrowing the list to the branches that fight over it. */
  file: string | null
  query: string
  sort: RadarSort
}

/** A branch's conflicting files, as the view shows them: all, or the picked project's. */
export function getEntryFiles(entry: MergePreviewEntry, view: Pick<RadarView, 'scope'>): string[] {
  return view.scope ? entry.files.filter((f) => f.startsWith(`${view.scope}/`)) : entry.files
}

/**
 * The branches the counts are about: all of them or, with a project picked,
 * the ones conflicting inside it. The verdict, file and text filters narrow
 * the list below them, not the counts.
 */
export function getScopedEntries(entries: MergePreviewEntry[], view: RadarView): MergePreviewEntry[] {
  return view.scope ? entries.filter((e) => e.files.some((f) => f.startsWith(`${view.scope}/`))) : entries
}

/** The list on the left: the scoped branches, filtered and sorted. */
export function getListedEntries(scoped: MergePreviewEntry[], view: RadarView): MergePreviewEntry[] {
  const q = view.query.trim().toLowerCase()
  const listed = scoped.filter(
    (e) =>
      (view.verdict === 'all' || e.status === view.verdict) &&
      (!view.file || e.files.includes(view.file)) &&
      (!q ||
        e.ref.toLowerCase().includes(q) ||
        (e.lastAuthor ?? '').toLowerCase().includes(q) ||
        e.files.some((f) => f.toLowerCase().includes(q)))
  )
  return sortRadarEntries(listed, view.sort)
}

export interface ContestedFile {
  path: string
  /** The branches that would conflict on it, most recently active first. */
  refs: string[]
}

/** Files ranked by how many of the scoped branches would conflict on them. */
export function getContestedFiles(scoped: MergePreviewEntry[], view: RadarView): ContestedFile[] {
  const q = view.query.trim().toLowerCase()
  const byFile = new Map<string, MergePreviewEntry[]>()
  for (const e of scoped) {
    if (e.status !== 'conflict') continue
    for (const f of getEntryFiles(e, view)) {
      const list = byFile.get(f)
      if (list) list.push(e)
      else byFile.set(f, [e])
    }
  }
  return [...byFile.entries()]
    .filter(([path, list]) => !q || path.toLowerCase().includes(q) || list.some((e) => e.ref.toLowerCase().includes(q)))
    .map(([path, list]) => ({
      path,
      refs: [...list].sort((a, b) => (b.lastCommitAt ?? 0) - (a.lastCommitAt ?? 0)).map((e) => e.ref)
    }))
    .sort((a, b) => b.refs.length - a.refs.length || a.path.localeCompare(b.path))
}

/** A long ref shortened in the middle, keeping both its start and its distinctive end. */
export function truncateMiddle(text: string, max: number): string {
  if (text.length <= max) return text
  const head = Math.ceil((max - 1) * 0.58)
  const tail = max - 1 - head
  return `${text.slice(0, head)}…${text.slice(text.length - tail)}`
}
