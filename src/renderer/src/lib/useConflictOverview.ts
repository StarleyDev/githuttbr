import { useEffect, useState } from 'react'
import { gitApi } from '../infrastructure/api'
import { useRepoStore } from '../stores/repo'
import type { ConflictOverview } from '../../../shared/types'

/**
 * The conflicted files of a repository, re-read after every refresh of it.
 *
 * Not only when the list of paths changes: a file settled in another editor is
 * saved but not staged, so git keeps listing it exactly as before and only its
 * content says that anything happened.
 */
export function useConflictOverview(repoPath: string, enabled = true): ConflictOverview | null {
  const refreshedAt = useRepoStore((s) => s.repos[repoPath]?.lastRefreshAt)
  const [state, setState] = useState<{ repoPath: string; overview: ConflictOverview } | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    void gitApi
      .conflictOverview(repoPath)
      .then((overview) => !cancelled && setState({ repoPath, overview }))
      // Keep what was read last: an empty list here would read as "all resolved".
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [repoPath, refreshedAt, enabled])

  return enabled && state?.repoPath === repoPath ? state.overview : null
}
