import { create } from 'zustand'
import {
  getOwnRules,
  getReviewSettings,
  getReviewTemplateFor,
  isReviewActive,
  listReviewTemplates,
  type AIReview,
  type ReviewEvent,
  type ReviewFileInput,
  type ReviewTarget
} from '../../../shared/aiReview'
import { splitDiff } from '../../../shared/splitDiff'
import type { PrDiffRevision, PrFile, PrLineAnchor, PrPendingComment, PrReviewEvent } from '../../../shared/types'
import { interp, loadLocale, t } from '../i18n'
import { aiReviewApi, gitApi, hostingApi, type PrTokens } from '../infrastructure/api'
import {
  getReviewLabels,
  getReviewLanguageFor,
  getReviewTemplateName,
  getWrittenLanguage,
  hasCurrentLabels,
  REVIEW_LANGUAGE_NAMES
} from '../lib/aiReviewLabels'
import { getSentFindings } from '../lib/aiReviewHold'
import { getReviewShortName, getSeverityCounts, isReviewUnseen, STOP_KEYS, type PointFilter } from '../lib/aiReviewView'
import { configLabel } from '../lib/commitGeneration'
import { readableError } from '../lib/gitErrorHint'
import { prRemoteIdentity } from '../lib/hosting'
import type { HeldReview } from '../lib/prViewState'
import { runPool } from '../lib/runPool'
import { useSettingsStore } from './settings'
import { useUIStore } from './ui'

/** What the user changed on the publish screen, kept while they look elsewhere. */
export interface PublishDraft {
  general?: string
  findings: Record<string, string>
  /** The whole review in one comment, or a summary with a comment on each line (the default). */
  mode?: 'lines' | 'single'
  isTagging?: boolean
  isRequesting?: boolean
}

/** Where the reader was in a review: opening a finding in the diff leaves the page, and coming back lands there. */
export interface ReviewPlace extends PointFilter {
  currentId: string | null
  /** Findings opened or folded by hand, by id. */
  isOpen: Record<string, boolean>
}

export const FIRST_PLACE: ReviewPlace = { severity: 'all', query: '', path: '', currentId: null, isOpen: {} }

interface AIReviewsState {
  reviews: Record<string, AIReview>
  /** Reviews whose changes are being read, before main has them. By `getReviewStartKey`. */
  starting: Record<string, true>
  /** Reviews on their way to the pull request, by id: leaving the screen does not stop them, nor allow a second. */
  publishing: Record<string, true>
  /** Findings unticked on a review: they are not published. */
  excluded: Record<string, string[]>
  drafts: Record<string, PublishDraft>
  places: Record<string, ReviewPlace>
  /** The review on screen: its end needs no toast. */
  viewing: string | null
  toggleFinding: (id: string, findingId: string) => void
  setPublishDraft: (id: string, draft: PublishDraft | null) => void
  setReviewPlace: (id: string, place: Partial<ReviewPlace>) => void
  setViewing: (id: string | null) => void
}

export const useAIReviewsStore = create<AIReviewsState>((set) => ({
  reviews: {},
  starting: {},
  publishing: {},
  excluded: {},
  drafts: {},
  places: {},
  viewing: null,
  toggleFinding: (id, findingId) =>
    set((s) => {
      const cur = s.excluded[id] ?? []
      return { excluded: { ...s.excluded, [id]: cur.includes(findingId) ? cur.filter((x) => x !== findingId) : [...cur, findingId] } }
    }),
  setPublishDraft: (id, draft) =>
    set((s) => {
      const drafts = { ...s.drafts }
      if (draft) drafts[id] = draft
      else delete drafts[id]
      return { drafts }
    }),
  setReviewPlace: (id, place) => set((s) => ({ places: { ...s.places, [id]: { ...(s.places[id] ?? FIRST_PLACE), ...place } } })),
  setViewing: (id) => set({ viewing: id })
}))

export function openReview(repoPath: string, reviewId?: string, opts: { publish?: boolean } = {}): void {
  useSettingsStore.getState().openPageTab({
    type: 'ai-reviews',
    repoPath,
    ...(reviewId ? { reviewId } : {}),
    ...(opts.publish ? { publish: true } : {})
  })
}

function announceReviewEnd(review: AIReview): void {
  if (review.stopReason === 'cancelled') return
  const name = getReviewShortName(review.target)
  const { repoPath } = review.target
  const opts = { repoPath, action: { label: t('aiReviews.openReview'), run: () => openReview(repoPath, review.id) } }
  const { toast } = useUIStore.getState()
  if (review.status === 'stopped')
    return toast('error', interp(t('aiReviews.toastStopped'), { name, reason: t(STOP_KEYS[review.stopReason ?? 'error']) }), opts)
  const lang = useSettingsStore.getState().settings.language ?? 'en'
  const counts = getSeverityCounts(review.findings).map((c) => interp(t(c.key), c.vars))
  const said = counts.length ? new Intl.ListFormat(lang, { type: 'conjunction' }).format(counts) : t('aiReviews.countNone')
  toast('success', interp(t('aiReviews.toastDone'), { name, counts: said }), opts)
}

/** A review an older version of the app made, with today's words in its own language: it reads in today's format. */
async function updateReviewLabels(review: AIReview): Promise<AIReview> {
  if (hasCurrentLabels(review)) return review
  const language = getWrittenLanguage(review)
  await loadLocale(language)
  return { ...review, labels: getReviewLabels(language) }
}

function applyReviewEvent(event: ReviewEvent): void {
  if (event.type === 'deleted') {
    useAIReviewsStore.setState((s) => {
      const omit = <T,>(from: Record<string, T>): Record<string, T> =>
        Object.fromEntries(Object.entries(from).filter(([id]) => id !== event.id))
      return { reviews: omit(s.reviews), excluded: omit(s.excluded), drafts: omit(s.drafts), places: omit(s.places) }
    })
    return
  }
  const { review } = event
  const { reviews, viewing } = useAIReviewsStore.getState()
  const before = reviews[review.id]
  useAIReviewsStore.setState({ reviews: { ...reviews, [review.id]: review } })
  if (before && isReviewActive(before) && !isReviewActive(review) && viewing !== review.id) announceReviewEnd(review)
}

/** Reads the history and follows it for the app's life. Returns the unsubscribe. */
export function watchReviews(): () => void {
  const off = aiReviewApi.onReviewEvent((event) => {
    if (event.type === 'deleted' || hasCurrentLabels(event.review)) return applyReviewEvent(event)
    void updateReviewLabels(event.review).then((review) => applyReviewEvent({ ...event, review }))
  })
  void aiReviewApi.listReviews().then((list) => Promise.all(list.map(updateReviewLabels))).then(
    (list) =>
      // An event that came first is newer than the list.
      useAIReviewsStore.setState((s) => ({ reviews: { ...Object.fromEntries(list.map((r) => [r.id, r])), ...s.reviews } })),
    (err: unknown) => console.warn('[aiReviews] history not read:', err)
  )
  return off
}

export function markReviewSeen(review: AIReview): void {
  if (isReviewUnseen(review)) void aiReviewApi.markReview(review.id, { seen: true })
}

export function getActivePrTokens(): PrTokens {
  const profile = useSettingsStore.getState().activeProfile()
  return {
    github: profile.githubToken || undefined,
    gitlab: profile.gitlabToken || undefined,
    forgejo: profile.forgejoToken || undefined,
    azure: profile.azureToken || undefined
  }
}

/** What to review, before its changes are read. */
export type ReviewStart =
  | { kind: 'pr'; repoPath: string; remoteUrl: string; number: number }
  | { kind: 'branch'; repoPath: string; source: string; target: string }
  | { kind: 'uncommitted'; repoPath: string; branch: string }

export function getReviewStartKey(start: ReviewStart): string {
  if (start.kind === 'pr') return JSON.stringify([start.repoPath, start.remoteUrl, start.number])
  return JSON.stringify([start.repoPath, start.kind, ...(start.kind === 'branch' ? [start.source, start.target] : [])])
}

/** Diffs read at the same time while a pull request's missing ones are filled in. */
const DIFF_READS = 4

/** The pull request's files, reading the diffs the list came without (Azure DevOps reads them one by one). */
async function readPrFiles(start: Extract<ReviewStart, { kind: 'pr' }>, tokens: PrTokens): Promise<{
  files: PrFile[]
  headSha?: string
  truncated: boolean
}> {
  const { repoPath, remoteUrl, number } = start
  const list = await hostingApi.prFiles(repoPath, remoteUrl, tokens, number, 'once')
  const files = [...list.files]
  const missing = files.flatMap((f, i) => (!f.patch && f.diffSource && f.noPatchReason !== 'binary' && f.noPatchReason !== 'noChanges' ? [i] : []))
  await runPool(missing, DIFF_READS, async (i) => {
    const { filename, status, previousFilename, diffSource } = files[i]
    if (!diffSource) return
    // One that fails stays without a diff, and the review lists it as not read.
    files[i] = await hostingApi
      .prFileDiff(repoPath, diffSource.remoteUrl, tokens, { file: { filename, status, previousFilename }, source: diffSource })
      .catch(() => files[i])
  })
  return { files, headSha: list.revision?.headSha ?? list.commits?.headSha, truncated: !!list.truncated }
}

interface GatheredChange {
  target: ReviewTarget
  files: ReviewFileInput[]
  truncated: boolean
}

async function gatherChange(start: ReviewStart): Promise<GatheredChange> {
  const { repoPath } = start
  if (start.kind === 'pr') {
    const tokens = getActivePrTokens()
    const [pr, read] = await Promise.all([
      hostingApi.prDetail(repoPath, start.remoteUrl, tokens, start.number),
      readPrFiles(start, tokens)
    ])
    return {
      target: {
        repoPath,
        title: pr.title,
        source: pr.source,
        target: pr.target,
        pr: { number: start.number, remoteUrl: start.remoteUrl, author: pr.author, url: pr.url, headSha: read.headSha }
      },
      files: read.files.map((f) => ({
        path: f.filename,
        ...(f.previousFilename ? { oldPath: f.previousFilename } : {}),
        ...(f.patch ? { patch: f.patch } : {})
      })),
      truncated: read.truncated
    }
  }
  if (start.kind === 'branch') {
    const { diff, diffError } = await gitApi.compareBranches(repoPath, start.source, start.target)
    // A branch that is gone is not "nothing to review".
    if (diffError) throw new Error(diffError)
    return {
      target: { repoPath, title: start.source, source: start.source, target: start.target },
      files: splitDiff(diff),
      truncated: false
    }
  }
  const diff = await gitApi.workingDiffVsHead(repoPath)
  return {
    target: { repoPath, title: t('aiReviews.uncommittedTitle'), source: start.branch, target: 'HEAD', uncommitted: true },
    files: splitDiff(diff),
    truncated: false
  }
}

/** Reads the change and hands it to main, which reviews it wherever the user goes. Null when it could not start. */
export async function startAIReview(start: ReviewStart, templateId?: string): Promise<AIReview | null> {
  // The one form the pull request's page knows it by; it also drops a token written into the URL.
  if (start.kind === 'pr') start = { ...start, remoteUrl: prRemoteIdentity(start.remoteUrl) }
  const key = getReviewStartKey(start)
  if (useAIReviewsStore.getState().starting[key]) return null
  useAIReviewsStore.setState((s) => ({ starting: { ...s.starting, [key]: true } }))
  const { toast } = useUIStore.getState()
  try {
    const [{ target, files, truncated }, project] = await Promise.all([
      gatherChange(start),
      // A help, never a reason not to review.
      aiReviewApi.readProjectLanguage(start.repoPath).catch(() => null)
    ])
    const { settings, activeAI, aiFor } = useSettingsStore.getState()
    const review = getReviewSettings(activeAI().review)
    const template = listReviewTemplates(review).find((x) => x.id === templateId) ?? getReviewTemplateFor(review, start.repoPath)
    const language = getReviewLanguageFor(review, start.repoPath, project, settings.language ?? 'en')
    await loadLocale(language)
    const cfg = aiFor('review')
    const started = await aiReviewApi.startReview(
      {
        target,
        files,
        ...(truncated ? { listTruncated: true } : {}),
        template,
        templateLabel: getReviewTemplateName(template, t),
        labels: getReviewLabels(language),
        accountLabel: configLabel(cfg),
        languageName: REVIEW_LANGUAGE_NAMES[language],
        saveToRepo: review.saveToRepo,
        ownRules: getOwnRules(review)
      },
      { ...cfg, cliCwd: start.repoPath }
    )
    // The event may have brought a newer state already.
    useAIReviewsStore.setState((s) => (s.reviews[started.id] ? s : { reviews: { ...s.reviews, [started.id]: started } }))
    return started
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.includes('[review:empty]')) toast('info', t('aiReviews.nothingToReview'), { repoPath: start.repoPath })
    else toast('error', interp(t('aiReviews.startFailed'), { error: readableError(message, t, interp) }), { repoPath: start.repoPath })
    return null
  } finally {
    useAIReviewsStore.setState((s) => ({ starting: Object.fromEntries(Object.entries(s.starting).filter(([k]) => k !== key)) }))
  }
}

/** The same thing again, as it is now. */
export function getReviewStart(target: ReviewTarget): ReviewStart {
  const { repoPath, pr } = target
  if (pr) return { kind: 'pr', repoPath, remoteUrl: pr.remoteUrl, number: pr.number }
  if (target.uncommitted) return { kind: 'uncommitted', repoPath, branch: target.source }
  return { kind: 'branch', repoPath, source: target.source, target: target.target }
}

/** Goes on with the account the review task has now: the one that stopped may be out of plan. */
export async function continueAIReview(review: AIReview): Promise<void> {
  const { activeAI, aiFor } = useSettingsStore.getState()
  const cfg = aiFor('review')
  const ownRules = getOwnRules(getReviewSettings(activeAI().review))
  await aiReviewApi.continueReview(review.id, { ...cfg, cliCwd: review.target.repoPath }, configLabel(cfg), review.labels, ownRules)
}

/** Records on each AI review what the user's own pull request review just took to the host. */
export function markHeldSent(comments: readonly PrPendingComment[], held: readonly HeldReview[], sentText: string | null): void {
  for (const sent of getSentFindings(comments, held, sentText))
    void aiReviewApi
      .markReview(sent.reviewId, { publishedIds: sent.publishedIds, ...(sent.isGeneral ? { publishedAt: Date.now(), publishStartedAt: null } : {}) })
      .catch((err: unknown) => console.warn('[aiReviews] publication not recorded:', err))
}

export interface PublishRequest {
  event: PrReviewEvent
  general: string
  /** Comments on lines, in the order they go. */
  lines: { findingId: string; anchor: PrLineAnchor; body: string }[]
  /** Every finding this covers, on a line or told in the general comment. */
  findingIds: string[]
  revision: PrDiffRevision | null
}

/**
 * Sends a review to its pull request. It runs here, not in the screen: the user
 * may leave while it goes, and a second one is refused until it ends. The start
 * is saved first, so a publish cut short (the app closed, an answer that never
 * came) is known to have maybe left comments there. True when all of it went.
 */
export async function publishReview(review: AIReview, request: PublishRequest): Promise<boolean> {
  const { pr, repoPath, title } = review.target
  if (!pr || useAIReviewsStore.getState().publishing[review.id]) return false
  useAIReviewsStore.setState((s) => ({ publishing: { ...s.publishing, [review.id]: true } }))
  const { toast } = useUIStore.getState()
  const { lines, findingIds } = request
  const hadDoubt = !!useAIReviewsStore.getState().reviews[review.id]?.publishStartedAt
  try {
    await aiReviewApi.markReview(review.id, { publishStartedAt: Date.now() })
    const res = await hostingApi.prSubmitReview(
      repoPath,
      pr.remoteUrl,
      getActivePrTokens(),
      pr.number,
      request.event,
      request.general,
      lines.map(({ anchor, body }) => ({ anchor, body })),
      request.revision
    )
    // `posted` counts from the front of what was sent: those are on the host, whatever happened next.
    await aiReviewApi.markReview(review.id, {
      publishedIds: res.reviewed ? findingIds : lines.slice(0, res.posted).map((l) => l.findingId),
      ...(res.reviewed ? { publishedAt: Date.now() } : {}),
      // Answered, even with a no: what is there is known, and what is left can go again.
      // A doubt from an earlier attempt stays until all of it goes.
      ...(res.reviewed || (!res.isUnsure && !hadDoubt) ? { publishStartedAt: null } : {})
    })
    if (!res.reviewed) {
      const why = res.error ? readableError(res.error, t, interp) : t('prPage.reviewFailed')
      toast('error', res.posted ? interp(t('aiReviews.publishPartial'), { n: res.posted, total: lines.length + 1, error: why }) : why, { repoPath })
      return false
    }
    useAIReviewsStore.getState().setPublishDraft(review.id, null)
    toast('success', interp(t('aiReviews.publishedToast'), { number: pr.number }), {
      repoPath,
      action: {
        label: t('aiReviews.openPr'),
        run: () => useSettingsStore.getState().openPageTab({ type: 'pr', repoPath, remoteUrl: pr.remoteUrl, number: pr.number, title })
      }
    })
    return true
  } catch (err) {
    toast('error', readableError(err instanceof Error ? err.message : String(err), t, interp), { repoPath })
    return false
  } finally {
    useAIReviewsStore.setState((s) => ({ publishing: Object.fromEntries(Object.entries(s.publishing).filter(([id]) => id !== review.id)) }))
  }
}
