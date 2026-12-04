import type { LfsFile, LfsLock } from '../../../shared/types'

/**
 * Pure pieces of the LFS manager: the summary over the files, the filters, the
 * pattern that tracks a file and what a selection holds.
 */

export interface LfsSummary {
  count: number
  bytes: number
  downloadedCount: number
  downloadedBytes: number
  pointerCount: number
  pointerBytes: number
  /** False when git-lfs gave no sizes (too old for `ls-files --json`). */
  hasSizes: boolean
}

export function getLfsSummary(files: LfsFile[]): LfsSummary {
  const s: LfsSummary = {
    count: files.length,
    bytes: 0,
    downloadedCount: 0,
    downloadedBytes: 0,
    pointerCount: 0,
    pointerBytes: 0,
    hasSizes: files.length > 0 && files.every((f) => typeof f.size === 'number')
  }
  for (const f of files) {
    const n = f.size ?? 0
    s.bytes += n
    if (f.downloaded) {
      s.downloadedCount++
      s.downloadedBytes += n
    } else {
      s.pointerCount++
      s.pointerBytes += n
    }
  }
  return s
}

export type LfsFileFilter = 'all' | 'downloaded' | 'pointer' | 'locked'

/** The files a chip and the search box leave. `locked` needs the locks read. */
export function filterLfsFiles(
  files: LfsFile[],
  filter: LfsFileFilter,
  query: string,
  locks: LfsLock[] | null
): LfsFile[] {
  const q = query.trim().toLowerCase()
  const locked = new Set((locks ?? []).map((l) => l.path))
  return files.filter((f) => {
    if (filter === 'downloaded' && !f.downloaded) return false
    if (filter === 'pointer' && f.downloaded) return false
    if (filter === 'locked' && !locked.has(f.path)) return false
    return !q || f.path.toLowerCase().includes(q)
  })
}

/** A .gitattributes glob as a RegExp: `*` stays in a segment, `**` crosses them. */
function globToRegExp(glob: string): RegExp {
  let re = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*' && glob[i + 1] === '*') {
      re += '.*'
      i++
      if (glob[i + 1] === '/') i++
    } else if (c === '*') re += '[^/]*'
    else if (c === '?') re += '[^/]'
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${re}$`)
}

/**
 * The tracked pattern that covers `path`, as git reads .gitattributes: the last
 * matching line wins; a pattern without a slash matches the file name at any
 * depth, one with a slash matches from the repository root.
 */
export function getTrackingPattern(patterns: string[], path: string): string | null {
  const name = path.slice(path.lastIndexOf('/') + 1)
  for (let i = patterns.length - 1; i >= 0; i--) {
    const p = patterns[i]
    const anchored = p.includes('/')
    const re = globToRegExp(anchored ? p.replace(/^\//, '') : p)
    if (re.test(anchored ? path : name)) return p
  }
  return null
}

export interface LfsSelection {
  count: number
  bytes: number
  /** The picked files still only pointers: what "Download selected" fetches. */
  pointerPaths: string[]
  pointerBytes: number
}

export function getLfsSelection(files: LfsFile[], picked: Set<string>): LfsSelection {
  const sel: LfsSelection = { count: 0, bytes: 0, pointerPaths: [], pointerBytes: 0 }
  for (const f of files) {
    if (!picked.has(f.path)) continue
    sel.count++
    sel.bytes += f.size ?? 0
    if (!f.downloaded) {
      sel.pointerPaths.push(f.path)
      sel.pointerBytes += f.size ?? 0
    }
  }
  return sel
}

/** The files under a folder of the tree, for its checkbox and its size. */
export function getLfsFilesUnder(files: LfsFile[], folder: string): LfsFile[] {
  return files.filter((f) => f.path.startsWith(`${folder}/`))
}

/** A lock older than this is probably forgotten: the list marks it. */
export const STALE_LOCK_DAYS = 14

export function isStaleLock(lockedAt: string, now: number): boolean {
  const at = Date.parse(lockedAt)
  return Number.isFinite(at) && now - at > STALE_LOCK_DAYS * 24 * 60 * 60 * 1000
}

// Text a diff reads well: never worth moving into LFS, however big.
const TEXT_EXTENSIONS = new Set([
  'json', 'csv', 'tsv', 'txt', 'md', 'xml', 'yml', 'yaml', 'svg', 'sql', 'log', 'lock', 'map', 'js', 'mjs', 'cjs', 'ts',
  'css', 'html', 'htm', 'po', 'pot', 'ipynb', 'geojson'
])

export interface LfsSuggestion {
  /** `*.ext` for a binary type, the path itself for a file without an extension. */
  pattern: string
  count: number
  bytes: number
  largest: { path: string; bytes: number }
}

/**
 * Patterns worth tracking, from the big files of HEAD that are not in LFS:
 * one per file type (`*.fbx`), the biggest total first. Text types stay out —
 * LFS would only cost them their diffs.
 */
export function getLfsSuggestions(files: { path: string; bytes: number }[]): LfsSuggestion[] {
  const by = new Map<string, LfsSuggestion>()
  for (const f of files) {
    const name = f.path.slice(f.path.lastIndexOf('/') + 1)
    const dot = name.lastIndexOf('.')
    const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
    if (ext && TEXT_EXTENSIONS.has(ext)) continue
    const pattern = ext ? `*.${ext}` : f.path
    const s = by.get(pattern) ?? { pattern, count: 0, bytes: 0, largest: f }
    s.count++
    s.bytes += f.bytes
    if (f.bytes > s.largest.bytes) s.largest = f
    by.set(pattern, s)
  }
  return [...by.values()].sort((a, b) => b.bytes - a.bytes)
}
