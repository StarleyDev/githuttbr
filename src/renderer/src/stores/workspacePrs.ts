import { create } from 'zustand'
import { tabRepos, type PullRequest, type RepoHost } from '../../../shared/types'
import { gitApi, hostingApi } from '../infrastructure/api'
import { enterpriseBasesOf, isForgejoRemote, isGitHubRemote } from '../lib/hosting'
import { getRemoteHost, keepReviewMarks, type PrReadFailure } from '../lib/notificationFeed'
import { effectiveProfileId } from '../lib/repoProfile'
import { useSettingsStore } from './settings'
import { announceMyPrChanges, announceReviewRequests, useRepoStore } from './repo'

/** A workspace repository not loaded in a tab, as its host answered. */
export interface WorkspacePrs {
  remoteUrl: string
  provider: RepoHost
  prs: PullRequest[]
  /** The profile the list was read as: another one's review marks are not kept. */
  account: string
  at: number
}

/** Same budget as Mission control and the open repositories' timer. */
const TTL_MS = 5 * 60_000
/** At most this many repositories ask their host at once. */
const CONCURRENCY = 4

interface WorkspacePrsState {
  byPath: Record<string, WorkspacePrs>
  /** The repositories whose last read may be missing something. */
  failures: Record<string, PrReadFailure>
  refreshing: boolean
  /**
   * Read the due ones (all of them with `force`). Never throws: a host that
   * fails keeps its last rows and is named in `failures`. A forced call during
   * another read is not dropped: everything is read again right after it.
   */
  refreshWorkspacePrs(force?: boolean): Promise<void>
}

/** Paths ever asked, and when — kept for hosts that answered nothing, so they wait the TTL too. */
const askedAt = new Map<string, number>()
/** The read in flight, and whether a forced one waits for it. */
let running: Promise<void> | null = null
let readAgain = false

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
  failures: {},
  refreshing: false,

  refreshWorkspacePrs: (force = false) => {
    if (running) {
      readAgain ||= force
      return running
    }
    running = (async () => {
      try {
        await readWorkspacePrs(force, set, get)
        while (readAgain) {
          readAgain = false
          await readWorkspacePrs(true, set, get)
        }
      } finally {
        running = null
        readAgain = false
        set({ refreshing: false })
      }
    })()
    return running
  }
}))

type SetState = (next: Partial<WorkspacePrsState> | ((s: WorkspacePrsState) => Partial<WorkspacePrsState>)) => void

/** One pass over the repositories that are due. */
async function readWorkspacePrs(force: boolean, set: SetState, get: () => WorkspacePrsState): Promise<void> {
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
  const failures = Object.fromEntries(Object.entries(get().failures).filter(([p]) => keep.has(p)))
  set({ byPath: pruned, failures, refreshing: due.length > 0 })
  if (!due.length) return

  const enterprise = enterpriseBasesOf(settings.profiles)
  const forgejoUrls = settings.profiles.map((x) => x.forgejoUrl)
  const setFailure = (path: string, failure: PrReadFailure | null): void =>
    set((s) => {
      const { [path]: _last, ...others } = s.failures
      return { failures: failure ? { ...others, [path]: failure } : others }
    })
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < due.length) {
      const path = due[next++]
      askedAt.set(path, Date.now())
      const remotes = await gitApi.remotes(path).catch(() => [])
      const origin = remotes.find((r) => r.name === 'origin') ?? remotes[0]
      if (!origin) {
        setFailure(path, null)
        continue
      }
      // Skipped before any request: an SSH remote names its server as well as an https one.
      if (isGitHubRemote(origin.url, enterprise) || isForgejoRemote(origin.url, forgejoUrls)) {
        setFailure(path, null)
        continue
      }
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
      let res: Awaited<ReturnType<typeof hostingApi.listPRs>>
      try {
        res = await hostingApi.listPRs(path, origin.url, tokens)
      } catch (err) {
        const host = getRemoteHost(origin.url, current.profiles)
        if (host) setFailure(path, { host, kind: 'list', reason: err instanceof Error ? err.message : String(err) })
        continue
      }
      if (!res.provider || res.provider === 'github' || res.provider === 'forgejo') {
        setFailure(path, null)
        continue
      }
      const provider = res.provider
      const last = get().byPath[path]
      // Without knowing who you are nothing is marked, so the last marks stay.
      const prs = res.meUnread ? keepReviewMarks(res.prs, last?.account === account && last.remoteUrl === origin.url ? last.prs : []) : res.prs
      set((s) => ({ byPath: { ...s.byPath, [path]: { remoteUrl: origin.url, provider, prs, account, at: Date.now() } } }))
      setFailure(path, res.meUnread ? { host: provider, kind: 'identity', reason: '' } : null)
      if (res.meUnread) continue
      announceReviewRequests(path, origin.url, provider, res.prs, account)
      void announceMyPrChanges(path, origin.url, provider, res.prs, account, tokens)
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, due.length) }, worker))
}
