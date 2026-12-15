import type { PrConflictBlock } from './types'

// Reading the file `git merge-tree` leaves in its result tree: the merged text
// with conflict markers where git could not decide. Pure, so it is tested alone.

/** Files whose conflicting lines are read; the rest are named only. */
export const CONFLICT_FILES_READ = 100
/** Blocks sent per file, and lines per side of each. */
export const CONFLICT_BLOCKS_PER_FILE = 20
export const CONFLICT_LINES_PER_SIDE = 60

const dropCr = (line: string): string => (line.endsWith('\r') ? line.slice(0, -1) : line)

/**
 * The conflict blocks of a merged text. The markers are recognised by the
 * commit ids git labels them with (`<<<<<<< <target>`, `>>>>>>> <source>`), so
 * a file that shows markers of its own — documentation about git — is not
 * misread. A diff3 base section (`|||||||`) is skipped.
 */
export function parseMergedConflictBlocks(text: string, targetSha: string, sourceSha: string): { target: string[]; source: string[] }[] {
  const lines = text.split('\n').map(dropCr)
  const blocks: { target: string[]; source: string[] }[] = []
  for (let i = 0; i < lines.length; i++) {
    const open = /^(<{7,}) /.exec(lines[i])
    if (!open || !lines[i].startsWith(targetSha, open[0].length)) continue
    const size = open[1].length
    const separator = '='.repeat(size)
    const base = '|'.repeat(size) + ' '
    const close = '>'.repeat(size) + ' ' + sourceSha
    const target: string[] = []
    const source: string[] = []
    let side: 'target' | 'base' | 'source' = 'target'
    let closed = false
    for (i++; i < lines.length; i++) {
      const line = lines[i]
      if (side === 'source' && line.startsWith(close)) {
        closed = true
        break
      }
      if (side === 'target' && line.startsWith(base)) side = 'base'
      else if (side !== 'source' && line === separator) side = 'source'
      else if (side === 'target') target.push(line)
      else if (side === 'source') source.push(line)
    }
    if (closed) blocks.push({ target, source })
  }
  return blocks
}

/** The 1-based line where `wanted` sits in `lines`, only when it sits in exactly one place. */
export function findUniqueRun(lines: readonly string[], wanted: readonly string[]): number | null {
  if (!wanted.length) return null
  let found: number | null = null
  for (let at = 0; at + wanted.length <= lines.length; at++) {
    if (!wanted.every((l, i) => lines[at + i] === l)) continue
    if (found !== null) return null
    found = at + 1
  }
  return found
}

/** A parsed block as the page gets it: cut to size, placed in the pull request's own version. */
export function buildConflictBlock(block: { target: string[]; source: string[] }, sourceLines: readonly string[]): PrConflictBlock {
  return {
    target: block.target.slice(0, CONFLICT_LINES_PER_SIDE),
    source: block.source.slice(0, CONFLICT_LINES_PER_SIDE),
    targetMore: Math.max(0, block.target.length - CONFLICT_LINES_PER_SIDE),
    sourceMore: Math.max(0, block.source.length - CONFLICT_LINES_PER_SIDE),
    sourceLine: findUniqueRun(sourceLines, block.source)
  }
}
