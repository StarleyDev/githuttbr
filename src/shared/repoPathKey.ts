/**
 * A repository path as the app keys it: without a trailing separator. A shell's
 * tab completion hands `~/work/app/` to the CLI, a dialog may too, and stored as
 * typed, that folder became a second repository — its own registry entry, and a
 * profile binding the slash-less spelling never found. The root (`/`, `C:\`)
 * keeps its separator; nothing else about the path changes.
 */
export function trimRepoPath(path: string): string {
  const trimmed = path.replace(/[\\/]+$/, '')
  if (trimmed === '') return path.startsWith('\\') ? '\\' : path ? '/' : ''
  return /^[A-Za-z]:$/.test(trimmed) ? `${trimmed}${path.includes('\\') ? '\\' : '/'}` : trimmed
}

/**
 * The profile a repository is bound to, whichever spelling the binding was
 * stored under: the path as given first, then the one without (or with) a
 * trailing separator, so a binding saved before paths were trimmed still holds.
 */
export function getBoundProfileId(
  repoProfiles: Readonly<Record<string, string>> | undefined,
  repoPath: string
): string | undefined {
  if (!repoProfiles) return undefined
  const exact = repoProfiles[repoPath]
  if (exact) return exact
  const key = trimRepoPath(repoPath)
  if (repoProfiles[key]) return repoProfiles[key]
  for (const [stored, id] of Object.entries(repoProfiles)) {
    if (trimRepoPath(stored) === key) return id
  }
  return undefined
}

/**
 * Bindings keyed by the trimmed path. Two spellings of one folder collapse into
 * one; when they disagree, the one already stored trimmed wins — it is the
 * spelling the app has used since.
 */
export function trimRepoProfileKeys(repoProfiles: Readonly<Record<string, string>>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [path, id] of Object.entries(repoProfiles)) {
    const key = trimRepoPath(path)
    if (path === key || !(key in out)) out[key] = id
  }
  return out
}

/**
 * Registry entries keyed by the trimmed path: duplicates of one folder merge
 * into the most recently opened one, which keeps "opened" if either was.
 */
export function mergeRepoEntriesByPath<T extends { path: string; lastOpenedAt: number; source: 'opened' | 'scanned' }>(
  repos: readonly T[]
): T[] {
  const byKey = new Map<string, T>()
  for (const r of repos) {
    const path = trimRepoPath(r.path)
    const prev = byKey.get(path)
    if (!prev) {
      byKey.set(path, { ...r, path })
      continue
    }
    const newer = r.lastOpenedAt > prev.lastOpenedAt ? r : prev
    const source = prev.source === 'opened' || r.source === 'opened' ? 'opened' : 'scanned'
    byKey.set(path, { ...newer, path, source })
  }
  return [...byKey.values()]
}
