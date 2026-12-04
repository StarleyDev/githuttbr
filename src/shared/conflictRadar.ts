/**
 * Decoders for the git output behind the Conflict radar's pair view.
 *
 * Shared, not main-only, so the tests can feed them recorded output without a
 * repository. Every path here is read from a `-z` stream: a name with accents
 * or quotes comes back exactly as it is on disk, never C-escaped.
 */
import type { RadarCommit, RadarHunk, RadarSide } from './types'

const NUL = '\0'
const ZERO_OID = /^0+$/

/**
 * One `@@ -a,b +c,d @@ context` header. A missing count means 1; the context
 * is the function line git found above the hunk (`diff.<driver>.xfuncname`).
 */
export function parseHunkHeader(line: string): RadarHunk | null {
  const m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/.exec(line)
  if (!m) return null
  return {
    baseStart: Number(m[1]),
    baseCount: m[2] === undefined ? 1 : Number(m[2]),
    start: Number(m[3]),
    count: m[4] === undefined ? 1 : Number(m[4]),
    context: m[5].trim()
  }
}

/**
 * `git diff --raw -z -p -U0 --no-renames --no-abbrev <base> <tip>`: the raw
 * section names every file exactly (NUL-terminated), then the patches follow
 * in the same order — so the n-th `diff --git` belongs to the n-th raw entry,
 * and no quoted header ever has to be unquoted.
 */
export function parseRawPatchZ(out: string): Map<string, RadarSide> {
  const files = new Map<string, RadarSide>()
  const order: RadarSide[] = []
  let pos = 0
  while (out[pos] === ':') {
    const metaEnd = out.indexOf(NUL, pos)
    if (metaEnd < 0) break
    const pathEnd = out.indexOf(NUL, metaEnd + 1)
    if (pathEnd < 0) break
    // ":100644 100644 <old> <new> M" — a rename or copy ("R087") carries two
    // paths, the old then the new; the file is known by its new name.
    const [, , oldOid = '', newOid = '', status = ''] = out.slice(pos + 1, metaEnd).split(' ')
    let path = out.slice(metaEnd + 1, pathEnd)
    let next = pathEnd + 1
    let renamedFrom: string | undefined
    if (/^[RC]/.test(status)) {
      const newEnd = out.indexOf(NUL, next)
      if (newEnd < 0) break
      renamedFrom = path
      path = out.slice(next, newEnd)
      next = newEnd + 1
    }
    const side: RadarSide = {
      status: status.charAt(0),
      baseBlob: ZERO_OID.test(oldOid) ? '' : oldOid,
      blob: ZERO_OID.test(newOid) ? '' : newOid,
      binary: false,
      hunks: [],
      ...(renamedFrom ? { renamedFrom } : {})
    }
    files.set(path, side)
    order.push(side)
    pos = next
  }

  let index = -1
  for (const line of out.slice(pos).split('\n')) {
    if (line.startsWith('diff --git ') || line.startsWith(`${NUL}diff --git `)) {
      index++
      continue
    }
    const side = order[index]
    if (!side) continue
    if (line.startsWith('@@ ')) {
      const hunk = parseHunkHeader(line)
      if (hunk) side.hunks.push(hunk)
    } else if (line.startsWith('Binary files ') || line === 'GIT binary patch') {
      side.binary = true
    }
  }
  return files
}

/** One `git merge-tree --write-tree -z --name-only --messages` run. */
export interface MergeTreeZ {
  status: 'clean' | 'conflict' | 'error'
  tree: string
  /** Conflicted paths, in git's order. */
  files: string[]
  /** Conflict types per path, from the messages: `contents`, `modify/delete`… */
  conflicts: Map<string, string[]>
  message: string
}

/**
 * Exit 0 = clean, 1 = conflicts, anything else = git refused. The output is
 * the tree, the conflicted paths (only on a conflict) closed by an empty
 * field, then message blocks `<n> NUL <path>×n NUL <type> NUL <text> NUL`.
 */
export function parseMergeTreeZ(stdout: string, exitCode: number, stderr = ''): MergeTreeZ {
  if (exitCode !== 0 && exitCode !== 1) {
    return { status: 'error', tree: '', files: [], conflicts: new Map(), message: (stderr || stdout).trim() }
  }
  const f = stdout.split(NUL)
  const tree = (f[0] ?? '').trim()
  let i = 1
  const files: string[] = []
  if (exitCode === 1) {
    while (i < f.length && f[i] !== '') files.push(f[i++])
    i++
  }
  const conflicts = new Map<string, string[]>()
  const messages: string[] = []
  while (i < f.length && f[i] !== '') {
    const n = Number(f[i++]) || 0
    const paths = f.slice(i, i + n)
    i += n
    const type = f[i++] ?? ''
    const text = (f[i++] ?? '').trim()
    if (text) messages.push(text)
    const kind = /^CONFLICT \(([^)]+)\)/.exec(type)?.[1]
    if (!kind) continue
    for (const p of paths) {
      const kinds = conflicts.get(p) ?? []
      if (!kinds.includes(kind)) kinds.push(kind)
      conflicts.set(p, kinds)
    }
  }
  return { status: exitCode === 1 ? 'conflict' : 'clean', tree, files, conflicts, message: messages.join('\n') }
}

/** The record and field separators the log format below uses. */
export const LOG_RS = '\x1e'
export const LOG_FS = '\x1f'
export const RADAR_LOG_FORMAT = `${LOG_RS}%H${LOG_FS}%an${LOG_FS}%ae${LOG_FS}%at${LOG_FS}%s`

/**
 * `git log -z --no-renames --numstat --format=<RADAR_LOG_FORMAT>`: one record
 * per commit, the header closed by NUL, then `added TAB removed TAB path NUL`
 * per file. Binary files count `-`, read here as 0.
 */
export function parseRadarLogZ(out: string, side: RadarCommit['side']): RadarCommit[] {
  const commits: RadarCommit[] = []
  for (const record of out.split(LOG_RS)) {
    if (!record.trim()) continue
    const fields = record.split(NUL).map((s) => s.replace(/^\n+/, ''))
    const [sha = '', author = '', email = '', at = '0', ...rest] = (fields[0] ?? '').split(LOG_FS)
    if (!/^[0-9a-f]{7,64}$/i.test(sha)) continue
    const files: RadarCommit['files'] = []
    for (const entry of fields.slice(1)) {
      const m = /^(-|\d+)\t(-|\d+)\t([\s\S]+)$/.exec(entry)
      if (!m) continue
      files.push({ path: m[3], added: m[1] === '-' ? 0 : Number(m[1]), removed: m[2] === '-' ? 0 : Number(m[2]) })
    }
    commits.push({ sha, side, author, email, at: Number(at) || 0, subject: rest.join(LOG_FS), files })
  }
  return commits
}

/** `git ls-files -u -z`: `mode sha stage TAB path`, one per stage — paths, once each. */
export function parseUnmergedPathsZ(out: string): string[] {
  const paths: string[] = []
  for (const entry of out.split(NUL)) {
    const tab = entry.indexOf('\t')
    if (tab < 0) continue
    const path = entry.slice(tab + 1)
    if (path && !paths.includes(path)) paths.push(path)
  }
  return paths
}

/** Conflict regions in a file on disk: lines that open with seven `<` (and a space or nothing). */
export function countConflictMarkers(text: string): number {
  let n = 0
  for (const line of text.split('\n')) if (/^<{7}(?: |\r?$)/.test(line)) n++
  return n
}
