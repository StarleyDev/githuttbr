import type { GitHubNotification } from '../../../shared/types'

/** Where a repository lives: `host` with its port, `name` without it, and the path's segments. */
function parseRepositoryUrl(raw: string): { host: string; name: string; path: string[]; ssh: boolean } | null {
  const split = (p: string): string[] =>
    p.toLowerCase().replace(/\/+$/, '').replace(/\.git$/, '').split('/').filter(Boolean)
  const scp = /^[\w.-]+@([\w.-]+):(?!\/\/)(.+)$/.exec(raw.trim())
  if (scp) return { host: scp[1].toLowerCase(), name: scp[1].toLowerCase(), path: split(scp[2]), ssh: true }
  try {
    const url = new URL(raw.trim())
    if (!['https:', 'http:', 'ssh:', 'git:'].includes(url.protocol)) return null
    const ssh = url.protocol === 'ssh:'
    return { host: url.host.toLowerCase(), name: url.hostname.toLowerCase(), path: split(url.pathname), ssh }
  } catch {
    return null
  }
}

/**
 * Whether a remote is the repository a notification names by its web page.
 * Over SSH the port is another one and a server under a sub-path leaves it out,
 * so there the host's name and `owner/repo` decide. `ssh.github.com` is
 * GitHub's own SSH address for networks that block port 22.
 */
export function isRemoteOfRepository(remoteUrl: string, webUrl: string): boolean {
  const remote = parseRepositoryUrl(remoteUrl)
  const web = parseRepositoryUrl(webUrl)
  if (!remote || !web || remote.path.length < 2 || web.path.length < 2) return false
  if (!remote.ssh) return remote.host === web.host && remote.path.join('/') === web.path.join('/')
  const name = remote.name === 'ssh.github.com' ? 'github.com' : remote.name
  return name === web.name && remote.path.slice(-2).join('/') === web.path.slice(-2).join('/')
}

/** A notification the pull request page can show. */
export function isPrNotification(n: GitHubNotification): n is GitHubNotification & { number: number } {
  return n.type === 'PullRequest' && n.number !== null
}
