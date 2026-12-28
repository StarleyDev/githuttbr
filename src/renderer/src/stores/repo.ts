import { create } from 'zustand'
import type {
  BranchesPayload,
  SigningConfig,
  DoctorCheck,
  RepoConfig,
  RepoConfigResult,
  CiStatus,
  ConflictContext,
  ConflictOpKind,
  ConflictSnapshot,
  MutedChanges,
  ConflictSide,
  DivergedStrategy,
  GitLockFile,
  GithubStackInfo,
  GraphCommit,
  PrPreviewMode,
  PullRequest,
  IssueInfo,
  MilestoneInfo,
  ReleaseInfo,
  RemoteInfo,
  RepoStatus,
  StashInfo,
  HostingProvider,
  WorktreeInfo,
  SubmoduleInfo,
  TreeStatusKind,
  FsDropMode,
  MergePreviewResult,
  ForcedRefUpdate,
  GitflowConfig,
  GitflowKind,
  GitflowSnapshot,
  SnapshotInfo,
  MaintenanceTask,
  MergeOptions,
  PushBranchesResult,
  BranchDeleteRequest,
  WorktreeCleanupRequest,
  WorktreeCleanupResult,
  BranchDeleteResult,
  TabState
} from '../../../shared/types'
import { gitApi, hostingApi } from '../infrastructure/api'
import { planStackSubmit, buildStackSection } from '../../../shared/stackPr'
import type { LocalCiVerdict } from '../../../shared/localCi'
import { useUIStore, type ToastOpts } from './ui'
import { useSettingsStore } from './settings'
import { worktreeForBranch, worktreeTabName } from '../lib/worktrees'
import { planBranchCheckout } from '../lib/prBranchGo'
import { isSecretFile } from '../lib/secrets'
import { getRemoteHost, keepReviewMarks, type PrReadFailure } from '../lib/notificationFeed'
import { getSettledPaths } from '../lib/conflictWorkspace'
import { getMutedRefresh } from '../lib/mutedChanges'
import { isProtectedBranch } from '../lib/repoConfig'
import { partitionBySecrets, tallyPushResults, type SecretFlag } from '../lib/pushBranches'
import { getDeletedShaList, getRestoreRequests, tallyDeleteResults } from '../lib/branchCleanup'
import { getWorktreeFolderName, tallyWorktreeResults } from '../lib/worktreeCleanup'
import { commitHookFailureHint } from '../lib/commitLint'
import { isLockErrorMessage, lockRepairPlan } from '../lib/gitLocks'
import { isAuthFailureMessage, removalConfirmPlan, remoteToBlameForAuthFailure } from '../lib/remoteUrlCredentials'
import { enterpriseBasesOf, forkUpstream, isBitbucketCloudRemote, prsFromFork } from '../lib/hosting'
import { withoutAnsweredReviews } from '../lib/reviewSeen'
import { awaitingSeenKey, newlyAwaitingReview, notifiesReviewRequests } from '../lib/reviewNotify'
import { findRewrittenCommit, getFirstParentRun } from '../lib/commitFollow'
import { getCommitUndoPlan } from '../lib/commitUndo'
import {
  BITBUCKET_CLOUD_LIST_PAGE,
  getMyPrChanges,
  LIST_PAGE,
  MY_PR_EVENT_KEYS,
  type MyPrEventKind,
  type MyPrSnapshot
} from '../lib/myPrWatch'
import { usePrEventsStore, type MyPrEvent } from './prEvents'
import { effectiveProfileId, getCommitIdentity, type CommitIdentity } from '../lib/repoProfile'
import { parseRouteConflict } from '../lib/stackOrder'
import { timeAgo } from '../lib/timeAgo'
import { splitCommitMessage } from '../lib/commitMessage'
import { t, interp, type TranslationKey } from '../i18n'
import { isAuthorRejectedPush } from '../lib/pushAuthorError'
import { isMergeWithoutMainline } from '../lib/mergeCommitPick'
import { trimRepoPath } from '../../../shared/repoPathKey'
import { createElement } from 'react'
import { UserPen } from 'lucide-react'
import { ReauthorPreview, type ReauthorDraft } from '../components/ReauthorPreview'
import { openSettings } from '../lib/openSettings'

/** Repos already warned this session about pushing tracked secrets (don't nag). */
const secretPushWarned = new Set<string>()

/** Repos whose `.githuttbr.json` push checklist has been shown this session. A
 *  reminder that appears on every push is a reminder nobody reads. */
const pushChecklistShown = new Set<string>()

export type Selection =
  | { type: 'commit'; hash: string }
  | { type: 'wip' }
  | { type: 'stash'; index: number; sha: string }

export interface UndoEntry {
  label: string
  undo: () => Promise<void>
  redo: () => Promise<void>
}

export interface RepoData {
  path: string
  name: string
  commits: GraphCommit[]
  /** Hashes that arrived in the last fetch/pull this session (graph "new" mark). */
  newCommits: string[]
  branches: BranchesPayload
  status: RepoStatus | null
  stashes: StashInfo[]
  remotes: RemoteInfo[]
  worktrees: WorktreeInfo[]
  submodules: SubmoduleInfo[]
  prs: PullRequest[]
  prProvider: HostingProvider
  /** Your account on the PR host, as this repository's calls sign in — the PR
   *  list's "Me". Null when the token cannot say, or before the first list. */
  prViewer: string | null
  /** Why the last read of the list may be missing something; null when it was whole. */
  prFailure: PrReadFailure | null
  /** In a fork checkout, your open PRs on the parent (the `upstream` remote). */
  upstreamPrs: PullRequest[]
  issues: IssueInfo[]
  milestones: MilestoneInfo[]
  releases: ReleaseInfo[]
  releaseProvider: HostingProvider
  mergeState: ConflictOpKind | null
  /** Source/target branches + per-side commits of the in-progress conflict op. */
  conflictContext: ConflictContext | null
  selected: Selection | null
  loading: boolean
  maxCount: number
  undoStack: UndoEntry[]
  redoStack: UndoEntry[]
  remoteTagNames: string[]
  /** Epoch ms of the last successful view refresh (local read of repo state). */
  lastRefreshAt: number | null
  /** Epoch ms of the last successful network fetch/pull of remotes. */
  lastFetchAt: number | null
  ciStatuses: Record<string, CiStatus>
  /** Repo-relative path → working-tree status, for the project tree colors. */
  treeStatus: Record<string, TreeStatusKind>
  /** Shas carrying a git note. Notes are invisible in a normal log, so the
   *  graph marks them — otherwise nobody discovers they exist. */
  notedShas: string[]
  /** The opened folder is not a git repo yet — show the "initialize" prompt. */
  notGit: boolean
  /** A saved tab points at a folder that is no longer on disk (moved, deleted,
   *  or on an unplugged drive). The tab stays; its view offers Locate / Retry. */
  missingFolder?: boolean
  /** Last Conflict Radar scan, kept so branch rows can wear their risk dot. */
  mergeRisk: MergePreviewResult | null
  /** Remote refs rewritten by the last fetch, keyed by short name
   *  (`origin/feature`). Feeds the "history was rewritten" marker and gives the
   *  range-diff the exact commit the branch used to point at. */
  forcedUpdates: Record<string, ForcedRefUpdate>
  /** Last teammate-radar sweep (remote activity vs local dirty files). */
  /** Local-CI verdicts pinned to commits (git notes, refs/notes/githuttbr-ci). */
  localCiVerdicts: Record<string, LocalCiVerdict>
  /** The repository's own `.githuttbr.json`, or null while it has not been read. */
  config: RepoConfigResult | null
  /** Last doctor sweep. Only run on demand — each check spawns a process. */
  doctor: DoctorCheck[]
}

const emptyRepo = (path: string): RepoData => ({
  path,
  name: path.split('/').pop() ?? path,
  commits: [],
  newCommits: [],
  branches: { current: '', locals: [], remotes: [], tags: [] },
  status: null,
  stashes: [],
  remotes: [],
  worktrees: [],
  submodules: [],
  prs: [],
  prProvider: null,
  prViewer: null,
  prFailure: null,
  upstreamPrs: [],
  issues: [],
  milestones: [],
  releases: [],
  releaseProvider: null,
  mergeState: null,
  conflictContext: null,
  selected: null,
  loading: true,
  maxCount: useSettingsStore.getState().settings.initialCommitCount ?? 400,
  undoStack: [],
  redoStack: [],
  remoteTagNames: [],
  lastRefreshAt: null,
  lastFetchAt: null,
  ciStatuses: {},
  treeStatus: {},
  notedShas: [],
  notGit: false,
  mergeRisk: null,
  forcedUpdates: {},
  localCiVerdicts: {},
  config: null,
  doctor: []
})

interface RepoStoreState {
  repos: Record<string, RepoData>
  /** Per-repo commit summary draft, shared between the WIP graph row and the composer. */
  drafts: Record<string, string>
  /**
   * Per-repo commit description draft. In the store, not the composer, for the
   * same reason as the summary: switching tabs unmounts the composer, and a
   * description held in its state was lost on the way back.
   */
  descriptionDrafts: Record<string, string>

  ensure(path: string): Promise<void>
  refresh(path: string, opts?: { light?: boolean; only?: RefreshSlice[] }): Promise<void>
  patch(path: string, partial: Partial<RepoData>): void
  select(path: string, sel: Selection | null): void
  setDraft(path: string, value: string): void
  setDescriptionDraft(path: string, value: string): void
  loadMore(path: string): Promise<void>
  refreshPRs(path: string, opts?: { silent?: boolean }): Promise<void>
  refreshIssues(path: string, opts?: { silent?: boolean }): Promise<void>
  refreshMilestones(path: string, opts?: { silent?: boolean }): Promise<void>
  refreshReleases(path: string, opts?: { silent?: boolean }): Promise<void>
  refreshRemoteTags(path: string): Promise<void>
  refreshCiStatuses(path: string): Promise<void>
  /** Re-run the repository's doctor checks. Spawns processes — call it on
   *  demand (opening the panel, applying a fix), not on every refresh. */
  refreshDoctor(path: string): Promise<void>
  /** Write `.githuttbr.json` and adopt the result. Leaves the file staged for the
   *  user to commit: it is a tracked file like any other. */
  saveRepoConfig(path: string, config: RepoConfig): Promise<boolean>

  run(path: string, label: RunLabel, fn: () => Promise<void>, undoEntry?: UndoEntry, op?: 'push' | 'pull' | 'fetch' | null, onError?: (message: string) => boolean, refetch?: RefreshSlice[]): Promise<boolean>
  undo(path: string): Promise<void>
  redo(path: string): Promise<void>
}

/**
 * What `run()` shows: one string for the busy label and the success toast, or
 * two when the outcome is only known afterwards — "Deleted 3 branches: …".
 */
export type RunLabel = string | { busy: string; done: () => string }

const toast = (kind: 'success' | 'error' | 'info', msg: string, opts?: ToastOpts): void =>
  useUIStore.getState().toast(kind, msg, opts)

/** How a pull reconciles: git's default, refuse-unless-ff, or rebase. */
export type PullMode = 'default' | 'ff-only' | 'rebase'

function isConflictErrorMessage(msg: string): boolean {
  return /\bCONFLICT(S)?\b|Automatic merge failed|after resolving the conflicts|CHERRY_PICK_HEAD/i.test(msg)
}

function isNonFastForwardError(msg: string): boolean {
  return /\[rejected\]|non-fast-forward|fetch first|tip of your current branch is behind|Updates were rejected/i.test(msg)
}

function isUntrackedStashCollision(msg: string): boolean {
  return /could not restore untracked files from stash/i.test(msg)
}

/**
 * When a stash apply/pop aborts because its untracked files already exist,
 * offer to overwrite them and retry. Returns true if the error was handled
 * (so the caller suppresses the default error toast).
 */
function promptStashOverwrite(message: string, path: string, index: number, pop: boolean): boolean {
  if (!isUntrackedStashCollision(message)) return false
  useUIStore.getState().openModal({
    kind: 'confirm',
    danger: true,
    title: t('confirm.overwriteUntracked.title'),
    message: t('confirm.overwriteUntracked.message'),
    confirmLabel: t('confirm.overwriteUntracked.ok'),
    onConfirm: () => void repoActions.stashApplyOverwrite(path, index, pop)
  })
  return true
}

/**
 * Push, pull or fetch with nowhere to go. Opens Add remote (banner + form)
 * instead of a silent no-op or a raw git error. Returns true when the caller
 * must stop — the modal was shown, or the repo is still loading remotes.
 */
function promptNoRemote(path: string, resume: 'push' | 'pull' | 'fetch'): boolean {
  const repo = useRepoStore.getState().repos[path]
  // Still reading remotes: empty means "not yet", not "has none". Stop the
  // caller so a clone does not get the Add remote dialog mid-load.
  if (repo?.loading) return true
  if (repo?.remotes.length) return false
  useUIStore.getState().openModal({
    kind: 'addRemote',
    path,
    defaultName: 'origin',
    existingNames: [],
    matchName: path.split(/[/\\]/).filter(Boolean).pop(),
    resume
  })
  return true
}

/**
 * A pull that fetched cleanly but had nothing to merge into: the branch tracks
 * nothing. Git answers with two CLI incantations and leaves the choice to the
 * reader; offer the right one as a button instead. The remote-tracking ref is
 * what decides — already there means a config line, missing means a push.
 *
 * Returns true if the error was handled (the caller suppresses its own toast).
 */
function promptUpstreamRepair(message: string, path: string, mode: PullMode): boolean {
  if (!/no tracking information/i.test(message)) return false
  void (async () => {
    const s = await gitApi.upstreamSuggestion(path).catch(() => null)
    // Nothing repairable (detached HEAD, no remote) → the raw git error is
    // still the most honest thing to show.
    if (!s) {
      toast('error', message, { repoPath: path })
      return
    }
    const upstream = `${s.remote}/${s.branch}`
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t('upstream.title'),
      message: s.remoteRefExists
        ? interp(t('upstream.linkMessage'), { branch: s.branch, upstream })
        : interp(t('upstream.pushMessage'), { branch: s.branch, remote: s.remote }),
      confirmLabel: s.remoteRefExists ? t('upstream.link') : t('upstream.push'),
      autoFocusConfirm: true,
      onConfirm: () =>
        void (async () => {
          if (!s.remoteRefExists) {
            await repoActions.push(path)
            return
          }
          // Linking alone leaves the branch behind; finish the pull the user asked for.
          if (await repoActions.setUpstream(path, s.branch, s.remote)) await repoActions.pull(path, mode)
        })()
    })
  })()
  return true
}

/**
 * A fetch, pull or push refused for its credential, on a remote whose URL holds
 * a password. Git sends that password and never asks a helper, so the
 * profile's token is never tried — and a revoked one fails forever while every
 * other repository on the profile works. Say so, and offer to take it out.
 *
 * `shown` is the toast's own text when it is not the raw error (a per-remote
 * push failure). Returns true when the error is handled here: the caller
 * suppresses its own toast, which this shows — explained or not — once the
 * remotes are read.
 */
/** The Edit remote dialog for `remote`, with the URL as main let the renderer see it. */
function openEditRemote(path: string, remote: string): void {
  const url = useRepoStore.getState().repos[path]?.remotes.find((r) => r.name === remote)?.url ?? ''
  useUIStore.getState().openModal({ kind: 'editRemote', path, name: remote, url })
}

function promptRemoteUrlCredentialRepair(
  message: string,
  path: string,
  retry: () => void,
  opts: { remote?: string; shown?: string } = {}
): boolean {
  if (!isAuthFailureMessage(message)) return false
  void (async () => {
    const creds = await gitApi.getRemoteUrlCredentials(path).catch(() => [])
    const remote = remoteToBlameForAuthFailure(message, creds, opts.remote)
    if (!remote) {
      toast('error', opts.shown ?? message, { repoPath: path })
      return
    }
    // An ambiguous URL is never rewritten for the user: the next step is editing it.
    const removable = creds.find((c) => c.remote === remote)?.removable ?? false
    toast('error', opts.shown ?? message, {
      repoPath: path,
      explanation: interp(t('urlCred.authExplanation'), { remote }),
      action: removable
        ? { label: t('urlCred.removeAction'), run: () => repoActions.confirmRemoveRemoteUrlCredentials(path, remote, retry) }
        : { label: t('urlCred.editAction'), run: () => openEditRemote(path, remote) }
    })
  })()
  return true
}

/**
 * A write that failed because a `*.lock` file is in the way. Git names the file
 * and then leaves the reader to hunt for a process and `rm` it; offer the two
 * honest answers instead — wait, if something is plainly still running, or
 * remove the leftovers and retry the operation that just failed.
 *
 * Returns true if the error was handled (the caller suppresses its own toast).
 */
function promptLockRepair(message: string, path: string, retry: () => void): boolean {
  if (!isLockErrorMessage(message)) return false
  void (async () => {
    const locks = await gitApi.staleLocks(path).catch(() => [] as GitLockFile[])
    const { removable, young } = lockRepairPlan(locks)
    // Nothing on disk to blame (the lock was released between the failure and
    // this read, or the message meant something else) — the raw git error is
    // still the most honest thing to show.
    if (!removable.length) {
      const ui = useUIStore.getState()
      if (young.length) {
        ui.openModal({
          kind: 'confirm',
          title: t('lock.busyTitle'),
          message: interp(t('lock.busyMessage'), { file: young[0].path }),
          confirmLabel: t('lock.retry'),
          autoFocusConfirm: true,
          onConfirm: retry
        })
        return
      }
      toast('error', message, { repoPath: path })
      return
    }
    const now = Date.now()
    const lines = removable
      .map((l) => {
        const ago = timeAgo(now - l.ageSeconds * 1000, now)
        return `• ${l.path}${ago ? ` — ${interp(t(ago.key), { n: ago.n })}` : ''}`
      })
      .join('\n')
    useUIStore.getState().openModal({
      kind: 'confirm',
      danger: true,
      title: t('lock.title'),
      message: `${interp(removable.length === 1 ? t('lock.messageOne') : t('lock.messageMany'), {
        count: removable.length
      })}\n\n${lines}\n\n${t('lock.warning')}`,
      confirmLabel: t('lock.remove'),
      onConfirm: () =>
        void (async () => {
          const removed = await gitApi.clearLocks(path, removable.map((l) => l.path)).catch(() => 0)
          if (!removed) {
            toast('error', t('lock.removeFailed'), { repoPath: path })
            return
          }
          toast('success', interp(t('lock.removed'), { count: removed }))
          retry()
        })()
    })
  })()
  return true
}

/** One level, as the submit left it. */
export interface StackSubmitEntry {
  branch: string
  base: string
  number: number
  url: string
  action: 'create' | 'retarget' | 'ok'
}

/** What a submit did, top level first — rendered by the submit screen. */
export interface StackSubmitResult {
  entries: StackSubmitEntry[]
  stack: GithubStackInfo | null
  /** Levels whose PR had landed and were cleaned up on the way in. */
  pruned: string[]
}

/** Thrown when the branch a stack lands on has never been pushed. */
const TRUNK_MISSING = 'GITHUTTBR_TRUNK_MISSING'

/**
 * A submit that cannot open its bottom PR because the branch the stack lands on
 * is only local. One push fixes it, so offer that instead of the refusal.
 *
 * Returns true if the error was handled (the caller suppresses its own toast).
 */
function promptTrunkPush(message: string, path: string, leaf?: string): boolean {
  const m = new RegExp(`${TRUNK_MISSING}:([^:\\s]+):([^:\\s]+)`).exec(message)
  if (!m) return false
  const [, trunk, remote] = m
  useUIStore.getState().openModal({
    kind: 'confirm',
    title: t('stack.trunkMissingTitle'),
    message: interp(t('stack.trunkMissingMessage'), { trunk, remote }),
    confirmLabel: t('stack.trunkPushAndSubmit'),
    autoFocusConfirm: true,
    onConfirm: () =>
      void (async () => {
        if (await repoActions.push(path, false, false, trunk)) await repoActions.submitStack(path, leaf)
      })()
  })
  return true
}

function conflictHint(msg: string): string {
  if (/CHERRY_PICK_HEAD/i.test(msg)) return t('conflictHint.cherryPick')
  if (/rebase/i.test(msg)) return t('conflictHint.rebase')
  if (/revert/i.test(msg)) return t('conflictHint.revert')
  return t('conflictHint.merge')
}

// ─── Command queue + refresh coalescing (perf/reliability) ─────────────────
//
// Which slices of repo state a refresh should re-read. Omitting a slice leaves
// its previous value (and, crucially, its array *identity*) untouched — so a
// stage/stash refresh that excludes 'log' does not hand the graph a fresh
// `commits` array, and the layout memo never invalidates.
export type RefreshSlice =
  | 'log'
  | 'branches'
  | 'status'
  | 'stashes'
  | 'remotes'
  | 'mergeState'
  | 'worktrees'
  | 'submodules'
  | 'treeStatus'
  | 'config'

/** What the "Push branches" dialog gets back: git's per-branch report, the
 *  branches the secret guard held back, or the error that stopped the push. */
export interface PushBranchesOutcome {
  result: PushBranchesResult | null
  held: SecretFlag[]
  error: string | null
}

const ALL_SLICES: RefreshSlice[] = [
  'log',
  'branches',
  'status',
  'stashes',
  'remotes',
  'mergeState',
  'worktrees',
  'submodules',
  'treeStatus',
  'config'
]

/** How long the FS watcher ignores its own repo after a local git write, so the
 *  app's own mutation doesn't trigger a second, redundant full refresh. */
const WATCH_MUTE_MS = 2000

/** When a refresh last began reading each repository's status, and its refs and
 *  history: the app's writes mostly end in a narrow refresh that skips the latter. */
const statusReadAt = new Map<string, number>()
const refsReadAt = new Map<string, number>()

function muteWatcher(path: string): void {
  // Optional-chained: window.api is absent under unit tests / headless stubs.
  try {
    ;(window as unknown as { api?: { watch?: { mute?: (p: string, ms: number) => void } } }).api?.watch?.mute?.(
      path,
      WATCH_MUTE_MS
    )
  } catch {
    /* ignore — muting is a best-effort optimisation */
  }
}

// Serialize every mutating op per repo. `next` chains onto the tail so the user
// cannot start action B until action A — *including its post-action refresh* —
// has fully settled. This is the core "can't act until the last action is good"
// guarantee; the simple-git instance already serializes at the process level,
// but this makes the whole app-level unit (op + refresh) atomic and ordered.
const cmdChains = new Map<string, Promise<unknown>>()

/** Paths with a loadMore page in flight — prevents scroll spam from stacking pages. */
const loadingMore = new Set<string>()

// Undo/redo stacks parked here when a repo is evicted (last tab closed), so
// reopening the repo restores them — eviction never costs undo history.
const evictedUndo = new Map<string, Pick<RepoData, 'undoStack' | 'redoStack'>>()
function enqueue<T>(path: string, task: () => Promise<T>): Promise<T> {
  const prev = cmdChains.get(path) ?? Promise.resolve()
  const next = prev.catch(() => {}).then(task)
  cmdChains.set(path, next)
  void next.catch(() => {}).finally(() => {
    if (cmdChains.get(path) === next) cmdChains.delete(path)
  })
  return next
}

// Coalesce concurrent refreshes for a path into one run, merging the requested
// slices. A burst of (post-action refresh + watcher + poll + focus) collapses
// to a single execution; requests that arrive mid-flight are folded into a
// trailing run rather than each re-shelling 9 git processes.
type PendingRefresh = Set<RefreshSlice> | 'full'
const refreshRunning = new Map<string, Promise<void>>()
const refreshPending = new Map<string, PendingRefresh>()

function mergePending(path: string, req: PendingRefresh): void {
  const cur = refreshPending.get(path)
  if (cur === 'full' || req === 'full') {
    refreshPending.set(path, 'full')
    return
  }
  if (!cur) {
    refreshPending.set(path, new Set(req))
    return
  }
  for (const s of req) cur.add(s)
}

/** The watch's report of what changed while muted: refresh what nothing has read yet. */
export function refreshMutedChanges(path: string, muted: MutedChanges): void {
  // A write still queued or running ends in a refresh whose slices are not known
  // yet: judge once it has settled, against what that refresh actually read.
  const chain = cmdChains.get(path)
  if (chain) {
    void chain.catch(() => {}).finally(() => refreshMutedChanges(path, muted))
    return
  }
  const need = getMutedRefresh(muted, {
    statusReadAt: statusReadAt.get(path) ?? 0,
    refsReadAt: refsReadAt.get(path) ?? 0
  })
  if (need === 'none') return
  const only: RefreshSlice[] = ['status', 'treeStatus', 'mergeState']
  void useRepoStore.getState().refresh(path, need === 'status' ? { only } : { light: need === 'light' })
}

// Re-read only the requested slices of repo state. Slices left out keep their
// previous value AND array identity, so excluding 'log'/'stashes' means the
// graph's `commits`/`stashes` memos never invalidate → no relayout.
async function doRefresh(path: string, slices: RefreshSlice[]): Promise<void> {
  const store = useRepoStore.getState()
  const repo = store.repos[path]
  const maxCount = repo?.maxCount ?? 400
  // Coming back from a missing folder, nothing cached is trustworthy: read every slice.
  const want = new Set(repo?.missingFolder ? ALL_SLICES : slices)
  const startedAt = Date.now()
  if (want.has('status')) statusReadAt.set(path, startedAt)
  if (want.has('log') && want.has('branches')) refsReadAt.set(path, startedAt)
  const keep = <T>(cur: T | undefined, want: boolean, fetch: () => Promise<T>, fallback: T): Promise<T> =>
    want ? fetch() : Promise.resolve(cur ?? fallback)
  try {
    // One stat() first: a restored tab whose folder has gone would otherwise fail
    // every read below, and each failure would surface as an error toast.
    if (!(await gitApi.directoryExists(path))) {
      store.patch(path, { loading: false, missingFolder: true, notGit: false })
      return
    }
    const [
      commits,
      branches,
      status,
      stashes,
      remotes,
      conflictContext,
      worktrees,
      submodules,
      treeStatus,
      notedShas,
      lastFetchAt,
      config
    ] = await Promise.all([
        keep(repo?.commits, want.has('log'), () => gitApi.log(path, maxCount), []),
        keep(repo?.branches, want.has('branches'), () => gitApi.branches(path), {
          current: '',
          locals: [],
          remotes: [],
          tags: []
        }),
        keep(repo?.status, want.has('status'), () => gitApi.status(path), null),
        keep(repo?.stashes, want.has('stashes'), () => gitApi.stashes(path), []),
        keep(repo?.remotes, want.has('remotes'), () => gitApi.remotes(path), []),
        // One call covers both: `mergeState` is just this payload's `kind`.
        keep(repo?.conflictContext, want.has('mergeState'), () => gitApi.conflictContext(path), null),
        keep(repo?.worktrees, want.has('worktrees'), () => gitApi.worktrees(path).catch(() => []), []),
        keep(repo?.submodules, want.has('submodules'), () => gitApi.submodules(path).catch(() => []), []),
        // The tree badges cost a second full `git status` walk — on a big
        // working tree that is the most expensive thing a refresh does, and the
        // sidebar's Files tab is the only thing that displays them. Skip it
        // while that tab is closed; opening it fetches this slice on its own.
        keep(
          repo?.treeStatus,
          want.has('treeStatus') && useUIStore.getState().sidebarTab === 'files',
          () => gitApi.treeStatus(path).catch(() => ({})),
          {}
        ),
        keep(repo?.notedShas, want.has('log'), () => gitApi.notedCommits(path).catch(() => []), []),
        // One stat(), and only when the remotes slice is due — which is what a
        // fetch refetches. Cheap enough to keep the age honest after a fetch
        // run outside the app.
        keep(repo?.lastFetchAt, want.has('remotes'), () => gitApi.lastFetchAt(path).catch(() => null), null),
        // A tracked file, so a checkout or a pull can change it — it rides
        // along with every refresh rather than being read once on open.
        keep(repo?.config, want.has('config'), () => gitApi.repoConfig(path).catch(() => null), null)
      ])
    // A commit rewritten under the details panel (rebase, squash, a terminal)
    // left the log under its old hash: follow it to the new one. Read now,
    // not at the start — the user may have picked another commit meanwhile.
    const now = useRepoStore.getState().repos[path]
    const sel = now?.selected
    const followed =
      sel?.type === 'commit' && want.has('log') ? findRewrittenCommit(sel.hash, now?.commits ?? [], commits) : null
    store.patch(path, {
      ...(followed ? { selected: { type: 'commit' as const, hash: followed } } : {}),
      commits,
      branches,
      status,
      stashes,
      remotes,
      conflictContext,
      mergeState: conflictContext?.kind ?? null,
      worktrees,
      submodules,
      treeStatus,
      notedShas,
      lastFetchAt,
      config,
      loading: false,
      notGit: false,
      missingFolder: false,
      lastRefreshAt: Date.now()
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    // The folder can disappear between the check above and the reads.
    if (!(await gitApi.directoryExists(path).catch(() => true))) {
      store.patch(path, { loading: false, missingFolder: true, notGit: false })
      return
    }
    // Opened a plain folder, not a repo — offer to `git init` instead of a toast.
    if (/not a git repository/i.test(message)) {
      store.patch(path, { loading: false, notGit: true, missingFolder: false })
      return
    }
    store.patch(path, { loading: false })
    toast('error', message)
  }
}

/**
 * A rewrite gives a commit a new hash, and the old one leaves the log: a
 * details panel still on it would read "Commit not found". Follow the commit
 * to its new hash — only when it is the one selected, so a selection the user
 * moved elsewhere meanwhile is left alone.
 */
function moveCommitSelection(path: string, from: string, to: string): void {
  if (!from || !to || from === to) return
  const sel = useRepoStore.getState().repos[path]?.selected
  if (sel?.type === 'commit' && sel.hash === from) useRepoStore.getState().patch(path, { selected: { type: 'commit', hash: to } })
}

type PrTokens = Parameters<typeof hostingApi.prDetail>[2]

/** Per profile and repository, your open PRs at the last look. */
const myPrsSeen = new Map<string, Map<number, MyPrSnapshot>>()

/**
 * News about the pull requests you opened: a new approval or change request,
 * and a merge or close — a PR of yours gone from the open list is asked about
 * once, since only the host knows which. On the hosts without an inbox the
 * news also lands on the notifications page; a desktop notification goes out
 * for every host when they are on in Settings (GitHub's inbox does not raise
 * one for these).
 */
export async function announceMyPrChanges(
  path: string, remoteUrl: string, provider: HostingProvider, prs: PullRequest[], profileId: string, tokens: PrTokens
): Promise<void> {
  if (!provider) return
  const key = awaitingSeenKey(profileId, path)
  const previous = myPrsSeen.get(key)
  const page = isBitbucketCloudRemote(remoteUrl) ? BITBUCKET_CLOUD_LIST_PAGE : LIST_PAGE
  const { changes, left, seen } = getMyPrChanges(previous, prs, page)
  myPrsSeen.set(key, seen)
  const at = Math.floor(Date.now() / 1000)
  const events: MyPrEvent[] = changes.map((c) => ({
    key: `${remoteUrl}#${c.number}:${c.kind}:${c.who}:${at}`,
    repoPath: path, remoteUrl, host: provider, number: c.number, title: c.title, url: c.url, kind: c.kind, who: c.who, at
  }))
  for (const number of left) {
    const detail = await hostingApi.prDetail(path, remoteUrl, tokens, number).catch(() => null)
    // Still open (a list that left it out by mistake) or unknown: nothing to say.
    if (!detail || detail.state === 'open') continue
    const before = previous?.get(number)
    const kind: MyPrEventKind = detail.merged ? 'merged' : 'closed'
    events.push({
      key: `${remoteUrl}#${number}:${kind}`,
      repoPath: path, remoteUrl, host: provider, number, title: before?.title ?? '', url: before?.url ?? '', kind, at
    })
  }
  if (!events.length) return
  // GitHub and Forgejo list these in their own inbox, already on the page.
  if (provider !== 'github' && provider !== 'forgejo') usePrEventsStore.getState().addPrEvents(events)
  if (!useSettingsStore.getState().settings.desktopNotifications) return
  const repoName = path.split(/[\\/]/).pop() ?? path
  for (const e of events) {
    const heading = interp(t(MY_PR_EVENT_KEYS[e.kind]), { who: e.who ?? '' })
    try {
      const note = new Notification(`${heading} · ${repoName}`, { body: `#${e.number} ${e.title}` })
      note.onclick = () => {
        window.focus()
        useSettingsStore.getState().openPageTab({ type: 'pr', repoPath: path, remoteUrl, number: e.number, title: e.title })
      }
    } catch {
      // OS notifications unavailable or denied: the page still lists it.
    }
  }
}

/** Per profile and repository, the PRs that were waiting for your review at the last look. */
const awaitingSeen = new Map<string, Set<number>>()

/**
 * A desktop notification for each PR that just started waiting for your review
 * (every host but GitHub, whose come from its inbox). Clicking one opens the PR
 * page. Off unless desktop notifications are on in Settings.
 */
export function announceReviewRequests(
  path: string, remoteUrl: string, provider: HostingProvider, prs: PullRequest[], profileId: string
): void {
  const settings = useSettingsStore.getState()
  // `profileId` is the account the list was fetched as — the repository's
  // bound profile, else the active one. A request begun before a switch (or a
  // re-binding) can finish after it: keep that result out of the other
  // account's seen set and notifications. Switching the active profile does
  // not change a bound repository's account, so its PRs are not re-announced.
  if (effectiveProfileId(settings.settings, path, remoteUrl) !== profileId) return
  const key = awaitingSeenKey(profileId, path)
  const marks = settings.settings.reviewsSeen
  if (withoutAnsweredReviews(marks, profileId, remoteUrl, prs) !== marks)
    settings.update((s) => ({ ...s, reviewsSeen: withoutAnsweredReviews(s.reviewsSeen, profileId, remoteUrl, prs) }))
  const { fresh, seen } = newlyAwaitingReview(awaitingSeen.get(key), prs)
  awaitingSeen.set(key, seen)
  if (!fresh.length || !notifiesReviewRequests(provider) || !settings.settings.desktopNotifications) return
  const repoName = path.split(/[\\/]/).pop() ?? path
  for (const pr of fresh) {
    try {
      const note = new Notification(`${t('notif.reviewRequested')} · ${repoName}`, { body: `#${pr.id} ${pr.title}` })
      note.onclick = () => {
        window.focus()
        settings.openPageTab({ type: 'pr', repoPath: path, remoteUrl, number: pr.id, title: pr.title })
      }
    } catch {
      // OS notifications unavailable or denied: the 👁 in the sidebar still shows it.
    }
  }
}

/** The account and remote each repository's list was last read as: another one's marks are not kept. */
const prsReadAs = new Map<string, string>()
/** Reads of a repository's list can overlap: one that started before the last to land is dropped. */
let prReadsStarted = 0
const prReadLanded = new Map<string, number>()

export const useRepoStore = create<RepoStoreState>((set, get) => ({
  repos: {},
  drafts: {},
  descriptionDrafts: {},

  // Deliberately a no-op for unknown paths: only `ensure` creates entries.
  // Otherwise an in-flight refresh resolving after a tab closes would
  // resurrect the just-evicted repo with a full commit payload.
  patch: (path, partial) =>
    set((s) => (s.repos[path] ? { repos: { ...s.repos, [path]: { ...s.repos[path], ...partial } } } : s)),

  setDraft: (path, value) => set((s) => ({ drafts: { ...s.drafts, [path]: value } })),
  setDescriptionDraft: (path, value) =>
    set((s) => ({ descriptionDrafts: { ...s.descriptionDrafts, [path]: value } })),

  ensure: async (path) => {
    if (get().repos[path]) return
    const revived = evictedUndo.get(path)
    evictedUndo.delete(path)
    set((s) => ({ repos: { ...s.repos, [path]: { ...emptyRepo(path), ...revived } } }))
    await get().refresh(path)
    if (get().repos[path]?.missingFolder) return
    void repointLegacyDiffDrivers(path)
    // Hosting data (PRs, releases) lives behind the network, so it is fetched
    // after the local refresh and kept silent — a missing token or offline box
    // should not spam error toasts every time a repo is opened.
    void get().refreshPRs(path, { silent: true })
    void get().refreshIssues(path, { silent: true })
    void get().refreshMilestones(path, { silent: true })
    void get().refreshReleases(path, { silent: true })
  },

  // Public refresh: coalesces concurrent calls per path and merges their
  // requested slices, then runs `doRefresh` once (repeating only if new
  // requests arrived while it was in flight). `only` re-reads just those slices
  // (leaving other array identities stable so the graph won't relayout); `light`
  // is the preset "everything except the commit log".
  refresh: (path, opts) => {
    const req: PendingRefresh = opts?.only
      ? new Set(opts.only)
      : opts?.light
        ? new Set(ALL_SLICES.filter((s) => s !== 'log'))
        : 'full'
    mergePending(path, req)
    const running = refreshRunning.get(path)
    if (running) return running
    const p = (async () => {
      try {
        // No `await` between the `!pend` check and the finally that clears
        // `refreshRunning`, so a concurrent refresh() cannot lose its request:
        // it either merges into `pend` during an await, or starts a fresh run.
        while (true) {
          const pend = refreshPending.get(path)
          if (!pend) break
          refreshPending.delete(path)
          await doRefresh(path, pend === 'full' ? ALL_SLICES : [...pend])
        }
      } finally {
        refreshRunning.delete(path)
      }
    })()
    refreshRunning.set(path, p)
    return p
  },

  select: (path, selected) => {
    get().patch(path, { selected })
    if (selected) useUIStore.getState().showDetailsPanel()
  },

  loadMore: async (path) => {
    const repo = get().repos[path]
    if (!repo || loadingMore.has(path)) return
    loadingMore.add(path)
    try {
      const step = useSettingsStore.getState().settings.loadMoreCount ?? 400
      // Bump the window first: a racing full refresh already fetches the wider
      // window, and GraphView's scroll guard (length >= maxCount) stops firing
      // until the page below lands.
      get().patch(path, { maxCount: repo.maxCount + step })
      // Fetch only the next page and append — refetching the whole window made
      // every scroll-to-bottom re-shell and re-parse all loaded history. If
      // commits arrived since the last load the page overlaps by that many
      // rows; the hash dedupe below absorbs the overlap, and a rewritten
      // history is corrected by the next full 'log' refresh.
      const page = await gitApi.log(path, step, repo.commits.length)
      const cur = get().repos[path]
      if (!cur) return
      const seen = new Set(cur.commits.map((c) => c.hash))
      const fresh = page.filter((c) => !seen.has(c.hash))
      if (fresh.length) get().patch(path, { commits: [...cur.commits, ...fresh] })
    } catch {
      // Page fetch failed (repo moved, git hiccup) — fall back to a full refresh.
      void get().refresh(path)
    } finally {
      loadingMore.delete(path)
    }
  },

  refreshRemoteTags: async (path) => {
    const repo = get().repos[path]
    const remote = repo?.remotes[0]?.name
    if (!remote) return
    const names = await gitApi.getRemoteTags(path, remote).catch(() => [])
    get().patch(path, { remoteTagNames: names })
  },

  refreshCiStatuses: async (path) => {
    const repo = get().repos[path]
    const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
    if (!origin) return
    // No typed-token gate here: main's apiToken falls back to git's credential
    // helper for the remote, the same way the Settings "Connected" check does.
    const token = useSettingsStore.getState().activeProfile().githubToken ?? ''
    const shas = (repo?.commits ?? []).slice(0, 40).map((c) => c.hash)
    if (!shas.length) return
    const existing = repo?.ciStatuses ?? {}
    // Refetch shas we have never seen AND ones still pending — a pending entry
    // would otherwise stay cached forever, leaving the badge stuck on the clock
    // icon even after the CI/deploy completed.
    const toFetch = shas.filter((sha) => {
      const cur = existing[sha]
      return !cur || cur.state === 'pending'
    })
    if (!toFetch.length) return
    const fresh = await hostingApi.ciStatuses(path, origin.url, toFetch, token).catch(() => ({}))
    get().patch(path, { ciStatuses: { ...existing, ...fresh } })
  },

  refreshDoctor: async (path) => {
    const checks = await gitApi.repoDoctor(path).catch(() => [] as DoctorCheck[])
    get().patch(path, { doctor: checks })
  },

  saveRepoConfig: async (path, config) => {
    try {
      const result = await gitApi.setRepoConfig(path, config)
      get().patch(path, { config: result })
      toast('success', t('repoConfig.saved'))
      // The file is a working-tree change now, and its requirements may have
      // moved — refresh both so the reader is not looking at a stale verdict.
      void get().refresh(path, { only: ['status', 'treeStatus'] })
      void get().refreshDoctor(path)
      return true
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
      return false
    }
  },

  refreshPRs: async (path, opts) => {
    const repo = get().repos[path]
    const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
    if (!repo || !origin) return
    // Whose review requests these are, and whose tokens ask: the repository's
    // bound profile, else Auto's pick for its remote.
    const { settings: current, activeProfile } = useSettingsStore.getState()
    const account = effectiveProfileId(current, path, origin.url)
    const profile = current.profiles.find((p) => p.id === account) ?? activeProfile()
    const ticket = ++prReadsStarted
    try {
      const tokens = {
        github: profile.githubToken || undefined,
        azure: profile.azureToken || undefined,
        gitlab: profile.gitlabToken || undefined,
        bitbucket: profile.bitbucketToken || undefined,
        forgejo: profile.forgejoToken || undefined
      }
      const { provider, prs, me, meUnread } = await hostingApi.listPRs(path, origin.url, tokens)
      const readAs = `${account}|${origin.url}`
      const isSuperseded = ticket < (prReadLanded.get(path) ?? 0)
      const sameAccount = prsReadAs.get(path) === readAs
      if (!isSuperseded) {
        prReadLanded.set(path, ticket)
        prsReadAs.set(path, readAs)
      }
      if (isSuperseded) {
        // A later read already landed.
      } else if (meUnread && provider) {
        // Not "nothing waits on you": nobody could tell. The marks of the last
        // read stay, and nothing is announced from a list that has none.
        const before = sameAccount ? (get().repos[path]?.prs ?? []) : []
        get().patch(path, {
          prs: keepReviewMarks(prs, before),
          prProvider: provider,
          prViewer: null,
          prFailure: { host: provider, kind: 'identity', reason: '' }
        })
      } else {
        get().patch(path, { prs, prProvider: provider, prViewer: me ?? null, prFailure: null })
        announceReviewRequests(path, origin.url, provider, prs, account)
      }
      if (!isSuperseded && !meUnread && effectiveProfileId(useSettingsStore.getState().settings, path, origin.url) === account)
        void announceMyPrChanges(path, origin.url, provider, prs, account, tokens)
    } catch (err) {
      const host = getRemoteHost(origin.url, current.profiles)
      if (host && ticket > (prReadLanded.get(path) ?? 0)) get().patch(path, { prFailure: { host, kind: 'list', reason: err instanceof Error ? err.message : String(err) } })
      if (!opts?.silent) toast('error', err instanceof Error ? err.message : String(err))
    }
    // A fork's own PRs live on the parent, where origin's list cannot see them.
    // Kept apart from `prs` so stacks and branch lookups only act on origin's.
    const fork = forkUpstream(repo.remotes, enterpriseBasesOf(useSettingsStore.getState().settings.profiles))
    if (!fork) {
      if (repo.upstreamPrs.length) get().patch(path, { upstreamPrs: [] })
      return
    }
    try {
      const { prs } = await hostingApi.listPRs(path, fork.upstream.url, { github: profile.githubToken || undefined })
      get().patch(path, { upstreamPrs: prsFromFork(prs, fork.fork) })
    } catch (err) {
      if (!opts?.silent) toast('error', err instanceof Error ? err.message : String(err))
    }
  },

  refreshIssues: async (path, opts) => {
    const repo = get().repos[path]
    const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
    if (!origin) return
    const profile = useSettingsStore.getState().activeProfile()
    try {
      const { issues } = await hostingApi.listIssues(path, origin.url, { github: profile.githubToken || undefined })
      get().patch(path, { issues })
    } catch (err) {
      if (!opts?.silent) toast('error', err instanceof Error ? err.message : String(err))
    }
  },

  refreshMilestones: async (path, opts) => {
    const repo = get().repos[path]
    const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
    if (!origin) return
    const profile = useSettingsStore.getState().activeProfile()
    try {
      const { milestones } = await hostingApi.listMilestones(path, origin.url, { github: profile.githubToken || undefined })
      get().patch(path, { milestones })
    } catch (err) {
      if (!opts?.silent) toast('error', err instanceof Error ? err.message : String(err))
    }
  },

  refreshReleases: async (path, opts) => {
    const repo = get().repos[path]
    const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
    if (!origin) return
    const profile = useSettingsStore.getState().activeProfile()
    try {
      const { provider, releases } = await hostingApi.listReleases(path, origin.url, {
        github: profile.githubToken || undefined
      })
      get().patch(path, { releases, releaseProvider: provider })
    } catch (err) {
      if (!opts?.silent) toast('error', err instanceof Error ? err.message : String(err))
    }
  },

  run: (path, label, fn, undoEntry, op = null, onError, refetch) =>
    enqueue(path, async () => {
      const ui = useUIStore.getState()
      ui.beginInflight()
      ui.setBusy(typeof label === 'string' ? label : label.busy, op)
      // Ignore the FS-watch event our own write is about to produce; the
      // targeted refresh below already reflects it.
      muteWatcher(path)
      try {
        await fn()
        toast('success', typeof label === 'string' ? label : label.done())
        if (undoEntry) {
          const repo = get().repos[path]
          if (repo) {
            get().patch(path, {
              undoStack: [...repo.undoStack, undoEntry].slice(-30),
              redoStack: []
            })
          }
        }
        return true
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        if (onError?.(message)) return false
        // Generic, because any write can lose to a leftover lock: offer the
        // repair and re-run the very operation that failed.
        const rerun = (): void => void get().run(path, label, fn, undoEntry, op, onError, refetch)
        if (promptLockRepair(message, path, rerun)) return false
        if (op && promptRemoteUrlCredentialRepair(message, path, rerun)) return false
        if (isConflictErrorMessage(message)) toast('info', conflictHint(message))
        else toast('error', message, { repoPath: path })
        return false
      } finally {
        const uiEnd = useUIStore.getState()
        uiEnd.setBusy(null)
        // The action is only "settled" once its refresh has completed — this
        // await is what makes the next queued action wait for a good state.
        await get().refresh(path, refetch ? { only: refetch } : undefined)
        uiEnd.endInflight()
      }
    }),

  undo: (path) => {
    const repo = get().repos[path]
    const entry = repo?.undoStack[repo.undoStack.length - 1]
    if (!repo || !entry) {
      toast('info', t('undo.nothingToUndo'))
      return Promise.resolve()
    }
    return enqueue(path, async () => {
      const ui = useUIStore.getState()
      ui.beginInflight()
      ui.setBusy(interp(t('undo.busy'), { label: entry.label }))
      muteWatcher(path)
      try {
        await entry.undo()
        get().patch(path, {
          undoStack: repo.undoStack.slice(0, -1),
          redoStack: [...repo.redoStack, entry]
        })
        toast('success', interp(t('undo.done'), { label: entry.label }))
      } catch (err) {
        toast('error', err instanceof Error ? err.message : String(err))
      } finally {
        useUIStore.getState().setBusy(null)
        await get().refresh(path)
        useUIStore.getState().endInflight()
      }
    })
  },

  redo: (path) => {
    const repo = get().repos[path]
    const entry = repo?.redoStack[repo.redoStack.length - 1]
    if (!repo || !entry) {
      toast('info', t('undo.nothingToRedo'))
      return Promise.resolve()
    }
    return enqueue(path, async () => {
      const ui = useUIStore.getState()
      ui.beginInflight()
      ui.setBusy(interp(t('redo.busy'), { label: entry.label }))
      muteWatcher(path)
      try {
        await entry.redo()
        get().patch(path, {
          redoStack: repo.redoStack.slice(0, -1),
          undoStack: [...repo.undoStack, entry]
        })
        toast('success', interp(t('redo.done'), { label: entry.label }))
      } catch (err) {
        toast('error', err instanceof Error ? err.message : String(err))
      } finally {
        useUIStore.getState().setBusy(null)
        await get().refresh(path)
        useUIStore.getState().endInflight()
      }
    })
  }
}))

// ─── Eviction: drop repo state when its last referencing tab closes ─────────
//
// Without this, `repos` grows for the lifetime of the app: every repo ever
// opened keeps its commits, PRs, tree status and undo closures alive forever.
// Watching the tab list from here (settings.ts cannot import this store —
// repo.ts already imports settings.ts) funnels every close path — closeTab,
// removeRepoFromGroup, moveTabIntoGroup — through one rule: a path referenced
// by some tab before and by none now is evicted. Repos that never had a tab
// (mission-control peeks) are untouched, and reopening a tab re-`ensure`s
// from scratch, with its undo history restored from `evictedUndo`.
function referencedRepoPaths(tabs: TabState[]): Set<string> {
  const out = new Set<string>()
  for (const tab of tabs) {
    if (tab.kind === 'page') {
      if ('repoPath' in tab.page) out.add(tab.page.repoPath)
    } else {
      for (const r of tab.repos) out.add(r.path)
    }
  }
  return out
}

let prevTabPaths = referencedRepoPaths(useSettingsStore.getState().settings.tabs)
useSettingsStore.subscribe((s) => {
  const next = referencedRepoPaths(s.settings.tabs)
  const prev = prevTabPaths
  prevTabPaths = next
  const store = useRepoStore.getState()
  const gone = [...prev].filter((p) => !next.has(p) && store.repos[p])
  if (!gone.length) return
  useRepoStore.setState((st) => {
    const repos = { ...st.repos }
    for (const p of gone) {
      const r = repos[p]
      if (r && (r.undoStack.length > 0 || r.redoStack.length > 0)) {
        evictedUndo.set(p, { undoStack: r.undoStack, redoStack: r.redoStack })
      }
      delete repos[p]
      refreshPending.delete(p)
      statusReadAt.delete(p)
      refsReadAt.delete(p)
    }
    return { repos }
  })
})

// ─── Use-cases (application layer) ─────────────────────────────────────────

// Push the branch, surfacing a helpful recovery dialog when the remote rejects
// a non-force push because it has commits we don't have locally.
/**
 * The checks that run before any push: force-pushing a protected branch, and
 * publishing credential-looking files. Returns false when one of them opened a
 * confirmation — `retry` is what that confirmation runs on approval.
 */
async function pushGuards(
  path: string,
  branch: string,
  force: boolean,
  retry: () => void,
  protectedConfirmed = false
): Promise<boolean> {
  const repoConfig = useRepoStore.getState().repos[path]?.config?.config ?? null
  // Force-pushing a protected branch rewrites shared history — confirm first.
  if (force && !protectedConfirmed) {
    const protectedBranches = await gitApi.protectedBranches(path).catch(() => [] as string[])
    // The repository's own `protect` list counts too, and it may be a pattern.
    if (isProtectedBranch(branch, protectedBranches, repoConfig)) {
      useUIStore.getState().openModal({
        kind: 'confirm',
        danger: true,
        title: t('confirm.protectedForcePush.title'),
        message: `${interp(t('confirm.protectedForcePush.message'), { branch })}\n\n${t('confirm.protectedHint')}`,
        confirmLabel: t('confirm.forcePush.ok'),
        onConfirm: retry,
        // Escape hatch: the list is editable, and this dialog is where people
        // discover it is wrong.
        secondaryLabel: t('confirm.protectedManage'),
        onSecondary: () => useUIStore.getState().openModal({ kind: 'repo-settings', repoPath: path, tab: 'general' })
      })
      return false
    }
  }
  // Secret guard: if this push would publish credential-looking files, warn
  // once per session. Only the files in the commits actually being pushed
  // count — secrets already tracked and pushed long ago shouldn't nag.
  if (!secretPushWarned.has(path)) {
    const pushing = await gitApi.filesToPush(path, branch).catch(() => [] as string[])
    const secrets = pushing.filter(isSecretFile)
    if (secrets.length > 0) {
      secretPushWarned.add(path)
      useUIStore.getState().openModal({
        kind: 'confirm',
        danger: true,
        title: t('confirm.pushSecrets.title'),
        message: interp(t('confirm.pushSecrets.message'), {
          files: secrets.slice(0, 10).join('\n'),
          more: secrets.length > 10 ? interp(t('confirm.pushSecrets.more'), { n: secrets.length - 10 }) : ''
        }),
        confirmLabel: t('confirm.pushSecrets.ok'),
        onConfirm: retry
      })
      return false
    }
  }
  return pushChecklistGuard(path, retry)
}

/**
 * The repository's own pre-push reminders. Inert text it ships in
 * `.githuttbr.json`, so it is shown verbatim and never translated — and it can
 * only ever add a confirmation, never remove one. Returns false when it opened.
 */
function pushChecklistGuard(path: string, retry: () => void): boolean {
  const repoConfig = useRepoStore.getState().repos[path]?.config?.config ?? null
  const checklist = repoConfig?.checklist?.push ?? []
  if (checklist.length && !pushChecklistShown.has(path)) {
    pushChecklistShown.add(path)
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t('repoConfig.checklistTitle'),
      message: t('repoConfig.checklistIntro'),
      checklist,
      confirmLabel: t('repoConfig.checklistOk'),
      onConfirm: retry
    })
    return false
  }
  return true
}

/**
 * Keep a signature where the user chose: on the repository (its own, over the
 * profile's), or on the profile it acts as — then the repository's own is
 * switched off (kept, not deleted), or it would keep winning over it.
 */
function saveCommitIdentity(path: string, target: 'repo' | 'profile', who: { name: string; email: string }): void {
  const store = useSettingsStore.getState()
  if (target === 'repo') {
    store.setRepoIdentity(path, who)
    return
  }
  const repo = useRepoStore.getState().repos[path]
  const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
  const profile = store.settings.profiles.find((p) => p.id === effectiveProfileId(store.settings, path, origin?.url))
  if (profile) store.saveProfile({ ...profile, gitName: who.name, gitEmail: who.email })
  // The repository's own stays saved, switched off: it would win over the profile otherwise.
  const own = store.settings.repoIdentities?.[trimRepoPath(path)]
  if (own) store.setRepoIdentity(path, own, false)
}

/**
 * A merge commit picked or reverted on its own: say what `-m 1` means before
 * doing it — the change the merge brought into the branch it landed on.
 */
/**
 * Run `proceed` unless `predict` foresees a conflict; then ask first, saying
 * which commit stops and on which files. A prediction that fails is no answer:
 * the command runs, and git reports its own conflict as before.
 */
async function confirmIfConflictPredicted(
  predict: () => Promise<{ sha: string; subject: string; files: string[] } | null>,
  kind: 'pick' | 'revert' | 'rebase',
  proceed: () => Promise<boolean>
): Promise<boolean> {
  const stop = await predict().catch(() => null)
  if (!stop) return proceed()
  const shown = stop.files.slice(0, 5).join(', ')
  const files = stop.files.length > 5 ? interp(t('predictConflict.filesMore'), { files: shown, n: stop.files.length - 5 }) : shown
  useUIStore.getState().openModal({
    kind: 'confirm',
    title: t('predictConflict.title'),
    message: interp(t(`predictConflict.message.${kind}`), { sha: stop.sha.slice(0, 7), subject: stop.subject, files }),
    confirmLabel: t('predictConflict.confirm'),
    onConfirm: () => void proceed()
  })
  return false
}

/**
 * A commit failed in a repository that runs hooks before committing: offer
 * `--no-verify`, once, next to the hook's own complaint. Never offered where
 * no such hook exists — there the failure is git's, and skipping changes nothing.
 */
async function offerCommitWithoutHooks(
  path: string,
  message: string,
  amend: boolean,
  error: string,
  onCommitted?: () => void
): Promise<void> {
  // git's own refusals, which no hook caused and skipping hooks cannot fix.
  if (/nothing to commit|no changes added|tell me who you are|auto-detect email|index\.lock|not a git repository/i.test(error)) return
  const info = await gitApi.hooksInfo(path).catch(() => null)
  const names = ['pre-commit', 'prepare-commit-msg', 'commit-msg']
  const active = info?.hooks.filter((h) => names.includes(h.name) && h.exists && h.executable).map((h) => h.name) ?? []
  if (!active.length) return
  useUIStore.getState().openModal({
    kind: 'confirm',
    title: t('commitHooks.skipTitle'),
    message: interp(t('commitHooks.skipMessage'), { hooks: active.join(', ') }),
    confirmLabel: t('commitHooks.skipConfirm'),
    onConfirm: () =>
      void repoActions.commit(path, message, amend, true).then((ok) => {
        if (ok) onCommitted?.()
      })
  })
}

function confirmMergeMainline(path: string, sha: string, kind: 'pick' | 'revert', retry: () => void): void {
  useUIStore.getState().openModal({
    kind: 'confirm',
    title: t(kind === 'pick' ? 'mergePick.titlePick' : 'mergePick.titleRevert'),
    message: interp(t(kind === 'pick' ? 'mergePick.messagePick' : 'mergePick.messageRevert'), { sha }),
    confirmLabel: t(kind === 'pick' ? 'mergePick.confirmPick' : 'mergePick.confirmRevert'),
    onConfirm: retry
  })
}

/** The name of the profile this repository acts as (bound, else Auto's pick). */
function getRepoProfileName(path: string): string {
  const settings = useSettingsStore.getState().settings
  const repo = useRepoStore.getState().repos[path]
  const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
  return settings.profiles.find((p) => p.id === effectiveProfileId(settings, path, origin?.url))?.name ?? ''
}

/** Who this repository's commits are signed as: its own signature, else its profile's. */
function getRepoCommitIdentity(path: string): CommitIdentity | null {
  const repo = useRepoStore.getState().repos[path]
  const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
  return getCommitIdentity(useSettingsStore.getState().settings, path, origin?.url)
}

/**
 * Sign with the repository's signature (its own, else its profile's): the name
 * and e-mail go into the repository's own config when they differ. Switching
 * profile never changed who commits — git kept the global user — so a host
 * that checks the author refused the push of commits made "as" a profile.
 * Runs before every operation that makes a commit: commit, merge, cherry-pick,
 * revert.
 */
export async function applyCommitIdentity(path: string): Promise<void> {
  const who = getRepoCommitIdentity(path)
  if (!who) return
  const current = await gitApi.getUser(path).catch(() => null)
  if (current && current.name === who.name && current.email === who.email) return
  await gitApi.setUser(path, who.name, who.email)
}

function runPush(path: string, branch: string, force: boolean, isCurrent = true): Promise<boolean> {
  return enqueue(path, () => runPushInner(path, branch, force, isCurrent))
}

async function runPushInner(path: string, branch: string, force: boolean, isCurrent: boolean): Promise<boolean> {
  const ui = useUIStore.getState()
  ui.beginInflight()
  const label = interp(force ? t('act.forcePushed') : t('act.pushed'), { branch })
  ui.setBusy(
    interp(force ? t('busy.forcePushing') : t('busy.pushing'), { branch }),
    'push'
  )
  muteWatcher(path)
  try {
    await gitApi.push(path, branch, { force })
    toast('success', label)
    return true
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (!force && isNonFastForwardError(message)) {
      // Rebasing to reconcile needs a working tree, so it is only on offer for
      // the branch actually checked out. For any other branch the honest set of
      // choices is force it or go check it out.
      useUIStore.getState().openModal(
        isCurrent
          ? {
              kind: 'confirm',
              title: t('confirm.pushRejected.title'),
              message: interp(t('confirm.pushRejected.message'), { branch }),
              highlight: [branch],
              confirmLabel: t('confirm.pushRejected.ok'),
              onConfirm: () => {
                void repoActions.pull(path, 'rebase').then((ok) => {
                  if (ok) void runPush(path, branch, false)
                })
              },
              secondaryLabel: t('confirm.forcePush.ok'),
              secondaryDanger: true,
              onSecondary: () => void runPush(path, branch, true)
            }
          : {
              kind: 'confirm',
              danger: true,
              title: t('confirm.pushRejected.title'),
              message: interp(t('confirm.pushRejectedOther.message'), { branch }),
              highlight: [branch],
              confirmLabel: t('confirm.forcePush.ok'),
              onConfirm: () => void runPush(path, branch, true, false)
            }
      )
      return false
    }
    if (isAuthorRejectedPush(message)) {
      // Refused for who wrote the commits, not for the credential: offer to re-author them.
      const who = getRepoCommitIdentity(path)
      toast('error', message, {
        repoPath: path,
        explanation: who ? interp(t('authorFix.explanation'), { email: who.email }) : t('authorFix.noIdentity'),
        // Offered even with no signature anywhere: the dialog is where one is typed.
        action: { label: t('authorFix.action'), run: () => repoActions.fixUnpushedAuthors(path, branch) }
      })
      return false
    }
    toast('error', message)
    return false
  } finally {
    const ui2 = useUIStore.getState()
    ui2.setBusy(null)
    await useRepoStore.getState().refresh(path)
    ui2.endInflight()
  }
}

// Check out a remote branch as a local one. When the local branch already
// exists and has diverged from the remote, a fast-forward is impossible, so we
// surface a dialog letting the user rebase / merge / reset instead of failing.
// `onLanded` runs once the branch is checked out — here, or after the user
// settles the ahead/diverged dialog — and never when nothing was checked out.
function runCheckoutRemote(
  path: string,
  fullName: string,
  localName: string,
  remote?: string,
  onLanded?: () => void
): Promise<boolean> {
  return enqueue(path, () => runCheckoutRemoteInner(path, fullName, localName, remote, onLanded))
}

async function runCheckoutRemoteInner(
  path: string,
  fullName: string,
  localName: string,
  remote?: string,
  onLanded?: () => void
): Promise<boolean> {
  const landed = (ok: boolean | void): void => {
    if (ok === true) onLanded?.()
  }
  let checkedOut = false
  const prev = useRepoStore.getState().repos[path]?.branches.current
  const ui = useUIStore.getState()
  ui.beginInflight()
  ui.setBusy(interp(t('busy.checkingOut'), { name: localName }))
  muteWatcher(path)
  try {
    const res = await gitApi.checkoutRemote(path, fullName, localName, remote)
    if (res.aheadOnly) {
      // Nothing was checked out: the local branch carries commits the remote
      // has not seen, so switching to it silently would answer "give me the
      // remote branch" with local work.
      ui.openModal({
        kind: 'ahead-checkout',
        localName,
        fullName,
        ahead: res.ahead,
        onKeepLocal: () => void repoActions.checkout(path, localName).then(landed),
        onReset: (strategy, backup) =>
          void runResolveDivergedCheckout(path, fullName, localName, strategy, backup).then(landed)
      })
      return false
    }
    if (res.diverged) {
      ui.openModal({
        kind: 'diverged-checkout',
        localName,
        fullName,
        ahead: res.ahead,
        behind: res.behind,
        onResolve: (strategy, backup) =>
          void runResolveDivergedCheckout(path, fullName, localName, strategy, backup).then(landed)
      })
      return false
    }
    toast('success', interp(t('act.checkedOut'), { ref: localName }))
    // Back to where HEAD was, and drop the branch this created — only while it
    // is still where it was made, so nothing committed on it since is lost.
    // An existing branch that was fast-forwarded keeps its new tip.
    const createdAt = res.createdAt
    pushUndo(path, {
      label: interp(t('undoLabel.checkout'), { ref: localName }),
      undo: async () => {
        await gitApi.checkout(path, prev || '-')
        if (createdAt && !(await gitApi.deleteBranchIfAt(path, localName, createdAt)))
          toast('info', interp(t('undo.branchKept'), { branch: localName }), { repoPath: path })
      },
      redo: async () => {
        await gitApi.checkoutRemote(path, fullName, localName)
      }
    })
    checkedOut = true
    return true
  } catch (err) {
    toast('error', err instanceof Error ? err.message : String(err))
    return false
  } finally {
    const ui2 = useUIStore.getState()
    ui2.setBusy(null)
    await useRepoStore.getState().refresh(path)
    ui2.endInflight()
    // After the refresh, so whatever follows sees the branch it landed on.
    if (checkedOut) onLanded?.()
  }
}

// After a PR branch is checked out: the repository's graph, at the branch tip.
// Runs after the refresh, so the branch and its commit are in the lists.
function showBranchInRepo(path: string, name: string): void {
  const sha = useRepoStore.getState().repos[path]?.branches.locals.find((b) => b.name === name)?.sha
  if (!sha) return useSettingsStore.getState().showRepoView(path)
  showCommitInRepo(path, sha)
}

// The repository's view, with one commit selected (its details open) and the
// graph scrolled to it. A sha the graph has not loaded still selects: the
// details read the commit from git, not from the graph.
export function showCommitInRepo(path: string, sha: string): void {
  useSettingsStore.getState().showRepoView(path)
  const repo = useRepoStore.getState().repos[path]
  if (!repo) return
  const hash = repo.commits.find((c) => c.hash.startsWith(sha) || sha.startsWith(c.hash))?.hash ?? sha
  useRepoStore.getState().select(path, { type: 'commit', hash })
  useUIStore.getState().requestScrollTo(hash, path)
}

// Fetch one pull request branch into its remote-tracking ref, inside a queue
// slot the caller already holds. False, with a toast saying why, when the
// fetch failed or the server no longer has the branch.
async function fetchPrBranchInSlot(path: string, remote: string, name: string): Promise<boolean> {
  useUIStore.getState().setBusy(interp(t('busy.fetchingBranch'), { branch: name, remote }), 'fetch')
  muteWatcher(path)
  let found: boolean
  try {
    found = await gitApi.fetchRemoteBranch(path, remote, name)
  } catch (err) {
    toast('error', err instanceof Error ? err.message : String(err), { repoPath: path })
    return false
  } finally {
    useUIStore.getState().setBusy(null)
  }
  if (!found) {
    // Merged pull requests often take their branch with them.
    toast('info', interp(t('act.prBranchGone'), { branch: name, remote }), { repoPath: path })
    return false
  }
  return true
}

// A pull request's branch that only exists on the server: fetch that one
// branch (a repository with thousands of them is never fetched in full), then
// check it out as a tracking branch — in one queue slot, so nothing runs
// between the fetch and the checkout.
function runFetchAndCheckoutPrBranch(
  path: string,
  remote: string,
  name: string,
  onLanded: () => void
): Promise<boolean> {
  return enqueue(path, async () => {
    // One inflight span over the fetch and the checkout, so the app never reads
    // as idle in the gap between them.
    useUIStore.getState().beginInflight()
    try {
      if (!(await fetchPrBranchInSlot(path, remote, name))) return false
      // Already fetched just now, so no second fetch inside checkoutRemote.
      return await runCheckoutRemoteInner(path, `${remote}/${name}`, name, undefined, onLanded)
    } finally {
      useUIStore.getState().endInflight()
    }
  })
}

function runResolveDivergedCheckout(
  path: string,
  fullName: string,
  localName: string,
  strategy: DivergedStrategy,
  backup: boolean
): Promise<boolean> {
  return enqueue(path, async () => {
    const ui = useUIStore.getState()
    ui.beginInflight()
    const verb =
      strategy === 'rebase'
        ? t('busy.rebasing')
        : strategy === 'merge'
          ? t('busy.merging')
          : t('busy.resetting')
    ui.setBusy(`${verb} ${localName}`)
    muteWatcher(path)
    try {
      const { backupRef, previousRef } = await gitApi.resolveDivergedCheckout(
        path,
        fullName,
        localName,
        strategy,
        backup
      )
      const doneKey =
        strategy === 'rebase' ? 'act.rebasedBranch' : strategy === 'merge' ? 'act.mergedBranch' : 'act.resetBranch'
      const done = interp(t(doneKey), { branch: localName })
      toast('success', backupRef ? interp(t('act.withBackup'), { done, ref: backupRef }) : done)
      // The branch moved off a known tip, so the move is undoable: put it back
      // with a hard reset, and redo by replaying the same strategy.
      pushUndo(path, {
        label: interp(t('undoLabel.reconcileBranch'), { branch: localName }),
        undo: async () => {
          await gitApi.checkout(path, localName)
          await gitApi.reset(path, previousRef, 'hard')
        },
        redo: async () => {
          await gitApi.resolveDivergedCheckout(path, fullName, localName, strategy, false)
        }
      })
      return true
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
      return false
    } finally {
      const ui2 = useUIStore.getState()
      ui2.setBusy(null)
      await useRepoStore.getState().refresh(path)
      ui2.endInflight()
    }
  })
}

/**
 * Record an undo entry for an operation that ran outside `run()` — the modal
 * flows queue their own work, but their result is just as reversible.
 */
function pushUndo(path: string, entry: UndoEntry): void {
  const store = useRepoStore.getState()
  const repo = store.repos[path]
  if (!repo) return
  store.patch(path, { undoStack: [...repo.undoStack, entry].slice(-30), redoStack: [] })
}

/** Repositories already checked for pre-4.39 converter paths this session. */
const repointChecked = new Set<string>()

/**
 * 4.38 wrote its converter's old path into `diff.<name>.textconv`; main points
 * those entries at this install's converter (this repository's config, plus the
 * global one start-up fixed, reported once). One toast says so, and one undo
 * entry puts every value back. Silent when there was nothing to change, and on
 * failure: the Attributes dialog still flags what is left.
 */
async function repointLegacyDiffDrivers(path: string): Promise<void> {
  if (repointChecked.has(path)) return
  repointChecked.add(path)
  const changed = await gitApi.repointLegacyDiffDrivers(path).catch(() => [])
  if (changed.length === 0) return
  toast('info', interp(t('act.diffDriversRepointed'), { count: changed.length }))
  const write = (pick: 'previous' | 'next') => async (): Promise<void> => {
    for (const entry of changed) await gitApi.setDiffDriver(path, entry.name, entry[pick], entry.scope === 'global')
  }
  pushUndo(path, { label: t('undoLabel.diffDriversRepointed'), undo: write('previous'), redo: write('next') })
}

/**
 * Resolve some unmerged paths with an undo entry. The index stages and the
 * working-tree bytes are captured first, so undo puts the conflict back exactly
 * as git left it — markers, both sides, the base — rather than a copy of it.
 */
function runConflictResolution(path: string, label: string, files: string[], fn: () => Promise<void>): Promise<boolean> {
  let snapshot: ConflictSnapshot | null = null
  return useRepoStore.getState().run(
    path,
    label,
    async () => {
      snapshot = await gitApi.conflictSnapshot(path, files).catch(() => null)
      await fn()
    },
    {
      label:
        files.length > 1
          ? interp(t('conflictWs.undoResolvedMany'), { n: files.length })
          : interp(t('conflictWs.undoResolved'), { file: files[0] ?? '' }),
      // No snapshot (a submodule's folder cannot be hashed) means nothing to put
      // back: say so rather than report an undo that did nothing.
      undo: async () => {
        if (!snapshot) throw new Error(t('conflictWs.undoUnavailable'))
        try {
          await gitApi.conflictRestore(path, snapshot)
        } catch (err) {
          // The saved blobs are loose objects: a `gc --prune=now` removes them.
          const gone = err instanceof Error && /cat-file|bad file|not a valid object|could not get object/i.test(err.message)
          throw gone ? new Error(t('conflictWs.undoGone')) : err
        }
      },
      redo: fn
    },
    null,
    undefined,
    // Resolving moves files out of Conflicted; the op itself is still running.
    ['status', 'treeStatus', 'mergeState']
  )
}

/** True when the repository really is mid-merge/rebase/cherry-pick right now. */
async function stillInProgress(path: string): Promise<boolean> {
  const state = await gitApi.conflictContext(path).catch(() => null)
  if (state?.kind) return true
  // Nothing in progress: the banner was stale. Clear it quietly.
  toast('info', t('conflict.alreadyDone'))
  await useRepoStore.getState().refresh(path)
  return false
}

/**
 * An error handler for the two banner actions: git complaining that there is
 * nothing in progress means the operation finished between the check and the
 * command, which is not worth a red toast.
 */
function isNoOpConflictError(path: string): (message: string) => boolean {
  return (message: string) => {
    if (!/no (merge|cherry-pick|revert|rebase) in progress|MERGE_HEAD missing|not currently on any branch/i.test(message)) {
      return false
    }
    toast('info', t('conflict.alreadyDone'))
    void useRepoStore.getState().refresh(path)
    return true
  }
}

/**
 * The five things a hunk or line selection can be sent to, and how `git apply`
 * carries each out. Undo applies the same patch the opposite way to the same
 * target, which is exact: a patch that applied cleanly one way applies cleanly
 * back. Keys, not strings, so a language switch is picked up (see i18n rule 4).
 */
export type HunkActionKind = 'stage' | 'unstage' | 'discard' | 'revert' | 'apply'
const HUNK_ACTIONS = {
  stage: { target: 'index', reverse: false, doneKey: 'act.hunkStaged', undoKey: 'undoLabel.hunkStage' },
  unstage: { target: 'index', reverse: true, doneKey: 'act.hunkUnstaged', undoKey: 'undoLabel.hunkUnstage' },
  discard: { target: 'worktree', reverse: true, doneKey: 'act.hunkDiscarded', undoKey: 'undoLabel.hunkDiscard' },
  revert: { target: 'worktree', reverse: true, doneKey: 'act.hunkReverted', undoKey: 'undoLabel.hunkRevert' },
  apply: { target: 'worktree', reverse: false, doneKey: 'act.hunkApplied', undoKey: 'undoLabel.hunkApply' }
} as const satisfies Record<
  HunkActionKind,
  { target: 'index' | 'worktree'; reverse: boolean; doneKey: TranslationKey; undoKey: TranslationKey }
>

export const repoActions = {
  setSigningConfig: (path: string, name: string, patch: Partial<SigningConfig>): Promise<boolean> => {
    let previous: SigningConfig
    return useRepoStore.getState().run(
      path,
      interp(t('signing.saved'), { repo: name }),
      async () => {
        previous = await gitApi.signingConfig(path)
        await gitApi.setSigningConfig(path, patch)
      },
      {
        label: t('signing.title'),
        undo: () => gitApi.setSigningConfig(path, previous),
        redo: () => gitApi.setSigningConfig(path, patch)
      },
      null,
      undefined,
      []
    )
  },

  // Moving HEAD rewrites the `HEAD -> …` decoration the graph reads off each
  // commit ('log' — it comes from `%D`), the per-directory tree status and each
  // worktree's HEAD; `.gitmodules` and the repo config are tracked files the
  // checkout may swap. Refetching only branches/status left the graph's head
  // badge on the previous branch. Stashes, remotes and merge state cannot move,
  // so they keep their identity.
  checkout: (path: string, ref: string) => {
    // A branch checked out in another worktree cannot be checked out here —
    // git says so, in words that answer a question nobody asked. Go where the
    // branch already lives instead.
    const elsewhere = worktreeForBranch(useRepoStore.getState().repos[path]?.worktrees ?? [], ref)
    if (elsewhere) {
      useSettingsStore.getState().openRepoTab({ path: elsewhere.path, name: worktreeTabName(path, elsewhere) })
      toast('info', interp(t('act.openedWorktree'), { ref }), { repoPath: path })
      return Promise.resolve()
    }
    const prev = useRepoStore.getState().repos[path]?.branches.current
    return useRepoStore.getState().run(
      path,
      interp(t('act.checkedOut'), { ref }),
      () => gitApi.checkout(path, ref),
      {
        label: interp(t('undoLabel.checkout'), { ref }),
        undo: () => gitApi.checkout(path, prev ?? '-'),
        redo: () => gitApi.checkout(path, ref)
      },
      null,
      undefined,
      ['log', 'branches', 'status', 'treeStatus', 'worktrees', 'submodules', 'config']
    )
  },

  checkoutRemote: (path: string, fullName: string, localName: string, remote?: string) =>
    runCheckoutRemote(path, fullName, localName, remote),

  /**
   * Go to a pull request's source or target branch: switch to it when it is
   * local, track it when it was fetched, fetch just that branch when it was
   * not. No confirm — a checkout loses nothing, and git refuses on its own when
   * local changes would be overwritten.
   */
  checkoutPrBranch: async (path: string, name: string, remote: string): Promise<void> => {
    // Planned on click, from the one branch asked for: nothing is looked up
    // while the page merely shows the PR.
    const branches = useRepoStore.getState().repos[path]?.branches ?? { current: '', locals: [], remotes: [] }
    const plan = planBranchCheckout(branches, name, remote)
    const land = (): void => showBranchInRepo(path, name)
    switch (plan.kind) {
      case 'current':
        toast('info', interp(t('act.alreadyOnBranch'), { branch: name }), { repoPath: path })
        land()
        return
      case 'local':
        // `checkout` opens the worktree that already has the branch, and then
        // resolves with nothing — that tab is the destination.
        if ((await repoActions.checkout(path, name)) === true) land()
        return
      case 'remote':
        await runCheckoutRemote(path, plan.fullName, name, remote, land)
        return
      case 'fetch':
        await runFetchAndCheckoutPrBranch(path, remote, name, land)
    }
  },

  /**
   * Fetch a pull request's branch without checking it out, so its commits can
   * be read here; the branches and the graph refresh after. No undo: moving a
   * remote-tracking ref is what every fetch does.
   */
  fetchPrBranch: (path: string, remote: string, name: string): Promise<boolean> =>
    enqueue(path, async () => {
      useUIStore.getState().beginInflight()
      try {
        if (!(await fetchPrBranchInSlot(path, remote, name))) return false
        await useRepoStore.getState().refresh(path, { only: ['log', 'branches'] })
        return true
      } finally {
        useUIStore.getState().endInflight()
      }
    }),

  /**
   * Start resolving a pull request's conflicts: both branches fetched, the
   * source checked out, then the merge dialog with the target picked. The merge
   * itself is the dialog's button — nothing is merged by getting here. Stops
   * when the source did not end up checked out (it lives in another worktree,
   * or git refused), or is behind the remote: merged as it is, the result could
   * not be pushed.
   */
  startPrConflictMerge: async (path: string, remote: string, source: string, target: string): Promise<void> => {
    if (!(await repoActions.fetchPrBranch(path, remote, target))) return
    if (!(await repoActions.fetchPrBranch(path, remote, source))) return
    await repoActions.checkoutPrBranch(path, source, remote)
    const branches = useRepoStore.getState().repos[path]?.branches
    if (branches?.current !== source) return
    // Against the branch just fetched, not the local one's upstream: it may track nothing, or another branch.
    const behind = await gitApi
      .compareBranches(path, `refs/heads/${source}`, `refs/remotes/${remote}/${source}`)
      .then((c) => c.behindCommits.length)
      .catch((err: unknown) => {
        toast('error', err instanceof Error ? err.message : String(err), { repoPath: path })
        return null
      })
    if (behind === null) return
    if (behind > 0) {
      toast('info', interp(t('act.prSourceBehind'), { branch: source, n: String(behind) }), { repoPath: path })
      return
    }
    useUIStore.getState().openModal({
      kind: 'merge-options',
      repoPath: path,
      source: `${remote}/${target}`,
      resolvingPr: true
    })
  },

  /**
   * A pull request from a fork: its branch is on no remote here, but the
   * target repository mirrors its head under a well-known ref. Fetch that into
   * `<remote>/pr/<number>`, so its commits can be opened in the repository's
   * view. False when the remote publishes no head (Azure DevOps, bitbucket.org)
   * or the fetch failed — the toast says which. No undo, as for fetchPrBranch.
   */
  fetchPrHead: (path: string, remote: string, number: number): Promise<boolean> =>
    enqueue(path, async () => {
      const ui = useUIStore.getState()
      ui.beginInflight()
      ui.setBusy(interp(t('busy.fetchingPrHead'), { n: String(number), remote }), 'fetch')
      muteWatcher(path)
      try {
        const ref = await gitApi.fetchPrHead(path, remote, number)
        if (!ref) {
          toast('info', interp(t('act.prHeadMissing'), { n: String(number), remote }), { repoPath: path })
          return false
        }
        await useRepoStore.getState().refresh(path, { only: ['log', 'branches'] })
        return true
      } catch (err) {
        toast('error', err instanceof Error ? err.message : String(err), { repoPath: path })
        return false
      } finally {
        ui.setBusy(null)
        ui.endInflight()
      }
    }),

  /**
   * Bring down the two heads of a pull request update by their ids, so its
   * changes are compared here rather than by the host. Quiet: a server that
   * will not serve them is not an error — the caller asks the host instead.
   * Nothing to refresh: no ref moves.
   */
  fetchPrUpdateCommits: (path: string, remote: string, shas: string[]): Promise<boolean> =>
    enqueue(path, async () => {
      const ui = useUIStore.getState()
      ui.beginInflight()
      ui.setBusy(interp(t('busy.fetchingUpdateCommits'), { remote }), 'fetch')
      muteWatcher(path)
      try {
        return await gitApi.fetchCommitsById(path, remote, shas)
      } catch {
        return false
      } finally {
        ui.setBusy(null)
        ui.endInflight()
      }
    }),

  /** Open a commit in its repository's view, as a click in the graph would. */
  showCommitInRepo: async (path: string, sha: string): Promise<void> => {
    if (!useRepoStore.getState().repos[path]) await useRepoStore.getState().ensure(path)
    showCommitInRepo(path, sha)
  },

  createBranch: (path: string, name: string, at?: string) => {
    const prev = useRepoStore.getState().repos[path]?.branches.current
    return useRepoStore.getState().run(
      path,
      interp(t('act.createdBranch'), { name }),
      () => gitApi.createBranch(path, name, at),
      {
        label: interp(t('undoLabel.createBranch'), { name }),
        undo: async () => {
          await gitApi.checkout(path, prev ?? '-')
          await gitApi.deleteBranch(path, name, true)
        },
        redo: () => gitApi.createBranch(path, name, at)
      },
      null,
      undefined,
      ['log', 'branches']
    )
  },

  deleteBranch: (path: string, name: string, sha: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.deletedBranch'), { name }),
      () => gitApi.deleteBranch(path, name, true),
      {
        label: interp(t('undoLabel.deleteBranch'), { name }),
        undo: () => gitApi.createBranch(path, name, sha, false),
        redo: () => gitApi.deleteBranch(path, name, true)
      },
      null,
      undefined,
      ['log', 'branches']
    ),

  /**
   * The branch cleanup's delete: one queued operation and one undo entry for
   * the whole batch, however many branches it holds. The main process checks
   * every name again and reports each; the undo recreates exactly the ones it
   * deleted, at the sha they had, with their tracking config. The redo sends
   * the original requests — the same acceptances, never more — so a branch
   * whose commits stopped existing elsewhere in between is refused, not lost.
   * Resolves to the per-branch results, or null when the call itself failed.
   */
  deleteLocalBranches: async (path: string, requests: BranchDeleteRequest[]): Promise<BranchDeleteResult[] | null> => {
    if (!requests.length) return null
    let results: BranchDeleteResult[] = []
    // Where each deleted branch lives after an undo: its own name, or the one
    // it was restored under because its name was taken.
    let restoredAs = new Map<string, string>()
    const entry: UndoEntry = {
      label: '',
      undo: async () => {
        const restored = await gitApi.restoreLocalBranches(path, getRestoreRequests(results))
        const failed = restored.filter((r) => r.status === 'failed')
        restoredAs = new Map(restored.filter((r) => r.restoredAs).map((r) => [r.name, r.restoredAs as string]))
        const renamed = restored.filter((r) => r.status === 'restoredAs')
        if (renamed.length) {
          toast(
            'info',
            interp(t('branchCleanup.restoredAs'), {
              branches: renamed.map((r) => interp(t('branchCleanup.renamedLine'), { branch: r.name, as: r.restoredAs ?? '' })).join(', ')
            })
          )
        }
        if (failed.length) {
          throw new Error(
            interp(t('branchCleanup.restoreFailed'), { branches: failed.map((r) => `${r.name}: ${r.error ?? ''}`).join('\n') })
          )
        }
      },
      redo: async () => {
        const deleted = new Set(results.filter((r) => r.status === 'deleted').map((r) => r.name))
        const again = requests
          .filter((r) => deleted.has(r.name))
          .map((r) => ({ ...r, name: restoredAs.get(r.name) ?? r.name }))
        const res = await gitApi.deleteLocalBranches(path, again)
        const kept = res.filter((r) => r.status !== 'deleted')
        if (kept.length) {
          throw new Error(
            interp(t('branchCleanup.redoKept'), { count: kept.length, branches: kept.map((r) => r.name).join(', ') })
          )
        }
      }
    }
    const shaList = (): string => {
      const { entries, more } = getDeletedShaList(results)
      const list = entries.map((e) => interp(t('branchCleanup.wasSha'), e)).join(', ')
      return more ? `${list} ${interp(t('branchCleanup.listMore'), { count: more })}` : list
    }
    const ok = await useRepoStore.getState().run(
      path,
      {
        busy: interp(t('busy.branchCleanup'), { count: requests.length }),
        done: () => {
          const { deleted } = tallyDeleteResults(results)
          return deleted === 1
            ? interp(t('act.branchCleanupOne'), { branches: shaList() })
            : interp(t('act.branchCleanupMany'), { count: deleted, branches: shaList() })
        }
      },
      async () => {
        results = await gitApi.deleteLocalBranches(path, requests)
        const { deleted } = tallyDeleteResults(results)
        // Nothing deleted means nothing to undo: fail the operation instead,
        // with git's own words when git is what refused.
        if (!deleted) {
          const gitError = results.find((r) => r.status === 'failed')?.error
          throw new Error(gitError ?? t('branchCleanup.nothingDeleted'))
        }
        entry.label =
          deleted === 1
            ? interp(t('undoLabel.branchCleanupOne'), { branches: shaList() })
            : interp(t('undoLabel.branchCleanupMany'), { count: deleted, branches: shaList() })
      },
      entry,
      null,
      undefined,
      ['log', 'branches']
    )
    if (ok) {
      const refused = results.filter((r) => r.status === 'refused').map((r) => r.name)
      const failed = results.filter((r) => r.status === 'failed')
      if (refused.length) {
        toast('info', interp(t('branchCleanup.someRefused'), { count: refused.length, branches: refused.slice(0, 10).join(', ') }))
      }
      if (failed.length) {
        toast(
          'error',
          interp(t('branchCleanup.someFailed'), {
            count: failed.length,
            branches: failed.slice(0, 10).map((r) => r.name).join(', '),
            error: failed[0].error ?? ''
          }),
          { repoPath: path }
        )
      }
    }
    return results.length ? results : ok ? [] : null
  },

  deleteRemoteBranch: (path: string, remote: string, name: string) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.deletedRemoteBranch'), { remote, name }),
        () => gitApi.deleteRemoteBranch(path, remote, name),
        undefined,
        null,
        undefined,
        ['log', 'branches']
      ),

  // ─── git-flow ───
  gitflowStart: (path: string, kind: GitflowKind, name: string) => {
    const prev = useRepoStore.getState().repos[path]?.branches.current
    let created = ''
    return useRepoStore.getState().run(
      path,
      interp(t('act.gitflowStarted'), { kind, name }),
      async () => {
        created = await gitApi.gitflowStart(path, kind, name)
      },
      {
        label: interp(t('undoLabel.gitflowStart'), { name }),
        undo: async () => {
          await gitApi.checkout(path, prev ?? '-')
          await gitApi.deleteBranch(path, created, true)
        },
        redo: async () => {
          created = await gitApi.gitflowStart(path, kind, name)
        }
      }
    )
  },

  /** Finishing moves two branches and may create a tag, so the undo entry
   *  replays the whole snapshot rather than reversing one command. */
  gitflowFinish: (path: string, kind: GitflowKind, name: string, opts?: { tag?: boolean; message?: string }) => {
    let snapshot: GitflowSnapshot | null = null
    return useRepoStore.getState().run(
      path,
      interp(t('act.gitflowFinished'), { kind, name }),
      async () => {
        snapshot = await gitApi.gitflowFinish(path, kind, name, opts)
      },
      {
        label: interp(t('undoLabel.gitflowFinish'), { name }),
        undo: async () => {
          if (snapshot) await gitApi.gitflowUndo(path, snapshot)
        },
        redo: async () => {
          snapshot = await gitApi.gitflowFinish(path, kind, name, opts)
        }
      }
    )
  },

  gitflowInit: (path: string, config: GitflowConfig) =>
    useRepoStore
      .getState()
      .run(path, t('act.gitflowInitialized'), () => gitApi.gitflowInit(path, config)),

  // ─── Stacked branches ───
  // Create a new branch on top of the current one and record the dependency.
  stackSetParent: (path: string, branch: string, parent: string) =>
    useRepoStore.getState().run(path, interp(t('act.stacked'), { branch, parent }), () => gitApi.stackSetParent(path, branch, parent)),

  stackClearParent: (path: string, branch: string) =>
    useRepoStore.getState().run(path, interp(t('act.unstacked'), { branch }), () => gitApi.stackClearParent(path, branch)),

  stackRestack: (path: string, leaf: string) =>
    useRepoStore.getState().run(path, interp(t('act.restacked'), { leaf }), () => gitApi.stackRestack(path, leaf)),

  /**
   * Change the stack's route — reorder, swap a stop, drop one, start somewhere
   * else. Undo re-applies the previous route the same way.
   */
  stackSetRoute: (path: string, trunk: string, order: string[], prevTrunk: string, prev: string[]) =>
    useRepoStore.getState().run(
      path,
      t('act.stackRouted'),
      () => gitApi.stackSetRoute(path, trunk, order),
      {
        label: t('undoLabel.stackRouted'),
        undo: () => gitApi.stackSetRoute(path, prevTrunk, prev),
        redo: () => gitApi.stackSetRoute(path, trunk, order)
      },
      null,
      // A replay that conflicted has already been rolled back by the main
      // process, so this is a report, not a state the user has to get out of.
      (message) => {
        const clash = parseRouteConflict(message)
        if (!clash) return false
        toast('error', interp(t('stack.routeConflict'), clash), { repoPath: path })
        return true
      },
      ['branches', 'status', 'log']
    ),

  /** Add a level above `parent`; `child` is the level that sat there, if any. */
  stackInsert: (path: string, name: string, parent: string, child?: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.stackInserted'), { name, parent }),
      () => gitApi.stackInsert(path, name, parent),
      {
        label: interp(t('undoLabel.stackInserted'), { name }),
        undo: async () => {
          if (child) await gitApi.stackSetParent(path, child, parent)
          await gitApi.checkout(path, parent)
          await gitApi.stackClearParent(path, name)
          await gitApi.deleteBranch(path, name, true)
        },
        redo: () => gitApi.stackInsert(path, name, parent)
      },
      null,
      undefined,
      ['branches', 'status', 'log']
    ),

  /** `gh stack push`: every level to the remote, with a lease. `leaf` names the
   *  stack to push — the modal can be showing one you are not standing on. */
  stackPushAll: (path: string, leaf?: string) =>
    useRepoStore.getState().run(
      path,
      t('act.stackPushed'),
      async () => {
        const stack = await gitApi.stackInfo(path, leaf)
        if (!stack.branches.length) throw new Error(t('stack.empty'))
        for (const b of stack.branches) await gitApi.push(path, b.name, { force: true })
      },
      undefined,
      'push',
      undefined,
      ['branches', 'status']
    ),

  /** Submit the whole stack as chained PRs (GitHub only): push every level with
   *  a lease, create missing PRs with the right bases, retarget any that point
   *  at the wrong base, then write the stack-navigation section into every PR
   *  body. Idempotent — the button is safe to press after every restack. */
  submitStack: async (path: string, leaf?: string): Promise<StackSubmitResult | null> => {
    // The action reports what it did, not just whether it worked: four pull
    // requests and a stack are worth showing, with their links.
    let outcome: StackSubmitResult | null = null
    const ok = await useRepoStore.getState().run(
      path,
      t('act.stackSubmitted'),
      async () => {
        outcome = await submitStackCore(path, leaf)
      },
      undefined,
      'push',
      (message) => promptTrunkPush(message, path, leaf),
      ['branches', 'status']
    )
    return ok ? outcome : null
  },

  addRemote: (path: string, name: string, url: string, pushUrl?: string) =>
    useRepoStore.getState().run(path, interp(t('act.addedRemote'), { name }), async () => {
      await gitApi.addRemote(path, name, url, pushUrl)
      await gitApi.fetchAll(path)
    }),

  removeRemote: (path: string, name: string) =>
    useRepoStore.getState().run(path, interp(t('act.removedRemote'), { name }), () => gitApi.removeRemote(path, name)),

  /**
   * Ask before taking the password out of `remote`'s URLs: the dialog says what
   * changes, where the credential comes from afterwards, and that the old token
   * should be revoked. `retry` re-runs the operation that failed on it, if any.
   */
  confirmRemoveRemoteUrlCredentials: (path: string, remote: string, retry?: () => void): void => {
    void (async () => {
      // Whether anything would answer once the URL's password is gone — only a
      // yes or no comes back. Unknown counts as no: the warning is the safe side.
      const [creds, hasCredential] = await Promise.all([
        gitApi.getRemoteUrlCredentials(path).catch(() => []),
        gitApi.remoteHasProfileCredential(path, remote).catch(() => false)
      ])
      const plan = removalConfirmPlan(creds, remote, hasCredential)
      useUIStore.getState().openModal({
        kind: 'confirm',
        danger: true,
        title: interp(t('urlCred.confirmTitle'), { remote }),
        message: plan.lines.map((l) => interp(t(l.key), l.vars ?? {})).join('\n\n'),
        confirmLabel: t('urlCred.confirmOk'),
        onConfirm: () => void repoActions.removeRemoteUrlCredentials(path, remote, retry),
        ...(plan.addTokenFirst
          ? {
              secondaryLabel: t('urlCred.addTokenFirst'),
              onSecondary: () => openSettings('integrations')
            }
          : {})
      })
    })()
  },

  /**
   * Take the password out of `remote`'s fetch and push URLs.
   *
   * No undo entry, on purpose: undoing would write the plain-text secret back
   * into .git/config — the one thing this exists to stop. The confirmation is
   * the safety net instead, and it says so.
   */
  removeRemoteUrlCredentials: async (path: string, remote: string, retry?: () => void): Promise<boolean> => {
    const ok = await useRepoStore
      .getState()
      .run(
        path,
        interp(t('urlCred.removed'), { remote }),
        () => gitApi.removeRemoteUrlCredentials(path, remote),
        undefined,
        null,
        undefined,
        ['remotes']
      )
    if (ok && retry) toast('info', t('urlCred.retryPrompt'), { action: { label: t('urlCred.retry'), run: retry } })
    return ok
  },

  editRemote: (path: string, oldName: string, newName: string, url: string, pushUrl?: string) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.updatedRemote'), { name: newName || oldName }), () =>
        gitApi.editRemote(path, oldName, newName, url, pushUrl)
      ),

  fetchRemote: (path: string, name: string) =>
    useRepoStore.getState().run(path, interp(t('act.fetchedRemote'), { name }), () => gitApi.fetchRemote(path, name)),

  /**
   * Fetch a pull request head — or any ref on a remote — and apply it locally
   * without writing a commit. Undo is what makes this safe to try on a whim: a
   * checked-out preview is unwound by going back to the previous branch and
   * dropping the branch we created, a merge preview by aborting the merge that
   * is still in progress.
   */
  previewRef: (
    path: string,
    remote: string,
    ref: string,
    mode: PrPreviewMode,
    localBranch: string | undefined,
    label: string
  ) => {
    const repo = useRepoStore.getState().repos[path]
    const prev = repo?.branches.current
    // Only delete the branch on undo if the preview is what created it.
    const preexisting = !!localBranch && !!repo?.branches.locals.some((b) => b.name === localBranch)
    const apply = async (): Promise<void> => {
      const res = await gitApi.previewRef(path, remote, ref, mode, localBranch)
      if (res.conflicts.length > 0) toast('info', interp(t('prPreview.conflicted'), { n: String(res.conflicts.length) }))
    }
    const undoEntry: UndoEntry =
      mode === 'merge'
        ? {
            label: t('undoLabel.previewMerge'),
            undo: () => gitApi.conflictOpAbort(path, 'merge'),
            redo: apply
          }
        : {
            label: interp(t('undoLabel.previewCheckout'), { name: localBranch ?? '' }),
            undo: async () => {
              await gitApi.checkout(path, prev ?? '-')
              if (localBranch && !preexisting) await gitApi.deleteBranch(path, localBranch, true)
            },
            redo: apply
          }
    return useRepoStore.getState().run(path, label, apply, undoEntry)
  },

  // Add a remote, then push the current branch to it (used by the "create remote & push" flow).
  addRemoteAndPush: (path: string, name: string, url: string, pushUrl?: string) =>
    useRepoStore.getState().run(path, interp(t('act.pushedTo'), { name }), async () => {
      await gitApi.addRemote(path, name, url, pushUrl)
      const branch = useRepoStore.getState().repos[path]?.branches.current
      if (branch) await gitApi.push(path, branch, { remote: name })
      await gitApi.fetchAll(path)
    }),

  renameBranch: (path: string, oldName: string, newName: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.renamedBranch'), { oldName, newName }),
      () => gitApi.renameBranch(path, oldName, newName),
      {
        label: t('undoLabel.renameBranch'),
        undo: () => gitApi.renameBranch(path, newName, oldName),
        redo: () => gitApi.renameBranch(path, oldName, newName)
      },
      null,
      undefined,
      ['branches']
    ),

  renameBranchRemote: (path: string, oldName: string, newName: string, remote: string) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.renamedBranchWithRemote'), { oldName, newName, remote }),
        () => gitApi.renameBranchRemote(path, oldName, newName, remote),
        undefined,
        null,
        undefined,
        ['branches']
      ),

  /** `options` overrides the settings default; the plain menu entry passes none. */
  merge: (path: string, ref: string, options?: MergeOptions) => {
    const opts: MergeOptions = options ?? { noFf: useSettingsStore.getState().settings.mergeCommit }
    return useRepoStore.getState().run(path, interp(t('act.merged'), { ref }), () => applyCommitIdentity(path).then(() => gitApi.merge(path, ref, opts)), {
      label: interp(t('undoLabel.merge'), { ref }),
      // A squash or --no-commit merge leaves the work staged rather than
      // committed, so ORIG_HEAD is still the right place to land.
      undo: () => gitApi.reset(path, 'ORIG_HEAD', 'hard'),
      redo: () => gitApi.merge(path, ref, opts)
    })
  },

  mergeInto: (path: string, source: string, target: string) => {
    const noFf = useSettingsStore.getState().settings.mergeCommit
    return useRepoStore
      .getState()
      .run(path, interp(t('act.mergedInto'), { source, target }), () => gitApi.mergeInto(path, source, target, noFf), {
        label: interp(t('undoLabel.mergeInto'), { source, target }),
        undo: () => gitApi.reset(path, 'ORIG_HEAD', 'hard'),
        redo: () => gitApi.mergeInto(path, source, target, noFf)
      })
  },

  /** Move branch `target` (not the one checked out) forward to `source`, no
   *  checkout, no merge commit. The main process refuses anything that is not a
   *  fast-forward; undo puts the branch back where it was. */
  fastForwardBranch: (path: string, target: string, source: string) => {
    let before = ''
    return useRepoStore.getState().run(
      path,
      interp(t('act.fastForwarded'), { source, target }),
      async () => {
        before = await gitApi.fastForwardBranch(path, target, source)
      },
      {
        label: interp(t('undoLabel.fastForward'), { source, target }),
        undo: () => gitApi.setBranchRef(path, target, before),
        redo: async () => {
          before = await gitApi.fastForwardBranch(path, target, source)
        }
      },
      null,
      undefined,
      // The moved branch's badge sits on a commit in the log.
      ['log', 'branches']
    )
  },

  // `simulated`: the caller already showed what the rebase meets (the radar's
  // simulation), so it is not predicted and asked about a second time.
  rebase: (path: string, onto: string, simulated = false) =>
    confirmIfConflictPredicted(
      async () => (simulated ? null : (await gitApi.simulateRebase(path, 'HEAD', onto)).stoppedAt),
      'rebase',
      () =>
        useRepoStore.getState().run(path, interp(t('act.rebased'), { onto }), () => gitApi.rebase(path, onto), {
          label: interp(t('undoLabel.rebase'), { onto }),
          undo: () => gitApi.reset(path, 'ORIG_HEAD', 'hard'),
          redo: () => gitApi.rebase(path, onto)
        })
    ),

  rebaseOnto: (path: string, branch: string, onto: string, simulated = false) =>
    confirmIfConflictPredicted(
      async () => (simulated ? null : (await gitApi.simulateRebase(path, branch, onto)).stoppedAt),
      'rebase',
      () =>
        useRepoStore.getState().run(path, interp(t('act.rebasedOnto'), { branch, onto }), () => gitApi.rebaseOnto(path, branch, onto), {
          label: interp(t('undoLabel.rebaseOnto'), { branch, onto }),
          undo: () => gitApi.reset(path, 'ORIG_HEAD', 'hard'),
          redo: () => gitApi.rebaseOnto(path, branch, onto)
        })
    ),

  commitFixup: (path: string, targetSha: string) =>
    useRepoStore.getState().run(path, interp(t('act.createdFixup'), { sha: targetSha.slice(0, 7) }), () => gitApi.commitFixup(path, targetSha), {
      label: t('undoLabel.fixup'),
      undo: () => gitApi.reset(path, 'HEAD~1', 'soft'),
      redo: () => gitApi.commitFixup(path, targetSha)
    }),

  autosquash: (path: string, base: string) =>
    useRepoStore.getState().run(path, t('act.autosquashed'), () => gitApi.autosquash(path, base), {
      label: t('undoLabel.autosquash'),
      undo: () => gitApi.reset(path, 'ORIG_HEAD', 'hard'),
      redo: () => gitApi.autosquash(path, base)
    }),

  fetchAll: async (path: string, opts?: { skipEmpty?: boolean }) => {
    if (!opts?.skipEmpty && promptNoRemote(path, 'fetch')) return false
    if (opts?.skipEmpty && !useRepoStore.getState().repos[path]?.remotes.length) return false
    const before = new Set((useRepoStore.getState().repos[path]?.commits ?? []).map((c) => c.hash))
    let forced: ForcedRefUpdate[] = []
    const ok = await useRepoStore.getState().run(
      path,
      t('act.fetchedAll'),
      async () => {
        forced = await gitApi.fetchAll(path)
      },
      undefined,
      'fetch'
    )
    if (ok) {
      const after = useRepoStore.getState().repos[path]?.commits ?? []
      const newCommits = before.size ? after.filter((c) => !before.has(c.hash)).map((c) => c.hash) : []
      // Keep earlier rewrites around: a branch you haven't looked at yet should
      // still be flagged after an unrelated fetch.
      const seen = { ...(useRepoStore.getState().repos[path]?.forcedUpdates ?? {}) }
      for (const f of forced) seen[f.ref] = f
      useRepoStore.getState().patch(path, { lastFetchAt: Date.now(), newCommits, forcedUpdates: seen })
      if (forced.length) {
        // One rewritten branch: the toast opens the comparison at the commit it
        // used to point at, as the ⟳ on its Remotes row does.
        const [only] = forced
        toast(
          'info',
          forced.length === 1
            ? interp(t('sync.forcedOne'), { ref: only.ref })
            : interp(t('sync.forcedMany'), { n: forced.length }),
          forced.length === 1
            ? {
                action: {
                  label: t('rangeDiff.toastAction'),
                  run: () =>
                    useSettingsStore
                      .getState()
                      .openPageTab({ type: 'range-diff', repoPath: path, branch: only.ref, initialOld: only.oldSha })
                }
              }
            : undefined
        )
      }
    }
    return ok
  },

  // ─── Multi-repo batch (group tabs) ───
  // Run fetch/pull across several repos with a single summary toast instead of
  // one per repo. Returns nothing; refreshes each affected repo afterwards.
  batch: async (paths: string[], op: 'fetch' | 'pull', mode: PullMode = 'default') => {
    if (paths.length === 0) return
    const ui = useUIStore.getState()
    const busyKey: TranslationKey = op === 'fetch' ? 'act.batchFetching' : 'act.batchPulling'
    let done = 0
    let failed = 0
    for (const path of paths) {
      const before = new Set((useRepoStore.getState().repos[path]?.commits ?? []).map((c) => c.hash))
      let synced = false
      ui.setBusy(
        interp(t(busyKey), { repo: path.split('/').pop() ?? path, i: done + failed + 1, n: paths.length }),
        op === 'fetch' ? 'fetch' : 'pull'
      )
      try {
        if (op === 'fetch') await gitApi.fetchAll(path)
        else await gitApi.pull(path, mode)
        synced = true
        done++
      } catch {
        failed++
      }
      // Refresh repos already in the store so their graph/badges update.
      if (useRepoStore.getState().repos[path]) {
        await useRepoStore.getState().refresh(path)
        if (synced) {
          const after = useRepoStore.getState().repos[path]?.commits ?? []
          const newCommits = before.size ? after.filter((c) => !before.has(c.hash)).map((c) => c.hash) : []
          useRepoStore.getState().patch(path, { lastFetchAt: Date.now(), newCommits })
        }
      }
    }
    ui.setBusy(null)
    const label = op === 'fetch' ? t('act.fetchedWord') : t('act.pulledWord')
    if (failed === 0)
      toast(
        'success',
        interp(t('batch.done'), {
          label,
          done,
          repoWord: done === 1 ? t('batch.repository') : t('batch.repositories')
        })
      )
    else
      toast(
        done ? 'info' : 'error',
        interp(t('batch.partial'), { label, done, total: paths.length, failed })
      )
  },

  pull: async (path: string, mode: PullMode) => {
    if (promptNoRemote(path, 'pull')) return false
    const before = new Set((useRepoStore.getState().repos[path]?.commits ?? []).map((c) => c.hash))
    const ok = await useRepoStore.getState().run(path, interp(t('act.pulledMode'), { mode }), () => gitApi.pull(path, mode), {
      label: interp(t('undoLabel.pull'), { mode }),
      undo: () => gitApi.reset(path, 'ORIG_HEAD', 'hard'),
      redo: () => gitApi.pull(path, mode)
    }, 'pull', (msg) => promptUpstreamRepair(msg, path, mode))
    if (ok) {
      const after = useRepoStore.getState().repos[path]?.commits ?? []
      const newCommits = before.size ? after.filter((c) => !before.has(c.hash)).map((c) => c.hash) : []
      useRepoStore.getState().patch(path, { lastFetchAt: Date.now(), newCommits })
    }
    return ok
  },

  /**
   * Link the current branch to `<remote>/<branch>` so plain pull and push work.
   * Reversible — `--unset-upstream` puts it back — so it carries an undo entry
   * like any other config change.
   */
  setUpstream: (path: string, branch: string, remote: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.setUpstream'), { branch, upstream: `${remote}/${branch}` }),
      () => gitApi.setUpstream(path, branch, remote),
      {
        label: interp(t('undoLabel.setUpstream'), { branch }),
        undo: () => gitApi.setUpstream(path, branch, null),
        redo: () => gitApi.setUpstream(path, branch, remote)
      },
      null,
      undefined,
      ['branches', 'status']
    ),

  /**
   * Pull a branch you are not standing on.
   *
   * Fast-forwards the local ref from its upstream without a checkout, so
   * catching a teammate's work up on three branches no longer costs three
   * checkouts. Diverged branches are refused, not silently merged.
   */
  pullBranch: async (path: string, branch: string): Promise<boolean> => {
    const repo = useRepoStore.getState().repos[path]
    const before = repo?.branches.locals.find((b) => b.name === branch)?.sha ?? ''
    return useRepoStore.getState().run(
      path,
      interp(t('act.pulledBranch'), { branch }),
      () => gitApi.pullBranch(path, branch),
      before
        ? {
            label: interp(t('undoLabel.pullBranch'), { branch }),
            undo: () => gitApi.setBranchRef(path, branch, before),
            redo: () => gitApi.pullBranch(path, branch)
          }
        : undefined,
      'pull',
      undefined,
      ['log', 'branches']
    )
  },

  /**
   * Push the current branch to several remotes at once. Runs the same protected
   * branch and secret checks as a normal push — publishing to two remotes is
   * twice the exposure, not half the caution.
   */
  /**
   * Push local `source` to `remoteBranch` on `remote` — the drop menu's "Push
   * feature to origin/main". The same secret and checklist guards as any push;
   * never forced, so the remote refuses it unless it is a fast-forward. Not
   * undoable (no push is): the confirmation is that git checks the history.
   */
  pushRefTo: async (path: string, source: string, remote: string, remoteBranch: string): Promise<boolean> => {
    if (!(await pushGuards(path, source, false, () => void repoActions.pushRefTo(path, source, remote, remoteBranch)))) {
      return false
    }
    return useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.pushedRefTo'), { source, target: `${remote}/${remoteBranch}` }),
        () => gitApi.pushRef(path, source, remote, remoteBranch),
        undefined,
        'push',
        undefined,
        ['branches', 'log']
      )
  },

  /**
   * Push several local branches to one remote in a single `git push`, from the
   * "Push branches" dialog. Never forced, never undoable — the same as a single
   * push. The secret guard runs on every branch's own outgoing commits: a
   * flagged branch is held back (and reported, with its files) while the rest
   * go. The repository's push checklist runs once, as for any push.
   * `opts.toUpstream` names the branches the dialog has already confirmed
   * sending to their differently named upstream; every other one goes to its
   * own name.
   *
   * Resolves null when the checklist opened a confirmation — `retry` runs on
   * approval. Not `run()`: the toast depends on how each branch came out, so it
   * uses the same queue, busy label and narrow refresh by hand.
   */
  pushBranches: async (
    path: string,
    remote: string,
    branches: string[],
    opts: { setUpstream: boolean; atomic: boolean; toUpstream?: string[] },
    retry: () => void
  ): Promise<PushBranchesOutcome | null> => {
    if (!branches.length || !remote) return null
    if (!pushChecklistGuard(path, retry)) return null
    return enqueue(path, async (): Promise<PushBranchesOutcome> => {
      const ui = useUIStore.getState()
      ui.beginInflight()
      ui.setBusy(interp(t('busy.pushingBranches'), { count: branches.length }), 'push')
      muteWatcher(path)
      try {
        const files = await gitApi.outgoingFiles(path, remote, branches)
        const { clean, flagged } = partitionBySecrets(branches, files, isSecretFile)
        if (!clean.length) {
          toast('error', interp(t('pushBranches.allHeld'), { count: flagged.length }))
          return { result: null, held: flagged, error: null }
        }
        const result = await gitApi.pushBranches(path, remote, clean, opts)
        const tally = tallyPushResults(result.results)
        const failed = tally.rejected + tally.notAttempted
        if (!failed && !flagged.length) {
          toast('success', interp(t('pushBranches.done'), { count: tally.ok, remote }))
        } else {
          toast(
            tally.ok ? 'info' : 'error',
            interp(t('pushBranches.partial'), { ok: tally.ok, failed, held: flagged.length, remote })
          )
        }
        return { result, held: flagged, error: null }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        toast('error', message, { repoPath: path })
        return { result: null, held: [], error: message }
      } finally {
        ui.setBusy(null)
        // A push moves remote-tracking refs and, with tracking, branch config:
        // the branch list and the graph's ref badges. Nothing in the tree.
        await useRepoStore.getState().refresh(path, { only: ['branches', 'log'] })
        ui.endInflight()
      }
    })
  },

  pushToRemotes: async (path: string, remotes: string[], opts: { force?: boolean; tags?: boolean } = {}) => {
    const repo = useRepoStore.getState().repos[path]
    const branch = repo?.branches.current
    if (!branch || !remotes.length) return false
    if (!(await pushGuards(path, branch, !!opts.force, () => void repoActions.pushToRemotes(path, remotes, opts)))) {
      return false
    }

    const ui = useUIStore.getState()
    ui.beginInflight()
    ui.setBusy(interp(t('busy.pushingRemotes'), { n: String(remotes.length) }), 'push')
    muteWatcher(path)
    try {
      const results = await gitApi.pushToRemotes(path, branch, remotes, opts)
      const failed = results.filter((r) => !r.ok)
      const ok = results.filter((r) => r.ok).map((r) => r.remote)
      if (ok.length) toast('success', interp(t('act.pushedRemotes'), { branch, remotes: ok.join(', ') }))
      // Each failure names its own remote: "it did not work" is useless when
      // half of them did.
      for (const failure of failed) {
        const shown = interp(t('act.pushRemoteFailed'), { remote: failure.remote, error: failure.error })
        const retry = (): void => void repoActions.pushToRemotes(path, [failure.remote], opts)
        if (!promptRemoteUrlCredentialRepair(failure.error, path, retry, { remote: failure.remote, shown })) {
          toast('error', shown)
        }
      }
      return failed.length === 0
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
      return false
    } finally {
      ui.endInflight()
      ui.setBusy(null)
      void useRepoStore.getState().refresh(path, { only: ['branches', 'log'] })
    }
  },

  // ─── Subtrees ───
  // Each of these is a merge or a push under the hood, so they run through the
  // queue like any other mutation. None of them is reversible with a single
  // command, so none carries an undo entry.
  subtreeAdd: (path: string, prefix: string, url: string, ref: string, squash: boolean) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.subtreeAdded'), { prefix }), () => gitApi.subtreeAdd(path, prefix, url, ref, squash)),

  subtreePull: (path: string, prefix: string, url: string, ref: string, squash: boolean) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.subtreePulled'), { prefix }), () => gitApi.subtreePull(path, prefix, url, ref, squash)),

  subtreePush: (path: string, prefix: string, url: string, ref: string) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.subtreePushed'), { prefix, ref }), () => gitApi.subtreePush(path, prefix, url, ref), undefined, 'push'),

  subtreeSplit: (path: string, prefix: string, branch: string) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.subtreeSplit'), { branch }), () => gitApi.subtreeSplit(path, prefix, branch).then(() => undefined)),

  // ─── Object replacement ───
  // Grafting changes what every walk sees without rewriting a byte, so the undo
  // is simply dropping the ref again — the original was never touched.
  replaceGraft: (path: string, commit: string, parents: string[]) =>
    useRepoStore.getState().run(
      path,
      interp(parents.length ? t('act.grafted') : t('act.graftedRoot'), { sha: commit.slice(0, 7) }),
      () => gitApi.replaceGraft(path, commit, parents).then(() => undefined),
      {
        label: interp(t('undoLabel.graft'), { sha: commit.slice(0, 7) }),
        undo: () => gitApi.replaceDelete(path, commit),
        redo: () => gitApi.replaceGraft(path, commit, parents).then(() => undefined)
      },
      null,
      undefined,
      ['log', 'branches']
    ),

  replaceDelete: (path: string, original: string) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.replaceDeleted'), { sha: original.slice(0, 7) }),
        () => gitApi.replaceDelete(path, original),
        undefined,
        null,
        undefined,
        ['log', 'branches']
      ),

  setUseReplaceRefs: (path: string, enabled: boolean) =>
    useRepoStore
      .getState()
      .run(
        path,
        t(enabled ? 'act.replaceEnabled' : 'act.replaceDisabled'),
        () => gitApi.setUseReplaceRefs(path, enabled),
        undefined,
        null,
        undefined,
        ['log', 'branches']
      ),

  // ─── Credentials ───
  // Config only: no secret ever passes through these, and the undo entry is the
  // previous helper value rather than anything stored.
  setCredentialHelper: (path: string, value: string, scope: 'global' | 'repo', previous: string) =>
    useRepoStore.getState().run(
      path,
      value.trim() ? interp(t('act.credentialHelperSet'), { value: value.trim() }) : t('act.credentialHelperCleared'),
      () => gitApi.setCredentialHelper(path, value, scope),
      {
        label: t('undoLabel.credentialHelper'),
        undo: () => gitApi.setCredentialHelper(path, previous, scope),
        redo: () => gitApi.setCredentialHelper(path, value, scope)
      },
      null,
      undefined,
      []
    ),

  forgetCredential: (path: string, host: string) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.credentialForgotten'), { host }),
        () => gitApi.forgetCredential(path, host),
        undefined,
        null,
        undefined,
        []
      ),

  // ─── Attributes ───
  // The whole file is rewritten, so the undo entry is simply the text that was
  // there before — no git command involved, and nothing else in the file at risk.
  attributeWrite: (path: string, file: string, content: string, previous: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.attributesSaved'), { file }),
      () => gitApi.attributeWrite(path, file, content),
      {
        label: interp(t('undoLabel.attributes'), { file }),
        undo: () => gitApi.attributeWrite(path, file, previous),
        redo: () => gitApi.attributeWrite(path, file, content)
      },
      null,
      undefined,
      ['status', 'treeStatus']
    ),

  // `previous` is the value being replaced, when it may be written back: an
  // undo restores it. Left out where the old value must not return (a path
  // into an AppImage mount, which main refuses to write anyway).
  setDiffDriver: (path: string, name: string, textconv: string, global: boolean, previous?: string) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(textconv.trim() ? t('act.diffDriverSet') : t('act.diffDriverCleared'), { name }),
        () => gitApi.setDiffDriver(path, name, textconv, global),
        previous === undefined || previous === textconv
          ? undefined
          : {
              label: interp(t('undoLabel.diffDriver'), { name }),
              undo: () => gitApi.setDiffDriver(path, name, previous, global),
              redo: () => gitApi.setDiffDriver(path, name, textconv, global)
            },
        null,
        undefined,
        []
      ),

  // A wrong clean/smudge filter corrupts checkouts quietly, so the modal gates
  // this behind a dry run. The undo restores whatever the config held before.
  setFilterDriver: (path: string, name: string, driver: { clean: string; smudge: string; required: boolean }) => {
    const clearing = !driver.clean.trim() && !driver.smudge.trim()
    return useRepoStore.getState().run(
      path,
      interp(clearing ? t('act.filterCleared') : t('act.filterSet'), { name }),
      async () => {
        const previous = await gitApi.setFilterDriver(path, name, driver)
        pushUndo(path, {
          label: interp(t('undoLabel.filter'), { name }),
          undo: () => gitApi.setFilterDriver(path, name, previous).then(() => undefined),
          redo: () => gitApi.setFilterDriver(path, name, driver).then(() => undefined)
        })
      },
      undefined,
      null,
      undefined,
      []
    )
  },

  // ─── Maintenance ───
  // Repacking rewrites the object database, so it takes the write lock like any
  // mutation — but nothing the UI shows changes, hence the empty refresh list.
  // No undo: gc is not an operation with an opposite.
  maintenance: (path: string, task: MaintenanceTask) =>
    useRepoStore
      .getState()
      .run(
        path,
        t(
          task === 'gc'
            ? 'act.maintGc'
            : task === 'aggressive'
              ? 'act.maintAggressive'
              : task === 'commitGraph'
                ? 'act.maintCommitGraph'
                : 'act.maintPrune'
        ),
        () => gitApi.maintenanceRun(path, task).then(() => undefined),
        undefined,
        null,
        undefined,
        []
      ),

  maintenanceSchedule: (path: string, on: boolean) =>
    useRepoStore
      .getState()
      .run(
        path,
        t(on ? 'act.maintScheduled' : 'act.maintUnscheduled'),
        () => gitApi.maintenanceSchedule(path, on).then(() => undefined),
        undefined,
        null,
        undefined,
        []
      ),

  // ─── Bundles ───
  // Importing is the only half that touches refs. It lands under
  // refs/remotes/bundle/, so there is nothing to undo — nothing local moved.
  bundleFetch: (path: string, file: string, refs: string[]) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.bundleImported'), { n: String(refs.length) }),
        () => gitApi.bundleFetch(path, file, refs).then(() => undefined),
        undefined,
        'fetch',
        undefined,
        ['branches', 'log']
      ),

  // ─── Untracked files ───
  // No undo entry: content that was never committed cannot be brought back by a
  // git command. The trash option is the only recovery, and it is the caller's
  // choice, so the label says which of the two happened.
  clean: (path: string, paths: string[], trash: boolean) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(trash ? t('act.cleanedToTrash') : t('act.cleaned'), { n: String(paths.length) }),
        () => gitApi.clean(path, paths, trash).then(() => undefined),
        undefined,
        null,
        undefined,
        ['status', 'treeStatus']
      ),

  // ─── Notes ───
  setNote: (path: string, sha: string, text: string, previous: string) =>
    useRepoStore.getState().run(
      path,
      text.trim() ? interp(t('act.noteSaved'), { sha: sha.slice(0, 7) }) : interp(t('act.noteRemoved'), { sha: sha.slice(0, 7) }),
      () => gitApi.setNote(path, sha, text),
      {
        label: interp(t('undoLabel.note'), { sha: sha.slice(0, 7) }),
        undo: () => gitApi.setNote(path, sha, previous),
        redo: () => gitApi.setNote(path, sha, text)
      },
      null,
      undefined,
      // A note changes nothing about the commits themselves, so only the noted
      // set needs re-reading — but that rides along with the log slice.
      ['log']
    ),

  fetchNotes: (path: string, remote = 'origin') =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.notesFetched'), { remote }), () => gitApi.fetchNotes(path, remote), undefined, 'fetch', undefined, ['log']),

  pushNotes: (path: string, remote = 'origin') =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.notesPushed'), { remote }), () => gitApi.pushNotes(path, remote), undefined, 'push'),

  pushAllTags: (path: string, remote = 'origin') =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.pushedTags'), { remote }), () => gitApi.pushAllTags(path, remote), undefined, 'push'),

  /** Push `branch`, or the checked-out one when it is omitted. */
  push: async (path: string, force = false, protectedConfirmed = false, branch?: string): Promise<boolean> => {
    if (promptNoRemote(path, 'push')) return false
    const repo = useRepoStore.getState().repos[path]
    const current = repo?.branches.current
    const target = branch ?? current
    if (!target) return false
    const cleared = await pushGuards(
      path,
      target,
      force,
      () => void repoActions.push(path, force, true, branch),
      protectedConfirmed
    )
    if (!cleared) return false
    return runPush(path, target, force, target === current)
  },

  /**
   * The push guards, without the push. Repository chat runs them before it
   * enqueues a plan: the plan holds the repository lock while it runs, and a
   * confirm dialog cannot be answered from inside it. Returns false when a
   * dialog was raised — `retry` re-enters once the user answers.
   */
  pushPreflight: (path: string, branch: string, retry: () => void): Promise<boolean> =>
    pushGuards(path, branch, false, retry),

  /**
   * Re-author the branch's unpushed commits as the repository's profile, then
   * push again — the way out of a host refusing the commits' e-mail. Asks
   * first: the commits get new hashes. Undo puts the branch back.
   */
  fixUnpushedAuthors: (path: string, branch: string): void => {
    const who = getRepoCommitIdentity(path)
    // What the dialog's fields hold; read back when it is confirmed. The
    // repository is the first choice: a host that wants another e-mail is
    // usually one repository's business, not the whole profile's.
    const draft: ReauthorDraft = { name: who?.name ?? '', email: who?.email ?? '', target: 'repo' }
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t('authorFix.title'),
      message: t('authorFix.message'),
      icon: createElement(UserPen, { size: 18 }),
      wide: true,
      body: createElement(ReauthorPreview, { repoPath: path, branch, who, draft, profileName: getRepoProfileName(path) }),
      confirmLabel: t('authorFix.confirm'),
      onConfirm: () => {
        const name = draft.name.trim()
        const email = draft.email.trim()
        if (!name || !email) {
          toast('error', t('authorFix.incomplete'), { repoPath: path })
          return
        }
        saveCommitIdentity(path, draft.target, { name, email })
        let previousHead = ''
        void useRepoStore
          .getState()
          .run(
            path,
            t('act.authorsFixed'),
            async () => {
              await gitApi.setUser(path, name, email)
              previousHead = (await gitApi.resetUnpushedAuthors(path)).previousHead
            },
            {
              label: t('undoLabel.authorsFixed'),
              undo: () => gitApi.reset(path, previousHead, 'keep'),
              redo: () => gitApi.resetUnpushedAuthors(path).then(() => undefined)
            },
            null,
            undefined,
            ['log', 'status', 'branches']
          )
          .then((ok) => {
            if (ok) void runPush(path, branch, false)
          })
      }
    })
  },

  stash: (path: string, message?: string) =>
    useRepoStore.getState().run(path, t('act.stashed'), () => gitApi.stash(path, message), {
      label: t('undoLabel.stash'),
      undo: () => gitApi.stashPop(path, 0),
      redo: () => gitApi.stash(path, message)
    }, null, undefined, ['status', 'stashes']),

  stashPush: (path: string, message: string | undefined, paths: string[], keepIndex: boolean) =>
    useRepoStore.getState().run(
      path,
      interp(t(paths.length === 1 ? 'act.stashedFilesOne' : 'act.stashedFilesMany'), { n: paths.length }),
      () => gitApi.stashPush(path, message, paths, keepIndex),
      {
        label: t('undoLabel.stash'),
        undo: () => gitApi.stashPop(path, 0),
        redo: () => gitApi.stashPush(path, message, paths, keepIndex)
      },
      null,
      undefined,
      ['status', 'stashes']
    ),

  stashPop: (path: string, index = 0) =>
    useRepoStore.getState().run(
      path,
      t('act.poppedStash'),
      () => gitApi.stashPop(path, index),
      {
        label: t('undoLabel.stashPop'),
        undo: () => gitApi.stash(path),
        redo: () => gitApi.stashPop(path, 0)
      },
      null,
      (msg) => promptStashOverwrite(msg, path, index, true),
      ['status', 'stashes']
    ),

  stashToBranch: (path: string, branch: string, index = 0) =>
    useRepoStore.getState().run(path, interp(t('act.branchFromStash'), { branch }), () => gitApi.stashToBranch(path, branch, index), undefined, null, undefined, ['log', 'status', 'stashes', 'branches', 'treeStatus']),

  stashApply: (path: string, index = 0) =>
    useRepoStore
      .getState()
      .run(path, t('act.appliedStash'), () => gitApi.stashApply(path, index), undefined, null, (msg) =>
        promptStashOverwrite(msg, path, index, false)
      , ['status', 'stashes']),

  stashApplyOverwrite: (path: string, index = 0, pop = false) =>
    useRepoStore
      .getState()
      .run(
        path,
        pop ? t('act.poppedStashOverwrite') : t('act.appliedStashOverwrite'),
        () => gitApi.stashApplyOverwrite(path, index, pop),
        undefined,
        null,
        undefined,
        ['status', 'stashes']
      ),

  stashApplyFiles: (path: string, sha: string, tracked: string[], untracked: string[]) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.restoredFromStash'), { n: tracked.length + untracked.length }), () =>
        gitApi.stashApplyFiles(path, sha, tracked, untracked)
      , undefined, null, undefined, ['status', 'stashes']),

  restoreFromCommit: (path: string, hash: string, paths: string[]) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.restoredFromCommit'), { n: paths.length }), () =>
        gitApi.restoreFromCommit(path, hash, paths)
      , undefined, null, undefined, ['status', 'treeStatus']),

  /**
   * The Time Machine's "Restore file to working tree": `git checkout <sha> --
   * <file>`. Undo exists only when the file was clean — then HEAD's copy is
   * exactly what was there before. Over local changes there is nothing git
   * could put back (the guard snapshot main takes is the way back then).
   */
  checkoutFileAt: (path: string, sha: string, file: string, wasClean: boolean) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.restoredFileAt'), { file, sha: sha.slice(0, 7) }),
      () => gitApi.checkoutPathAt(path, sha, file),
      wasClean
        ? {
            label: interp(t('undoLabel.restoredFileAt'), { file }),
            undo: () => gitApi.restorePathFromHead(path, file),
            redo: () => gitApi.checkoutPathAt(path, sha, file)
          }
        : undefined,
      null,
      undefined,
      ['status', 'treeStatus']
    ),

  /** The Time Machine's "Hard reset HEAD here". `prevHead` is the full sha HEAD
   *  points at now, read by the page — a detached HEAD has no branch to ask. */
  hardResetTo: (path: string, sha: string, prevHead: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.reset'), { mode: 'hard', sha: sha.slice(0, 7) }),
      () => gitApi.reset(path, sha, 'hard'),
      prevHead
        ? {
            label: interp(t('undoLabel.resetToCommit'), { sha: sha.slice(0, 7) }),
            undo: () => gitApi.reset(path, prevHead, 'hard'),
            redo: () => gitApi.reset(path, sha, 'hard')
          }
        : undefined,
      null,
      undefined,
      ['log', 'status', 'branches', 'treeStatus']
    ),

  /** Restore a WIP snapshot (whole tree, or just `files`). A guard snapshot of
   *  the current state is taken first so the restore itself can be undone; when
   *  the tree was clean there is nothing to guard, and undo falls back to
   *  restoring the touched paths from HEAD. */
  restoreSnapshot: (path: string, sha: string, files?: string[]) => {
    let before: SnapshotInfo | null = null
    return useRepoStore.getState().run(
      path,
      t('act.snapshotRestored'),
      async () => {
        before = await gitApi.createSnapshot(path, 'guard').catch(() => null)
        await gitApi.restoreSnapshot(path, sha, files)
      },
      {
        label: t('undoLabel.snapshotRestore'),
        undo: async () => {
          if (before) await gitApi.restoreSnapshot(path, before.sha, files)
          else await gitApi.restoreFromCommit(path, 'HEAD', files ?? ['.'])
        },
        redo: () => gitApi.restoreSnapshot(path, sha, files)
      },
      null,
      undefined,
      ['status', 'treeStatus']
    )
  },

  /** Rewrite a historical commit (files and/or message) and replay everything
   *  above it. Undo moves the branch back with `reset --keep`, so uncommitted
   *  work rides along both ways. */
  /** Commit uncommitted work as a series (Compose with AI); undo returns to the start, work uncommitted again. */
  composeCommits: (path: string, groups: { message: string; patch: string; newFiles: string[] }[]) => {
    let oldHead = ''
    return useRepoStore.getState().run(
      path,
      interp(t('act.composed'), { n: groups.length }),
      async () => {
        await applyCommitIdentity(path)
        oldHead = (await gitApi.composeCommitsApply(path, groups)).oldHead
      },
      {
        label: interp(t('undoLabel.composed'), { n: groups.length }),
        undo: () => gitApi.reset(path, oldHead, 'mixed'),
        // The work is uncommitted again after undo, so the same groups apply again.
        redo: async () => {
          oldHead = (await gitApi.composeCommitsApply(path, groups)).oldHead
        }
      },
      null,
      undefined,
      ['log', 'status', 'branches', 'treeStatus']
    )
  },

  /** Move files into LFS across the branch's history; undo puts the branch back where it was. */
  lfsMigrate: (path: string, patterns: string[]) => {
    let oldHead = ''
    let newTip = ''
    return useRepoStore.getState().run(
      path,
      interp(t('act.lfsMigrated'), { patterns: patterns.join(', ') }),
      async () => {
        const res = await gitApi.lfsMigrateImport(path, patterns)
        oldHead = res.oldHead
        newTip = res.newTip
      },
      {
        label: interp(t('undoLabel.lfsMigrate'), { patterns: patterns.join(', ') }),
        undo: () => gitApi.reset(path, oldHead, 'keep'),
        redo: () => gitApi.reset(path, newTip, 'keep')
      },
      null,
      undefined,
      ['log', 'status', 'branches', 'treeStatus']
    )
  },

  /** Split a commit (main's splitCommit); undo puts the branch back where it was. */
  splitCommit: (path: string, sha: string, patch: string, firstMessage: string) => {
    let oldHead = ''
    let newTip = ''
    let edited = ''
    return useRepoStore.getState().run(
      path,
      interp(t('act.commitSplit'), { sha: sha.slice(0, 7) }),
      async () => {
        await applyCommitIdentity(path)
        const res = await gitApi.splitCommit(path, sha, patch, firstMessage)
        oldHead = res.oldHead
        newTip = res.newTip
        edited = res.edited
        moveCommitSelection(path, sha, edited)
      },
      {
        label: interp(t('undoLabel.commitSplit'), { sha: sha.slice(0, 7) }),
        undo: async () => {
          await gitApi.reset(path, oldHead, 'keep')
          moveCommitSelection(path, edited, sha)
        },
        redo: async () => {
          await gitApi.reset(path, newTip, 'keep')
          moveCommitSelection(path, sha, edited)
        }
      },
      null,
      undefined,
      ['log', 'status', 'branches', 'treeStatus']
    )
  },

  commitEditApply: (path: string, sha: string, edits: Record<string, string>, message: string) => {
    let oldHead = ''
    let newTip = ''
    let edited = ''
    return useRepoStore.getState().run(
      path,
      t('act.commitEdited'),
      async () => {
        const res = await gitApi.commitEditApply(path, sha, edits, message)
        oldHead = res.oldHead
        newTip = res.newTip
        edited = res.edited
        moveCommitSelection(path, sha, edited)
      },
      {
        label: interp(t('undoLabel.commitEdit'), { sha: sha.slice(0, 7) }),
        undo: async () => {
          await gitApi.reset(path, oldHead, 'keep')
          moveCommitSelection(path, edited, sha)
        },
        redo: async () => {
          await gitApi.reset(path, newTip, 'keep')
          moveCommitSelection(path, sha, edited)
        }
      },
      null,
      undefined,
      ['log', 'status', 'branches', 'treeStatus']
    )
  },

  /**
   * Send a hunk or line patch where `kind` says. Discard asks first, since it
   * throws away work that exists nowhere else; the undo entry (and the WIP
   * snapshot the main process takes) are the second line of defence. `onStart`
   * fires once the patch is really on its way (after the confirm, for discard).
   * Resolves false when git refused the patch.
   */
  applyHunk: (
    path: string,
    patch: string,
    kind: HunkActionKind,
    ignoreWhitespace = false,
    onStart?: () => void
  ): Promise<boolean> => {
    const op = HUNK_ACTIONS[kind]
    // A working-tree action may have needed the three-way merge; when that left
    // conflict markers, say so after the success toast rather than let it pass
    // as a clean change.
    let conflicts = 0
    // Set when the action went through that merge: undo and redo then restore
    // the file's exact bytes, since the patch itself never applied as is.
    let merge: string | undefined
    const send = async (reverse: boolean): Promise<void> => {
      const result = await gitApi.applyHunkPatch(path, patch, op.target, reverse, ignoreWhitespace)
      conflicts = result.conflicts
      merge = result.merge
    }
    const undo = (): Promise<void> =>
      merge ? gitApi.restoreHunkMerge(path, merge, 'before') : send(!op.reverse)
    const redo = (): Promise<void> => (merge ? gitApi.restoreHunkMerge(path, merge, 'after') : send(op.reverse))
    const perform = (): Promise<boolean> => {
      onStart?.()
      return useRepoStore
        .getState()
        .run(
          path,
          t(op.doneKey),
          () => send(op.reverse),
          { label: t(op.undoKey), undo, redo },
          null,
          (msg) => {
            if (!/patch does not apply|patch failed/i.test(msg)) return false
            toast('error', t('hunk.doesNotApply'), { repoPath: path })
            return true
          },
          ['status', 'treeStatus']
        )
        .then((ok) => {
          if (ok && conflicts > 0) toast('info', t('hunk.mergedWithConflicts'), { repoPath: path })
          return ok
        })
    }
    if (kind !== 'discard') return perform()
    return new Promise((resolve) => {
      useUIStore.getState().openModal({
        kind: 'confirm',
        danger: true,
        title: t('hunk.discardConfirmTitle'),
        message: t('hunk.discardConfirmMessage'),
        confirmLabel: t('hunk.discardConfirmOk'),
        onConfirm: () => void perform().then(resolve),
        onCancel: () => resolve(false)
      })
    })
  },

  stashDrop: (path: string, index = 0) =>
    useRepoStore.getState().run(path, t('act.droppedStash'), () => gitApi.stashDrop(path, index), undefined, null, undefined, ['stashes']),

  renameStash: (path: string, index: number, message: string) =>
    useRepoStore.getState().run(path, t('act.renamedStash'), () => gitApi.renameStash(path, index, message), undefined, null, undefined, ['stashes']),

  /** `onCommittedWithoutHooks`: the composer clearing itself when the commit
   *  lands later, through the "Commit without hooks" offer. */
  commit: (
    path: string,
    message: string,
    amend = false,
    skipHooks = false,
    onCommittedWithoutHooks?: () => void
  ): Promise<boolean> => {
    // An amend replaces HEAD: undo goes back to the commit it replaced (its changes
    // left staged), not to that commit's parent, which would undo both.
    let before: string | null = null
    let after: string | null = null
    return useRepoStore.getState().run(
      path,
      amend ? t('act.amendedCommit') : t('act.committed'),
      async () => {
        await applyCommitIdentity(path)
        before = amend ? await gitApi.resolveRev(path, 'HEAD').catch(() => null) : null
        await gitApi.commit(path, message, amend, skipHooks)
        if (before) {
          after = await gitApi.resolveRev(path, 'HEAD').catch(() => null)
          // A details panel on the amended commit follows to the new hash.
          if (after) moveCommitSelection(path, before, after)
        }
      },
      {
        label: t('undoLabel.commit'),
        undo: async () => {
          const plan = getCommitUndoPlan(amend, before)
          await gitApi.reset(path, plan.resetTo, 'soft')
          if (plan.redoAmends && before && after) moveCommitSelection(path, after, before)
        },
        redo: async () => {
          const plan = getCommitUndoPlan(amend, before)
          await gitApi.commit(path, message, plan.redoAmends, skipHooks)
          if (plan.redoAmends && before) {
            after = await gitApi.resolveRev(path, 'HEAD').catch(() => null)
            if (after) moveCommitSelection(path, before, after)
          }
        }
      },
      null,
      (error) => {
        if (!skipHooks) void offerCommitWithoutHooks(path, message, amend, error, onCommittedWithoutHooks)
        const hint = commitHookFailureHint(error)
        if (!hint) return false
        toast('error', t(hint))
        return true
      },
      ['log', 'status', 'branches']
    )
  },

  amendCommitMessage: (path: string, message: string, previousMessage?: string) =>
    useRepoStore
      .getState()
      .run(path, t('act.amendedMessage'), () => gitApi.amendCommitMessage(path, message), previousMessage
        ? {
            label: t('undoLabel.amendMessage'),
            undo: () => gitApi.amendCommitMessage(path, previousMessage),
            redo: () => gitApi.amendCommitMessage(path, message)
          }
        : undefined),

  /**
   * Pick one commit. A merge commit is refused by git until it is told which
   * parent the change is against: the user is asked, and on yes it is picked
   * against the first parent (`mainline` 1) — what the merge brought into the
   * branch it landed on.
   */
  cherryPick: (path: string, hash: string, noCommit = false, mainline?: number): Promise<boolean> => {
    const sha = hash.slice(0, 7)
    const onError = (message: string): boolean => {
      if (mainline || !isMergeWithoutMainline(message)) return false
      confirmMergeMainline(path, sha, 'pick', () => void repoActions.cherryPick(path, hash, noCommit, 1))
      return true
    }
    const predict = async (): Promise<{ sha: string; subject: string; files: string[] } | null> =>
      (await gitApi.predictApplyConflicts(path, [hash], 'pick')).conflict
    const apply = (): Promise<boolean> => noCommit
      ? useRepoStore
          .getState()
          .run(path, interp(t('act.appliedNoCommit'), { sha }), () => gitApi.cherryPick(path, hash, true, mainline), undefined, null, onError)
      : useRepoStore.getState().run(
          path,
          interp(t('act.cherryPicked'), { sha }),
          () => applyCommitIdentity(path).then(() => gitApi.cherryPick(path, hash, false, mainline)),
          {
            label: t('undoLabel.cherryPick'),
            undo: () => gitApi.reset(path, 'HEAD~1', 'hard'),
            redo: () => gitApi.cherryPick(path, hash, false, mainline)
          },
          null,
          onError
        )
    // A retry with a mainline already passed the check (merges are not predicted).
    return mainline ? apply() : confirmIfConflictPredicted(predict, 'pick', apply)
  },

  // A commit dropped on another branch's badge: check that branch out, then
  // pick the commit onto it. Undo drops the picked commit, like a plain pick.
  checkoutAndCherryPick: (path: string, branch: string, hash: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.cherryPickedOnto'), { sha: hash.slice(0, 7), branch }),
      async () => {
        await gitApi.checkout(path, branch)
        await applyCommitIdentity(path)
        await gitApi.cherryPick(path, hash)
      },
      {
        label: t('undoLabel.cherryPick'),
        undo: () => gitApi.reset(path, 'HEAD~1', 'hard'),
        redo: () => gitApi.cherryPick(path, hash)
      }
    ),

  // Point a branch that is not checked out at a commit (`git branch -f`); undo
  // puts it back where it was.
  moveBranchTo: (path: string, branch: string, hash: string) => {
    let before = ''
    return useRepoStore.getState().run(
      path,
      interp(t('act.branchMoved'), { branch, sha: hash.slice(0, 7) }),
      async () => {
        before = await gitApi.moveBranchTo(path, branch, hash)
      },
      {
        label: interp(t('undoLabel.moveBranch'), { branch }),
        undo: () => gitApi.setBranchRef(path, branch, before),
        redo: async () => {
          before = await gitApi.moveBranchTo(path, branch, hash)
        }
      }
    )
  },

  // Squash a contiguous run of the newest commits into one.
  squashCommits: (path: string, oldestSha: string, message: string, count: number) =>
    useRepoStore.getState().run(path, interp(t('act.squashed'), { count }), async () => {
      // A squash commits anew (new author date), so the log refresh cannot
      // match it: a details panel on any squashed commit follows to the result.
      const repo = useRepoStore.getState().repos[path]
      const head = await gitApi.resolveRev(path, 'HEAD').catch(() => null)
      const squashed = head && repo ? getFirstParentRun(repo.commits, head, oldestSha) : []
      await gitApi.squashCommits(path, oldestSha, message)
      const sel = useRepoStore.getState().repos[path]?.selected
      if (sel?.type !== 'commit' || !squashed.includes(sel.hash)) return
      const result = await gitApi.resolveRev(path, 'HEAD').catch(() => null)
      if (result) moveCommitSelection(path, sel.hash, result)
    }, {
      label: t('undoLabel.squash'),
      undo: () => gitApi.reset(path, 'ORIG_HEAD', 'hard'),
      redo: () => gitApi.squashCommits(path, oldestSha, message)
    }),

  // Cherry-pick several commits (passed newest-first; applied oldest-first).
  // Merge commits in the selection are left out (main says which): the undo
  // goes back to the HEAD before, not by the number selected.
  cherryPickMany: (path: string, hashes: string[]) => {
    const ordered = [...hashes].reverse()
    let result = { previousHead: '', applied: 0, skippedMerges: [] as string[] }
    const apply = (): Promise<boolean> => useRepoStore.getState().run(
      path,
      {
        busy: interp(t('act.cherryPickedMany'), { count: hashes.length }),
        done: () =>
          result.skippedMerges.length
            ? interp(t('act.cherryPickedManySkipped'), { count: result.applied, merges: result.skippedMerges.length })
            : interp(t('act.cherryPickedMany'), { count: result.applied })
      },
      async () => {
        await applyCommitIdentity(path)
        result = await gitApi.cherryPickMany(path, ordered)
        if (result.applied === 0) throw new Error(t('cherryPick.onlyMerges'))
      },
      {
        label: t('undoLabel.cherryPick'),
        undo: () => gitApi.reset(path, result.previousHead, 'hard'),
        redo: async () => {
          result = await gitApi.cherryPickMany(path, ordered)
        }
      }
    )
    return confirmIfConflictPredicted(
      async () => (await gitApi.predictApplyConflicts(path, ordered, 'pick')).conflict,
      'pick',
      apply
    )
  },

  /**
   * Finish or abandon the operation the banner is showing.
   *
   * The banner is drawn from state read at the last refresh, and the repository
   * can move underneath it — the merge committed from the composer, or finished
   * in a terminal. Git then answers "there is no merge in progress", which is
   * true but reads as a failure. Both actions therefore re-check first, and
   * treat "already over" as the banner being stale rather than as an error.
   */
  conflictContinue: async (path: string, kind: ConflictOpKind, message?: string) => {
    if (!(await stillInProgress(path))) return false
    return useRepoStore
      .getState()
      .run(path, interp(t('act.continued'), { kind }), () => gitApi.conflictOpContinue(path, kind, message), undefined, null, isNoOpConflictError(path))
  },

  conflictAbort: async (path: string, kind: ConflictOpKind) => {
    if (!(await stillInProgress(path))) return false
    return useRepoStore
      .getState()
      .run(path, interp(t('act.aborted'), { kind }), () => gitApi.conflictOpAbort(path, kind), undefined, null, isNoOpConflictError(path))
  },

  conflictTakeSide: (path: string, file: string, side: ConflictSide) => {
    const verb =
      side === 'delete'
        ? t('act.conflictDeleted')
        : side === 'ours'
          ? t('act.conflictKeptOurs')
          : t('act.conflictKeptTheirs')
    return runConflictResolution(path, `${verb} ${file}`, [file], () => gitApi.conflictTakeSide(path, file, side))
  },

  /** Save a hand-made resolution of `file` and stage it. Undo brings the markers back. */
  conflictSaveResolution: (path: string, file: string, content: string) =>
    runConflictResolution(path, interp(t('conflict.resolvedFile'), { file }), [file], () =>
      gitApi.resolveConflict(path, file, content)
    ),

  /**
   * Settle paths with nothing to merge line by line — deleted on one side,
   * renamed on both: stage `keep`, remove `drop`. Undo restores the conflict.
   */
  conflictResolvePaths: (path: string, label: string, keep: string[], drop: string[]) =>
    runConflictResolution(path, label, [...keep, ...drop], () => gitApi.conflictResolvePaths(path, keep, drop)),

  /**
   * Stage every file whose conflicts were settled in another editor. Asked of
   * git again first: the list on screen is as old as the last refresh, and a
   * file whose markers came back must not be staged with them.
   */
  conflictStageSettled: async (path: string): Promise<boolean> => {
    const overview = await gitApi.conflictOverview(path).catch(() => null)
    const files = getSettledPaths(overview?.files ?? [])
    if (files.length === 0) {
      toast('info', t('conflict.noneSettled'))
      await useRepoStore.getState().refresh(path)
      return false
    }
    return repoActions.conflictMarkResolved(path, files)
  },

  /** Stage conflicted files exactly as they are on disk. Undo restores the conflicts. */
  conflictMarkResolved: (path: string, files: string[]): Promise<boolean> =>
    runConflictResolution(
      path,
      files.length === 1
        ? interp(t('conflict.markedResolved'), { file: files[0] })
        : interp(t('conflict.settledStaged'), { n: files.length }),
      files,
      () => gitApi.conflictResolvePaths(path, files, [])
    ),

  revertCommit: (path: string, hash: string, mainline?: number): Promise<boolean> => {
    const apply = (): Promise<boolean> => useRepoStore.getState().run(
      path,
      interp(t('act.reverted'), { sha: hash.slice(0, 7) }),
      () => applyCommitIdentity(path).then(() => gitApi.revertCommit(path, hash, mainline)),
      {
        label: t('undoLabel.revert'),
        undo: () => gitApi.reset(path, 'HEAD~1', 'hard'),
        redo: () => gitApi.revertCommit(path, hash, mainline)
      },
      null,
      (message) => {
        if (mainline || !isMergeWithoutMainline(message)) return false
        confirmMergeMainline(path, hash.slice(0, 7), 'revert', () => void repoActions.revertCommit(path, hash, 1))
        return true
      }
    )
    if (mainline) return apply()
    return confirmIfConflictPredicted(
      async () => (await gitApi.predictApplyConflicts(path, [hash], 'revert')).conflict,
      'revert',
      apply
    )
  },

  undoCommit: (path: string) => {
    const current = useRepoStore.getState().repos[path]?.branches.locals.find((b) => b.isCurrent)
    const sha = (current?.sha ?? 'HEAD').slice(0, 7)
    let previousSha = current?.sha ?? ''
    return useRepoStore.getState().run(
      path,
      interp(t('act.undidCommit'), { sha }),
      async () => {
        const result = await gitApi.undoCommit(path)
        previousSha = result.previousSha
        const { summary, description } = splitCommitMessage(result.message)
        useUIStore.getState().requestComposerIntent({ path, summary, description, amend: false })
      },
      {
        label: t('undoLabel.undoCommit'),
        undo: () => gitApi.restoreUndoneCommit(path, previousSha),
        redo: async () => {
          await gitApi.undoCommit(path)
        }
      },
      null,
      undefined,
      ['log', 'status', 'branches']
    )
  },

  reset: (path: string, ref: string, mode: 'soft' | 'mixed' | 'hard') => {
    const prev = useRepoStore.getState().repos[path]?.branches.locals.find((b) => b.isCurrent)?.sha
    return useRepoStore.getState().run(
      path,
      interp(t('act.reset'), { mode, sha: ref.slice(0, 7) }),
      () => gitApi.reset(path, ref, mode),
      prev
        ? {
            label: interp(t('undoLabel.resetToCommit'), { sha: ref.slice(0, 7) }),
            undo: () => gitApi.reset(path, prev, mode === 'hard' ? 'hard' : mode),
            redo: () => gitApi.reset(path, ref, mode)
          }
        : undefined,
      null,
      undefined,
      ['log', 'status', 'branches']
    )
  },

  applyPatch: (path: string, content: string, am: boolean) =>
    useRepoStore
      .getState()
      .run(path, am ? t('act.appliedPatchAm') : t('act.appliedPatch'), () => gitApi.applyPatch(path, content, am)),

  createTag: (path: string, name: string, hash?: string, opts?: { message?: string; sign?: boolean }) =>
    useRepoStore.getState().run(path, interp(t('act.createdTag'), { name }), () => gitApi.createTag(path, name, hash, opts), {
      label: interp(t('undoLabel.tag'), { name }),
      undo: () => gitApi.deleteTag(path, name),
      redo: () => gitApi.createTag(path, name, hash, opts)
    }),

  deleteTag: (path: string, name: string) =>
    useRepoStore.getState().run(path, interp(t('act.deletedTag'), { name }), () => gitApi.deleteTag(path, name)),

  pushTag: (path: string, name: string, remote = 'origin') =>
    useRepoStore.getState().run(path, interp(t('act.pushedTag'), { name, remote }), () => gitApi.pushTag(path, name, remote)),

  deleteRemoteTag: (path: string, name: string, remote = 'origin') =>
    useRepoStore.getState().run(path, interp(t('act.deletedRemoteTag'), { name, remote }), () => gitApi.deleteRemoteTag(path, name, remote)),

  refreshRemoteTags: (path: string) => useRepoStore.getState().refreshRemoteTags(path),
  refreshCiStatuses: (path: string) => useRepoStore.getState().refreshCiStatuses(path),

  stage: (path: string, files: string[]) =>
    useRepoStore.getState().run(path, interp(t('act.staged'), { n: files.length }), () => gitApi.stage(path, files), undefined, null, undefined, ['status', 'treeStatus']),
  stageAll: (path: string) => useRepoStore.getState().run(path, t('act.stagedAll'), () => gitApi.stageAll(path), undefined, null, undefined, ['status', 'treeStatus']),
  unstage: (path: string, files: string[]) =>
    useRepoStore.getState().run(path, interp(t('act.unstaged'), { n: files.length }), () => gitApi.unstage(path, files), undefined, null, undefined, ['status', 'treeStatus']),
  unstageAll: (path: string) => useRepoStore.getState().run(path, t('act.unstagedAll'), () => gitApi.unstageAll(path), undefined, null, undefined, ['status', 'treeStatus']),
  /**
   * Discard files (one, a folder's worth, or with `all` every change, staged
   * and unstaged) after a confirm. What is staged and what is on disk is saved
   * first, so Undo puts the discarded paths back exactly, staged parts and new
   * files included. The confirm says whether Undo can: it cannot while a merge
   * still has conflicts, because the index cannot be saved then.
   */
  discardChanges: async (
    path: string,
    files: { path: string; untracked?: boolean }[],
    opts: { all: true } | { all?: false; label: string }
  ): Promise<void> => {
    // A file both staged and changed again is listed twice; discard it once.
    const unique = [...new Map(files.map((f) => [f.path, f])).values()]
    const paths = unique.map((f) => f.path)
    if (paths.length === 0) return
    const initial = await gitApi.captureWork(path, paths).catch(() => null)
    let saved = initial
    const perform = async (): Promise<void> => {
      // The dialog may sit open while files keep changing, and redo runs later
      // still: save again right before discarding so Undo restores what was
      // actually thrown away.
      if (initial) saved = (await gitApi.captureWork(path, paths).catch(() => null)) ?? saved
      // Unstaging first turns staged-new files into files git never had;
      // `discard` removes those from disk as well. (It fails before the first
      // commit, where there is no HEAD to reset to; discard what it can anyway.)
      if (opts.all) await gitApi.unstageAll(path).catch(() => undefined)
      const untracked = unique.filter((f) => f.untracked).map((f) => f.path)
      const tracked = unique.filter((f) => !f.untracked).map((f) => f.path)
      if (tracked.length) await gitApi.discard(path, tracked, false)
      if (untracked.length) await gitApi.discard(path, untracked, true)
    }
    const undoEntry: UndoEntry | undefined = initial
      ? {
          label: opts.all ? t('undoLabel.discardAll') : interp(t('undoLabel.discard'), { what: opts.label }),
          undo: () => gitApi.restoreWork(path, saved ?? initial, paths),
          redo: perform
        }
      : undefined
    const message = opts.all
      ? t(initial ? 'composer.discardAllMsgUndoable' : 'composer.discardAllMsg')
      : interp(t(initial ? 'composer.discardMsgUndoable' : 'composer.discardMsg'), { file: opts.label })
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t(opts.all ? 'composer.discardAllTitle' : 'composer.discardChanges'),
      message,
      danger: true,
      confirmLabel: t(opts.all ? 'composer.discardAllConfirm' : 'composer.discardConfirm'),
      onConfirm: () =>
        void useRepoStore
          .getState()
          .run(path, interp(t('act.discarded'), { n: paths.length }), perform, undoEntry, null, undefined, ['status', 'treeStatus'])
    })
  },

  addToGitignore: (path: string, patterns: string[], label?: string) =>
    useRepoStore.getState().run(path, interp(t('act.addedToGitignore'), { what: label ?? interp(t('act.nEntries'), { n: patterns.length }) }), async () => {
      const added = await gitApi.addToGitignore(path, patterns)
      if (added.length === 0) useUIStore.getState().toast('info', t('act.alreadyIgnored'))
    }),

  addToGitignoreAt: (path: string, dir: string, patterns: string[], label?: string) =>
    useRepoStore.getState().run(path, interp(t('act.addedToGitignore'), { what: label ?? patterns.join(', ') }), async () => {
      const added = await gitApi.addToGitignoreAt(path, dir, patterns)
      if (added.length === 0) useUIStore.getState().toast('info', t('act.alreadyIgnored'))
    }),

  untrack: (path: string, files: string[], deleteFromDisk: boolean, label?: string) =>
    useRepoStore.getState().run(
      path,
      deleteFromDisk
        ? interp(t('act.untrackedAndDeleted'), { what: label ?? interp(t('act.nFiles'), { n: files.length }) })
        : interp(t('act.untracked'), { what: label ?? interp(t('act.nFiles'), { n: files.length }) }),
      () => gitApi.untrack(path, files, deleteFromDisk)
    ),

  ignoreAndUntrack: (path: string, files: string[], patterns: string[], label?: string) =>
    useRepoStore.getState().run(path, interp(t('act.ignored'), { what: label ?? interp(t('act.nFiles'), { n: files.length }) }), async () => {
      await gitApi.untrack(path, files, false)
      await gitApi.addToGitignore(path, patterns)
    }),

  // Like ignoreAndUntrack, but writes to the .gitignore in `dir` (matches the
  // Ignore modal's chosen location) and optionally deletes the file from disk.
  ignoreAndUntrackAt: (
    path: string,
    dir: string,
    patterns: string[],
    files: string[],
    deleteFromDisk: boolean,
    label?: string
  ) =>
    useRepoStore.getState().run(
      path,
      interp(t(deleteFromDisk ? 'act.ignoredAndDeleted' : 'act.ignoredAndUntracked'), {
        what: label ?? interp(t(files.length === 1 ? 'act.filesOne' : 'act.filesMany'), { n: files.length })
      }),
      async () => {
        await gitApi.addToGitignoreAt(path, dir, patterns)
        await gitApi.untrack(path, files, deleteFromDisk)
      }
    ),

  worktreeAdd: (path: string, dir: string, branch: string, newBranch: boolean, startPoint?: string) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.addedWorktree'), { dir }),
        () => gitApi.worktreeAdd(path, dir, branch, newBranch, startPoint),
        {
          label: interp(t('undoLabel.addWorktree'), { dir }),
          // A non-forced remove: if work was done in it meanwhile, git refuses and
          // the undo fails loudly instead of throwing that work away. `-d`, not
          // `-D`, for the same reason — a branch that gained commits is kept.
          undo: async () => {
            await gitApi.worktreeRemove(path, dir, false)
            if (newBranch) await gitApi.deleteBranch(path, branch, false)
          },
          redo: () => gitApi.worktreeAdd(path, dir, branch, newBranch, startPoint)
        },
        null,
        undefined,
        // A new branch also changes the ref decorations stored in the log.
        // Existing-branch worktrees can keep the cached history unchanged.
        newBranch ? ['worktrees', 'branches', 'log'] : ['worktrees', 'branches']
      ),

  /** `force` discards uncommitted changes, so it records no undo: the
   *  recreated worktree would come back without them. */
  worktreeRemove: (path: string, w: WorktreeInfo, force = false) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.removedWorktree'), { dir: w.path }),
        () => gitApi.worktreeRemove(path, w.path, force),
        force
          ? undefined
          : {
              label: interp(t('undoLabel.removeWorktree'), { dir: w.path }),
              // Same branch, same folder; a detached worktree comes back at its commit.
              undo: () => gitApi.worktreeAdd(path, w.path, w.branch ?? w.head, false),
              redo: () => gitApi.worktreeRemove(path, w.path, false)
            },
        null,
        undefined,
        // Same narrowing as worktreeAdd: removing a worktree cannot change
        // commits, only the worktree list (branches survive a remove).
        ['worktrees', 'branches']
      ),

  worktreeLock: (path: string, dir: string, reason?: string) =>
    useRepoStore.getState().run(
      path,
      t('worktree.locked'),
      () => gitApi.worktreeLock(path, dir, reason),
      {
        label: interp(t('undoLabel.lockWorktree'), { dir }),
        undo: () => gitApi.worktreeUnlock(path, dir),
        redo: () => gitApi.worktreeLock(path, dir, reason)
      },
      null,
      undefined,
      ['worktrees']
    ),

  worktreeUnlock: (path: string, w: WorktreeInfo) =>
    useRepoStore.getState().run(
      path,
      t('worktree.unlocked'),
      () => gitApi.worktreeUnlock(path, w.path),
      {
        label: interp(t('undoLabel.unlockWorktree'), { dir: w.path }),
        // Re-lock with the reason it had, so undo restores the tooltip too.
        undo: () => gitApi.worktreeLock(path, w.path, w.lockReason ?? undefined),
        redo: () => gitApi.worktreeUnlock(path, w.path)
      },
      null,
      undefined,
      ['worktrees']
    ),

  /**
   * The cleanup page's worktree section: remove the chosen worktrees, and the
   * branches that go with them. Undo puts each branch back at its commit and the
   * worktree back in its folder; ignored files are not git's and do not return.
   */
  removeCleanupWorktrees: async (
    path: string,
    requests: WorktreeCleanupRequest[]
  ): Promise<WorktreeCleanupResult[] | null> => {
    if (!requests.length) return null
    let results: WorktreeCleanupResult[] = []
    const removedOnes = (): WorktreeCleanupResult[] => results.filter((r) => r.status === 'removed')
    const entry: UndoEntry = {
      label: '',
      undo: () => gitApi.restoreCleanupWorktrees(path, removedOnes()),
      redo: async () => {
        const again = requests.filter((r) => removedOnes().some((x) => x.path === r.path))
        const res = await gitApi.removeCleanupWorktrees(path, again)
        const kept = res.filter((r) => r.status !== 'removed')
        if (kept.length) {
          throw new Error(
            interp(t('worktreeCleanup.redoKept'), { count: kept.length, worktrees: kept.map((r) => r.path).join(', ') })
          )
        }
      }
    }
    const doneLabel = (): string => {
      const { removed, branches } = tallyWorktreeResults(results)
      return interp(t(removed === 1 ? 'act.worktreeCleanupOne' : 'act.worktreeCleanupMany'), {
        count: removed,
        branches
      })
    }
    const ok = await useRepoStore.getState().run(
      path,
      { busy: interp(t('busy.worktreeCleanup'), { count: requests.length }), done: doneLabel },
      async () => {
        results = await gitApi.removeCleanupWorktrees(path, requests)
        const { removed } = tallyWorktreeResults(results)
        if (!removed) {
          const gitError = results.find((r) => r.status === 'failed')?.error
          throw new Error(gitError ?? t('worktreeCleanup.nothingRemoved'))
        }
        entry.label = interp(t(removed === 1 ? 'undoLabel.worktreeCleanupOne' : 'undoLabel.worktreeCleanupMany'), {
          count: removed
        })
      },
      entry,
      null,
      undefined,
      ['worktrees', 'branches', 'log']
    )
    if (ok) {
      const kept = results.filter((r) => r.status !== 'removed')
      if (kept.length) {
        toast(
          'info',
          interp(t('worktreeCleanup.someKept'), {
            count: kept.length,
            worktrees: kept.slice(0, 10).map((r) => getWorktreeFolderName(r.path)).join(', ')
          })
        )
      }
    }
    return results.length ? results : ok ? [] : null
  },

  /** No undo: the folders were already gone, and the records cannot be rebuilt. */
  worktreePrune: (path: string, count: number) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.prunedWorktrees'), { count: String(count) }),
      async () => {
        await gitApi.worktreePrune(path)
      },
      undefined,
      null,
      undefined,
      ['worktrees']
    ),

  worktreeMove: (path: string, from: string, to: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.movedWorktree'), { dir: to }),
      () => gitApi.worktreeMove(path, from, to),
      {
        label: interp(t('undoLabel.moveWorktree'), { dir: from }),
        undo: () => gitApi.worktreeMove(path, to, from),
        redo: () => gitApi.worktreeMove(path, from, to)
      },
      null,
      undefined,
      ['worktrees']
    ),

  worktreeRepair: (path: string, dir: string) =>
    useRepoStore.getState().run(
      path,
      interp(t('act.repairedWorktree'), { dir }),
      () => gitApi.worktreeRepair(path, dir),
      undefined,
      null,
      undefined,
      ['worktrees', 'branches']
    ),

  submoduleAdd: (path: string, url: string, dir: string, branch?: string) =>
    useRepoStore.getState().run(path, interp(t('act.addedSubmodule'), { dir }), () => gitApi.submoduleAdd(path, url, dir, branch)),

  submoduleUpdate: (path: string, dir?: string) =>
    useRepoStore
      .getState()
      .run(
        path,
        dir ? interp(t('act.updatedSubmodule'), { dir }) : t('act.updatedSubmodules'),
        () => gitApi.submoduleUpdate(path, dir, true)
      ),

  submoduleSync: (path: string, dir?: string) =>
    useRepoStore
      .getState()
      .run(
        path,
        dir ? interp(t('act.syncedSubmodule'), { dir }) : t('act.syncedSubmodules'),
        () => gitApi.submoduleSync(path, dir)
      ),

  submoduleSetUrl: (path: string, name: string, url: string) =>
    useRepoStore.getState().run(path, interp(t('act.updatedUrl'), { name }), () => gitApi.submoduleSetUrl(path, name, url)),

  submoduleRemove: (path: string, dir: string) =>
    useRepoStore.getState().run(path, interp(t('act.removedSubmodule'), { dir }), () => gitApi.submoduleRemove(path, dir)),

  // ─── Bulk operations (multi-select in the sidebar) ───
  deleteBranches: (path: string, names: string[]) =>
    useRepoStore.getState().run(path, interp(t('act.deletedBranches'), { n: names.length }), async () => {
      for (const n of names) await gitApi.deleteBranch(path, n, true)
    }),

  deleteRemoteBranches: (path: string, items: { remote: string; name: string }[]) =>
    useRepoStore.getState().run(path, interp(t('act.deletedRemoteBranches'), { n: items.length }), async () => {
      for (const it of items) await gitApi.deleteRemoteBranch(path, it.remote, it.name)
    }),

  stashDropMany: (path: string, indices: number[]) =>
    useRepoStore.getState().run(path, interp(t('act.droppedStashes'), { n: indices.length }), async () => {
      // Drop highest-index first — each drop renumbers the lower entries.
      for (const i of [...indices].sort((a, b) => b - a)) await gitApi.stashDrop(path, i)
    }),

  deleteTags: (path: string, names: string[]) =>
    useRepoStore.getState().run(path, interp(t('act.deletedTags'), { n: names.length }), async () => {
      for (const n of names) await gitApi.deleteTag(path, n)
    }),

  // ─── Project tree file operations ───
  fsCreate: (path: string, relPath: string, isDir: boolean) =>
    useRepoStore
      .getState()
      .run(path, interp(isDir ? t('act.createdFolder') : t('act.createdFile'), { path: relPath }), () => gitApi.fsCreate(path, relPath, isDir)),

  fsRename: (path: string, from: string, to: string) =>
    useRepoStore.getState().run(path, interp(t('act.renamedPath'), { from, to }), () => gitApi.fsRename(path, from, to)),

  fsDelete: (path: string, relPaths: string[], label?: string) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.movedToTrash'), { what: label ?? interp(t('act.nItems'), { n: relPaths.length }) }), () => gitApi.fsDelete(path, relPaths)),

  // Drag & drop in the project tree: moves within the repo, imports from the OS.
  fsMove: (path: string, froms: string[], destDir: string, mode?: FsDropMode) =>
    useRepoStore
      .getState()
      .run(path, interp(t('act.moved'), { what: froms.length === 1 ? froms[0] : interp(t('act.nItems'), { n: froms.length }), dest: destDir || '/' }), () =>
        gitApi.fsMove(path, froms, destDir, mode)
      ),

  fsImport: (path: string, srcPaths: string[], destDir: string, mode?: FsDropMode) =>
    useRepoStore
      .getState()
      .run(
        path,
        interp(t('act.importedInto'), {
          what:
            srcPaths.length === 1
              ? (srcPaths[0].split('/').pop() ?? srcPaths[0])
              : interp(t('act.itemsMany'), { n: srcPaths.length }),
          dest: destDir || '/'
        }),
        () => gitApi.fsImport(path, srcPaths, destDir, mode)
      )
}

/**
 * The whole stack submit, without the queue around it: prune landed levels,
 * restack, push every branch, open or retarget one pull request per level,
 * write the navigation section and register the GitHub stack.
 *
 * Extracted from `repoActions.submitStack` so an AI-proposed `stack_submit`
 * can run it too — that plan already holds the per-repo lock, and calling
 * `submitStack` from inside it would wait on the queue entry it is itself.
 */
export async function submitStackCore(path: string, leaf?: string): Promise<StackSubmitResult> {
    const state = useRepoStore.getState()
    const repo = state.repos[path]
    const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
    if (!origin) throw new Error(t('stack.noRemote'))
    // A submit is a dozen network calls; the busy label says which one, so
    // the wait reads as progress rather than as a spinning icon.
    const step = (label: string): void => useUIStore.getState().setBusy(label, 'push')
    step(t('stack.stepPrepare'))

    // A landed bottom first: reparent its child, untrack it, drop the
    // branch — then the rest of the submit sees the shortened chain.
    // Squash merges are invisible to git's ancestry check, so ask the host
    // which of the stack's branches have a merged PR (best-effort).
    const profileForPrune = useSettingsStore.getState().activeProfile()
    const preStack = await gitApi.stackInfo(path, leaf).catch(() => null)
    const hostMerged = preStack?.branches.length
      ? await hostingApi
          .mergedPrHeads(path, origin.url, { github: profileForPrune.githubToken || undefined }, preStack.branches.map((b) => b.name))
          .catch(() => [])
      : []
    const pruned = await gitApi.stackPruneMerged(path, hostMerged, leaf)
    if (pruned.length) toast('info', interp(t('act.stackPruned'), { branches: pruned.join(', ') }))

    let stack = await gitApi.stackInfo(path, leaf)
    if (!stack.branches.length) throw new Error(t('stack.empty'))
    // Restack before pushing when anything drifted (a prune usually means
    // the children now sit on an outdated base). Throws on conflict.
    if (stack.branches.some((b) => b.needsRestack)) {
      await gitApi.stackRestack(path, stack.branches[stack.branches.length - 1].name)
      stack = await gitApi.stackInfo(path, leaf)
    }

    await state.refreshPRs(path, { silent: true })
    const fresh = useRepoStore.getState().repos[path]
    if (fresh?.prProvider && fresh.prProvider !== 'github') throw new Error(t('stack.githubOnly'))

    const profile = useSettingsStore.getState().activeProfile()
    const tokens = { github: profile.githubToken || undefined }

    // Every level pushed with a lease: restacked branches need the force,
    // fresh ones tolerate it. The remote is the one the PRs will be opened
    // against — pushing to a different one is how a PR ends up with a head
    // GitHub cannot see.
    for (const [i, b] of stack.branches.entries()) {
      step(interp(t('stack.stepPush'), { branch: b.name, n: i + 1, total: stack.branches.length }))
      await gitApi.push(path, b.name, { force: true, remote: origin.name })
    }

    // Ask the remote what it actually has before asking GitHub to open
    // anything: a missing head comes back from the API as "Validation
    // Failed" with no field the user can act on.
    step(t('stack.stepVerify'))
    // The base of the bottom PR has to exist on the remote too — a trunk
    // that only exists locally is the other half of the same 422.
    const resolvedTrunk =
      stack.trunk ||
      useRepoStore.getState().repos[path]?.branches.locals.find((l) => /^(main|master)$/.test(l.name))?.name ||
      'main'
    const wanted = [...stack.branches.map((b) => b.name), resolvedTrunk]
    const onRemote = await gitApi.remoteHasBranches(path, origin.name, wanted).catch(() => wanted)
    const missing = stack.branches.map((b) => b.name).filter((n) => !onRemote.includes(n))
    if (missing.length)
      throw new Error(interp(t('stack.notOnRemote'), { remote: origin.name, branches: missing.join(', ') }))
    // A missing trunk is offered as a repair rather than a refusal: it is
    // one push, and the submit that wanted it can then finish.
    if (!onRemote.includes(resolvedTrunk))
      throw new Error(`${TRUNK_MISSING}:${resolvedTrunk}:${origin.name}`)

    const trunk = resolvedTrunk
    const openPrs = (fresh?.prs ?? []).map((p) => ({
      id: p.id,
      sourceBranch: p.sourceBranch,
      targetBranch: p.targetBranch,
      url: p.url
    }))
    const plan = planStackSubmit(stack, openPrs, trunk)

    const numbered: { branch: string; number: number }[] = []
    /** What the submit did, per level — the result screen renders this. */
    const done: StackSubmitEntry[] = []
    for (const [i, a] of plan.entries()) {
      step(
        interp(t(a.action === 'create' ? 'stack.stepPr' : 'stack.stepRetarget'), {
          branch: a.branch,
          n: i + 1,
          total: plan.length
        })
      )
      if (a.action === 'create') {
        // Title/body from the level's own commits — oldest subject names
        // the PR, the list becomes the description.
        const cmp = await gitApi.compareBranches(path, a.branch, a.base).catch(() => null)
        const oldest = cmp?.aheadCommits.at(-1)
        const res = await hostingApi.createPR(path, origin.url, tokens, {
          title: oldest?.subject || a.branch,
          body: (cmp?.aheadCommits ?? []).map((c) => `- ${c.subject}`).join('\n'),
          source: a.branch,
          target: a.base,
          draft: false
        })
        numbered.push({ branch: a.branch, number: res.number })
        done.push({ branch: a.branch, base: a.base, number: res.number, url: res.url, action: 'create' })
      } else {
        if (a.action === 'retarget') await hostingApi.updatePR(path, origin.url, tokens, a.number!, { base: a.base })
        numbered.push({ branch: a.branch, number: a.number! })
        done.push({ branch: a.branch, base: a.base, number: a.number!, url: a.url ?? '', action: a.action })
      }
    }

    // Second pass, once every number is known: the navigation section,
    // with the "you are here" pointer personalised per PR.
    step(interp(t('stack.stepNav'), { n: numbered.length }))
    for (const n of numbered) {
      await hostingApi.updatePR(path, origin.url, tokens, n.number, {
        stackSection: buildStackSection(numbered, n.number, trunk)
      })
    }
    // GitHub knows what a stack is; the other hosts do not. Registering the
    // chain there buys the stack map in its UI, the server-side cascading
    // rebase and a merge that lands the levels below — and costs one call.
    step(t('stack.stepRegister'))
    const stackInfo = await hostingApi
      .ensureStack(path, origin.url, tokens, numbered.map((n) => n.number))
      .catch(() => null)

    await useRepoStore.getState().refreshPRs(path, { silent: true })
    if (stackInfo) toast('success', interp(t('stack.registered'), { n: stackInfo.number }))
    const result: StackSubmitResult = { entries: done.slice().reverse(), stack: stackInfo, pruned }
    // Four pull requests opening silently is indistinguishable from none,
    // so the run's own toast is followed by what actually happened.
    const created = plan.filter((a) => a.action === 'create').length
    const retargeted = plan.filter((a) => a.action === 'retarget').length
    if (created || retargeted) toast('info', interp(t('stack.submitReport'), { created, retargeted }))
  return result
}
