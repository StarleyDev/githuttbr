/**
 * Auto: the profile a repository with no bound profile acts as. Main (whose
 * credential a push or fetch carries) and the renderer (the title bar, the
 * hosting calls) ask this one rule, so both name the same account.
 *
 * Only Azure DevOps can be told from the remote alone: its URL names the
 * organization, and a profile names the organization it belongs to. Any other
 * host — github.com, gitlab.com — gives no hint which of several accounts is
 * meant, so those repositories keep following the active profile.
 */

export interface AutoProfileCandidate {
  id: string
  azureOrg?: string
}

/**
 * The Azure DevOps organization a git remote belongs to, or null. Takes every
 * spelling git accepts: `https://[user@]dev.azure.com/<org>/…`,
 * `https://<org>.visualstudio.com/…` and ssh's `…ssh.dev.azure.com:v3/<org>/…`.
 */
export function getAzureOrgOfRemote(remoteUrl: string | undefined): string | null {
  if (!remoteUrl) return null
  const dev = /^https?:\/\/(?:[^@/]*@)?dev\.azure\.com\/([^/]+)\//i.exec(remoteUrl)
  if (dev) return safeDecode(dev[1])
  const vs = /^https?:\/\/(?:[^@/]*@)?([^./@]+)\.visualstudio\.com\//i.exec(remoteUrl)
  if (vs) return vs[1]
  const ssh = /^(?:ssh:\/\/)?[^@]+@(?:vs-)?ssh\.(?:dev\.azure\.com|visualstudio\.com)(?::\d+)?[:/]v3\/([^/]+)\//i.exec(remoteUrl)
  return ssh ? safeDecode(ssh[1]) : null
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/**
 * The profile Auto picks for `remoteUrl`: the active one when it belongs to the
 * remote's Azure organization (or the remote is not on Azure, or nothing
 * matches), else the one profile that does. Two profiles claiming the same
 * organization are no answer either, so the active one stays.
 */
export function getAutoProfileId(
  profiles: ReadonlyArray<AutoProfileCandidate>,
  activeProfileId: string,
  remoteUrl: string | undefined
): string {
  const org = getAzureOrgOfRemote(remoteUrl)?.toLowerCase()
  if (!org) return activeProfileId
  const matches = profiles.filter((p) => p.azureOrg?.trim().toLowerCase() === org)
  if (matches.some((p) => p.id === activeProfileId)) return activeProfileId
  return matches.length === 1 ? matches[0].id : activeProfileId
}
