/**
 * The Files tab's search: a file stays when its path holds every word typed,
 * in any order and any case — `api test` finds `src/api/client.test.ts`. A
 * renamed file also matches by its old path. An empty query keeps them all.
 */
export function filterFilesByQuery<T extends { filename: string; previousFilename?: string }>(
  files: readonly T[],
  query: string
): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return [...files]
  const matches = (path: string | undefined): boolean => {
    if (!path) return false
    const lower = path.toLowerCase()
    return words.every((w) => lower.includes(w))
  }
  return files.filter((f) => matches(f.filename) || matches(f.previousFilename))
}
