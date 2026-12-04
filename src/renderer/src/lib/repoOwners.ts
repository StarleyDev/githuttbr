import type { RemoteRepo } from '../../../shared/types'

/**
 * The account or organization a listed repository belongs to: the first part
 * of its `owner/repo` name — a GitHub organization, a GitLab top-level group,
 * a Bitbucket workspace, an Azure project.
 */
export function getRepoOwner(repo: RemoteRepo): string {
  const slash = repo.name.indexOf('/')
  return slash > 0 ? repo.name.slice(0, slash) : ''
}

/** Every owner in a list with how many repositories it has, A to Z in the reader's language. */
export function getRepoOwners(repos: RemoteRepo[], locale: string): { owner: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const r of repos) {
    const o = getRepoOwner(r)
    if (o) counts.set(o, (counts.get(o) ?? 0) + 1)
  }
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true })
  return [...counts].map(([owner, count]) => ({ owner, count })).sort((a, b) => collator.compare(a.owner, b.owner))
}

/** The repositories of one owner; an empty owner keeps them all. */
export function filterReposByOwner(repos: RemoteRepo[], owner: string): RemoteRepo[] {
  return owner ? repos.filter((r) => getRepoOwner(r) === owner) : repos
}
