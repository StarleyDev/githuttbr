import type { PullRequest, TeammateRadarEntry } from '../../../shared/types'

/** How far back the list looks; the scan itself reaches 45 days. */
export type RadarWindow = '24h' | '7d' | '30d' | 'all'

/** The list's quick filters; any combination narrows it. */
export interface RadarChips {
  shared: boolean
  conflict: boolean
  review: boolean
  pr: boolean
}

export const NO_CHIPS: RadarChips = { shared: false, conflict: false, review: false, pr: false }

const WINDOW_SECONDS: Record<RadarWindow, number> = {
  '24h': 86_400,
  '7d': 7 * 86_400,
  '30d': 30 * 86_400,
  all: Number.POSITIVE_INFINITY
}

/**
 * The branch a remote-tracking ref stands for: `origin/feat/x` → `feat/x` when
 * `origin` is a remote. A local branch name comes back as it is.
 */
export function getBranchOfRef(ref: string, remotes: string[]): string {
  const slash = ref.indexOf('/')
  if (slash > 0 && remotes.includes(ref.slice(0, slash))) return ref.slice(slash + 1)
  return ref
}

/** The open pull request whose head is this branch, when the hosting integration listed one. */
export function findPrForRef(prs: PullRequest[], ref: string, remotes: string[]): PullRequest | null {
  const branch = getBranchOfRef(ref, remotes)
  return prs.find((p) => p.sourceBranch === branch && (p.state ?? 'open') === 'open') ?? null
}

/**
 * Where branches land when nothing was picked: the remote's main or master,
 * else the local one, else nothing (the radar then measures from the origin).
 */
export function getDefaultDestination(locals: string[], remotes: string[]): string {
  for (const name of ['main', 'master']) {
    const remote = remotes.find((r) => r === `origin/${name}`) ?? remotes.find((r) => r.endsWith(`/${name}`))
    if (remote) return remote
  }
  return locals.find((l) => l === 'main' || l === 'master') ?? ''
}

/** How an entry stands against the origin, worst first — drives its dot and its badge. */
export type EntryLevel = 'conflict' | 'shared' | 'clean'

export function getEntryLevel(e: TeammateRadarEntry): EntryLevel {
  if (e.risk === 'conflict') return 'conflict'
  if (e.shared.length > 0 || e.overlap.length > 0) return 'shared'
  return 'clean'
}

/** The list after the period, the chips and the search; the order is kept. */
export function filterRadarEntries(
  entries: TeammateRadarEntry[],
  opts: {
    query: string
    /** Only the branches changing this file (picked in the hot-files panel). */
    file?: string
    window: RadarWindow
    chips: RadarChips
    prOf: (e: TeammateRadarEntry) => PullRequest | null
    nowSec: number
  }
): TeammateRadarEntry[] {
  const q = opts.query.trim().toLowerCase()
  const oldest = opts.nowSec - WINDOW_SECONDS[opts.window]
  return entries.filter((e) => {
    if (e.time < oldest) return false
    if (opts.file && !e.files.includes(opts.file)) return false
    if (opts.chips.shared && getEntryLevel(e) === 'clean') return false
    if (opts.chips.conflict && e.risk !== 'conflict') return false
    const pr = opts.chips.review || opts.chips.pr ? opts.prOf(e) : null
    if (opts.chips.pr && !pr) return false
    if (opts.chips.review && !pr?.awaitingYou) return false
    if (!q) return true
    return (
      e.ref.toLowerCase().includes(q) ||
      e.authors.some((a) => a.toLowerCase().includes(q)) ||
      e.files.some((f) => f.toLowerCase().includes(q))
    )
  })
}

/** The entries of one person: someone who committed on them, newest branch first. */
export interface PersonGroup {
  name: string
  entries: TeammateRadarEntry[]
  /** Unix seconds of the newest of their branches. */
  last: number
}

/**
 * Branches grouped by their main author — the one with most commits on them.
 * Each branch shows once: listing an integration branch under every person who
 * ever committed to it repeats it, and the selection with it.
 */
export function groupEntriesByPerson(entries: TeammateRadarEntry[]): PersonGroup[] {
  const byName = new Map<string, PersonGroup>()
  for (const e of entries) {
    const name = e.authors[0] ?? e.author
    const g = byName.get(name) ?? { name, entries: [], last: 0 }
    g.entries.push(e)
    g.last = Math.max(g.last, e.time)
    byName.set(name, g)
  }
  return [...byName.values()].sort((a, b) => b.last - a.last || a.name.localeCompare(b.name))
}

/** A file several people are changing at once, on any of the branches. */
export interface HotFile {
  path: string
  /** Everyone changing it, in the order first seen (newest branch first). */
  people: string[]
  /** Branches carrying a change to it. */
  branches: number
  /** The origin changes it too. */
  origin: boolean
}

/**
 * Files at least two different people are changing — where teammates collide
 * with each other, not only with you. People, not branches, are counted: an
 * integration branch that carries a teammate's commits adds nobody new.
 * Most people first.
 */
export function findHotFiles(entries: TeammateRadarEntry[], limit = 30): HotFile[] {
  const byPath = new Map<string, HotFile>()
  for (const e of entries) {
    const shared = new Set(e.shared)
    for (const f of e.files) {
      const who = e.fileAuthors?.[f]
      if (!who?.length) continue
      const h = byPath.get(f) ?? { path: f, people: [], branches: 0, origin: false }
      h.branches += 1
      h.origin ||= shared.has(f)
      for (const p of who) if (!h.people.includes(p)) h.people.push(p)
      byPath.set(f, h)
    }
  }
  return [...byPath.values()]
    .filter((h) => h.people.length >= 2)
    .sort((a, b) => b.people.length - a.people.length || b.branches - a.branches || a.path.localeCompare(b.path))
    .slice(0, limit)
}

export { getPersonColor } from './personColor'

/** How one file of a branch stands against the origin, worst first. */
export type FileLevel = 'conflict' | 'lines' | 'shared' | 'other'

export const FILE_LEVELS: FileLevel[] = ['conflict', 'lines', 'shared', 'other']

/**
 * The branch's files sorted into how they meet the origin: a predicted
 * conflict, the same lines (from the pair scan, when it has run), the same
 * file, or only this branch. Conflicted paths the list did not carry are kept.
 */
export function groupFilesByLevel(
  e: Pick<TeammateRadarEntry, 'files' | 'shared' | 'conflictFiles'>,
  sameLines: ReadonlySet<string>
): Record<FileLevel, string[]> {
  const out: Record<FileLevel, string[]> = { conflict: [], lines: [], shared: [], other: [] }
  const conflict = new Set(e.conflictFiles)
  const shared = new Set(e.shared)
  for (const f of new Set([...e.conflictFiles, ...e.files])) {
    if (conflict.has(f)) out.conflict.push(f)
    else if (sameLines.has(f)) out.lines.push(f)
    else if (shared.has(f)) out.shared.push(f)
    else out.other.push(f)
  }
  for (const k of FILE_LEVELS) out[k].sort((a, b) => a.localeCompare(b))
  return out
}

