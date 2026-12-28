import { getHostKind, getRemoteHostname } from './repoSettingsNav'

/** A host the SSH test can reach (main/ssh.ts knows the address), and where its keys are managed. */
export interface SshHost {
  id: 'github' | 'gitlab' | 'bitbucket' | 'azure'
  label: string
  hostname: string
  url: string
}

export const SSH_HOSTS: readonly SshHost[] = [
  { id: 'github', label: 'GitHub', hostname: 'github.com', url: 'https://github.com/settings/keys' },
  { id: 'gitlab', label: 'GitLab', hostname: 'gitlab.com', url: 'https://gitlab.com/-/user_settings/ssh_keys' },
  { id: 'bitbucket', label: 'Bitbucket', hostname: 'bitbucket.org', url: 'https://bitbucket.org/account/settings/ssh-keys/' },
  { id: 'azure', label: 'Azure DevOps', hostname: 'ssh.dev.azure.com', url: 'https://dev.azure.com' }
]

/** True for a remote that goes through the system ssh: `git@host:path` or `ssh://`. */
export function isSshRemote(url: string): boolean {
  const raw = url.trim()
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) return /^(?:git\+)?ssh:\/\//i.test(raw)
  return getRemoteHostname(raw) !== null
}

/**
 * Which open repositories reach each host over SSH. Only the public host
 * itself: a self-managed GitLab is another machine, and testing gitlab.com says
 * nothing about it.
 */
export function getReposBySshHost(
  repos: readonly { name: string; remotes: readonly { url: string }[] }[]
): Partial<Record<SshHost['id'], string[]>> {
  const out: Partial<Record<SshHost['id'], string[]>> = {}
  for (const repo of repos) {
    for (const { url } of repo.remotes) {
      if (!isSshRemote(url)) continue
      const hostname = getRemoteHostname(url)
      const kind = getHostKind(hostname)
      const host = SSH_HOSTS.find((h) => h.id === kind && (h.id === 'azure' || h.hostname === hostname))
      if (!host) continue
      const names = (out[host.id] ??= [])
      if (!names.includes(repo.name)) names.push(repo.name)
    }
  }
  return out
}
