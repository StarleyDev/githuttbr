/**
 * Changelists: named groups of uncommitted files, kept apart without branches
 * or stashes — "debug logging", "the login fix". A file belongs to at most one
 * list; a file in none is in the default. Kept per repository in settings;
 * a list only names paths, the changes themselves stay in the working tree.
 */
export interface Changelist {
  id: string
  name: string
  files: string[]
}

/** Put `paths` in list `id` (taking them out of any other), or in no list with null. */
export function assignToChangelist(lists: Changelist[], paths: string[], id: string | null): Changelist[] {
  const moving = new Set(paths)
  return lists.map((l) => {
    const kept = l.files.filter((f) => !moving.has(f))
    return l.id === id ? { ...l, files: [...kept, ...paths.filter((p) => !kept.includes(p))] } : { ...l, files: kept }
  })
}

/** Drop the paths that are no longer changed (committed, reverted): a list never names a clean file. */
export function pruneChangelists(lists: Changelist[], changed: Set<string>): Changelist[] {
  return lists.map((l) => ({ ...l, files: l.files.filter((f) => changed.has(f)) }))
}

/** The list a path is in, if any. */
export function getChangelistOf(lists: Changelist[], path: string): Changelist | undefined {
  return lists.find((l) => l.files.includes(path))
}

/** Files to show for the list picked: all (null), the default (''), or one list. */
export function filterByChangelist<T extends { path: string }>(files: T[], lists: Changelist[], picked: string | null): T[] {
  if (picked === null) return files
  if (picked === '') return files.filter((f) => !getChangelistOf(lists, f.path))
  const list = lists.find((l) => l.id === picked)
  return list ? files.filter((f) => list.files.includes(f.path)) : files
}
