import { useMemo } from 'react'
import { useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'

export type CiTokens = { github?: string; gitlab?: string; forgejo?: string; azure?: string }

/**
 * The remote the CI pages ask, and the tokens they ask with: the remote named
 * (a fork's `upstream`, say), else origin, else the first; and the active
 * profile's tokens. Both are memoised, so effects keyed on them run again only
 * when the remote or a token really changes.
 */
export function useCiHost(
  repoPath: string,
  remoteName?: string | null
): { repoLoaded: boolean; remoteUrl: string | null; remoteNames: string[]; tokens: CiTokens } {
  const profile = useSettingsStore((s) => s.activeProfile())
  const repoLoaded = useRepoStore((s) => !!s.repos[repoPath])
  const remotes = useRepoStore((s) => s.repos[repoPath]?.remotes)
  const remoteUrl = useMemo(
    () =>
      ((remoteName ? remotes?.find((r) => r.name === remoteName) : undefined) ??
        remotes?.find((r) => r.name === 'origin') ??
        remotes?.[0])?.url ?? null,
    [remotes, remoteName]
  )
  const remoteNames = useMemo(() => (remotes ?? []).map((r) => r.name), [remotes])
  const tokens = useMemo<CiTokens>(
    () => ({
      github: profile.githubToken || undefined,
      gitlab: profile.gitlabToken || undefined,
      forgejo: profile.forgejoToken || undefined,
      azure: profile.azureToken || undefined
    }),
    [profile.githubToken, profile.gitlabToken, profile.forgejoToken, profile.azureToken]
  )
  return { repoLoaded, remoteUrl, remoteNames, tokens }
}
