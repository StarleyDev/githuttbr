import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BITBUCKET_CLOUD } from '../../../shared/bitbucketServer'
import {
  GitPullRequest,
  Eye,
  FilePen,
  GitPullRequestArrow,
  GitPullRequestClosed,
  GitMerge,
  GitBranch,
  GitCommitHorizontal,
  Loader2,
  ExternalLink,
  RefreshCw,
  Check,
  X,
  MessageSquare,
  Clock,
  Users,
  FileDiff,
  CircleDot,
  Sparkles,
  Copy,
  MoreHorizontal,
  Target,
  Pencil,
  History,
  Link2,
  ListPlus,
  Trash2 } from 'lucide-react'
import type {
  PageContent,
  PrCheck,
  PrCommentHandle,
  PrDetail,
  PrFile,
  PrConflictFile,
  PrDiffRevision,
  PrFilesFetchMode,
  PrLineAnchor,
  PrPendingComment,
  PrMergeMethod,
  PrMetaChange,
  PrMetaField,
  PrLinkChange,
  PrReviewEvent,
  PrReviewThread
} from '../../../shared/types'
import { hostingApi, shellApi } from '../infrastructure/api'
import { PrChecksSection } from './PrChecksSection'
import { HostUserAvatar as Avatar } from './HostUserAvatar'
import { PrNavBar } from './PrNavBar'
import { PrCommitsSection, usePrCommits } from './PrCommitsSection'
import { PrConversationTimeline, PrReviewerVerdict, TimeAgoLabel } from './PrConversationTimeline'
import { getLastVisit, getPrVisitKey, recordVisit } from '../lib/prVisits'
import { getAutoViewedSeconds, keepFileFingerprint } from '../lib/prViewed'
import { filterFilesByQuery } from '../lib/prFileSearch'
import {
  applyPrStateChange,
  isPrStateChangeSettled,
  PR_STATE_RECHECK_DELAYS,
  type PrStateChange
} from '../lib/prStateChange'
import { PrUpdatesSection, usePrUpdates, usePrUpdatesSeen } from './PrUpdatesSection'
import { PrUpdateDiffBanner, usePrUpdateDiff, type UpdateDiffView } from './PrUpdateDiff'
import { forgetFinished } from '../stores/prList'
import { useUIStore, type ToastOpts } from '../stores/ui'
import { sendPendingSettingsSave, useSettingsStore } from '../stores/settings'
import { repoActions, useRepoStore } from '../stores/repo'
import { markPrNotificationsSeen } from '../stores/prSeen'
import { remoteForPrUrl } from '../lib/prBranchGo'
import { getPrTargetChoice, getPrTargetOptions } from '../lib/prTarget'
import { canEditPrMeta, getUndoChange } from '../lib/prMetaEdit'
import { PrMetaEditor } from './PrMetaEditor'
import { PrWorkItemsEditor } from './PrWorkItemsEditor'
import { getWorkItemNames, type WorkItem } from '../lib/workItem'
import { getLinkUndo } from '../lib/linkChange'
import { PrIssueLinksEditor, PrIssueLinksList, useIssueTitles } from './PrIssueLinks'
import { getLinkedIssues, hasIssueLinks } from '../../../shared/issueLinks'
import { resolveRemoteProvider, serverRegistryOf } from '../../../shared/remoteProvider'
import { RefPicker, type RefOption } from './RefPicker'
import { remoteWebUrl, type AutolinkOptions } from '../lib/autolink'
import { getReferenceHost } from '../lib/references'
import { getReferenceAutolinkOptions, ReferenceScope } from './ReferenceLink'
import {
  checkCounts,
  labelColor,
  labelTextColor,
  participants,
  prStatus,
  reviewerStates,
  type ReviewerState
} from '../lib/prSummary'
import { getMergeChecklist, getMergeSummaryKey, getOpenMergeItems } from '../lib/prMergeChecklist'
import { countOpenThreads } from '../lib/prTimeline'
import { PrMergeChecklist } from './PrMergeChecklist'
import type { IconTone } from '../lib/iconTone'
import { interpNodes } from './ConflictWorkspace'
import { DiffViewer } from './DiffViewer'
import { PrFileList } from './PrFileList'
import { PrConflictDetail, PrConflictsOutside, PrConflictSummary, usePrConflicts } from './PrConflicts'
import { matchPrConflicts } from '../lib/prConflicts'
import { PrFilesProgress } from './PrFilesProgress'
import { filterPrFiles, type PrFileFilter } from '../lib/prFilesProgress'
import { PrNoPatchNotice } from './PrNoPatchNotice'
import { getPrFilesUrl, PrImagePreview, type PrImageSource } from './PrImagePreview'
import { createPrImageCache } from '../lib/prImageCache'
import { restoreScrollTop } from '../lib/scrollRestore'
import {
  collectOrphanDrafts,
  getPrViewKey,
  prViewStates,
  removeSentDrafts,
  settleUpload,
  type OrphanDraft,
  type PrViewState,
  type PrReviewPlace
} from '../lib/prViewState'
import '../stores/prView'
import { PrOrphanDrafts } from './PrOrphanDrafts'
import { PrUnsentItemComment } from './PrUnsentItemComment'
import { copyPrPath, openPrPathMenu } from './prFileActions'
import { getImageMime, isPreviewableImage, type PrDiffCommits } from '../../../shared/prImage'
import { getThreadCountsByPath } from '../lib/prFileThreads'
import { usePrViewed } from './usePrViewed'
import { guessLanguage } from '../lib/highlight'
import { isSecretFile } from '../lib/secrets'
import { useT, interp, type TranslationKey } from '../i18n'
import { isBitbucketCloudRemote } from '../lib/hosting'
import { readableError } from '../lib/gitErrorHint'
import { parseDiff } from '../lib/diff'
import { getLineAnchor, getThreadsByLine, isSameAnchor } from '../lib/prLineComment'
import {
  createPendingComment,
  extendAnchorToRange,
  getPendingAfterSubmit,
  getPendingForFile,
  isRangeInOneHunk
} from '../lib/prPendingReview'
import { getAnchorLine } from '../../../shared/prLineAnchor'
import { getEffectiveMergeMethod, getOfferedMergeMethods } from '../../../shared/prMergeMethods'
import { MarkdownEditor, useRepoReferenceGetter } from './MarkdownEditor'
import { collectMentionNames, type MarkdownReference } from '../lib/markdownEdit'
import { CommentCopyButton } from './CommentCopyButton'
import { EditableComment } from './EditableComment'
import { RemoteMarkdown, RemotePreviewProvider } from './RemoteMarkdown'
import { CommentAttachProvider, type CommentAttachScope } from './CommentAttachments'
import { canAttachToPrComments, replaceUploadPlaceholder, type UploadListener } from '../lib/prAttachments'
import {
  getCommentKey,
  getCommentKeys,
  getDeleteConfirmKey,
  hasUnsavedEdit,
  isCommentGone,
  isMyComment,
  isThreadRootMissing,
  withCommentBody,
  type CommentEditDraft
} from '../lib/commentEdit'
import { stripOuterNewlines } from '../../../shared/prCommentHandle'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { openPrPreview } from '../lib/prPreviewPage'
import { countBySeverity, isReviewActive } from '../../../shared/aiReview'
import { encodeAuthorMention, showMentionNames } from '../lib/prMentions'
import { findPrFile, getPrReviews, sortReviews } from '../lib/aiReviewView'
import { getReviewStartKey, markHeldSent, startAIReview, useAIReviewsStore, type ReviewStart } from '../stores/aiReviews'
import { PrAIReviewBadge, PrAIReviews } from './PrAIReviews'
import { usePendingKeys } from './usePendingKeys'

type PrPage = Extract<PageContent, { type: 'pr' }>
type Section = 'conversation' | 'commits' | 'updates' | 'files' | 'checks' | 'reviews'
const SECTIONS: readonly Section[] = ['conversation', 'commits', 'updates', 'files', 'checks', 'reviews']
/**
 * The comment boxes' "leave for the guide?" question. Nothing typed on this
 * page is lost by leaving it — every box's text stays with the PR until the PR
 * is closed (lib/prViewState.ts) — so there is nothing to ask.
 */
const NEVER_LOST = (): boolean => false

/** No review threads: an update's own diff takes no line comments. */
const NO_PENDING: PrPendingComment[] = []
/** A file for the Files tab to open, asked from elsewhere on the page. */
interface PrFileRequest {
  file: string
  /** Narrow the list to the files in conflict too. */
  conflictsOnly?: boolean
}
const NO_FILE_CONFLICTS: ReadonlyMap<string, PrConflictFile> = new Map()
const NO_THREADS: PrReviewThread[] = []

/** What a confirmation was asked about: the page's state, and the head commit when it was known. */
interface AskedState {
  state: string
  head: string | null
}

/** What each answer to a review says before it is sent. */
const REVIEW_CONFIRM: Record<PrReviewEvent, { title: TranslationKey; message: TranslationKey; confirm: TranslationKey }> = {
  APPROVE: { title: 'prReview.approveTitle', message: 'prReview.approveMessage', confirm: 'prDetail.approve' },
  REQUEST_CHANGES: { title: 'prReview.requestTitle', message: 'prReview.requestMessage', confirm: 'prDetail.requestChanges' },
  COMMENT: { title: 'prReview.sendTitle', message: 'prReview.sendMessage', confirm: 'prPage.submitReview' }
}

const MERGE_METHOD_LABELS: Record<PrMergeMethod, TranslationKey> = {
  merge: 'prDetail.mergeCommit',
  squash: 'prDetail.squash',
  rebase: 'prDetail.rebase'
}

const REVIEW_KEY: Record<ReviewerState, TranslationKey> = {
  APPROVED: 'prPage.reviewApproved',
  CHANGES_REQUESTED: 'prPage.reviewChanges',
  COMMENTED: 'prPage.reviewCommented',
  PENDING: 'prPage.reviewPending'
}

const STATUS_KEY = {
  open: 'prPage.stateOpen',
  draft: 'prDetail.draft',
  merged: 'prDetail.merged',
  closed: 'prPage.stateClosed'
} as const satisfies Record<ReturnType<typeof prStatus>, TranslationKey>

const fmtDate = (iso: string | null | undefined): string => (iso ? new Date(iso).toLocaleString() : '')

/**
 * A pull request as a page of its own: the conversation, files and checks in
 * the main column, and everything *about* the PR — who, when, where it goes,
 * how big it is, who still has to review it — in a sidebar. Replaces the modal,
 * which crammed all of it into one scrolling column.
 */
export function PrDetailPage({ page }: { page: PrPage }): React.JSX.Element {
  const prSideWidth = useSidePaneWidth('prSide')
  const { repoPath, remoteUrl, number } = page
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const profile = useSettingsStore((s) => s.activeProfile())
  const profiles = useSettingsStore((s) => s.settings.profiles)
  const provider = useRepoStore((s) => s.repos[repoPath]?.prProvider)

  const [pr, setPr] = useState<PrDetail | null>(null)
  // Re-reads after a write stop when the page goes away.
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])
  const [checks, setChecks] = useState<PrCheck[] | null>(null)
  const [checksFailed, setChecksFailed] = useState(false)
  const saveChecks = (list: PrCheck[]): void => {
    setChecks(list)
    setChecksFailed(false)
  }
  const [files, setFiles] = useState<PrFile[] | null>(null)
  // The revision those files' diff was read at: a line comment carries it.
  const [filesRevision, setFilesRevision] = useState<PrDiffRevision | null>(null)
  // The two commits the files were diffed between — the image preview reads the same ones.
  const [filesCommits, setFilesCommits] = useState<PrDiffCommits | null>(null)
  // The host listed fewer files than the pull request has.
  const [filesTruncated, setFilesTruncated] = useState(false)
  // The list is fetching the PR's commits into this clone (main/prLocalFiles.ts).
  const [fetchingCommits, setFetchingCommits] = useState(false)
  const [loading, setLoading] = useState(true)
  const { isPending, trackPending } = usePendingKeys()
  const [error, setError] = useState<string | null>(null)
  // Where this PR's page was when it was last left, and its unsent text
  // (lib/prViewState.ts). The boxes below write into it as they change.
  const [view] = useState(() => {
    const state = prViewStates.getOrCreateViewState(getPrViewKey(repoPath, remoteUrl, number))
    // Text from pull requests let go past the cap lands here, on the next page opened.
    state.orphans.push(...prViewStates.takeEvictedDrafts())
    return state
  })
  const [section, setSection] = useState<Section>(() => (SECTIONS.includes(view.section as Section) ? (view.section as Section) : 'conversation'))
  const [aiPlace, setAiPlace] = useState(view.aiReview)
  const [comment, setComment] = useState(view.comment)
  const [composerOpen, setComposerOpen] = useState(false)
  const [acting, setBusy] = useState(false)
  // Files on their way to the host from a comment box: nothing is sent while
  // one is, or the comment would go out with its "Uploading…" placeholder.
  const [uploads, setUploads] = useState(view.uploads.active.size)
  // Sent from this page before it was left, and still on its way.
  const [isSendingElsewhere, setIsSendingElsewhere] = useState(view.isSending)
  const busy = acting || isSendingElsewhere || uploads > 0
  // The target field while it is being changed: what is typed in it, null when it is not open.
  const [targetDraft, setTargetDraft] = useState<string | null>(null)
  // The sidebar field being edited — one at a time, so a save is never about two things.
  const [metaField, setMetaField] = useState<PrMetaField | null>(null)
  const [editingWorkItems, setEditingWorkItems] = useState(false)
  const [editingIssues, setEditingIssues] = useState(false)
  const issueKeyword = useRepoStore((s) => s.repos[repoPath]?.config?.config?.pr?.issueKeyword) ?? 'refs'
  // Null until one is picked: the repository's first allowed method then applies.
  const [pickedMethod, setPickedMethod] = useState<PrMergeMethod | null>(null)
  // Merging past unmet requirements is a choice made for one pull request:
  // it never carries over to the next one opened in this page.
  const [bypassRules, setBypassRules] = useState(false)
  const [bypassReason, setBypassReason] = useState('')
  useEffect(() => {
    setBypassRules(false)
    setBypassReason('')
    setPickedMethod(null)
    setTargetDraft(null)
    setMetaField(null)
  }, [repoPath, number])
  // Per-thread reply drafts, keyed by the thread root id (GitHub comment id or
  // GitLab discussion id). Text being typed lives in the box itself; these refs
  // only remember it — for the unsent-draft check, and for the same thread's box
  // in the other tab — so a keystroke re-renders one box, not the whole page
  // (and with it every highlighted line of the diff).
  const replyDrafts = useRef<Record<string, string>>(view.replyDrafts)
  // Edits of your own comments in progress, by comment key — same reasoning.
  const editDrafts = useRef<Record<string, CommentEditDraft>>(view.editDrafts)
  // The comment being written on one line of the Files tab's diff. One at a
  // time, kept while another file is looked at, so nothing typed is lost.
  const [lineDraft, setLineDraft] = useState<{ anchor: PrLineAnchor } | null>(view.lineDraft)
  // The page's remembered state holds this ref, so the composer's keystrokes land there directly.
  const lineDraftText = view.lineText
  // Unsent texts whose place a refresh found gone: shown until copied or discarded.
  const [orphans, setOrphans] = useState<OrphanDraft[]>(view.orphans)
  // Line comments held to go out with the review, in the order they were added.
  const [pending, setPending] = useState<PrPendingComment[]>(view.pending)
  // The pending comment back in the composer for an edit: restored if the edit is
  // cancelled. Kept in the page's remembered state, so it survives leaving the PR.
  const editingPending = useMemo(
    () => ({
      get current(): PrPendingComment | null {
        return view.editingPending
      },
      set current(c: PrPendingComment | null) {
        view.editingPending = c
      }
    }),
    [view]
  )
  useEffect(() => {
    view.section = section
    view.aiReview = aiPlace
    view.comment = comment
    view.lineDraft = lineDraft
    view.pending = pending
  }, [view, section, aiPlace, comment, lineDraft, pending])

  // "Viewed" ticks, per file version: a push that changes a ticked file un-ticks it.
  const { viewed, changed: changedSinceViewed, setFilesViewed } = usePrViewed(remoteUrl, number, files)
  const toggleViewed = (f: string): void => setFilesViewed([f], !viewed.has(f))

  const tokens = useMemo(
    () => ({
      github: profile.githubToken || undefined,
      gitlab: profile.gitlabToken || undefined,
      forgejo: profile.forgejoToken || undefined,
      azure: profile.azureToken || undefined
    }),
    [profile.githubToken, profile.gitlabToken, profile.forgejoToken, profile.azureToken]
  )
  // Images the Files tab has read, for this page's life (one page per pull request).
  const [imageCache] = useState(() => createPrImageCache())
  const prUrl = pr?.url ?? ''
  const prSource = pr?.source ?? ''
  const prSourceRepo = pr?.sourceRepo ?? null
  // Where the Files tab's images come from. Rebuilt when the files are re-read,
  // so a push is picked up. The merge base is asked of the host once per head
  // (a refresh that finds the same head asks nothing), and not at all where the
  // files' revision already names it.
  const commitsByHead = useRef(new Map<string, Promise<PrDiffCommits | null>>())
  const revHead = filesRevision?.headSha ?? null
  const revBase = filesRevision?.baseSha ?? null
  const listCommits = filesCommits
  const imageSource = useMemo<PrImageSource>(() => {
    let unkeyed: Promise<PrDiffCommits | null> | null = null
    const ask = (): Promise<PrDiffCommits | null> => hostingApi.prDiffCommits(repoPath, remoteUrl, tokens, number).catch(() => null)
    return {
      repoPath,
      remoteUrl,
      tokens,
      pr: { number, url: prUrl, source: prSource, sourceRepo: prSourceRepo },
      cache: imageCache,
      getCommits: () => {
        // The file list already resolved them (main's resolvePrMergeBase): no second ask.
        if (listCommits && (!revHead || listCommits.headSha === revHead)) return Promise.resolve(listCommits)
        if (revHead && revBase) return Promise.resolve({ baseSha: revBase, headSha: revHead, baseKind: 'mergeBase' as const })
        if (!revHead) return (unkeyed ??= ask())
        const known = commitsByHead.current.get(revHead)
        if (known) return known
        const asked = ask().then((c) => {
          // A failed ask is not remembered: the next look tries again.
          if (!c) commitsByHead.current.delete(revHead)
          return c
        })
        commitsByHead.current.set(revHead, asked)
        return asked
      }
    }
    // Without a revision, a re-read of the files is the only sign the head may have moved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, remoteUrl, tokens, number, prUrl, prSource, prSourceRepo, imageCache, revHead, revBase, listCommits, revHead ? null : files])
  // Forgejo has no API to reply inside an existing line thread.
  const canReplyInThread = provider !== 'forgejo'
  // bitbucket.org declines for good: a declined pull request cannot be reopened.
  const canReopen = !isBitbucketCloudRemote(remoteUrl)

  // Bumped by every load, so the Commits tab re-reads with the rest of the page.
  const [reloads, setReloads] = useState(0)
  // Bumped by the Refresh button only: the Updates tab re-reads its pushes then,
  // not after every comment or review the page posts.
  const [refreshes, setRefreshes] = useState(0)
  // Bumped when the files were read by the first load or a Refresh. The conflicts wait for
  // it: both may fetch commits, and the second would give up on the repository's lock.
  const [fileFetches, setFileFetches] = useState(0)
  // `fetchMode`: the first load may fetch the PR's missing commits once, Refresh again; a reload after a write never.
  const load = useCallback(async (fetchMode: PrFilesFetchMode = 'none', change?: PrStateChange): Promise<void> => {
    setError(null)
    setReloads((n) => n + 1)
    try {
      const detail = await hostingApi.prDetail(repoPath, remoteUrl, tokens, number)
      // An edit of a comment that is gone now has nothing left to save.
      // A reply or an edit whose thread or comment is gone keeps its text, as a notice.
      const moved = collectOrphanDrafts(view, {
        threadIds: new Set(detail.reviewThreads.map((th) => String(th.rootId))),
        commentKeys: getCommentKeys(detail),
        filePaths: null
      })
      if (moved) setOrphans([...view.orphans])
      // Right after a merge, close or draft the host may still answer with the old
      // state: show the one the write made until it agrees.
      setPr(change && !isPrStateChangeSettled(detail, change) ? applyPrStateChange(detail, change) : detail)
      // Checks and files fill in after the conversation: the page is usable first.
      void hostingApi.prChecks(repoPath, remoteUrl, tokens, number).then(saveChecks, () => {
        setChecks([])
        setChecksFailed(true)
      })
      void hostingApi
        .prFiles(repoPath, remoteUrl, tokens, number, fetchMode)
        .then((list) => {
          // A line comment on a file the diff no longer lists keeps its text, as a notice.
          // …and so does a pending comment whose file left, or that was written on the diff before a push.
          const hadDraft = !!view.lineDraft
          const filePaths = new Set(list.files.map((f) => f.filename))
          const patches = new Map(list.files.flatMap((f) => (f.patch ? [[f.filename, f.patch] as const] : [])))
          if (collectOrphanDrafts(view, { threadIds: null, commentKeys: null, filePaths, revision: list.revision, patches })) {
            setOrphans([...view.orphans])
            // The page's copies follow what was moved — and only a box that was moved closes.
            setPending(view.pending)
            if (hadDraft && !view.lineDraft) {
              editingPending.current = null
              setLineDraft(null)
            }
          }
          setFiles(list.files)
          setFilesRevision(list.revision)
          setFilesCommits(list.commits ?? null)
          setFilesTruncated(!!list.truncated)
        })
        .catch(() => {
          setFiles([])
          setFilesRevision(null)
          setFilesCommits(null)
          setFilesTruncated(false)
        })
        .finally(() => {
          if (fetchMode !== 'none') setFileFetches((n) => n + 1)
        })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [repoPath, remoteUrl, number, tokens, view])

  useEffect(() => {
    setLoading(true)
    void load('once').finally(() => setLoading(false))
  }, [load])

  // The hint while the list fetches this PR's commits, for this page only.
  useEffect(
    () =>
      hostingApi.onPrFilesFetching((p) => {
        if (p.repoPath === repoPath && p.remoteUrl === remoteUrl && p.number === number) setFetchingCommits(p.fetching)
      }),
    [repoPath, remoteUrl, number]
  )

  // A file read on demand joins the list — drawn by the same viewer, line comments and all —
  // when it was read between the same two commits as the entry it replaces, compared against
  // the list as it is now: a refresh that landed while the read ran leaves the new entry alone.
  const takeFileDiff = useCallback((read: PrFile): void => {
    const src = read.diffSource
    if (!read.patch || !src) return
    setFiles(
      (list) =>
        list?.map((f) => {
          if (f.filename !== read.filename || f.diffSource?.headSha !== src.headSha || f.diffSource?.baseSha !== src.baseSha) return f
          // A viewed tick follows the host's version of the file, not the diff read here.
          keepFileFingerprint(f, read)
          return read
        }) ?? list
    )
  }, [])
  const reloadFiles = useCallback(() => void load(), [load])


  /**
   * Read the pull request again a few times while the host still shows the
   * state from before a write (an Azure DevOps merge completes in the
   * background). Stops once it agrees, or when the page is left; if it never
   * does, the page ends on the host's own answer.
   */
  const recheckPrState = async (change: PrStateChange): Promise<void> => {
    for (const delay of PR_STATE_RECHECK_DELAYS) {
      await new Promise((done) => setTimeout(done, delay))
      if (!mountedRef.current) return
      const detail = await hostingApi.prDetail(repoPath, remoteUrl, tokens, number).catch(() => null)
      if (!detail || !mountedRef.current) continue
      if (isPrStateChangeSettled(detail, change)) {
        await load()
        void useRepoStore.getState().refreshPRs(repoPath, { silent: true })
        return
      }
    }
    // Never agreed — an Azure DevOps merge can fail in the background (a
    // conflict): show what the host says rather than the state hoped for.
    if (mountedRef.current) await load()
  }

  /** Run a write, refresh, toast. True when it went through. */
  const act = async (
    fn: () => Promise<void>,
    ok: string,
    change?: PrStateChange,
    toastOpts?: ToastOpts
  ): Promise<boolean> => {
    setBusy(true)
    try {
      await fn()
      // The buttons follow the write at once, whatever the first read says.
      if (change) setPr((cur) => (cur ? applyPrStateChange(cur, change) : cur))
      await load('none', change)
      if (change) void recheckPrState(change)
      void useRepoStore.getState().refreshPRs(repoPath, { silent: true })
      // A merge (or close) moves it between the list page's tabs.
      forgetFinished(repoPath)
      toast('success', ok, toastOpts)
      return true
    } catch (err) {
      // The explanation in the user's language when there is one, else the host's own words.
      toast('error', readableError(err instanceof Error ? err.message : String(err), t, interp))
      return false
    } finally {
      setBusy(false)
    }
  }

  /** What went leaves the drafts, and the findings of an AI review kept among it count as published. */
  const recordSent = (comments: readonly PrPendingComment[], sentText: string | null): void => {
    markHeldSent(comments, view.heldReviews, sentText)
    removeSentDrafts(view, { pending: comments, comment: sentText })
  }
  /** Sends the comment box, with or without what is held. The page may be left, or opened again, before it ends. */
  const sendDrafts = async (send: () => Promise<void>): Promise<void> => {
    view.isSending = true
    try {
      await send()
    } finally {
      view.isSending = false
      for (const tell of [...view.sendListeners]) tell()
    }
  }
  /** The boxes say `@Name`; the host may tag the author by an id. */
  const toHostText = (text: string): string => (pr ? encodeAuthorMention(text, pr) : text)
  const submitComment = (): void => {
    if (pending.length) return askToReview('COMMENT')
    const text = comment.trim()
    if (!text) return
    void act(
      () => sendDrafts(() => hostingApi.prComment(repoPath, remoteUrl, tokens, number, toHostText(text)).then(() => recordSent([], text))),
      t('prDetail.commentPosted')
    )
  }
  // With comments held, the verdict takes them along (submitReview); without, it goes alone as before.
  const review = (event: PrReviewEvent): void =>
    pending.length
      ? submitReview(event)
      : void act(
          () => sendDrafts(() => hostingApi.prReview(repoPath, remoteUrl, tokens, number, event, toHostText(comment.trim())).then(() => recordSent([], comment.trim()))),
          t('prDetail.reviewSubmitted')
        )
  /**
   * The review with every pending line comment. What the host took leaves the
   * list even when it stopped halfway — a retry sends only the rest.
   */
  const submitReview = (event: PrReviewEvent): void => {
    const sent = pending
    const text = comment.trim()
    void act(() => sendDrafts(async () => {
      const res = await hostingApi.prSubmitReview(
        repoPath,
        remoteUrl,
        tokens,
        number,
        event,
        toHostText(text),
        sent.map((c) => ({ anchor: c.anchor, body: toHostText(c.body) })),
        filesRevision
      )
      const left = getPendingAfterSubmit(sent, res)
      // Comments queued while it was on its way stay too.
      recordSent(sent.filter((c) => !left.includes(c)), res.reviewed ? text : null)
      if (!res.reviewed) {
        // The host's words, explained where the app knows them (a stale diff, a missing scope).
        const why = res.error ? readableError(res.error, t, interp) : t('prPage.reviewFailed')
        if (!res.posted) throw new Error(why)
        // Some went: show them on their lines, and say what is left.
        void load('none')
        throw new Error(interp(t('prPage.reviewPartial'), { n: res.posted, total: sent.length, error: why }))
      }
    }), interp(t(sent.length === 1 ? 'prPage.reviewSentOne' : 'prPage.reviewSent'), { n: sent.length }))
  }
  const merge = (): void =>
    void act(
      () =>
        hostingApi.prMerge(
          repoPath,
          remoteUrl,
          tokens,
          number,
          mergeMethod,
          bypassing ? { bypassRules: true, bypassReason } : {}
        ),
      t('prDetail.prMerged'),
      'merged'
    )
  /**
   * Closes without merging — for a pull request opened by mistake or no longer
   * wanted. It asks first and says what stays: the branch, the commits and the
   * conversation, so Reopen undoes it.
   */
  const closePullRequest = (): void => {
    if (!pr) return
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: interp(t('prDetail.closePrTitle'), { number }),
      message: interp(t('prDetail.closePrMessage'), { branch: pr.source }),
      highlight: [pr.source],
      danger: true,
      confirmLabel: t('prDetail.closePr'),
      onConfirm: () =>
        void act(() => hostingApi.prSetState(repoPath, remoteUrl, tokens, number, 'closed'), t('prDetail.prClosed'), 'closed')
    })
  }
  const reopenPullRequest = (): void =>
    void act(() => hostingApi.prSetState(repoPath, remoteUrl, tokens, number, 'open'), t('prDetail.prReopened'), 'reopened')
  /** Back to draft (not ready, reviewers not asked yet), or a draft marked ready — each undoes the other. */
  const setPullRequestDraft = (draft: boolean): void =>
    void act(
      () => hostingApi.prSetDraft(repoPath, remoteUrl, tokens, number, draft),
      t(draft ? 'prDetail.movedToDraft' : 'prDetail.markedReady'),
      draft ? 'draft' : 'ready'
    )
  /** The other people on it are told either way, so a stray click must not be enough. */
  const askToSetDraft = (draft: boolean): void =>
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: interp(t(draft ? 'prDetail.draftConfirmTitle' : 'prDetail.readyConfirmTitle'), { number }),
      message: t(draft ? 'prDetail.moveToDraftHint' : 'prDetail.markReadyHint'),
      confirmLabel: t(draft ? 'prDetail.moveToDraft' : 'prDetail.markReady'),
      onConfirm: () => setPullRequestDraft(draft)
    })
  /** A verdict is public the moment it is sent: ask, and say what goes along with it. */
  const reviewAsked = { state: JSON.stringify([pr?.state, pr?.merged, pending.length, !!comment.trim()]), head: revHead }
  const askToReview = (event: PrReviewEvent): void => {
    // Asked again after its last held comment went: there is no review left to send.
    if (event === 'COMMENT' && !pending.length) return
    const copy = REVIEW_CONFIRM[event]
    const along = [
      comment.trim() ? t('prReview.withComment') : '',
      pending.length === 1 ? t('prPage.pendingFooterOne') : pending.length ? interp(t('prPage.pendingFooter'), { n: pending.length }) : ''
    ].filter(Boolean)
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: interp(t(copy.title), { number }),
      message: t(copy.message),
      body: along.length > 0 && (
        <ul className="prp-confirm-list">
          {along.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ),
      confirmLabel: t(copy.confirm),
      onConfirm: () => confirmed.current.review(event, reviewAsked)
    })
  }
  /**
   * Points the pull request at another target branch, keeping its number,
   * conversation and reviews — no close and reopen. It asks first, because the
   * diff, the checks and the merge rules are all measured against the target,
   * and the toast offers the way back to the one it had.
   */
  const changePullRequestTarget = (choice: string): void => {
    if (!pr) return
    const decided = getPrTargetChoice(choice, pr)
    if (decided.kind === 'unchanged') {
      setTargetDraft(null)
      return
    }
    if (decided.kind === 'refused') {
      toast('error', interp(t(decided.reason), { branch: choice.trim() }))
      return
    }
    const from = pr.target
    const to = decided.target
    const setTarget = (branch: string, toastOpts?: ToastOpts): Promise<boolean> =>
      act(
        () => hostingApi.prSetTarget(repoPath, remoteUrl, tokens, number, branch),
        interp(t('prDetail.targetChanged'), { target: branch }),
        undefined,
        toastOpts
      )
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: interp(t('prDetail.changeTargetTitle'), { number }),
      message: interp(t('prDetail.changeTargetMessage'), { from, to }),
      highlight: [from, to],
      warning: true,
      confirmLabel: t('prDetail.changeTarget'),
      onConfirm: () => {
        setTargetDraft(null)
        void setTarget(to, { action: { label: t('prDetail.undoTargetChange'), run: () => void setTarget(from) } })
      }
    })
  }
  /**
   * Adds and takes off reviewers, assignees or labels, and offers the way back.
   * The page is read again even after a refusal: a host that takes one call per
   * name may have applied some of them before saying no.
   */
  const savePrMeta = async (change: PrMetaChange, getNames: (ids: string[]) => string, canUndo = true): Promise<void> => {
    setBusy(true)
    try {
      const missing = await hostingApi.editPrMeta(repoPath, remoteUrl, tokens, number, change)
      setMetaField(null)
      const undo = canUndo ? getUndoChange(change, missing) : null
      const toastOpts = undo
        ? { action: { label: t('toolbar.undo'), run: () => void savePrMeta(undo, getNames, false) } }
        : undefined
      if (missing.length) toast('info', interp(t('prPage.metaLeftOut'), { names: getNames(missing) }), toastOpts)
      else toast('success', t(META_SAVED_KEY[change.field]), toastOpts)
    } catch (err) {
      toast('error', readableError(err instanceof Error ? err.message : String(err), t, interp))
    }
    try {
      await load('none')
      void useRepoStore.getState().refreshPRs(repoPath, { silent: true })
    } finally {
      setBusy(false)
    }
  }
  /**
   * Links and unlinks Azure Boards work items, and offers the way back. Read
   * again after a refusal too: the ones before it went through.
   */
  const savePrWorkItems = async (change: PrLinkChange, items: WorkItem[], canUndo = true): Promise<void> => {
    setBusy(true)
    try {
      const failed = await hostingApi.editPrWorkItems(repoPath, remoteUrl, { azure: tokens.azure }, number, change)
      setEditingWorkItems(false)
      const undo = canUndo ? getLinkUndo(change, failed) : null
      const toastOpts = undo
        ? { action: { label: t('toolbar.undo'), run: () => void savePrWorkItems(undo, items, false) } }
        : undefined
      if (failed.length) toast('info', interp(t('prPage.workItemsLeftOut'), { names: getWorkItemNames(items, failed) }), toastOpts)
      else toast('success', t('prPage.workItemsSaved'), toastOpts)
    } catch (err) {
      toast('error', readableError(err instanceof Error ? err.message : String(err), t, interp))
    }
    try {
      await load('none')
    } finally {
      setBusy(false)
    }
  }
  // The host is told by the remote's address: the list that names `provider` may
  // not have been read yet (a pull request opened from a notification).
  const metaProvider = resolveRemoteProvider(remoteUrl, serverRegistryOf(profiles))?.provider ?? provider
  // The issues the description links (GitHub, GitLab, Forgejo), titled through the hover card's reads.
  const issueLinks = useMemo(() => (hasIssueLinks(metaProvider) ? getLinkedIssues(pr?.body) : []), [metaProvider, pr?.body])
  const issueItems = useIssueTitles(
    repoPath,
    remoteUrl,
    tokens,
    issueLinks.map((l) => l.id)
  )
  /**
   * Links and unlinks issues through the description's link lines, under the
   * repository's word, and offers the way back.
   */
  const savePrIssueLinks = async (change: PrLinkChange, canUndo = true): Promise<void> => {
    setBusy(true)
    try {
      await hostingApi.editPrIssueLinks(repoPath, remoteUrl, tokens, number, change, issueKeyword)
      setEditingIssues(false)
      const undo = canUndo ? getLinkUndo(change, []) : null
      toast(
        'success',
        t('prPage.issuesSaved'),
        undo ? { action: { label: t('toolbar.undo'), run: () => void savePrIssueLinks(undo, false) } } : undefined
      )
    } catch (err) {
      toast('error', readableError(err instanceof Error ? err.message : String(err), t, interp))
    }
    try {
      await load('none')
    } finally {
      setBusy(false)
    }
  }
  const metaEditButton = (field: PrMetaField): React.JSX.Element | undefined =>
    pr && metaField !== field && canEditPrMeta(metaProvider, field, pr) ? (
      <button
        type="button"
        className="icon-btn prp-target-edit"
        title={t(META_EDIT_KEY[field])}
        aria-label={t(META_EDIT_KEY[field])}
        onClick={() => setMetaField(field)}
        disabled={busy}
      >
        <Pencil size={12} />
      </button>
    ) : undefined
  const metaEditor = (field: PrMetaField): React.JSX.Element => (
    <PrMetaEditor
      key={`${number}:${field}`}
      repoPath={repoPath}
      remoteUrl={remoteUrl}
      tokens={tokens}
      number={number}
      field={field}
      label={t(META_LABEL_KEY[field])}
      busy={busy}
      onSave={(change, getNames) => void savePrMeta(change, getNames)}
      onClose={() => setMetaField(null)}
    />
  )
  /**
   * Reply in a review thread. True once the host took the reply — even when
   * reading the page again fails after it — so the card never offers the
   * host's page (and a second copy) for a reply that went through.
   */
  const replyToThread = async (thread: PrReviewThread, text: string): Promise<boolean> => {
    const body = text.trim()
    if (!body) return false
    // GitHub: with the first comment gone, REST has nothing to reply to — the
    // reply goes to the thread itself (GraphQL), found through a comment still in it.
    const survivor = isThreadRootMissing(provider, thread) ? thread.comments[0] : undefined
    setBusy(true)
    let pending = false
    try {
      if (survivor) pending = (await hostingApi.prReplyReviewThread(repoPath, remoteUrl, tokens, number, survivor.id, body)).pending
      else await hostingApi.prReplyReviewComment(repoPath, remoteUrl, tokens, number, thread.rootId, body)
    } catch (err) {
      toast('error', readableError(err instanceof Error ? err.message : String(err), t, interp))
      setBusy(false)
      return false
    }
    replyDrafts.current[String(thread.rootId)] = ''
    // A reply filed under the viewer's pending review is not posted: nobody sees it yet.
    if (pending) toast('info', t('prComment.replyPendingReview'))
    else toast('success', t('prDetail.replyPosted'))
    try {
      await load()
      void useRepoStore.getState().refreshPRs(repoPath, { silent: true })
    } catch {
      /* the reply is in; the page shows its own read error */
    } finally {
      setBusy(false)
    }
    return true
  }

  // A click on a line opens its composer — unless a comment already typed on
  // another line would be dropped by it: that one has to be posted or
  // cancelled first, and the toast says where it is.
  const openLineDraft = (anchor: PrLineAnchor, extend = false, inOneHunk?: (range: PrLineAnchor) => boolean): void => {
    // Shift+click on the open comment's file and side stretches it into a range —
    // within one hunk, the only range GitHub takes.
    const range = extend && lineDraft ? extendAnchorToRange(lineDraft.anchor, anchor) : null
    if (range && inOneHunk && !inOneHunk(range)) {
      toast('info', t('prPage.lineCommentRangeHunk'))
      return
    }
    if (range) return setLineDraft({ anchor: range })
    if (lineDraft && isSameAnchor(lineDraft.anchor, anchor)) return
    if (lineDraft && lineDraftText.current.trim()) {
      toast('info', interp(t('prPage.lineCommentPending'), { path: lineDraft.anchor.path, line: String(getAnchorLine(lineDraft.anchor)) }))
      return
    }
    lineDraftText.current = ''
    setLineDraft({ anchor })
  }
  // Cancelling the edit of a pending comment puts it back as it was: only Remove drops one.
  const cancelLineDraft = (): void => {
    const editing = editingPending.current
    editingPending.current = null
    if (editing) setPending((cur) => [...cur, editing])
    lineDraftText.current = ''
    setLineDraft(null)
  }
  // "Add to review": the comment waits, shown on its line, until the review goes.
  // It belongs to the diff on screen — an edited one too: it was reread on this diff.
  const queueLineDraft = (text: string): void => {
    if (!lineDraft || !text.trim()) return
    const aiFinding = editingPending.current?.aiFinding
    editingPending.current = null
    const patch = files?.find((f) => f.filename === lineDraft.anchor.path)?.patch
    setPending((cur) => [...cur, createPendingComment(lineDraft.anchor, text, filesRevision, patch, aiFinding)])
    lineDraftText.current = ''
    setLineDraft(null)
  }
  const removePending = (id: string): void => setPending((cur) => cur.filter((c) => c.id !== id))
  // Back into the composer — unless another comment is being written: that one first.
  const editPending = (id: string): void => {
    const c = pending.find((x) => x.id === id)
    if (!c || busy) return
    if (lineDraft && lineDraftText.current.trim()) {
      toast('info', interp(t('prPage.lineCommentPending'), { path: lineDraft.anchor.path, line: String(getAnchorLine(lineDraft.anchor)) }))
      return
    }
    // An empty box open elsewhere closes without a trace; one editing another pending puts it back.
    if (editingPending.current) setPending((cur) => [...cur, editingPending.current!])
    editingPending.current = c
    lineDraftText.current = c.body
    setLineDraft({ anchor: c.anchor })
    removePending(id)
  }
  const postLineDraft = async (text: string): Promise<boolean> => {
    if (!lineDraft || !text.trim()) return false
    const { anchor } = lineDraft
    // Another one may be open for an edit by the time this one is posted.
    const edited = editingPending.current
    return act(
      () =>
        sendDrafts(async () => {
          await hostingApi.prCommentOnLine(repoPath, remoteUrl, tokens, number, anchor, text.trim(), filesRevision)
          // A pending comment edited and then posted on its own is no longer pending.
          if (edited) recordSent([edited], null)
          if (editingPending.current === edited) editingPending.current = null
          if (view.lineDraft && isSameAnchor(view.lineDraft.anchor, anchor)) {
            view.lineDraft = null
            view.lineText.current = ''
          }
        }),
      t('prPage.lineCommentPosted')
    )
  }

  // Your own comments: the host still decides, the page only offers. "You" is
  // only ever the viewer this PR's own read named — never the list's, which may
  // be another profile's, or stale. A 404 means the comment is not there (or
  // not visible to this token): its edit is dropped and the page reads the PR again.
  const readAgainIfGone = (handle: PrCommentHandle) => (err: unknown): never => {
    if (isCommentGone(err instanceof Error ? err.message : String(err))) {
      delete editDrafts.current[getCommentKey(handle)]
      void load()
    }
    throw err
  }
  const saveCommentEdit = (handle: PrCommentHandle, text: string): Promise<boolean> =>
    act(async () => {
      const body = stripOuterNewlines(text)
      await hostingApi.prEditComment(repoPath, remoteUrl, tokens, number, handle, body).catch(readAgainIfGone(handle))
      setPr((cur) => (cur ? withCommentBody(cur, handle, body) : cur))
    }, t('prComment.saved'))
  const askDeleteComment = (handle: PrCommentHandle, firstWithReplies: boolean): void => {
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t('prComment.deleteTitle'),
      message: t(getDeleteConfirmKey(provider, firstWithReplies)),
      danger: true,
      confirmLabel: t('prComment.delete'),
      onConfirm: () =>
        void act(
          () => hostingApi.prDeleteComment(repoPath, remoteUrl, tokens, number, handle).catch(readAgainIfGone(handle)),
          t('prComment.deleted')
        )
    })
  }

  // Who an @ offers and what a # offers: only what this page and the repository's
  // lists already hold — no request of their own.
  const mentions = useMemo(
    () =>
      pr
        ? collectMentionNames(
            participants(pr),
            pr.requestedReviewers?.filter((r) => !r.team).map((r) => r.login),
            pr.assignees?.map((a) => a.login)
          )
        : [],
    [pr]
  )
  const getReferences = useRepoReferenceGetter(repoPath)

  // One review thread — in the conversation, and under its line in the Files
  // tab. Stable while nothing it shows changes, so the Files tab's line blocks
  // (and the diff under them) are not rebuilt for an unrelated re-render.
  const replyRef = useRef(replyToThread)
  replyRef.current = replyToThread
  const changeRef = useRef({ save: saveCommentEdit, remove: askDeleteComment })
  changeRef.current = { save: saveCommentEdit, remove: askDeleteComment }
  const web = remoteWebUrl(remoteUrl)
  // `#12` / `!12` / `AB#12` get a hover card with the title (components/ReferenceLink.tsx).
  const refHost = useMemo(() => getReferenceHost(remoteUrl, provider), [remoteUrl, provider])
  // A pasted or dropped file goes to the host, where it has an upload API (lib/prAttachments.ts).
  const attachScope = useMemo<CommentAttachScope | null>(
    () =>
      canAttachToPrComments(provider)
        ? {
            attach: async (file, placeholder) => {
              view.uploads.active.add(placeholder)
              setUploads(view.uploads.active.size)
              let markdown = ''
              try {
                const bytes = new Uint8Array(await file.arrayBuffer())
                markdown = await hostingApi.prUploadAttachment(repoPath, remoteUrl, tokens, number, file.name, bytes)
              } finally {
                settleUpload(view, placeholder, markdown)
              }
            },
            subscribe: (listener) => {
              view.uploads.listeners.add(listener)
              return () => void view.uploads.listeners.delete(listener)
            }
          }
        : null,
    [provider, repoPath, remoteUrl, tokens, number, view]
  )
  // The page's own copies: the comment is kept here while its box is on another
  // section, and an upload started before leaving the page may end on this one.
  useEffect(() => {
    const onSettled: UploadListener = (placeholder, markdown) => {
      setUploads(view.uploads.active.size)
      setComment((c) => replaceUploadPlaceholder(c, placeholder, markdown))
      setOrphans(view.orphans)
    }
    view.uploads.listeners.add(onSettled)
    setUploads(view.uploads.active.size)
    return () => void view.uploads.listeners.delete(onSettled)
  }, [view])
  const loadRef = useRef(load)
  loadRef.current = load
  // Before the first paint: a send that ends sooner would find nobody to tell.
  useLayoutEffect(() => {
    let isSentElsewhere = view.isSending
    const onSent = (): void => {
      setPending(view.pending)
      setComment(view.comment)
      setLineDraft(view.lineDraft)
      if (!view.comment.trim()) setComposerOpen(false)
      setIsSendingElsewhere(false)
      // The page that sent it reads the pull request again; it is not this one.
      if (isSentElsewhere) void loadRef.current()
      isSentElsewhere = false
    }
    view.sendListeners.add(onSent)
    // It may have ended between the first draw and this.
    if (!isSentElsewhere) setIsSendingElsewhere(false)
    return () => void view.sendListeners.delete(onSent)
  }, [view])
  const linkOptions = getReferenceAutolinkOptions(refHost)
  const threadCard = useCallback(
    (th: PrReviewThread, withLocation: boolean): React.JSX.Element | null =>
      pr ? (
        <ReviewThreadCard
          key={th.rootId}
          thread={th}
          pr={pr}
          web={web}
          linkOptions={linkOptions}
          withLocation={withLocation}
          canReply={canReplyInThread}
          rootMissing={isThreadRootMissing(provider, th)}
          drafts={replyDrafts}
          editDrafts={editDrafts}
          onReply={(text) => replyRef.current(th, text)}
          onSaveEdit={(handle, text) => changeRef.current.save(handle, text)}
          onDelete={(handle, firstWithReplies) => changeRef.current.remove(handle, firstWithReplies)}
          busy={busy}
          mentions={mentions}
          getReferences={getReferences}
        />
      ) : null,
    [pr, web, linkOptions, canReplyInThread, provider, busy, mentions, getReferences]
  )
  const renderFileThread = useCallback((th: PrReviewThread) => threadCard(th, false), [threadCard])

  // Hand the preview page the remote this PR's repository is actually behind —
  // matching on URL, since a repo may have several remotes configured.
  const previewLocally = (): void => {
    const remote = remoteForPrUrl(useRepoStore.getState().repos[repoPath]?.remotes ?? [], remoteUrl)
    openPrPreview({ repoPath, number, remote })
  }
  // The same match, live, for the branch links: a remote added while the page
  // is open makes them usable without a reload.
  const repoRemotes = useRepoStore((s) => s.repos[repoPath]?.remotes)
  const branchRemote = useMemo(() => remoteForPrUrl(repoRemotes ?? [], remoteUrl), [repoRemotes, remoteUrl])
  const currentBranch = useRepoStore((s) => s.repos[repoPath]?.branches.current)
  // The branches the target can move to: the host's, as this clone last fetched them.
  const remoteBranches = useRepoStore((s) => s.repos[repoPath]?.branches.remotes)
  const prTarget = pr?.target ?? ''
  const targetOptions: RefOption[] = useMemo(
    () =>
      getPrTargetOptions(remoteBranches ?? [], branchRemote, { source: prSource, target: prTarget }).map((value) => ({
        value,
        kind: 'remote' as const
      })),
    [remoteBranches, branchRemote, prSource, prTarget]
  )
  // A PR page restored before its repository was read has no remotes to match
  // yet: that is "not loaded", not "no remote", and a click loads it first.
  const repoLoaded = useRepoStore((s) => !!s.repos[repoPath])
  const canGo = !!branchRemote || !repoLoaded
  // Why a "go to branch" control does nothing, or what it does. Shared by the
  // header buttons and the Branches field so the two never disagree.
  const branchGoTitle = (name: string, inFork: boolean, key: TranslationKey): string =>
    inFork
      ? t('prPage.forkBranchHint')
      : branchRemote
        ? interp(t(key), { branch: name })
        : !repoLoaded
          ? interp(t('prPage.checkoutAfterLoad'), { branch: name })
          : interp(t('prPage.noRemoteForBranch'), { url: remoteUrl })
  const goToBranch = async (name: string): Promise<void> => {
    if (!useRepoStore.getState().repos[repoPath]) await useRepoStore.getState().ensure(repoPath)
    const remote = remoteForPrUrl(useRepoStore.getState().repos[repoPath]?.remotes ?? [], remoteUrl)
    if (!remote) {
      toast('info', interp(t('prPage.noRemoteForBranch'), { url: remoteUrl }))
      return
    }
    await repoActions.checkoutPrBranch(repoPath, name, remote)
  }

  const aiEnabled = useSettingsStore((s) => s.activeAI().enabled !== false)
  const allAIReviews = useAIReviewsStore((s) => s.reviews)
  const aiReviews = useMemo(
    () => getPrReviews(sortReviews(Object.values(allAIReviews)), repoPath, remoteUrl, number),
    [allAIReviews, repoPath, remoteUrl, number]
  )
  const aiReviewStart: ReviewStart = { kind: 'pr', repoPath, remoteUrl, number }
  const isStartingReview = useAIReviewsStore((s) => !!s.starting[getReviewStartKey(aiReviewStart)])
  const isReviewing = isStartingReview || aiReviews.some(isReviewActive)
  const lastAiReview = aiReviews.find((r) => r.status === 'done')
  const aiBlocking = countBySeverity(lastAiReview?.findings ?? []).blocking
  // The tab shows it from the first second; the review itself goes on in main.
  const reviewWithAi = (): void => {
    setSection('reviews')
    // The newest round: the one starting, or the one under way.
    setAiPlace({ reviewId: null, publishingId: null })
    if (!isReviewing) void startAIReview(aiReviewStart)
  }
  const showAiPlace = (place: PrReviewPlace): void => {
    setAiPlace(place)
    // Another round, or the way to publish it, starts at its top.
    requestAnimationFrame(() => {
      const body = bodyRef.current
      const page = body?.closest('.prp-page')
      const head = page?.querySelector('.prp-top')
      if (!body || !page || !head) return
      body.scrollTo({ top: 0 })
      // A narrow page scrolls as a whole, under its pinned head, with the merge card before the tab.
      page.scrollBy({ top: body.getBoundingClientRect().top - head.getBoundingClientRect().bottom })
    })
  }
  const showAiBlocking = (): void => {
    if (!lastAiReview) return
    useAIReviewsStore.getState().setReviewPlace(lastAiReview.id, { severity: 'blocking', query: '', path: '' })
    setSection('reviews')
    showAiPlace({ reviewId: lastAiReview.id, publishingId: null })
  }
  const showConversation = (): void => {
    // A review kept for later was written on the remembered state: the page's copies follow it.
    setPending(view.pending)
    setComment(view.comment)
    setSection('conversation')
  }

  const status = pr ? prStatus(pr) : null
  const canMerge = !!pr && pr.state === 'open' && !pr.merged
  // Only what the repository allows: a refused method would fail on the host after the click.
  const mergeMethods = getOfferedMergeMethods(pr?.mergeMethods, provider)
  const mergeMethod = getEffectiveMergeMethod(pickedMethod, mergeMethods)
  // A merge-check veto blocks the merge without being a conflict (Bitbucket Data Center).
  const blockers = pr?.mergeBlockers ?? []
  const refused = !!pr?.mergeRefused
  // Unmet requirements (reviews, checks, rules) block like a veto, unless the
  // viewer ticks the bypass box. A conflict or a merge-check veto is never bypassed.
  const unmet = !!pr?.requirementsUnmet
  const canBypass = !!pr?.canBypassRules && pr?.mergeable !== false && !blockers.length && !refused
  const bypassing = canBypass && bypassRules
  const mergeBlocked = pr?.mergeable === false || blockers.length > 0 || refused || (unmet && !bypassing)
  const counts = checks ? checkCounts(checks) : null
  // The host only says that it conflicts; which files, and where, is worked out here.
  const conflicts = usePrConflicts(
    { repoPath, remoteUrl, tokens, number, target: prTarget },
    canMerge && pr?.mergeable === false,
    fileFetches,
    revHead
  )
  const conflictMatch = useMemo(() => matchPrConflicts(files ?? [], conflicts.report), [files, conflicts.report])
  const resolveConflicts = async (): Promise<void> => {
    if (!useRepoStore.getState().repos[repoPath]) await useRepoStore.getState().ensure(repoPath)
    const remote = remoteForPrUrl(useRepoStore.getState().repos[repoPath]?.remotes ?? [], remoteUrl)
    if (!remote) {
      toast('info', interp(t('prPage.noRemoteForBranch'), { url: remoteUrl }))
      return
    }
    await repoActions.startPrConflictMerge(repoPath, remote, prSource, prTarget)
  }
  // The Checks tab (PrChecksSection.tsx): a failed test's file opens in the Files tab, whole-PR diff.
  const prFileNames = useMemo(() => files?.map((f) => f.filename) ?? null, [files])
  const [fileToOpen, setFileToOpen] = useState<PrFileRequest | null>(null)
  const clearFileToOpen = useCallback(() => setFileToOpen(null), [])
  const showPrFile = (file: string): void => {
    view.selectedFile = file
    // The Files tab reads that once, as it opens; already open, it is told.
    setFileToOpen({ file })
    setUpdateView(null)
    setSection('files')
  }
  // The sidebar's count leads here: the list narrowed to the conflicts, on the first of them.
  const showConflictFiles = (): void => {
    const first = files?.find((f) => conflictMatch.byFile.has(f.filename))
    if (first) {
      showPrFile(first.filename)
      setFileToOpen({ file: first.filename, conflictsOnly: true })
      return
    }
    setUpdateView(null)
    setSection('files')
  }
  const reloadChecks = (): Promise<void> =>
    hostingApi.prChecks(repoPath, remoteUrl, tokens, number).then(saveChecks, () => undefined)
  const reviewers = pr ? reviewerStates(pr) : []
  const people = pr ? participants(pr) : []
  const mergeItems = pr
    ? getMergeChecklist(
        pr,
        reviewers,
        checksFailed ? 'failed' : (counts ?? 'loading'),
        countOpenThreads(pr.reviewThreads),
        // bitbucket.org's API has no such answer (bitbucketCloud.ts): "checking" would stay for good.
        resolveRemoteProvider(remoteUrl, serverRegistryOf(profiles))?.base !== BITBUCKET_CLOUD
      )
    : []
  const openMergeItems = getOpenMergeItems(mergeItems)
  // Asking again needs the reviewer's id on the host; on these two it is the login the review carries.
  const reviewToAskAgain =
    pr && (metaProvider === 'github' || metaProvider === 'forgejo') && canEditPrMeta(metaProvider, 'reviewers', pr)
      ? reviewers.find((r) => r.state === 'CHANGES_REQUESTED' && !r.team && r.login !== pr.viewer)?.login
      : undefined
  const askForNewReview = (login: string): void =>
    void savePrMeta({ field: 'reviewers', add: [login], remove: [] }, (ids) => ids.join(', '))
  const askToRequestNewReview = (login: string): void =>
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: interp(t('prMerge.askAgainTitle'), { name: login }),
      message: t('prMerge.askAgainHint'),
      confirmLabel: t('prMerge.askAgainConfirm'),
      onConfirm: () => confirmed.current.newReview(login)
    })
  /** Always asks, and names what is still open: the host may not stop the merge for it. */
  const mergeAsked = { state: JSON.stringify([openMergeItems, mergeBlocked, bypassing, mergeMethod, pr?.source, pr?.target]), head: revHead }
  const askToMerge = (): void => {
    if (!pr) return
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: interp(t(openMergeItems.length ? 'prMerge.confirmTitle' : 'prMerge.confirmTitleReady'), { number }),
      message: interp(t(openMergeItems.length ? 'prMerge.confirmMessage' : 'prMerge.confirmMessageReady'), {
        source: pr.source,
        target: pr.target,
        method: t(MERGE_METHOD_LABELS[mergeMethod])
      }),
      highlight: [pr.source, pr.target],
      body: openMergeItems.length > 0 && (
        <ul className="prp-confirm-list">
          {openMergeItems.map((i) => (
            <li key={i.id}>{i.key ? interp(t(i.key), i.vars ?? {}) : i.text}</li>
          ))}
        </ul>
      ),
      confirmLabel: t(bypassing ? 'prDetail.bypassMerge' : 'prDetail.merge'),
      onConfirm: () => confirmed.current.merge(mergeAsked)
    })
  }
  /**
   * What a confirmation runs. The page keeps loading under an open question, so
   * this is read when the answer comes: the same state goes ahead, and a changed
   * one is asked again instead of acting on what was true at the click.
   */
  const answerConfirmation = (
    asked: AskedState,
    now: AskedState,
    canStillRun: boolean,
    run: () => void,
    ask: () => void
  ): void => {
    if (!canStillRun) return toast('info', t('prPage.unavailableWhileAsking'))
    // A commit only now known is news to held line comments, which are placed on it; to nothing else.
    const moved = asked.head !== now.head && (asked.head ? !!now.head : pending.length > 0)
    if (asked.state === now.state && !moved) return run()
    toast('info', t('prPage.changedWhileAsking'))
    ask()
  }
  const confirmed = useRef({
    merge: (_asked: AskedState): void => undefined,
    newReview: (_login: string): void => undefined,
    review: (_event: PrReviewEvent, _asked: AskedState): void => undefined
  })
  confirmed.current = {
    newReview: (login) =>
      login === reviewToAskAgain ? askForNewReview(login) : toast('info', t('prPage.unavailableWhileAsking')),
    merge: (asked) => answerConfirmation(asked, mergeAsked, canMerge && !mergeBlocked, merge, askToMerge),
    review: (event, asked) => answerConfirmation(asked, reviewAsked, event !== 'COMMENT' || pending.length > 0, () => review(event), () => askToReview(event))
  }
  // Text or held comments keep it open: a draft is never folded out of sight.
  const isComposerOpen = composerOpen || !!comment.trim() || pending.length > 0
  const pendingNote = pending.length > 0 && (
    <p className="prp-pending-footer" role="status">
      <ListPlus size={12} aria-hidden="true" />{' '}
      {pending.length === 1 ? t('prPage.pendingFooterOne') : interp(t('prPage.pendingFooter'), { n: pending.length })}
    </p>
  )
  const conversationCount = pr ? pr.comments.length + pr.reviewThreads.length : 0
  // "New since your last visit" (lib/prVisits.ts): read once when the page opens,
  // so the marker stays put while reading; recorded when the page is left or closed.
  const visitKey = getPrVisitKey(remoteUrl, number)
  const lastVisit = useMemo(() => getLastVisit(visitKey), [visitKey])
  const visited = useRef(false)
  useEffect(() => {
    visited.current = false
    // Quitting or reloading with the page open unmounts nothing: the visit is
    // recorded as the window goes too, and sent at once (stores/settings.ts).
    const leave = (): void => {
      if (!visited.current) return
      visited.current = false
      recordVisit(visitKey, Date.now())
      sendPendingSettingsSave()
    }
    window.addEventListener('beforeunload', leave)
    return () => {
      window.removeEventListener('beforeunload', leave)
      if (visited.current) recordVisit(visitKey, Date.now())
    }
  }, [visitKey])
  useEffect(() => {
    if (pr) visited.current = true
  }, [pr])
  // Opened from anywhere, not only its notification: the bell stops counting it.
  // Said again when a reload brings a push, now read here too.
  const hasLoaded = !!pr
  useEffect(() => {
    if (hasLoaded) markPrNotificationsSeen({ repoPath, remoteUrl, number, headSha: filesRevision?.headSha })
  }, [hasLoaded, repoPath, remoteUrl, number, filesRevision?.headSha])
  // The conversation's timeline places the pushes, so the commits are read with it too.
  const commits = usePrCommits(repoPath, remoteUrl, tokens, number, section === 'commits' || section === 'conversation', reloads)
  // A truncated list is not the whole count: the detail's own number, when it says more.
  const commitCount = commits.list?.truncated
    ? Math.max(commits.list.commits.length, pr?.commits ?? 0)
    : (commits.list?.commits.length ?? pr?.commits)
  const fileCount = files?.length ?? pr?.changedFiles
  const sizeSentence =
    commitCount && fileCount
      ? interp(t('prPage.size'), {
          commits: interp(t(commitCount === 1 ? 'prPage.sizeCommitOne' : 'prPage.sizeCommits'), { n: commitCount }),
          files: interp(t(fileCount === 1 ? 'prPage.sizeFileOne' : 'prPage.sizeFiles'), { n: fileCount })
        })
      : null
  // The Updates tab (PrUpdatesSection.tsx): read with the page, for its "1 new".
  const updates = usePrUpdates(repoPath, remoteUrl, tokens, number, refreshes)
  const updatesSeen = usePrUpdatesSeen(remoteUrl, number, updates.list, section === 'updates')
  // One update's own changes, shown in the Files tab instead of the whole PR's.
  const [updateView, setUpdateView] = useState<UpdateDiffView | null>(() => (view.updateView as UpdateDiffView | null) ?? null)
  useEffect(() => {
    view.updateView = updateView
  }, [view, updateView])

  // The page body's scroll, per tab: written as it scrolls, put back once the
  // tab's content is there (after a remount, or on coming back to the tab).
  const bodyRef = useRef<HTMLDivElement>(null)
  const restoreScroll = useRef<Section | null>(section)
  useEffect(() => {
    restoreScroll.current = section
  }, [section])
  const sectionReady =
    !loading &&
    !!pr &&
    (section === 'conversation' ||
      section === 'reviews' ||
      (section === 'commits' && !!commits.list) ||
      (section === 'updates' && !!updates.list) ||
      (section === 'files' && !!files) ||
      (section === 'checks' && !!checks))
  // A tab whose data failed never becomes ready: stop waiting, so its scroll is recorded again.
  const sectionFailed =
    !loading &&
    (!!error ||
      !pr ||
      (section === 'commits' && !!commits.error && !commits.list) ||
      (section === 'updates' && !!updates.error && !updates.list))
  useEffect(() => {
    if (sectionFailed && restoreScroll.current === section) restoreScroll.current = null
  }, [sectionFailed, section])
  useEffect(() => {
    const el = bodyRef.current
    if (!el || !sectionReady || restoreScroll.current !== section) return
    restoreScroll.current = null
    return restoreScrollTop(el, view.scroll[section] ?? 0)
  }, [sectionReady, section, view])
  const updateDiff = usePrUpdateDiff(repoPath, remoteUrl, tokens, number, updateView)
  // In an update's own diff an image compares the update's two heads, not the merge base.
  const updateImageSource = useMemo<PrImageSource | null>(() => {
    if (!updateView) return null
    const ends: PrDiffCommits = { baseSha: updateView.compare.from.sha, headSha: updateView.compare.to.sha, baseKind: 'mergeBase' }
    return { ...imageSource, getCommits: () => Promise.resolve(ends) }
  }, [updateView, imageSource])

  const content = (
    <div className="prp-frame">
      <div className="prp-page">
        <div className="prp-main">
          {/* One block, so the stacked layout can pin it whole (see .prp-top). */}
          <div className="prp-top">
            <PrNavBar page={page} />
            <header className="prp-head">
              <div className="prp-headline">
                <h2>
                  {pr?.title ?? page.title} <span className="prp-num">#{number}</span>
                  {status && <span className={`prp-state prp-${status}`}>{t(STATUS_KEY[status])}</span>}
                </h2>
                {pr && (
                  <p className="prp-sub">
                    {interpNodes(
                      t(status === 'merged' ? 'prPage.headMerged' : status === 'closed' ? 'prPage.headClosed' : 'prPage.wantsToMerge'),
                      { author: <strong>{pr.author}</strong>, source: <code>{pr.source}</code>, target: <code>{pr.target}</code> }
                    )}
                    {sizeSentence && ` ${sizeSentence}`}
                  </p>
                )}
              </div>
              <div className="prp-head-actions">
                {/* Each action its own hue (Settings → Themes → Icon colours, lib/iconTone.ts). */}
                <button className="icon-btn" data-tone="refresh" title={t('prPage.refresh')} onClick={() => {
                    setRefreshes((n) => n + 1)
                    trackPending('refresh', () => load('refresh'))
                  }} disabled={busy} aria-busy={isPending('refresh')}>
                  <RefreshCw size={14} className={isPending('refresh') ? 'spin' : undefined} />
                </button>
                {aiEnabled && pr && (
                  <button type="button" className="btn primary small" aria-busy={isReviewing} title={t('aiReviews.reviewWithAiHint')} onClick={reviewWithAi}>
                    {isReviewing ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}{' '}
                    {t(isReviewing ? 'aiReviews.reviewing' : 'aiReviews.reviewWithAi')}
                  </button>
                )}
                <button className="icon-btn" data-tone="preview" title={t('prPreview.open')} onClick={previewLocally}>
                  <GitPullRequestArrow size={14} />
                </button>
                {pr && (
                  <>
                    <BranchGoButton
                      title={branchGoTitle(pr.source, !!pr.sourceRepo, 'prPage.goToSource')}
                      usable={!pr.sourceRepo && canGo}
                      onGo={() => void goToBranch(pr.source)}
                      icon={<GitBranch size={14} />}
                      tone="source"
                    />
                    <BranchGoButton
                      title={branchGoTitle(pr.target, false, 'prPage.goToTarget')}
                      usable={canGo}
                      onGo={() => void goToBranch(pr.target)}
                      icon={<Target size={14} />}
                      tone="target"
                    />
                  </>
                )}
                {pr && (
                  // No tone: leaving the app is not one of the page's own actions, so it stays grey.
                  <button className="icon-btn" title={t('common.openInBrowser')} onClick={() => void shellApi.openExternal(pr.url)}>
                    <ExternalLink size={14} />
                  </button>
                )}
                {pr && (
                  <button
                    className="icon-btn"
                    title={t('prDetail.copyLink')}
                    aria-label={t('prDetail.copyLink')}
                    onClick={() => {
                      void navigator.clipboard.writeText(pr.url)
                      toast('success', t('prDetail.linkCopied'))
                    }}
                  >
                    <Link2 size={14} />
                  </button>
                )}
              </div>
            </header>

            <nav className="prp-tabs" role="tablist">
              <SectionTab id="conversation" active={section} onPick={setSection} icon={<MessageSquare size={13} />} label={t('prPage.tabConversation')} count={conversationCount} />
              <SectionTab id="commits" active={section} onPick={setSection} icon={<GitCommitHorizontal size={13} />} label={t('prPage.tabCommits')} count={commitCount} />
              <SectionTab
                id="updates"
                active={section}
                onPick={setSection}
                icon={<History size={13} />}
                label={t('prUpdates.tab')}
                count={updates.list?.updates.length}
                newCount={updatesSeen.unseen.size}
              />
              <SectionTab id="files" active={section} onPick={setSection} icon={<FileDiff size={13} />} label={t('prPage.tabFiles')} count={files?.length ?? pr?.changedFiles} />
              <SectionTab id="checks" active={section} onPick={setSection} icon={<CircleDot size={13} />} label={t('prPage.tabChecks')} count={checks?.length} failCount={counts?.fail} />
              {(aiEnabled || aiReviews.length > 0) && (
                <SectionTab
                  id="reviews"
                  active={section}
                  onPick={setSection}
                  icon={<Sparkles size={13} />}
                  label={t('aiReviews.title')}
                  badge={<PrAIReviewBadge reviews={aiReviews} />}
                />
              )}
            </nav>
          </div>

          <div
            className="prp-body"
            ref={bodyRef}
            onScroll={(e) => {
              // Not while a tab waits to be put back: its first frames are another tab's height.
              if (restoreScroll.current === null) view.scroll[section] = e.currentTarget.scrollTop
            }}
          >
            <PrUnsentItemComment repoPath={repoPath} remoteUrl={remoteUrl} tokens={tokens} number={number} title={pr?.title ?? page.title} />
            {orphans.length > 0 && (
              <PrOrphanDrafts
                orphans={orphans}
                onDismiss={(id) => {
                  view.orphans = view.orphans.filter((o) => o.id !== id)
                  setOrphans(view.orphans)
                }}
              />
            )}
            {loading ? (
              <div className="prd-empty">
                <Loader2 size={15} className="spin" /> {t('prDetail.loading')}
              </div>
            ) : error ? (
              <div className="prd-error">{readableError(error, t, interp)}</div>
            ) : !pr ? null : section === 'reviews' ? (
              <PrAIReviews
                reviews={aiReviews}
                isStarting={isStartingReview}
                canStart={aiEnabled}
                onStart={reviewWithAi}
                place={aiPlace}
                onPlace={showAiPlace}
                onOpenLine={(line) => {
                  view.lineToReveal = line
                  view.diffScroll = null
                  showPrFile(line.file)
                }}
                onOpenConversation={showConversation}
                onPublished={(isOnScreen) => {
                  // On the remembered state too: the page may be closed by the time it is sent.
                  view.aiReview = { ...view.aiReview, publishingId: null }
                  setAiPlace((cur) => ({ ...cur, publishingId: null }))
                  if (isOnScreen) setSection('conversation')
                  // The comments just sent are read back.
                  void load()
                }}
              />
            ) : section === 'conversation' ? (
              <PrConversationTimeline
                pr={pr}
                commits={commits.list?.commits ?? null}
                lastVisit={lastVisit}
                renderMarkdown={(body, bodyHtml) => (
                  <RemoteMarkdown body={showMentionNames(body, pr)} bodyHtml={bodyHtml} repoWebUrl={web} linkOptions={linkOptions} />
                )}
                renderComment={(c, head) => (
                  <EditableComment
                    handle={c.handle}
                    body={c.body}
                    edited={c.edited}
                    mine={isMyComment(c, pr)}
                    headClassName="prp-card-head prt-head"
                    bodyClassName="prp-card-body"
                    head={head}
                    rendered={<RemoteMarkdown body={showMentionNames(c.body, pr)} bodyHtml={c.bodyHtml} repoWebUrl={web} linkOptions={linkOptions} />}
                    drafts={editDrafts}
                    busy={busy}
                    mentions={mentions}
                    getReferences={getReferences}
                    hasUnsentText={NEVER_LOST}
                    onSave={saveCommentEdit}
                    onDelete={(handle) => askDeleteComment(handle, !!c.hasReplies)}
                  />
                )}
                renderThread={(th) => threadCard(th, false)}
                onViewInFiles={(path) => {
                  // The Files tab opens on the file it remembers: this one, from its top.
                  view.selectedFile = path
                  view.diffScroll = null
                  setUpdateView(null)
                  setSection('files')
                }}
                onOpenCommits={() => setSection('commits')}
              />
            ) : section === 'commits' ? (
              <PrCommitsSection
                repoPath={repoPath}
                remoteUrl={remoteUrl}
                pr={pr}
                list={commits.list}
                error={commits.error}
                lastVisit={lastVisit}
              />
            ) : section === 'updates' ? (
              <PrUpdatesSection
                list={updates.list}
                error={updates.error}
                seen={updatesSeen}
                onViewChanges={(update, compare, numbering) => {
                  setUpdateView({ update, compare, numbering })
                  setSection('files')
                }}
              />
            ) : section === 'files' ? (
              updateView ? (
                <>
                  <PrUpdateDiffBanner
                    repoPath={repoPath}
                    remoteUrl={remoteUrl}
                    pr={pr}
                    view={updateView}
                    state={updateDiff.state}
                    onRetry={updateDiff.retry}
                    onShowAll={() => setUpdateView(null)}
                  />
                  {updateDiff.state.status === 'ready' && updateDiff.state.files.length > 0 && (
                    <FilesSection
                      // A fresh list per update: its selection belongs to one diff.
                      key={updateView.update.id}
                      files={updateDiff.state.files}
                      viewed={viewed}
                      changedSinceViewed={changedSinceViewed}
                      onToggleViewed={toggleViewed}
                      onSetFilesViewed={setFilesViewed}
                      repoPath={repoPath}
                      prUrl={pr.url}
                      threads={NO_THREADS}
                      renderThread={renderFileThread}
                      lineDraft={null}
                      lineDraftText={lineDraftText}
                      onOpenLineDraft={openLineDraft}
                      onCancelLineDraft={cancelLineDraft}
                      onPostLineDraft={postLineDraft}
                      busy={busy}
                      mentions={mentions}
                      getReferences={getReferences}
                      lineCommentsOff
                      imageSource={updateImageSource}
                      view={view}
                      prSource={pr.source}
                    />
                  )}
                </>
              ) : files === null ? (
                <div className="prd-empty">
                  <Loader2 size={15} className="spin" /> {fetchingCommits ? t('prPage.fetchingPrCommits') : t('prDetail.loading')}
                </div>
              ) : files.length === 0 ? (
                <p className="prp-muted prp-pad">{t('prPage.noFiles')}</p>
              ) : (
                <>
                {pending.length > 0 && (
                  <p className="prp-side-note prp-files-banner prp-pending-banner" role="status">
                    <ListPlus size={12} aria-hidden="true" />{' '}
                    {pending.length === 1
                      ? t('prPage.pendingBannerOne')
                      : interp(t('prPage.pendingBanner'), { n: pending.length })}{' '}
                    <button type="button" className="btn ghost tiny" onClick={() => setSection('conversation')}>
                      {t('prPage.pendingFinish')}
                    </button>
                  </p>
                )}
                {(fetchingCommits || filesTruncated) && (
                  <p className="prp-side-note prp-files-banner" role="status">
                    {fetchingCommits && <Loader2 size={12} className="spin" aria-hidden="true" />}{' '}
                    {fetchingCommits ? t('prPage.fetchingPrCommits') : interp(t('prPage.filesTruncated'), { n: String(files.length) })}
                  </p>
                )}
                <PrConflictsOutside conflicts={conflictMatch.outside} />
                <FilesSection
                  files={files}
                  viewed={viewed}
                  changedSinceViewed={changedSinceViewed}
                  onToggleViewed={toggleViewed}
                  onSetFilesViewed={setFilesViewed}
                  repoPath={repoPath}
                  prUrl={pr.url}
                  threads={pr.reviewThreads}
                  conflicts={conflictMatch.byFile}
                  prTarget={pr.target}
                  fileToOpen={fileToOpen}
                  onFileOpened={clearFileToOpen}
                  renderThread={renderFileThread}
                  lineDraft={lineDraft}
                  lineDraftText={lineDraftText}
                  onOpenLineDraft={openLineDraft}
                  onCancelLineDraft={cancelLineDraft}
                  onPostLineDraft={postLineDraft}
                  pending={pending}
                  onQueueLineDraft={queueLineDraft}
                  onEditPending={editPending}
                  onRemovePending={removePending}
                  busy={busy}
                  mentions={mentions}
                  getReferences={getReferences}
                  imageSource={imageSource}
                  view={view}
                  prSource={pr.source}
                  onFileDiffRead={takeFileDiff}
                  onReloadFiles={reloadFiles}
                />
                </>
              )
            ) : checks === null ? (
              <div className="prd-empty">
                <Loader2 size={15} className="spin" /> {t('prDetail.loading')}
              </div>
            ) : checks.length === 0 ? (
              <p className="prp-muted prp-pad">{t('prPage.noChecks')}</p>
            ) : (
              <PrChecksSection
                checks={checks}
                repoPath={repoPath}
                remoteUrl={remoteUrl}
                tokens={tokens}
                prFiles={prFileNames}
                onShowFile={showPrFile}
                onReloadChecks={reloadChecks}
              />
            )}
          </div>

          {/* Fixed under the scrolling conversation, so answering never means scrolling to its end.
              One line until it is wanted: an open editor would take a third of a small window. */}
          {!loading && !error && pr && section === 'conversation' && (
            <footer className="prp-footer">
              {!isComposerOpen ? (
                <button type="button" className="prp-composer-closed" onClick={() => setComposerOpen(true)}>
                  <MessageSquare size={15} aria-hidden="true" /> {t('prPage.writeComment')}
                </button>
              ) : (
                <section className="prp-composer">
                  <MarkdownEditor
                    // Only when asked for: a restored draft must not steal the focus as the page opens.
                    autoFocus={composerOpen}
                    placeholder={t('prDetail.commentPlaceholder')}
                    value={comment}
                    onChange={(text) => {
                      // Emptying a restored draft must not fold the box under the reader's cursor.
                      setComposerOpen(true)
                      setComment(text)
                    }}
                    mentions={mentions}
                    getReferences={getReferences}
                    // Leaving for the guide unmounts the page: every box on it counts.
                    hasUnsentText={NEVER_LOST}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault()
                        if (!busy) submitComment()
                      }
                    }}
                  />
                  {pendingNote}
                  <div className="prp-composer-actions">
                    {!comment.trim() && !pending.length && (
                      <button type="button" className="btn ghost" onClick={() => setComposerOpen(false)}>
                        {t('common.cancel')}
                      </button>
                    )}
                    <button className="btn primary" onClick={submitComment} disabled={busy || (!comment.trim() && !pending.length)}>
                      {pending.length ? t('prPage.submitReview') : t('prDetail.comment')}
                    </button>
                  </div>
                </section>
              )}
            </footer>
          )}
        </div>

        <SidePaneHandle pane="prSide" />
        <aside className="prp-side" style={{ width: prSideWidth }}>
          {pr && (
            <>
              {canMerge && (
                <section className="prp-side-card prp-merge">
                  <h3>{t('prMerge.title')}</h3>
                  {/* Ticking the bypass box does not make the host allow the merge: the sentence says what it says. */}
                  <PrMergeChecklist
                    items={mergeItems}
                    openCount={openMergeItems.length}
                    summaryKey={getMergeSummaryKey(pr, openMergeItems.length, mergeBlocked || unmet)}
                  />
                  {aiBlocking > 0 && (
                    <div className="air-merge-note">
                      <strong>{interp(t(aiBlocking === 1 ? 'aiReviews.mergeNoteOne' : 'aiReviews.mergeNote'), { n: aiBlocking })}</strong>
                      <p className="prp-side-hint">{t('aiReviews.mergeNoteHint')}</p>
                      <button type="button" className="btn ghost small" onClick={showAiBlocking}>
                        {t('aiReviews.seeInReview')}
                      </button>
                    </div>
                  )}
                {pr.mergeable === false && (
                  <>
                    <PrConflictSummary
                      report={conflicts.report}
                      loading={conflicts.loading || fileFetches === 0}
                      target={pr.target}
                      onOpenFiles={showConflictFiles}
                      onResolve={pr.sourceRepo ? undefined : () => trackPending('resolve', resolveConflicts)}
                      resolveHint={
                        pr.sourceRepo
                          ? t('prConflicts.resolveFork')
                          : interp(t('prConflicts.resolveTitle'), { source: pr.source, target: pr.target })
                      }
                      busy={busy || isPending('resolve')}
                    />
                  </>
                )}
                  {reviewToAskAgain && (
                    <button
                      type="button"
                      className="btn primary prp-wide"
                      title={t('prMerge.askAgainHint')}
                      onClick={() => askToRequestNewReview(reviewToAskAgain)}
                      disabled={busy}
                    >
                      <RefreshCw size={14} /> {interp(t('prMerge.askAgain'), { name: reviewToAskAgain })}
                    </button>
                  )}
                  <label className="prp-method">
                    <span>{t('prMerge.method')}</span>
                    <select value={mergeMethod} onChange={(e) => setPickedMethod(e.target.value as PrMergeMethod)}>
                      {mergeMethods.map((m) => (
                        <option key={m} value={m}>
                          {t(MERGE_METHOD_LABELS[m])}
                        </option>
                      ))}
                    </select>
                  </label>
                  {canBypass && (
                    <div className="prp-bypass">
                      <label title={t('prDetail.bypassRulesHint')}>
                        <input
                          type="checkbox"
                          checked={bypassRules}
                          onChange={(e) => setBypassRules(e.target.checked)}
                          disabled={busy}
                        />
                        {t('prDetail.bypassRules')}
                      </label>
                      {/* Azure DevOps records a reason with the override; the other hosts take none. */}
                      {bypassing && provider === 'azure' && (
                        <input
                          type="text"
                          value={bypassReason}
                          onChange={(e) => setBypassReason(e.target.value)}
                          placeholder={t('prDetail.bypassReason')}
                          maxLength={500}
                          disabled={busy}
                        />
                      )}
                    </div>
                  )}
                  <button
                    className={`btn prp-wide ${bypassing ? 'danger' : openMergeItems.length ? 'ghost' : 'primary'}`}
                    onClick={askToMerge}
                    disabled={busy || mergeBlocked}
                  >
                    {busy ? <Loader2 size={14} className="spin" /> : <GitMerge size={14} />}{' '}
                    {t(bypassing ? 'prDetail.bypassMerge' : openMergeItems.length && !mergeBlocked ? 'prMerge.mergeAnyway' : 'prDetail.merge')}
                  </button>
                  <div className="prp-side-actions">
                    <button
                      className="btn ghost small"
                      onClick={() => askToSetDraft(!pr.draft)}
                      disabled={busy}
                      title={t(pr.draft ? 'prDetail.markReadyHint' : 'prDetail.moveToDraftHint')}
                    >
                      {pr.draft ? <Eye size={13} /> : <FilePen size={13} />}{' '}
                      {t(pr.draft ? 'prDetail.markReady' : 'prDetail.moveToDraft')}
                    </button>
                    <button className="btn ghost small danger" onClick={closePullRequest} disabled={busy} title={t('prDetail.closePrHint')}>
                      <GitPullRequestClosed size={13} /> {t('prDetail.closePr')}
                    </button>
                  </div>
                </section>
              )}

              {(canMerge || pending.length > 0) && (
                <section className="prp-side-card prp-review">
                  <h3>{t('prReview.title')}</h3>
                  <p className="prp-side-hint">{t(comment.trim() ? 'prReview.hintWithComment' : 'prReview.hint')}</p>
                  {pendingNote}
                  <div className="prp-side-actions">
                    <button className="btn ghost prd-reject" onClick={() => askToReview('REQUEST_CHANGES')} disabled={busy}>
                      <X size={14} /> {t('prDetail.requestChanges')}
                    </button>
                    <button className="btn ghost prd-approve" onClick={() => askToReview('APPROVE')} disabled={busy}>
                      <Check size={14} /> {t('prDetail.approve')}
                    </button>
                    {pending.length > 0 && (
                      <button className="btn ghost" onClick={submitComment} disabled={busy}>
                        {t('prPage.submitReview')}
                      </button>
                    )}
                  </div>
                </section>
              )}

              <section className="prp-side-card prp-details">
              <h3>{t('prPage.details')}</h3>
              <Field label={t('prPage.author')}>
                <span className="prp-person">
                  <Avatar login={pr.author} avatars={pr.avatars} />
                  {pr.author}
                </span>
                {pr.createdAt && <div className="prp-side-note">{interp(t('prPage.openedOn'), { date: fmtDate(pr.createdAt) })}</div>}
              </Field>

              <Field label={t('prPage.status')}>
                <div>{status && t(STATUS_KEY[status])}</div>
                {pr.merged && pr.mergedAt && (
                  <div className="prp-side-note">
                    {pr.mergedBy
                      ? interp(t('prPage.mergedByOn'), { who: pr.mergedBy, date: fmtDate(pr.mergedAt) })
                      : interp(t('prPage.mergedOn'), { date: fmtDate(pr.mergedAt) })}
                  </div>
                )}
                {!pr.merged && pr.state === 'closed' && pr.closedAt && (
                  <div className="prp-side-note">{interp(t('prPage.closedOn'), { date: fmtDate(pr.closedAt) })}</div>
                )}
                {!pr.merged && pr.state === 'closed' && canReopen && (
                  <button className="btn ghost small prp-reopen" onClick={reopenPullRequest} disabled={busy}>
                    <GitPullRequest size={13} /> {t('prDetail.reopenPr')}
                  </button>
                )}
              </Field>

              <Field label={t('prPage.reviewers')} action={metaEditButton('reviewers')}>
                {metaField === 'reviewers' ? (
                  metaEditor('reviewers')
                ) : reviewers.length === 0 ? (
                  <span className="issue-none">{t('prPage.noReviewers')}</span>
                ) : (
                  <ul className="prp-list">
                    {reviewers.map((r) => (
                      <li key={r.login} className="prp-person" title={t(REVIEW_KEY[r.state])}>
                        {r.team ? <Users size={14} className="prp-team" /> : <Avatar login={r.login} avatars={pr.avatars} />}
                        <span className="prp-person-name">{r.login}</span>
                        {r.state === 'APPROVED' || r.state === 'CHANGES_REQUESTED' ? (
                          <PrReviewerVerdict state={r.state} />
                        ) : (
                          <ReviewIcon state={r.state} />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Field>

              {pr.assignees !== undefined && (
                <Field label={t('prPage.assignees')} action={metaEditButton('assignees')}>
                  {metaField === 'assignees' ? (
                    metaEditor('assignees')
                  ) : pr.assignees.length === 0 ? (
                    <span className="issue-none">{t('common.none')}</span>
                  ) : (
                    <ul className="prp-list">
                      {pr.assignees.map((a) => (
                        <li key={a.login} className="prp-person">
                          <Avatar login={a.login} avatars={pr.avatars} />
                          <span className="prp-person-name">{a.login}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Field>
              )}

              {pr.labels !== undefined && (
                <Field label={t('prPage.labels')} action={metaEditButton('labels')}>
                  {metaField === 'labels' ? (
                    metaEditor('labels')
                  ) : pr.labels.length === 0 ? (
                    <span className="issue-none">{t('common.none')}</span>
                  ) : (
                    <span className="issue-labels">
                      {pr.labels.map((l) => {
                        const bg = labelColor(l.color)
                        return (
                          <span
                            key={l.name}
                            className="issue-label"
                            style={bg ? { background: bg, color: labelTextColor(bg) } : undefined}
                          >
                            {l.name}
                          </span>
                        )
                      })}
                    </span>
                  )}
                </Field>
              )}

              {pr.milestone !== undefined && (
                <Field label={t('prPage.milestone')}>
                  {pr.milestone ?? <span className="issue-none">{t('common.none')}</span>}
                </Field>
              )}

              <Field label={t('prPage.branches')}>
                <div className="prp-branches">
                  <PrBranchName
                    name={pr.source}
                    title={branchGoTitle(pr.source, !!pr.sourceRepo, 'prPage.checkoutBranch')}
                    usable={canGo}
                    onGo={() => void goToBranch(pr.source)}
                    // A fork's branch shares only its name with anything here.
                    isCurrent={!pr.sourceRepo && currentBranch === pr.source}
                    inFork={!!pr.sourceRepo}
                  />
                  <span className="prp-arrow">→</span>
                  {targetDraft === null ? (
                    <>
                      <PrBranchName
                        name={pr.target}
                        title={branchGoTitle(pr.target, false, 'prPage.checkoutBranch')}
                        usable={canGo}
                        onGo={() => void goToBranch(pr.target)}
                        isCurrent={currentBranch === pr.target}
                        inFork={false}
                      />
                      {/* Only an open pull request can still change where it lands. */}
                      {canMerge && (
                        <button
                          type="button"
                          className="icon-btn prp-target-edit"
                          title={t('prPage.changeTargetHint')}
                          aria-label={t('prPage.changeTarget')}
                          onClick={() => setTargetDraft(pr.target)}
                          disabled={busy}
                        >
                          <Pencil size={12} />
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="prp-target-picker">
                      <RefPicker
                        value={targetDraft}
                        options={targetOptions}
                        placeholder={t('prPage.targetPlaceholder')}
                        onChange={setTargetDraft}
                        onCommit={changePullRequestTarget}
                        showKind
                        kindIcon={<Target size={12} />}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        title={t('common.cancel')}
                        aria-label={t('common.cancel')}
                        onClick={() => setTargetDraft(null)}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )}
                </div>
                {targetDraft !== null && targetOptions.length === 0 && (
                  <div className="prp-side-note">
                    {branchRemote
                      ? interp(t('prPage.noOtherTargets'), { remote: branchRemote })
                      : interp(t('prPage.targetNoRemote'), { url: remoteUrl })}
                  </div>
                )}
                {pr.sourceRepo && (
                  <>
                    <div className="prp-side-note">{interp(t('prPage.fromFork'), { repo: pr.sourceRepo })}</div>
                    <div className="prp-side-note">
                      {t('prPage.forkBranchHint')}{' '}
                      <button type="button" className="prp-link" onClick={previewLocally}>
                        {t('prPreview.open')}
                      </button>
                    </div>
                  </>
                )}
              </Field>

              {hasIssueLinks(metaProvider) && (
                <Field
                  label={t('prPage.issues')}
                  action={
                    !editingIssues ? (
                      <button
                        type="button"
                        className="icon-btn prp-target-edit"
                        title={t('prPage.editIssues')}
                        aria-label={t('prPage.editIssues')}
                        onClick={() => setEditingIssues(true)}
                        disabled={busy}
                      >
                        <Pencil size={12} />
                      </button>
                    ) : undefined
                  }
                >
                  {editingIssues ? (
                    <PrIssueLinksEditor
                      key={number}
                      repoPath={repoPath}
                      remoteUrl={remoteUrl}
                      tokens={tokens}
                      linked={issueItems}
                      closesNothing={issueKeyword === 'closes' && (pr.state !== 'open' || !!pr.merged)}
                      busy={busy}
                      onSave={(change) => void savePrIssueLinks(change)}
                      onClose={() => setEditingIssues(false)}
                    />
                  ) : issueLinks.length === 0 ? (
                    <span className="issue-none">{t('common.none')}</span>
                  ) : (
                    <PrIssueLinksList
                      links={issueLinks}
                      items={issueItems}
                      onOpen={(id) => {
                        const web = remoteWebUrl(remoteUrl)
                        if (web) void shellApi.openExternal(`${web}/issues/${id}`)
                      }}
                    />
                  )}
                </Field>
              )}

              {/* Azure lists them only for a token that may read Work Items: without it the field stays hidden. */}
              {pr.workItems && (pr.workItems.length > 0 || metaProvider === 'azure') && (
                <Field
                  label={t('prPage.workItems')}
                  action={
                    metaProvider === 'azure' && !editingWorkItems ? (
                      <button
                        type="button"
                        className="icon-btn prp-target-edit"
                        title={t('prPage.editWorkItems')}
                        aria-label={t('prPage.editWorkItems')}
                        onClick={() => setEditingWorkItems(true)}
                        disabled={busy}
                      >
                        <Pencil size={12} />
                      </button>
                    ) : undefined
                  }
                >
                  {editingWorkItems ? (
                    <PrWorkItemsEditor
                      key={number}
                      repoPath={repoPath}
                      remoteUrl={remoteUrl}
                      azureToken={tokens.azure}
                      linked={pr.workItems}
                      busy={busy}
                      onSave={(change, items) => void savePrWorkItems(change, items)}
                      onClose={() => setEditingWorkItems(false)}
                    />
                  ) : pr.workItems.length === 0 ? (
                    <span className="issue-none">{t('common.none')}</span>
                  ) : (
                  <ul className="prp-work-items">
                    {pr.workItems.map((w) => (
                      <li key={w.id}>
                        <button className="prp-link prp-work-item" title={w.url} onClick={() => void shellApi.openExternal(w.url)}>
                          <span className="prp-work-item-id">{`AB#${w.id}` /* i18n-ignore work item reference */}</span>
                          <span className="prp-work-item-title">{w.title}</span>
                        </button>
                        {(w.type || w.state) && (
                          <div className="prp-side-note">{[w.type, w.state].filter(Boolean).join(' · ')}</div>
                        )}
                      </li>
                    ))}
                  </ul>
                  )}
                </Field>
              )}

              <Field label={t('prPage.changes')}>
                <ChangeSummary pr={pr} files={files} />
              </Field>

              {counts && checks && checks.length > 0 && (
                <Field label={t('prDetail.checks')}>
                  <button className="prp-link" onClick={() => setSection('checks')}>
                    {interp(t('prPage.checksSummary'), {
                      pass: String(counts.pass),
                      fail: String(counts.fail),
                      pending: String(counts.pending)
                    })}
                  </button>
                </Field>
              )}

              <Field label={t('prPage.participants')}>
                <div className="prp-faces">
                  {people.map((p) => (
                    <Avatar key={p} login={p} avatars={pr.avatars} size={22} title={p} />
                  ))}
                </div>
              </Field>

              {pr.updatedAt && (
                <Field label={t('prPage.activity')}>
                  <div className="prp-side-note">{interp(t('prPage.openedOn'), { date: fmtDate(pr.createdAt) })}</div>
                  <div className="prp-side-note">{interp(t('prPage.updatedOn'), { date: fmtDate(pr.updatedAt) })}</div>
                </Field>
              )}
              </section>
            </>
          )}
        </aside>
      </div>
    </div>
  )
  return (
    <ReferenceScope repoPath={repoPath} remoteUrl={remoteUrl} host={refHost}>
      <RemotePreviewProvider repoWebUrl={web} linkOptions={linkOptions}>
        <CommentAttachProvider scope={attachScope}>{content}</CommentAttachProvider>
      </RemotePreviewProvider>
    </ReferenceScope>
  )
}

/**
 * One inline review thread: where it is (in the conversation; under its line
 * in the Files tab that is plain to see), its comments, and the reply box —
 * absent where the host has no API to reply inside a thread. The reply being
 * typed is this box's own state; `drafts` only remembers it for the page.
 */
function ReviewThreadCard({
  thread,
  pr,
  web,
  linkOptions,
  withLocation,
  canReply,
  rootMissing,
  drafts,
  editDrafts,
  onReply,
  onSaveEdit,
  onDelete,
  busy,
  mentions,
  getReferences
}: {
  thread: PrReviewThread
  pr: PrDetail
  web: string | undefined
  linkOptions: AutolinkOptions
  withLocation: boolean
  canReply: boolean
  /** GitHub: the thread's first comment was deleted — the reply goes through GraphQL, and the host's page is the fallback. */
  rootMissing: boolean
  drafts: React.RefObject<Record<string, string>>
  editDrafts: React.RefObject<Record<string, CommentEditDraft>>
  onReply: (text: string) => Promise<boolean>
  onSaveEdit: (handle: PrCommentHandle, text: string) => Promise<boolean>
  /** `firstWithReplies`: the thread's first comment, with others under it — the confirm says what each host does then. */
  onDelete: (handle: PrCommentHandle, firstWithReplies: boolean) => void
  busy: boolean
  mentions: string[]
  getReferences: () => MarkdownReference[]
}): React.JSX.Element {
  const t = useT()
  const key = String(thread.rootId)
  const [reply, setReply] = useState(() => drafts.current[key] ?? '')
  // A thread without its first comment is answered by another route; when that
  // fails, the host's own page is offered next to the box.
  const [replyFailed, setReplyFailed] = useState(false)
  const changeReply = (v: string): void => {
    setReply(v)
    drafts.current[key] = v
  }
  const discardReply = (from: HTMLElement): void => {
    if (!reply.trim()) return from.blur()
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t('prDetail.replyDiscardTitle'),
      message: t('prDetail.replyDiscardMessage'),
      danger: true,
      confirmLabel: t('prPage.lineCommentDiscard'),
      onConfirm: () => changeReply('')
    })
  }
  const send = (): void => {
    if (!reply.trim()) return
    void onReply(reply).then((ok) => {
      if (ok) setReply('')
      else if (rootMissing) setReplyFailed(true)
    })
  }
  return (
    <article className="prp-card prp-thread">
      {withLocation && (
        <div className="prd-thread-loc" title={thread.path}>
          {thread.path}
          {thread.line != null ? `:${thread.line}` : ''}
        </div>
      )}
      {withLocation && thread.diffHunk && <pre className="prd-thread-hunk">{thread.diffHunk.split('\n').slice(-6).join('\n')}</pre>}
      {thread.comments.map((c, i) => (
        <div key={c.id} className="prp-thread-comment">
          <EditableComment
            handle={c.handle}
            body={c.body}
            edited={c.edited}
            mine={isMyComment(c, pr)}
            headClassName="prp-card-head"
            bodyClassName="prp-card-body"
            // Name and time only: the thread is one conversation, not a row of cards.
            head={
              <>
                <strong>{c.author}</strong>
                <TimeAgoLabel iso={c.createdAt} />
              </>
            }
            rendered={<RemoteMarkdown body={showMentionNames(c.body, pr)} bodyHtml={c.bodyHtml} repoWebUrl={web} linkOptions={linkOptions} />}
            drafts={editDrafts}
            busy={busy}
            mentions={mentions}
            getReferences={getReferences}
            hasUnsentText={NEVER_LOST}
            onSave={onSaveEdit}
            onDelete={(handle) => onDelete(handle, i === 0 && thread.comments.length > 1)}
          />
        </div>
      ))}
      {canReply && rootMissing && replyFailed && (
        <div className="prd-thread-reply prd-thread-orphan">
          <span>{t('prComment.rootDeletedReplyFailed')}</span>
          <button type="button" className="btn ghost tiny" onClick={() => void shellApi.openExternal(pr.url)}>
            <ExternalLink size={12} /> {t('prComment.replyOnGithub')}
          </button>
        </div>
      )}
      {canReply && (
        <div className="prd-thread-reply">
          {/* One line, as a chat reply: Enter (or ⌘/Ctrl+Enter, as in every other
              comment box) sends, Shift+Enter adds a line, Escape drops the text. */}
          <MarkdownEditor
            compact
            inputClassName="prd-reply-input"
            placeholder={t('prDetail.replyPlaceholder')}
            ariaLabel={t('prDetail.replyLabel')}
            value={reply}
            onChange={changeReply}
            mentions={mentions}
            getReferences={getReferences}
            // Leaving for the guide unmounts the page: every box on it counts.
            hasUnsentText={NEVER_LOST}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                if (!busy) send()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                discardReply(e.currentTarget)
              }
            }}
          />
          {/* Mouse users get the button back once there is something to send. */}
          {reply.trim() && (
            <button className="btn ghost tiny" title={t('prDetail.replyKeys')} onClick={send} disabled={busy}>
              {t('prDetail.reply')}
            </button>
          )}
        </div>
      )}
    </article>
  )
}

/**
 * The box under a diff line for a new review comment. It takes the focus when
 * it opens; Escape cancels (asking first when something was typed) and
 * ⌘/Ctrl+Enter posts. The text is this box's own state — a keystroke
 * re-renders the box, not the diff around it — and `draft` remembers it for
 * the page (the unsent-draft check, and coming back from another file).
 */
function LineCommentComposer({
  anchor,
  draft,
  busy,
  onCancel,
  onPost,
  onQueue,
  mentions,
  getReferences
}: {
  anchor: PrLineAnchor
  draft: React.RefObject<string>
  busy: boolean
  onCancel: () => void
  onPost: (text: string) => void
  /** Hold the comment for the review instead of posting it now. */
  onQueue?: (text: string) => void
  mentions: string[]
  getReferences: () => MarkdownReference[]
}): React.JSX.Element {
  const t = useT()
  const ref = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState(() => draft.current)
  useEffect(() => ref.current?.focus(), [])
  const change = (v: string): void => {
    setText(v)
    draft.current = v
  }
  const escape = (): void => {
    if (!text.trim()) return onCancel()
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t('prPage.lineCommentDiscardTitle'),
      message: t('prPage.lineCommentDiscardMessage'),
      danger: true,
      confirmLabel: t('prPage.lineCommentDiscard'),
      onConfirm: onCancel
    })
  }
  const line = String(getAnchorLine(anchor))
  const where = getAnchorPlace(anchor, t)
  const label = interp(t('prPage.lineCommentLabel'), { path: anchor.path, line })
  return (
    <div
      className="prp-line-composer"
      role="group"
      aria-label={label}
      // A click inside must not reach the diff row, which would reopen the box.
      onClick={(e) => e.stopPropagation()}
    >
      <div className="prp-line-composer-loc">
        <code>{anchor.path}</code> · {where}
      </div>
      <MarkdownEditor
        inputRef={ref}
        placeholder={t('prPage.lineCommentPlaceholder')}
        ariaLabel={label}
        value={text}
        onChange={change}
        mentions={mentions}
        getReferences={getReferences}
        // Leaving for the guide unmounts the page: every box on it counts.
        hasUnsentText={NEVER_LOST}
        // Escape reaches this only when no @/# list is open: the list closes first.
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            escape()
          } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            if (text.trim() && !busy) onPost(text)
          }
        }}
      />
      <div className="prp-line-composer-actions">
        <span className="prp-line-composer-hint">
          {t('prPage.lineCommentHint')} · {t('prPage.lineCommentRangeHint')}
        </span>
        <button type="button" className="btn ghost tiny" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        {onQueue && (
          <button
            type="button"
            className="btn ghost tiny"
            title={t('prPage.lineCommentQueueTitle')}
            onClick={() => onQueue(text)}
            disabled={busy || !text.trim()}
          >
            <ListPlus size={12} /> {t('prPage.lineCommentQueue')}
          </button>
        )}
        <button type="button" className="btn primary tiny" onClick={() => onPost(text)} disabled={busy || !text.trim()}>
          {busy ? <Loader2 size={12} className="spin" /> : <MessageSquare size={12} />} {t('prPage.lineCommentPost')}
        </button>
      </div>
    </div>
  )
}

/** Where a line comment sits, as the composer and a pending comment show it: one line or a range. */
function getAnchorPlace(anchor: PrLineAnchor, t: ReturnType<typeof useT>): string {
  const old = anchor.kind === 'del'
  const to = String(getAnchorLine(anchor))
  if (anchor.startLine === undefined) return interp(t(old ? 'prPage.lineCommentOld' : 'prPage.lineCommentNew'), { line: to })
  return interp(t(old ? 'prPage.lineCommentRangeOld' : 'prPage.lineCommentRange'), { from: String(anchor.startLine), to })
}

/** A comment held for the review, under its line: not on the host yet, so editable and removable here. */
function PendingLineComment({
  comment,
  busy,
  onEdit,
  onRemove
}: {
  comment: PrPendingComment
  /** A review on its way: what it sends is fixed until it answers. */
  busy: boolean
  onEdit: () => void
  onRemove: () => void
}): React.JSX.Element {
  const t = useT()
  return (
    <div className="prp-pending-comment" onClick={(e) => e.stopPropagation()}>
      <div className="prp-pending-head">
        <span className="prp-pending-badge">{t('prPage.pendingLabel')}</span>
        <span className="prp-pending-where">{getAnchorPlace(comment.anchor, t)}</span>
        <span className="comment-actions">
          <CommentCopyButton body={comment.body} />
        </span>
        <button type="button" className="btn ghost tiny" onClick={onEdit} disabled={busy}>
          <Pencil size={11} /> {t('prPage.pendingEdit')}
        </button>
        <button type="button" className="btn ghost tiny" onClick={onRemove} disabled={busy} title={t('prPage.pendingRemove')} aria-label={t('prPage.pendingRemove')}>
          <Trash2 size={11} />
        </button>
      </div>
      <div className="prp-pending-body">{comment.body}</div>
    </div>
  )
}

function SectionTab({
  id,
  active,
  onPick,
  icon,
  label,
  count,
  newCount,
  failCount,
  badge
}: {
  id: Section
  active: Section
  onPick: (s: Section) => void
  icon: React.ReactNode
  label: string
  count?: number
  /** Items new since the last visit (the Updates tab). */
  newCount?: number
  /** Failing items (the Checks tab): shown in red instead of the plain count. */
  failCount?: number
  /** A state of its own beside the label (the AI reviews tab). */
  badge?: React.ReactNode
}): React.JSX.Element {
  const t = useT()
  const fresh = newCount !== undefined && newCount > 0 ? interp(t('prUpdates.tabNew'), { n: String(newCount) }) : null
  const failing = failCount !== undefined && failCount > 0
  return (
    <button role="tab" aria-selected={active === id} className={`prp-tab ${active === id ? 'active' : ''}`} onClick={() => onPick(id)}>
      {icon} {label}
      {failing && (
        <span className="prp-tab-count prp-tab-fail" aria-label={interp(t('prChecks.tabFailing'), { n: String(failCount) })}>
          {failCount}
        </span>
      )}
      {!failing && count !== undefined && count > 0 && <span className="prp-tab-count">{count}</span>}
      {badge}
      {fresh && (
        <span className="prp-tab-count prp-tab-new" aria-label={interp(t('prUpdates.newCount'), { n: String(newCount) })}>
          {fresh}
        </span>
      )}
    </button>
  )
}

/**
 * One end of a pull request: the branch name as a link that checks it out —
 * fetching it first when it exists only on the server — and a copy button.
 * The branch already checked out is marked instead of linked, and a fork's
 * source branch is not linked at all: it lives in another repository.
 */
function PrBranchName({
  name,
  title,
  usable,
  onGo,
  isCurrent,
  inFork
}: {
  name: string
  title: string
  usable: boolean
  onGo: () => void
  isCurrent: boolean
  inFork: boolean
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const copyName = (): void => {
    void navigator.clipboard.writeText(name)
    toast('success', t('prPage.branchCopied'))
  }
  let label: React.ReactNode
  if (isCurrent) {
    label = (
      <>
        <code title={name}>{name}</code>
        <span className="prp-branch-current">{t('prPage.currentBranch')}</span>
      </>
    )
  } else if (inFork) {
    label = <code title={name}>{name}</code>
  } else {
    // aria-disabled rather than disabled: a disabled button shows no tooltip,
    // and the tooltip is the only place that says why it does nothing.
    label = (
      <button
        type="button"
        className="prp-branch-go"
        aria-disabled={!usable}
        title={title}
        aria-label={title}
        onClick={() => usable && onGo()}
      >
        <code>{name}</code>
      </button>
    )
  }
  return (
    <span className="prp-branch">
      {label}
      <button
        type="button"
        className="icon-btn prp-branch-copy"
        title={t('sidebar.copyBranchName')}
        aria-label={t('sidebar.copyBranchName')}
        onClick={copyName}
      >
        <Copy size={11} />
      </button>
    </span>
  )
}

/** A header shortcut to one of the PR's branches; same rules as the field's links. */
function BranchGoButton({
  title,
  usable,
  onGo,
  icon,
  tone
}: {
  title: string
  usable: boolean
  onGo: () => void
  icon: React.ReactNode
  tone: IconTone
}): React.JSX.Element {
  return (
    <button
      type="button"
      className="icon-btn prp-branch-head-go"
      data-tone={tone}
      aria-disabled={!usable}
      title={title}
      aria-label={title}
      onClick={() => usable && onGo()}
    >
      {icon}
    </button>
  )
}

const META_LABEL_KEY: Record<PrMetaField, TranslationKey> = {
  reviewers: 'prPage.reviewers',
  assignees: 'prPage.assignees',
  labels: 'prPage.labels'
}
const META_EDIT_KEY: Record<PrMetaField, TranslationKey> = {
  reviewers: 'prPage.editReviewers',
  assignees: 'prPage.editAssignees',
  labels: 'prPage.editLabels'
}
const META_SAVED_KEY: Record<PrMetaField, TranslationKey> = {
  reviewers: 'prPage.reviewersSaved',
  assignees: 'prPage.assigneesSaved',
  labels: 'prPage.labelsSaved'
}

/** One sidebar row. `action` sits at the end of its title — the pencil of a field that can be edited. */
function Field({
  label,
  action,
  children
}: {
  label: string
  action?: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="issue-field prp-field">
      <div className="issue-field-label">
        {label}
        {action}
      </div>
      <div className="issue-field-val">{children}</div>
    </div>
  )
}

function ReviewIcon({ state }: { state: ReviewerState }): React.JSX.Element {
  if (state === 'APPROVED') return <Check size={13} className="prp-rv prp-rv-ok" />
  if (state === 'CHANGES_REQUESTED') return <X size={13} className="prp-rv prp-rv-bad" />
  if (state === 'COMMENTED') return <MessageSquare size={12} className="prp-rv" />
  return <Clock size={12} className="prp-rv prp-rv-wait" />
}

/**
 * Files, lines and commits. GitHub reports the totals with the PR; GitLab gives
 * only a file count, so lines are summed from the file list once it arrives.
 */
function ChangeSummary({ pr, files }: { pr: PrDetail; files: PrFile[] | null }): React.JSX.Element {
  const t = useT()
  const add = pr.additions ?? files?.reduce((n, f) => n + f.additions, 0)
  const del = pr.deletions ?? files?.reduce((n, f) => n + f.deletions, 0)
  const fileCount = pr.changedFiles ?? files?.length
  const total = (add ?? 0) + (del ?? 0)
  return (
    <div className="prp-changes">
      {fileCount !== undefined && (
        <div>{interp(t(fileCount === 1 ? 'prPage.filesOne' : 'prPage.filesMany'), { n: String(fileCount) })}</div>
      )}
      {pr.commits !== undefined && (
        <div className="prp-commits">
          <GitCommitHorizontal size={12} />
          {interp(t(pr.commits === 1 ? 'prPage.commitsOne' : 'prPage.commitsMany'), {
            n: pr.commitsCapped ? `${pr.commits}+` : String(pr.commits)
          })}
        </div>
      )}
      {add !== undefined && del !== undefined && (
        <>
          <div className="prd-file-stat">
            <span className="ins-add">+{add}</span> <span className="ins-del">−{del}</span>
          </div>
          {total > 0 && (
            <div className="prp-bar" aria-hidden>
              <span className="prp-bar-add" style={{ width: `${(add / total) * 100}%` }} />
              <span className="prp-bar-del" style={{ width: `${(del / total) * 100}%` }} />
            </div>
          )}
        </>
      )}
    </div>
  )
}

/**
 * The changed files with their diffs: a list to pick from and tick off as
 * viewed, and the selected file's changes beside it, drawn by the same viewer
 * as the rest of the app (read-only — no hunk actions on someone else's PR).
 */
function FilesSection({
  files,
  viewed,
  changedSinceViewed,
  onToggleViewed,
  onSetFilesViewed,
  repoPath,
  prUrl,
  threads,
  renderThread,
  lineDraft,
  lineDraftText,
  onOpenLineDraft,
  onCancelLineDraft,
  onPostLineDraft,
  pending = NO_PENDING,
  onQueueLineDraft,
  onEditPending,
  onRemovePending,
  busy,
  mentions,
  getReferences,
  lineCommentsOff = false,
  imageSource,
  view,
  prSource,
  onFileDiffRead,
  onReloadFiles,
  conflicts = NO_FILE_CONFLICTS,
  prTarget = '',
  fileToOpen = null,
  onFileOpened
}: {
  files: PrFile[]
  viewed: Set<string>
  /** Ticked once, changed by a push since. */
  changedSinceViewed: Set<string>
  onToggleViewed: (f: string) => void
  onSetFilesViewed: (paths: string[], viewed: boolean) => void
  repoPath: string
  prUrl: string
  threads: PrReviewThread[]
  renderThread: (th: PrReviewThread) => React.ReactNode
  lineDraft: { anchor: PrLineAnchor } | null
  lineDraftText: React.RefObject<string>
  onOpenLineDraft: (anchor: PrLineAnchor, extend?: boolean, inOneHunk?: (range: PrLineAnchor) => boolean) => void
  onCancelLineDraft: () => void
  onPostLineDraft: (text: string) => Promise<boolean>
  /** Line comments held for the review, drawn under their lines. */
  pending?: PrPendingComment[]
  onQueueLineDraft?: (text: string) => void
  onEditPending?: (id: string) => void
  onRemovePending?: (id: string) => void
  busy: boolean
  mentions: string[]
  getReferences: () => MarkdownReference[]
  /** An update's own diff: its lines are not the PR's, so no "+" to comment on them. */
  lineCommentsOff?: boolean
  /** Where an image file's two versions are read, for the preview in place of a diff. */
  imageSource: PrImageSource | null
  /** The page's remembered place: the file open, and how far the list and the diff were scrolled. */
  view: PrViewState
  /** The PR's source branch — the file actions say when the working copy is on another. */
  prSource: string
  /** A file read on demand, for the page to take into its list (and draw with the normal viewer). */
  onFileDiffRead?: (read: PrFile) => void
  /** Read the list again — after the notice fetched the PR's commits. */
  onReloadFiles?: () => void
  /** Files that conflict with the target branch, and that branch's name. */
  conflicts?: ReadonlyMap<string, PrConflictFile>
  prTarget?: string
  /** A file picked outside this tab, until it is open (`onFileOpened`). */
  fileToOpen?: PrFileRequest | null
  onFileOpened?: () => void
}): React.JSX.Element {
  const t = useT()
  // The file list's speech-bubble counts; only recomputed when the threads change.
  const threadCounts = useMemo(() => getThreadCountsByPath(threads), [threads])
  const maskSecrets = useSettingsStore((s) => s.settings.maskSecrets)
  const [selected, setSelected] = useState<string>(() => (findPrFile(files, view.selectedFile) ?? files[0])?.filename ?? '')
  const file = files.find((f) => f.filename === selected) ?? files[0]
  const diffRef = useRef<HTMLDivElement>(null)
  const [filter, setFilter] = useState<PrFileFilter>('all')
  const [query, setQuery] = useState('')
  // Taken once and let go, so coming back to the tab later keeps the reader's own place.
  useEffect(() => {
    if (!fileToOpen) return
    setSelected(findPrFile(files, fileToOpen.file)?.filename ?? fileToOpen.file)
    if (fileToOpen.conflictsOnly) {
      setFilter('conflicts')
      setQuery('')
    }
    onFileOpened?.()
  }, [fileToOpen, onFileOpened, files])
  const shownFiles = useMemo(
    () => filterFilesByQuery(filterPrFiles(files, filter, viewed, threadCounts, conflicts), query),
    [files, filter, viewed, threadCounts, conflicts, query]
  )
  // Resolved by a push: the filter's button goes with the last conflict, so the list must not stay empty behind it.
  useEffect(() => {
    if (!conflicts.size) setFilter((cur) => (cur === 'conflicts' ? 'all' : cur))
  }, [conflicts])
  const conflict = file ? conflicts.get(file.filename) : undefined
  useEffect(() => {
    if (file) view.selectedFile = file.filename
  }, [view, file])
  // The diff's scroll, for the file it belongs to: put back once its lines are drawn.
  const diffScroller = (): HTMLElement | null => {
    const last = diffRef.current?.lastElementChild
    return last instanceof HTMLElement && !last.classList.contains('prp-file-diff-head') ? last : null
  }
  useEffect(() => {
    const saved = view.diffScroll
    if (!file || !saved || saved.file !== file.filename || saved.top <= 0) return
    let cancel = (): void => undefined
    // The viewer mounts a frame later than this effect: find it then, and follow it as it grows.
    const first = requestAnimationFrame(() => {
      const el = diffScroller()
      if (el) cancel = restoreScrollTop(el, saved.top)
    })
    return () => {
      cancelAnimationFrame(first)
      cancel()
    }
    // Once per file opened; the scroll listener below keeps it current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file?.filename])
  useEffect(() => {
    const root = diffRef.current
    if (!root || !file) return
    // Captured: the scroller is a child the diff viewer owns, swapped per file.
    const onScroll = (e: Event): void => {
      const el = e.target as HTMLElement
      if (el === diffScroller()) view.diffScroll = { file: file.filename, top: el.scrollTop }
    }
    root.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => root.removeEventListener('scroll', onScroll, { capture: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, file?.filename])
  // With the setting on, a file left open for the set seconds counts as viewed —
  // an image as much as a diff. Not while the window is hidden: nobody looked,
  // so the count starts again once it is back. Not on an update's own diff
  // either (lineCommentsOff): one push is not the whole file of the PR.
  const autoMarkViewed = useSettingsStore((s) => s.settings.prAutoMarkViewed === true) && !lineCommentsOff
  const autoMarkSeconds = getAutoViewedSeconds(useSettingsStore((s) => s.settings.prAutoMarkViewedSeconds))
  const viewedNow = useRef(viewed)
  viewedNow.current = viewed
  const markViewed = useRef(onSetFilesViewed)
  markViewed.current = onSetFilesViewed
  useEffect(() => {
    const name = file?.filename
    if (!autoMarkViewed || !name || viewedNow.current.has(name)) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const start = (): void => {
      clearTimeout(timer)
      timer = document.hidden
        ? undefined
        : setTimeout(() => {
            if (document.hidden) return
            if (!viewedNow.current.has(name)) markViewed.current([name], true)
          }, autoMarkSeconds * 1000)
    }
    // Hidden, the count stops; shown again, it starts over from zero.
    const onVisibility = (): void => (document.hidden ? clearTimeout(timer) : start())
    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [autoMarkViewed, autoMarkSeconds, file?.filename])

  const imageFile = !!file && isPreviewableImage(file.filename)
  const isSvg = imageFile && getImageMime(file.filename) === 'image/svg+xml'

  // The same parse the viewer draws, so an index here is a line there.
  const lines = useMemo(() => (file?.patch ? parseDiff(file.patch) : []), [file?.patch])
  useEffect(() => {
    const place = view.lineToReveal
    if (!file || !place) return
    // Its diff is read on demand (Azure DevOps): wait for the lines.
    const isPlaced = findPrFile(files, place.file) === file
    if (isPlaced && !file.patch && file.diffSource && !file.noPatchReason) return
    const idx = isPlaced ? lines.findIndex((l) => (place.side === 'old' ? l.oldNo : l.newNo) === place.line) : -1
    // The viewer mounts a frame later than this effect.
    const frame = requestAnimationFrame(() => {
      view.lineToReveal = null
      diffRef.current?.querySelector(`.diff-comment-btn[data-line-idx="${idx}"]`)?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [view, files, file, lines])
  const threadsByLine = useMemo(
    () => (file ? getThreadsByLine(threads, file, lines) : new Map<number, PrReviewThread[]>()),
    [threads, file, lines]
  )
  const draftHere = !!file && !!lineDraft && lineDraft.anchor.path === file.filename
  const canQueue = !!onQueueLineDraft
  const draftIdx = useMemo(
    () =>
      file && lineDraft && lineDraft.anchor.path === file.filename
        ? lines.findIndex((l) => {
            const a = getLineAnchor(l, file)
            return !!a && isSameAnchor(a, lineDraft.anchor)
          })
        : -1,
    [file, lineDraft, lines]
  )

  // The page's handlers change every render; the blocks under the lines must
  // not, or the diff would be rebuilt for nothing. The latest ones ride a ref.
  const handlers = useRef({ onCancelLineDraft, onPostLineDraft, onOpenLineDraft, onQueueLineDraft, onEditPending, onRemovePending })
  handlers.current = { onCancelLineDraft, onPostLineDraft, onOpenLineDraft, onQueueLineDraft, onEditPending, onRemovePending }
  // This file's held comments, each on the diff line its anchor names.
  const pendingByLine = useMemo(() => {
    const map = new Map<number, PrPendingComment[]>()
    if (!file) return map
    for (const c of getPendingForFile(pending, file.filename)) {
      const idx = lines.findIndex((l) => {
        const a = getLineAnchor(l, file)
        return !!a && isSameAnchor(a, c.anchor)
      })
      if (idx >= 0) map.set(idx, [...(map.get(idx) ?? []), c])
    }
    return map
  }, [pending, file, lines])
  // Closing the box puts the focus back on its line's "+" (or the diff), so a
  // keyboard user is where they were — not at the top of the page.
  const refocusLine = useCallback((idx: number): void => {
    requestAnimationFrame(() => {
      const root = diffRef.current
      const target =
        root?.querySelector<HTMLElement>(`.diff-comment-btn[data-line-idx="${idx}"]`) ??
        root?.querySelector<HTMLElement>('.diff-viewer')
      target?.focus()
    })
  }, [])
  const composer = useMemo(
    () =>
      lineDraft ? (
        <LineCommentComposer
          key={`${lineDraft.anchor.path}:${lineDraft.anchor.kind}:${lineDraft.anchor.oldLine}:${lineDraft.anchor.newLine}`}
          anchor={lineDraft.anchor}
          draft={lineDraftText}
          busy={busy}
          mentions={mentions}
          getReferences={getReferences}
          onCancel={() => {
            handlers.current.onCancelLineDraft()
            if (draftIdx >= 0) refocusLine(draftIdx)
          }}
          onPost={(text) =>
            void handlers.current.onPostLineDraft(text).then((ok) => {
              // It comes back a while after the box closed: not from under someone writing elsewhere.
              if (ok && draftIdx >= 0 && document.activeElement === document.body) refocusLine(draftIdx)
            })
          }
          onQueue={
            canQueue
              ? (text) => {
                  handlers.current.onQueueLineDraft?.(text)
                  if (draftIdx >= 0) refocusLine(draftIdx)
                }
              : undefined
          }
        />
      ) : null,
    [lineDraft, lineDraftText, busy, draftIdx, refocusLine, mentions, getReferences, canQueue]
  )
  const lineExtras = useMemo(() => {
    const map = new Map<number, React.ReactNode>()
    for (const [idx, ths] of threadsByLine) {
      map.set(idx, <div className="prp-line-threads">{ths.map((th) => renderThread(th))}</div>)
    }
    for (const [idx, cs] of pendingByLine) {
      map.set(
        idx,
        <>
          {map.get(idx)}
          {cs.map((c) => (
            <PendingLineComment
              key={c.id}
              comment={c}
              busy={busy}
              onEdit={() => handlers.current.onEditPending?.(c.id)}
              onRemove={() => handlers.current.onRemovePending?.(c.id)}
            />
          ))}
        </>
      )
    }
    if (draftIdx >= 0) {
      map.set(
        draftIdx,
        <>
          {map.get(draftIdx)}
          {composer}
        </>
      )
    }
    return map
  }, [threadsByLine, renderThread, draftIdx, composer, pendingByLine, busy])
  const commentOnLine = useCallback(
    (idx: number, extend?: boolean): void => {
      const anchor = file && lines[idx] ? getLineAnchor(lines[idx], file) : null
      if (anchor) handlers.current.onOpenLineDraft(anchor, extend, (range) => isRangeInOneHunk(lines, range))
    },
    [file, lines]
  )

  return (
    <div className="prf-files">
      <PrFilesProgress
        files={files}
        shown={shownFiles}
        viewed={viewed}
        selected={file?.filename ?? ''}
        filter={filter}
        hasConflicts={conflicts.size > 0}
        onFilterChange={setFilter}
        onSelectFile={setSelected}
        onSetFilesViewed={onSetFilesViewed}
      />
      <div className="prp-files-split">
        <PrFileList
          files={shownFiles}
          viewed={viewed}
          changedSinceViewed={changedSinceViewed}
          threadCounts={threadCounts}
          conflicts={conflicts}
          selected={file?.filename ?? ''}
          prKey={prUrl}
          onSelectFile={setSelected}
          onSetFilesViewed={onSetFilesViewed}
          onRowContextMenu={(x, y, row) => {
            const f = row.isDir ? undefined : files.find((it) => it.filename === row.path)
            openPrPathMenu(x, y, repoPath, { ...row, oldPath: f?.previousFilename, status: f?.status }, prSource)
          }}
          initialScroll={view.fileListScroll}
          onListScroll={(top) => {
            view.fileListScroll = top
          }}
          query={query}
          onQueryChange={setQuery}
        />
        <SidePaneHandle pane="prFiles" />

        <div className="prp-file-diff" ref={diffRef}>
          {file && (
            <>
              <div className="prp-file-diff-head">
                <code title={file.filename}>{file.filename}</code>
                <span className="prp-file-diff-stat">
                  <span className="ins-add">+{file.additions}</span> <span className="ins-del">−{file.deletions}</span>
                </span>
                {file.previousFilename && (
                  <span className="prp-side-note">{interp(t('prPage.renamedFrom'), { path: file.previousFilename })}</span>
                )}
                <button
                  type="button"
                  className="icon-btn prp-branch-copy"
                  title={t('fileTree.copyPath')}
                  aria-label={interp(t('prFiles.copyPathOf'), { path: file.filename })}
                  onClick={() => copyPrPath(file.filename)}
                >
                  <Copy size={12} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title={t('prFiles.moreActions')}
                  aria-label={t('prFiles.moreActions')}
                  aria-haspopup="menu"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect()
                    openPrPathMenu(r.left, r.bottom + 2, repoPath, {
                      path: file.filename,
                      isDir: false,
                      oldPath: file.previousFilename,
                      status: file.status
                    }, prSource)
                  }}
                >
                  <MoreHorizontal size={13} />
                </button>
                <label className="prp-viewed-toggle">
                  <input type="checkbox" checked={viewed.has(file.filename)} onChange={() => onToggleViewed(file.filename)} />
                  {t('prPage.markViewed')}
                </label>
              </div>
              {conflict && <PrConflictDetail key={`conflict:${file.filename}`} conflict={conflict} source={prSource} target={prTarget} />}
              {/* A draft whose line is gone from a refreshed diff stays, above it. */}
              {draftHere && draftIdx < 0 && file.patch && <div className="diff-line-extra">{composer}</div>}
              {imageFile && imageSource && (
                // A fresh preview per file, like the viewer below.
                <PrImagePreview key={`image:${file.filename}`} source={imageSource} file={file} />
              )}
              {/* An image's patch is "Binary files differ", or nothing; an SVG's is
                  real text, so its diff (and its line comments) stays under the picture. */}
              {imageFile && imageSource && !isSvg ? null : file.patch ? (
                <DiffViewer
                  // A fresh viewer per file: its scroll and selection belong to one diff.
                  key={file.filename}
                  diff={file.patch}
                  file={file.filename}
                  lang={guessLanguage(file.filename)}
                  // Same rule as every other diff in the app: secret-looking files
                  // show KEY=•••• while the setting is on.
                  maskValues={maskSecrets && isSecretFile(file.filename)}
                  repoPath={repoPath}
                  onCommentLine={lineCommentsOff ? undefined : commentOnLine}
                  lineExtras={lineExtras}
                />
              ) : isSvg && imageSource ? null : (
                <div className="prp-no-patch">
                  <PrNoPatchNotice
                    // One notice per file version: another push is another read.
                    key={`${file.filename}:${file.diffSource?.headSha ?? ''}:${file.diffSource?.baseSha ?? ''}`}
                    file={file}
                    repoPath={repoPath}
                    onFileDiffRead={onFileDiffRead}
                    onFetched={onReloadFiles}
                  />
                  <button className="btn ghost small" onClick={() => void shellApi.openExternal(getPrFilesUrl(prUrl))}>
                    <ExternalLink size={13} /> {t('common.openInBrowser')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
