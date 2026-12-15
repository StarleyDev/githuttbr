import type { PrConflictFile, PrConflictReport, PrFile } from '../../../shared/types'
import type { TranslationKey } from '../i18n'

// What the pull request page says about its conflicts (main/prLocalFiles.ts,
// readPrConflicts), matched to the files it lists.

export interface PrConflictMatch {
  /** Conflicts by the listed file's name. */
  byFile: ReadonlyMap<string, PrConflictFile>
  /** Conflicting paths the list has no row for: a name only the target uses, a list cut short. */
  outside: PrConflictFile[]
}

export const NO_CONFLICTS: PrConflictMatch = { byFile: new Map(), outside: [] }

/** A renamed file is matched by either of its names: git may report the old one. */
export function matchPrConflicts(files: readonly PrFile[], report: PrConflictReport | null): PrConflictMatch {
  if (report?.status !== 'conflicts') return NO_CONFLICTS
  const rowOf = new Map<string, string>()
  for (const f of files) if (f.previousFilename) rowOf.set(f.previousFilename, f.filename)
  // Current names last: they win over another file's old one.
  for (const f of files) rowOf.set(f.filename, f.filename)
  const byFile = new Map<string, PrConflictFile>()
  const outside: PrConflictFile[] = []
  for (const c of report.files) {
    const row = rowOf.get(c.path)
    if (!row) outside.push(c)
    // Both names conflicting: the one with lines to show says more.
    else if (!byFile.has(row) || (!byFile.get(row)!.blocks.length && c.blocks.length)) byFile.set(row, c)
  }
  return { byFile, outside }
}

/** Why a file conflicts, as a translation key; git's own word when it is not one of the known kinds. */
export function getConflictReason(file: PrConflictFile): { key: TranslationKey; vars: Record<string, string> } {
  const has = (kind: string): boolean => file.kinds.includes(kind)
  if (has('modify/delete') || has('rename/delete')) {
    if (file.inSource && !file.inTarget) return { key: 'prConflicts.why.deletedInTarget', vars: {} }
    if (file.inTarget && !file.inSource) return { key: 'prConflicts.why.deletedInSource', vars: {} }
    return { key: 'prConflicts.why.deleted', vars: {} }
  }
  if (has('binary')) return { key: 'prConflicts.why.binary', vars: {} }
  if (file.blockCount) {
    return file.blockCount === 1
      ? { key: 'prConflicts.why.linesOne', vars: {} }
      : { key: 'prConflicts.why.lines', vars: { n: String(file.blockCount) } }
  }
  if (has('contents') || !file.kinds.length) return { key: 'prConflicts.why.contents', vars: {} }
  if (file.kinds.some((k) => k.startsWith('rename') || k.startsWith('directory rename'))) {
    return { key: 'prConflicts.why.renamed', vars: {} }
  }
  return { key: 'prConflicts.why.other', vars: { kind: file.kinds.join(', ') } }
}
