import { create } from 'zustand'
import { tabRepos, type PullRequest, type RepoHost } from '../../../shared/types'
import { gitApi, hostingApi } from '../infrastructure/api'
import { enterpriseBasesOf, isForgejoRemote, isGitHubRemote } from '../lib/hosting'
import { effectiveProfileId } from '../lib/repoProfile'
import { useSettingsStore } from './settings'
import { announceMyPrChanges, announceReviewRequests, useRepoStore } from './repo'

/** A workspace repository not loaded in a tab, as its host answered. */
export interface WorkspacePrs {
  remoteUrl: string
  provider: RepoHost
  prs: PullRequest[]
  at: number
}

/** Same budget as Mission control and the open repositories' timer. */
const TTL_MS = 5 * 60_000
/** At most this many repositories ask their host at once. */
const CONCURRENCY = 4

interface WorkspacePrsState {
  byPath: Record<string, WorkspacePrs>
  refreshing: boolean
  /** Read the due ones (all of them with `force`). Never throws: a host that fails is skipped. */
  refreshWorkspacePrs(force?: boolean): Promise<void>
}

/** Paths ever asked, and when — kept for hosts that answered nothing, so they wait the TTL too. */
const askedAt = new Map<string, number>()

/**
 * Pull requests of the workspace's repositories that are in a tab but not
 * loaded — the ones the notifications page would otherwise not see. Only for
 * the hosts without a notifications inbox (GitLab, Azure DevOps, Bitbucket):
 * GitHub and Forgejo already report every repository through their inbox, so
 * their remotes are skipped before any request. Each read also runs the
 * review-request and your-PR news checks, as an open repository's would.
 */
export const useWorkspacePrsStore = create<WorkspacePrsState>((set, get) => ({
  byPath: {},
  refreshing: false,

  refreshWorkspacePrs: async (force = false) => {
    if (get().refreshing) return
    const { settings } = useSettingsStore.getState()
    const loaded = useRepoStore.getState().repos
    const paths = [
      ...new Set(settings.tabs.filter((tab) => tab.kind !== 'page').flatMap((tab) => tabRepos(tab).map((r) => r.path)))
    ].filter((p) => !loaded[p])
    const now = Date.now()
    const due = paths.filter((p) => force || now - (askedAt.get(p) ?? 0) >= TTL_MS)
    // Forget the ones no longer in the workspace, or now loaded (the repo store has them).
    const keep = new Set(paths)
    const pruned = Object.fromEntries(Object.entries(get().byPath).filter(([p]) => keep.has(p)))
    set({ byPath: pruned, refreshing: due.length > 0 })
    if (!due.length) return

    const enterprise = enterpriseBasesOf(settings.profiles)
    const forgejoUrls = settings.profiles.map((x) => x.forgejoUrl)
    let next = 0
    const worker = async (): Promise<void> => {
      while (next < due.length) {
        const path = due[next++]
        askedAt.set(path, Date.now())
        const remotes = await gitApi.remotes(path).catch(() => [])
        const origin = remotes.find((r) => r.name === 'origin') ?? remotes[0]
        if (!origin) continue
        // Skipped before any request: an SSH remote names its server as well as an https one.
        if (isGitHubRemote(origin.url, enterprise) || isForgejoRemote(origin.url, forgejoUrls)) continue
        const current = useSettingsStore.getState().settings
        const account = effectiveProfileId(current, path, origin.url)
        const profile = current.profiles.find((x) => x.id === account) ?? useSettingsStore.getState().activeProfile()
        const tokens = {
          github: profile.githubToken || undefined,
          azure: profile.azureToken || undefined,
          gitlab: profile.gitlabToken || undefined,
          bitbucket: profile.bitbucketToken || undefined,
          forgejo: profile.forgejoToken || undefined
        }
        const res = await hostingApi.listPRs(path, origin.url, tokens).catch(() => null)
        if (!res?.provider || res.provider === 'github' || res.provider === 'forgejo') continue
        const provider = res.provider
        set((s) => ({ byPath: { ...s.byPath, [path]: { remoteUrl: origin.url, provider, prs: res.prs, at: Date.now() } } }))
        announceReviewRequests(path, origin.url, provider, res.prs, account)
        void announceMyPrChanges(path, origin.url, provider, res.prs, account, tokens)
      }
    }
    try {
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, due.length) }, worker))
    } finally {
      set({ refreshing: false })
    }
  }
}))
