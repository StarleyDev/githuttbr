/**
 * The lines a code-search preview shows around a hit: `radius` lines either
 * side of `line` (1-based), clamped to the file. `start` is the 1-based number
 * of the first line returned.
 */
export function getContextWindow(text: string, line: number, radius = 12): { start: number; lines: string[] } {
  const all = text.split('\n')
  if (all.length > 0 && all[all.length - 1] === '') all.pop()
  const at = Math.min(Math.max(line, 1), Math.max(all.length, 1))
  const from = Math.max(1, at - radius)
  const to = Math.min(all.length, at + radius)
  return { start: from, lines: all.slice(from - 1, to) }
}
