import type { GitHubNotification, HostingProvider, InboxReading, Profile, PullRequest, RepoHost } from '../../../shared/types'
import type { MyPrEvent } from './myPrWatch'
import { resolveRemoteProvider, serverRegistryOf } from '../../../shared/remoteProvider'

/** The integrations in the order the Connected accounts page lists them. */
export const FEED_HOSTS: readonly RepoHost[] = ['github', 'azure', 'gitlab', 'bitbucket', 'forgejo']

/**
 * Hosts whose inbox main reads (`listNotifications`). Their review requests
 * already arrive there, so the open repositories' pull requests are not
 * counted again for them — the same split `notifiesReviewRequests` makes.
 */
const INBOX_HOSTS: ReadonlySet<RepoHost> = new Set(['github', 'forgejo'])

/**
 * Why a repository's list may be missing something: the host did not answer
 * (`list`), or answered without saying who you are (`identity`), so nothing
 * could be marked as waiting on you.
 */
export interface PrReadFailure {
  host: RepoHost
  kind: 'list' | 'identity'
  reason: string
}

/** The host of a remote, asked nothing: what a read that failed cannot tell. */
export function getRemoteHost(remoteUrl: string, profiles: readonly Profile[]): RepoHost | null {
  return resolveRemoteProvider(remoteUrl, serverRegistryOf(profiles))?.provider ?? null
}

/** Rows that waited on you keep waiting when the host answered without saying who you are. */
export function keepReviewMarks(prs: readonly PullRequest[], before: readonly PullRequest[]): PullRequest[] {
  const old = new Map(before.map((p) => [p.id, p]))
  return prs.map((p) => {
    const was = old.get(p.id)
    if (!was?.awaitingYou && !was?.byYou) return p
    return { ...p, ...(was.awaitingYou ? { awaitingYou: true } : {}), ...(was.byYou ? { byYou: true } : {}) }
  })
}

/**
 * An inbox reading over the last one. A host that failed keeps its rows. One
 * asked only for the unread keeps the others it had, as read: whatever the
 * host no longer lists as unread was read somewhere.
 */
export function mergeInboxReading(
  before: readonly GitHubNotification[],
  reading: InboxReading,
  all: boolean
): GitHubNotification[] {
  const failed = new Set<RepoHost>(reading.failed.map((f) => f.host))
  const listed = new Set(reading.items.map((n) => n.id))
  const kept = before.flatMap((n) => {
    if (failed.has(n.host)) return n
    return all || listed.has(n.id) ? [] : { ...n, unread: false }
  })
  return [...reading.items, ...kept].sort((a, b) => b.updatedAt - a.updatedAt)
}

/** One line the page shows about what is missing: a host, and the repositories it failed for. */
export interface FeedFailure {
  host: RepoHost
  kind: PrReadFailure['kind']
  /** Empty for an inbox, which covers every repository. */
  repos: string[]
  reason: string
}

/**
 * What the page says is missing, grouped by host, by kind and by reason. A pull
 * request list only counts for the hosts the page reads that way, and only where
 * some profile is connected: a remote nobody set up is not a failure.
 */
export function getFeedFailures(
  inbox: InboxReading['failed'],
  repos: readonly (PrReadFailure & { repoPath: string })[],
  connected: (host: RepoHost) => boolean
): FeedFailure[] {
  const lines = new Map<string, FeedFailure>()
  for (const f of inbox) lines.set(f.host, { ...f, kind: 'list', repos: [] })
  for (const { repoPath, host, kind, reason } of repos) {
    if (INBOX_HOSTS.has(host) || !connected(host)) continue
    const key = `${host}|${kind}|${reason}`
    const line = lines.get(key) ?? { host, kind, reason, repos: [] }
    lines.set(key, line)
    line.repos.push(repoPath.split(/[\\/]/).pop() ?? repoPath)
  }
  return [...lines.values()].sort((a, b) => FEED_HOSTS.indexOf(a.host) - FEED_HOSTS.indexOf(b.host))
}

/** One row of the unified page: an inbox notification, a PR waiting for your review, or news about one of yours. */
export type FeedItem =
  | { kind: 'inbox'; host: RepoHost; at: number; n: GitHubNotification }
  | { kind: 'review'; host: RepoHost; at: number; repoPath: string; remoteUrl: string; pr: PullRequest }
  | { kind: 'event'; host: RepoHost; at: number; e: MyPrEvent }

export interface FeedRepo {
  path: string
  remoteUrl?: string
  provider: HostingProvider
  prs: readonly PullRequest[]
}

/** The open repositories as the feed reads them: origin (else the first remote), its host and its PR list. */
export function getFeedRepos(
  repos: Readonly<Record<string, { remotes: readonly { name: string; url: string }[]; prProvider: HostingProvider; prs: readonly PullRequest[] }>>
): FeedRepo[] {
  return Object.entries(repos).map(([path, r]) => ({
    path,
    remoteUrl: (r.remotes.find((x) => x.name === 'origin') ?? r.remotes[0])?.url,
    provider: r.prProvider,
    prs: r.prs
  }))
}

/** The workspace repositories read without a tab loaded (stores/workspacePrs), in the feed's shape. */
export function getWorkspaceFeedRepos(
  byPath: Readonly<Record<string, { remoteUrl: string; provider: HostingProvider; prs: readonly PullRequest[] }>>
): FeedRepo[] {
  return Object.entries(byPath).map(([path, w]) => ({ path, remoteUrl: w.remoteUrl, provider: w.provider, prs: w.prs }))
}

/** Review requests and your PRs' news from the hosts without an inbox — what the bell adds to the inbox's unread count. */
export function countPendingReviews(repos: readonly FeedRepo[], events: readonly MyPrEvent[] = []): number {
  return buildNotificationFeed([], repos, events).length
}

/**
 * Every notification across the integrations, newest first: the inboxes main
 * reads, plus — for hosts without one — the pull requests of the open
 * repositories that wait for your review. A PR seen from two clones of the
 * same remote is one row.
 */
export function buildNotificationFeed(
  inbox: readonly GitHubNotification[],
  repos: readonly FeedRepo[],
  events: readonly MyPrEvent[] = []
): FeedItem[] {
  const items: FeedItem[] = inbox.map((n) => ({ kind: 'inbox', host: n.host, at: n.updatedAt, n }))
  for (const e of events) items.push({ kind: 'event', host: e.host, at: e.at, e })
  const seen = new Set<string>()
  for (const r of repos) {
    if (!r.provider || !r.remoteUrl || INBOX_HOSTS.has(r.provider)) continue
    for (const pr of r.prs) {
      if (!pr.awaitingYou || (pr.state ?? 'open') !== 'open') continue
      const key = `${r.remoteUrl}\u0000${pr.id}`
      if (seen.has(key)) continue
      seen.add(key)
      const at = pr.updatedAt ? Math.floor((Date.parse(pr.updatedAt) || 0) / 1000) : 0
      items.push({ kind: 'review', host: r.provider, at, repoPath: r.path, remoteUrl: r.remoteUrl, pr })
    }
  }
  return items.sort((a, b) => b.at - a.at)
}

/** Whether a profile is connected to a host at all: a token, a server of its own, or a linked login. */
export function profileHasHost(profile: Profile, host: RepoHost): boolean {
  if (profile.links?.[host]) return true
  switch (host) {
    case 'github':
      return !!profile.githubToken || !!profile.githubEnterprise?.length
    case 'azure':
      return !!profile.azureToken
    case 'gitlab':
      return !!profile.gitlabToken || !!profile.gitlabServers?.length
    case 'bitbucket':
      return !!profile.bitbucketToken || !!profile.bitbucketServers?.length
    case 'forgejo':
      return !!profile.forgejoToken
  }
}

/**
 * One badge per integration: the connected ones even at zero (so "nothing
 * new" is visible), plus any that has items without a connection of its own
 * (a credential-helper login on github.com, for one).
 */
export function getFeedBadges(
  items: readonly FeedItem[],
  connected: (host: RepoHost) => boolean
): { host: RepoHost; count: number; unread: number }[] {
  return FEED_HOSTS.map((host) => {
    const mine = items.filter((i) => i.host === host)
    // A review request is pending until answered, news until dismissed: both count as unread.
    const unread = mine.filter((i) => i.kind !== 'inbox' || i.n.unread).length
    return { host, count: mine.length, unread }
  }).filter((b) => b.count > 0 || connected(b.host))
}
