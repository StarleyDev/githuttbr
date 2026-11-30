import type { RadarFile } from '../../../shared/types'

/**
 * The radar's "reviewed" ticks: one localStorage entry per repository + source
 * + target, mapping a path to the versions it was reviewed at. A tick only
 * changes the display (the file counts as safe); git's verdict is untouched.
 * Like the pull request page's "viewed" ticks, a tick is tied to the file's
 * version on both sides, so a new commit to either one un-ticks it.
 */
export type ReviewedMarks = Record<string, string>

const PREFIX = 'githuttbr-radar-reviewed'

/** One key per pair; a dedicated prefix, so no other data shares it. */
export function getReviewedKey(repoPath: string, source: string, target: string): string {
  return `${PREFIX}\n${repoPath}\n${source}\n${target}`
}

/** What a tick is tied to: the file's blob on each side. */
export function getFileVersion(file: RadarFile): string {
  return `${file.source?.blob ?? ''}:${file.target?.blob ?? ''}`
}

export function parseReviewedMarks(raw: string | null): ReviewedMarks {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: ReviewedMarks = {}
    for (const [path, version] of Object.entries(parsed)) if (typeof version === 'string') out[path] = version
    return out
  } catch {
    return {}
  }
}

export function isFileReviewed(marks: ReviewedMarks, file: RadarFile): boolean {
  return marks[file.path] === getFileVersion(file)
}

export function setFileReviewed(marks: ReviewedMarks, file: RadarFile, reviewed: boolean): ReviewedMarks {
  const next = { ...marks }
  if (reviewed) next[file.path] = getFileVersion(file)
  else delete next[file.path]
  return next
}
