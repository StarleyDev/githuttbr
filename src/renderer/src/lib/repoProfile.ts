import { getAutoProfileId } from '../../../shared/autoProfile'
import { getBoundProfileId, trimRepoPath } from '../../../shared/repoPathKey'

/** The slice of settings that decides which profile a repository acts as. */
export interface RepoProfileSettings {
  activeProfileId: string
  profiles: ReadonlyArray<{ id: string; azureOrg?: string }>
  repoProfiles?: Readonly<Record<string, string>>
}

/**
 * The profile a repository's hosting actions run as: the one it is bound to,
 * else Auto's pick for its remote (`getAutoProfileId`: the active profile, or
 * the one that belongs to the remote's Azure organization) — the same rule main
 * applies (`boundProfileAuth`, then `profileAuth`). A binding to a deleted
 * profile counts as none.
 */
export function effectiveProfileId(s: RepoProfileSettings, repoPath: string, remoteUrl?: string): string {
  const bound = getBoundProfileId(s.repoProfiles, repoPath)
  return bound && s.profiles.some((p) => p.id === bound) ? bound : getAutoProfileId(s.profiles, s.activeProfileId, remoteUrl)
}

/**
 * After Add remote: the profile to bind the repository to so creating the
 * remote, the push that follows and every later hosting call are one account —
 * the picked one when it differs from the one the repository already acts as,
 * else null (nothing to change). An unknown pick binds nothing.
 */
export function bindingAfterAddRemote(s: RepoProfileSettings, repoPath: string, picked: string): string | null {
  if (!s.profiles.some((p) => p.id === picked)) return null
  return picked === effectiveProfileId(s, repoPath) ? null : picked
}

/**
 * After a clone: pin the new repository to its profile and get that onto disk
 * before `open` runs. Opening the tab fires the hosting refreshes at once, and
 * main reads the binding from the settings file — behind the save debounce
 * they would run, and record review notices, as the active profile. A failed
 * write still opens the repository: it is cloned either way, and the binding
 * stays in memory for the next save.
 */
export async function bindBeforeOpen(steps: {
  bind: () => void
  persist: () => Promise<void>
  open: () => void
}): Promise<void> {
  steps.bind()
  try {
    await steps.persist()
  } catch {
    // Opened regardless — see above.
  }
  steps.open()
}

/** Who a repository's commits are signed as, and where that came from. */
export interface CommitIdentity {
  name: string
  email: string
  /** 'repo': the repository's own signature; 'profile': its profile's. */
  source: 'repo' | 'profile'
  /** The profile the repository acts as, named even when the signature is its own. */
  profileName: string
}

/**
 * The signature a repository's commits carry: its own (Repository settings),
 * else the git identity of the profile it acts as (`effectiveProfileId`). Null
 * when neither has a full name and e-mail — git's own user then signs.
 */
export function getCommitIdentity(
  s: {
    activeProfileId: string
    profiles: ReadonlyArray<{ id: string; name: string; gitName?: string; gitEmail?: string; azureOrg?: string }>
    repoProfiles?: Readonly<Record<string, string>>
    repoIdentities?: Readonly<Record<string, { name: string; email: string; off?: true }>>
  },
  repoPath: string,
  remoteUrl?: string
): CommitIdentity | null {
  const profile = s.profiles.find((p) => p.id === effectiveProfileId(s, repoPath, remoteUrl))
  const profileName = profile?.name ?? ''
  const own = s.repoIdentities?.[trimRepoPath(repoPath)]
  if (own && !own.off && own.name.trim() && own.email.trim()) {
    return { name: own.name.trim(), email: own.email.trim(), source: 'repo', profileName }
  }
  const name = profile?.gitName?.trim()
  const email = profile?.gitEmail?.trim()
  return name && email ? { name, email, source: 'profile', profileName } : null
}
