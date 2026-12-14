import type { PrDiffRevision, PrLineAnchor, PrLineSide } from './types'

/**
 * The rules every host agrees on for a line comment, kept in one place so main
 * (which posts it) and the renderer (which draws threads on lines) cannot
 * disagree: a deleted line lives in the old file, everything else in the new.
 */

/** The side a line belongs to: deleted lines are the old (left) side. */
export function getAnchorSide(anchor: Pick<PrLineAnchor, 'kind'>): PrLineSide {
  return anchor.kind === 'del' ? 'old' : 'new'
}

/** The one line number a single-sided host wants: the old line for a deletion, else the new one. */
export function getAnchorLine(anchor: PrLineAnchor): number {
  return (anchor.kind === 'del' ? anchor.oldLine : anchor.newLine) ?? 0
}

const isLine = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0

/** A range's first line, or the anchor's own line when it covers one. */
export function getAnchorStartLine(anchor: PrLineAnchor): number {
  return anchor.startLine ?? getAnchorLine(anchor)
}

/**
 * For a host that anchors a comment to one line only (GitLab here, Forgejo,
 * Bitbucket): the range it covered, in front of the text, so a reader still
 * sees which lines were meant. `L12–L18` reads the same in every language;
 * removed lines are `-L12–L18`, a unified diff's mark for the old file, since
 * their numbers count there. The text unchanged for a single line.
 */
export function withRangeNote(anchor: PrLineAnchor, text: string): string {
  if (anchor.startLine === undefined) return text
  const old = getAnchorSide(anchor) === 'old' ? '-' : ''
  return `\`${old}L${anchor.startLine}–L${getAnchorLine(anchor)}\`\n\n${text}`
}

/**
 * Whether an anchor off the IPC boundary is one a host can be asked to post on:
 * a path, a known kind, and the numbers that kind carries. A context line has
 * both; an added line only the new, a deleted line only the old.
 */
export function isValidLineAnchor(value: unknown): value is PrLineAnchor {
  if (!value || typeof value !== 'object') return false
  const a = value as Record<string, unknown>
  if (typeof a.path !== 'string' || !a.path.trim()) return false
  if (a.oldPath !== undefined && (typeof a.oldPath !== 'string' || !a.oldPath.trim())) return false
  const lines =
    a.kind === 'add'
      ? isLine(a.newLine) && a.oldLine == null
      : a.kind === 'del'
        ? isLine(a.oldLine) && a.newLine == null
        : a.kind === 'ctx'
          ? isLine(a.oldLine) && isLine(a.newLine)
          : false
  if (!lines) return false
  // A range starts above its last line, on the same side.
  return a.startLine === undefined || (isLine(a.startLine) && a.startLine < getAnchorLine(a as unknown as PrLineAnchor))
}

/** What main throws when the pull request moved after its diff was read. */
export const LINE_COMMENT_STALE = 'Line comment [stale]: the pull request changed since this diff was loaded.'

/**
 * Whether a pull request is still at the revision a diff was read at. Azure
 * DevOps is compared by iteration (a push makes a new one); every other host by
 * head commit, and by merge base where both sides name one.
 */
export function isSameRevision(read: PrDiffRevision, now: PrDiffRevision): boolean {
  if (read.iteration !== undefined && now.iteration !== undefined) return read.iteration === now.iteration
  if (read.headSha !== now.headSha) return false
  return !read.baseSha || !now.baseSha || read.baseSha === now.baseSha
}

/** A revision off the IPC boundary, or null when it is not one. */
export function validRevision(value: unknown): PrDiffRevision | null {
  if (!value || typeof value !== 'object') return null
  const r = value as Record<string, unknown>
  if (typeof r.headSha !== 'string' || !r.headSha) return null
  return {
    headSha: r.headSha,
    ...(typeof r.baseSha === 'string' && r.baseSha ? { baseSha: r.baseSha } : {}),
    ...(typeof r.iteration === 'number' && Number.isInteger(r.iteration) ? { iteration: r.iteration } : {})
  }
}
