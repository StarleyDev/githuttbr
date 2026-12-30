/**
 * A pull request's diff cut into parts a model can read whole. Nothing is
 * dropped in silence: what is not sent comes back in `skipped`, with why.
 *
 * As in grounding.ts the model never invents a location. It gets hunks with
 * ids ("E1") and labelled lines ("N12" in the new file, "O9" for a removed
 * one), cites those, and the app turns them into a path and a line.
 */
import { isSecretFile } from '../shared/secretFiles'
import type {
  ReviewFileInput,
  ReviewFinding,
  ReviewReadFile,
  ReviewSeverity,
  ReviewSkippedFile
} from '../shared/aiReview'

export interface ReviewLine {
  kind: 'add' | 'del' | 'ctx'
  oldLine: number
  newLine: number
  text: string
}

export interface ReviewChunk {
  path: string
  oldPath?: string
  lines: ReviewLine[]
}

export interface ReviewPartInput {
  label: string
  /** How many files start here: a file cut in two counts once. */
  files: number
  chunks: ReviewChunk[]
}

export interface ReviewPlan {
  parts: ReviewPartInput[]
  skipped: ReviewSkippedFile[]
  files: number
}

/** Prompt text one part holds, and one chunk of a file. */
const PART_CHARS = 30_000
const CHUNK_CHARS = 12_000
/** Past this many calls the rest is listed as not reviewed, rather than spending a plan on one click. */
const MAX_PARTS = 40
const MAX_LINE_CHARS = 500

const HUNK_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/

/** Files a tool writes: long, and nobody fixes a finding in one by hand. */
const GENERATED_RE =
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|composer\.lock|Gemfile\.lock|Cargo\.lock|poetry\.lock|uv\.lock|Pipfile\.lock|go\.sum|pubspec\.lock|Podfile\.lock|packages\.lock\.json|flake\.lock)$|\.min\.(js|css)$|\.(js|css)\.map$/i

export function isGeneratedFile(path: string): boolean {
  return GENERATED_RE.test(path)
}

/** The hunks of one file's patch. Counts come from each header, so a removed "-- x" line is not taken for a file header. */
export function parsePatch(patch: string): ReviewLine[][] {
  const hunks: ReviewLine[][] = []
  let current: ReviewLine[] | null = null
  let oldLine = 0
  let newLine = 0
  let oldLeft = 0
  let newLeft = 0
  for (const raw of patch.split('\n')) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    const head = oldLeft <= 0 && newLeft <= 0 ? HUNK_RE.exec(line) : null
    if (head) {
      oldLine = Number(head[1])
      oldLeft = Number(head[2] ?? '1')
      newLine = Number(head[3])
      newLeft = Number(head[4] ?? '1')
      current = []
      hunks.push(current)
      continue
    }
    if (!current || (oldLeft <= 0 && newLeft <= 0) || line.startsWith('\\')) continue
    const text = line.slice(1)
    if (line.startsWith('+')) {
      current.push({ kind: 'add', oldLine: 0, newLine: newLine++, text })
      newLeft--
    } else if (line.startsWith('-')) {
      current.push({ kind: 'del', oldLine: oldLine++, newLine: 0, text })
      oldLeft--
    } else {
      current.push({ kind: 'ctx', oldLine: oldLine++, newLine: newLine++, text })
      oldLeft--
      newLeft--
    }
  }
  return hunks.filter((h) => h.some((l) => l.kind !== 'ctx'))
}

const clipLine = (text: string): string => (text.length > MAX_LINE_CHARS ? `${text.slice(0, MAX_LINE_CHARS)}…` : text)

export function getLineLabel(line: ReviewLine): string {
  return line.kind === 'del' ? `O${line.oldLine}` : `N${line.newLine}`
}

function renderLine(line: ReviewLine): string {
  const mark = line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' '
  return `${getLineLabel(line)} ${mark}${clipLine(line.text)}`
}

function chunkFile(file: ReviewFileInput, hunks: ReviewLine[][]): { chunk: ReviewChunk; size: number }[] {
  const out: { chunk: ReviewChunk; size: number }[] = []
  for (const hunk of hunks) {
    let lines: ReviewLine[] = []
    let size = 0
    const push = (): void => {
      // A piece with only unchanged lines says nothing to review.
      if (lines.some((l) => l.kind !== 'ctx'))
        out.push({ chunk: { path: file.path, ...(file.oldPath ? { oldPath: file.oldPath } : {}), lines }, size })
      lines = []
      size = 0
    }
    for (const line of hunk) {
      const n = renderLine(line).length + 1
      if (size + n > CHUNK_CHARS) push()
      lines.push(line)
      size += n
    }
    push()
  }
  return out
}

const dirOf = (path: string): string => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '')

/** What a part is called: the folder its files share, or the first file when they share none. */
function getPartLabel(paths: string[]): string {
  if (paths.length === 1) return paths[0]
  const dirs = paths.map((p) => dirOf(p).split('/'))
  const shared: string[] = []
  for (let i = 0; i < dirs[0].length && dirs[0][i] && dirs.every((d) => d[i] === dirs[0][i]); i++) shared.push(dirs[0][i])
  return shared.length ? shared.join('/') : `${paths[0]}…`
}

/** Groups a change into parts, neighbours together: files of one folder are read side by side. */
export function planReview(files: readonly ReviewFileInput[], maxParts = MAX_PARTS): ReviewPlan {
  const skipped: ReviewSkippedFile[] = []
  const read: { path: string; chunks: { chunk: ReviewChunk; size: number }[] }[] = []
  for (const file of files) {
    if (isSecretFile(file.path) || (file.oldPath && isSecretFile(file.oldPath))) skipped.push({ path: file.path, reason: 'secret' })
    else if (isGeneratedFile(file.path)) skipped.push({ path: file.path, reason: 'generated' })
    else {
      const chunks = file.patch ? chunkFile(file, parsePatch(file.patch)) : []
      if (chunks.length) read.push({ path: file.path, chunks })
      else skipped.push({ path: file.path, reason: 'noDiff' })
    }
  }
  read.sort((a, b) => dirOf(a.path).localeCompare(dirOf(b.path)) || a.path.localeCompare(b.path))

  const groups: { chunks: ReviewChunk[]; size: number }[] = []
  for (const file of read) {
    const total = file.chunks.reduce((sum, c) => sum + c.size, 0)
    let group = groups.at(-1)
    // A file that fits in a part of its own is not cut to fill the last one.
    if (!group || (group.size + total > PART_CHARS && group.size > 0)) groups.push((group = { chunks: [], size: 0 }))
    for (const { chunk, size } of file.chunks) {
      if (group.size > 0 && group.size + size > PART_CHARS) groups.push((group = { chunks: [], size: 0 }))
      group.chunks.push(chunk)
      group.size += size
    }
  }

  const limit = Math.min(maxParts, MAX_PARTS)
  const kept = groups.slice(0, limit)
  const keptPaths = new Set(kept.flatMap((g) => g.chunks.map((c) => c.path)))
  const cut = new Set(groups.slice(limit).flatMap((g) => g.chunks.map((c) => c.path)))
  for (const path of cut) skipped.push({ path, reason: 'left' })

  const seen = new Set<string>()
  const parts = kept.map((g) => {
    const paths = [...new Set(g.chunks.map((c) => c.path))]
    const fresh = paths.filter((p) => !seen.has(p))
    fresh.forEach((p) => seen.add(p))
    return { label: getPartLabel(paths), files: fresh.length, chunks: g.chunks }
  })
  return { parts, skipped, files: keptPaths.size }
}

export function renderPart(part: ReviewPartInput): string {
  return part.chunks
    .map((c, i) => {
      const renamed = c.oldPath && c.oldPath !== c.path ? ` (was ${c.oldPath})` : ''
      return `[E${i + 1}] ${c.path}${renamed}\n${c.lines.map(renderLine).join('\n')}`
    })
    .join('\n\n')
}

export interface RawReviewFinding {
  severity?: unknown
  evidenceId?: unknown
  line?: unknown
  endLine?: unknown
  title?: unknown
  problem?: unknown
  scenario?: unknown
  suggestion?: unknown
  confirm?: unknown
  elsewhere?: unknown
}

const SEVERITIES = new Set<unknown>(['blocking', 'important', 'minor'])

function getChunk(part: ReviewPartInput, id: unknown): ReviewChunk | undefined {
  const m = typeof id === 'string' ? /^E(\d+)$/.exec(id) : null
  return m ? part.chunks[Number(m[1]) - 1] : undefined
}

/** One correction line per problem with a part's answer; empty when it can be used. */
export function validatePartReview(value: unknown, part: ReviewPartInput, previousIds: ReadonlySet<string>): string[] {
  const root = value as { summary?: unknown; findings?: unknown; positives?: unknown; previous?: unknown } | null
  if (!root || typeof root !== 'object') return ['The response must be a JSON object.']
  const errors: string[] = []
  if (typeof root.summary !== 'string' || !root.summary.trim()) errors.push('"summary" must be a non-empty string.')
  if (!Array.isArray(root.findings)) return [...errors, '"findings" must be an array (use [] when there is nothing to report).']
  root.findings.forEach((raw: RawReviewFinding | null, i) => {
    const at = `findings[${i}]`
    if (!raw || typeof raw !== 'object') return void errors.push(`${at} must be an object.`)
    const chunk = getChunk(part, raw.evidenceId)
    if (!chunk) errors.push(`${at}.evidenceId ${JSON.stringify(raw.evidenceId ?? null)} is not in the list: cite one of E1 to E${part.chunks.length}.`)
    else if (!chunk.lines.some((l) => getLineLabel(l) === raw.line))
      errors.push(`${at}.line ${JSON.stringify(raw.line ?? null)} is not a line label of ${String(raw.evidenceId)}.`)
    if (!SEVERITIES.has(raw.severity)) errors.push(`${at}.severity must be "blocking", "important" or "minor".`)
    for (const key of ['title', 'problem'] as const)
      if (typeof raw[key] !== 'string' || !(raw[key] as string).trim()) errors.push(`${at}.${key} must be a non-empty string.`)
  })
  const previous = Array.isArray(root.previous) ? root.previous : []
  for (const id of previousIds)
    if (!previous.some((p: { id?: unknown; status?: unknown } | null) => p?.id === id && (p.status === 'fixed' || p.status === 'open')))
      errors.push(`"previous" must say whether ${id} is "fixed" or "open".`)
  return errors
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** Findings with their real place. One that cites nothing it was shown is dropped, never guessed. */
export function groundReviewFindings(
  raw: readonly (RawReviewFinding | null)[],
  part: ReviewPartInput,
  partIndex: number
): ReviewFinding[] {
  const out: ReviewFinding[] = []
  for (const f of raw) {
    const chunk = f ? getChunk(part, f.evidenceId) : undefined
    if (!f || !chunk || !text(f.title) || !text(f.problem)) continue
    const line = chunk.lines.find((l) => getLineLabel(l) === f.line)
    if (!line) continue
    const numberOf = (l: ReviewLine): number => (line.kind === 'del' ? l.oldLine : l.newLine)
    const last = chunk.lines.find((l) => getLineLabel(l) === f.endLine && (l.kind === 'del') === (line.kind === 'del'))
    out.push({
      id: `${partIndex + 1}.${out.length + 1}`,
      part: partIndex,
      severity: SEVERITIES.has(f.severity) ? (f.severity as ReviewSeverity) : 'important',
      path: line.kind === 'del' && chunk.oldPath ? chunk.oldPath : chunk.path,
      line: numberOf(line),
      ...(last && numberOf(last) > numberOf(line) ? { endLine: numberOf(last) } : {}),
      side: line.kind === 'del' ? 'old' : 'new',
      code: line.text,
      title: text(f.title),
      problem: text(f.problem),
      scenario: text(f.scenario),
      suggestion: text(f.suggestion),
      ...(text(f.confirm) ? { confirm: text(f.confirm) } : {}),
      ...(text(f.elsewhere) ? { elsewhere: text(f.elsewhere) } : {})
    })
  }
  return out
}

/** The files of a part, each with what the model said of it. Its silence leaves the note empty. */
export function getReadFiles(raw: unknown, part: ReviewPartInput): ReviewReadFile[] {
  const notes = new Map<string, string>()
  for (const f of Array.isArray(raw) ? (raw as ({ evidenceId?: unknown; result?: unknown } | null)[]) : []) {
    const path = getChunk(part, f?.evidenceId)?.path
    if (path && !notes.has(path)) notes.set(path, text(f?.result))
  }
  return [...new Set(part.chunks.map((c) => c.path))].map((path) => {
    const added = part.chunks.flatMap((c) => (c.path === path ? c.lines.filter((l) => l.kind === 'add').map((l) => l.newLine) : []))
    const lines = added.length ? { from: Math.min(...added), to: Math.max(...added) } : {}
    return { path, ...lines, note: notes.get(path) ?? '' }
  })
}

/** Adds a part's files to those read before: one cut in two parts stays one row. */
export function mergeReadFiles(before: readonly ReviewReadFile[], added: readonly ReviewReadFile[]): ReviewReadFile[] {
  const out = new Map(before.map((f) => [f.path, f]))
  for (const f of added) {
    const seen = out.get(f.path)
    const lines = [seen?.from, seen?.to, f.from, f.to].filter((n) => n !== undefined)
    out.set(f.path, {
      path: f.path,
      ...(lines.length ? { from: Math.min(...lines), to: Math.max(...lines) } : {}),
      note: [...new Set([seen?.note, f.note])].filter(Boolean).join('; ')
    })
  }
  return [...out.values()]
}
