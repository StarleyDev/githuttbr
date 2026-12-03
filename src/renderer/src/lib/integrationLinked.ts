import type { Profile, RepoHost } from '../../../shared/types'

const TOKEN_FIELD: Record<RepoHost, keyof Profile> = {
  github: 'githubToken',
  azure: 'azureToken',
  gitlab: 'gitlabToken',
  bitbucket: 'bitbucketToken',
  forgejo: 'forgejoToken'
}

/**
 * Whether a profile has this host set up — a token, a link to git's credential
 * helper or the GitHub CLI, or (GitLab) a server with one. What the dot on a
 * host's tab means, in Settings → Connected accounts and in the clone and
 * remote dialogs; it says configured, not verified, so it needs no network.
 */
export function isIntegrationLinked(profile: Profile, host: RepoHost): boolean {
  const token = profile[TOKEN_FIELD[host]]
  return (
    (typeof token === 'string' && !!token.trim()) ||
    !!profile.links?.[host] ||
    (host === 'gitlab' && !!profile.gitlabServers?.some((s) => !!s.token.trim() || !!s.link))
  )
}
