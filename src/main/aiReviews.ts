import { randomBytes } from 'node:crypto'
import { app, BrowserWindow, ipcMain } from 'electron'
import {
  isReviewActive,
  isSameReviewTarget,
  QUICK_REVIEW_PARTS,
  sortFindings,
  type AIReview,
  type ReviewEvent,
  type ReviewLabels,
  type ReviewPrevious,
  type ReviewRequest,
  type ReviewStopReason
} from '../shared/aiReview'
import { redactSecrets } from '../shared/redact'
import type { AIConfig } from '../shared/types'
import { chatCompleteJson, InvalidAIResponse } from './ai'
import { AI_CANCELLED, AI_LIMIT, AI_UNREACHABLE, cancelAIRequestsByTag, runWithAIRequestTag } from './aiRequests'
import { saveReviewToRepo } from './aiReviewFile'
import { checkReferences, readHeadCommit } from './aiReviewReferences'
import { getReadFiles, groundReviewFindings, mergeReadFiles, planReview, validatePartReview, type RawReviewFinding, type ReviewPartInput } from './aiReviewParts'
import {
  buildPartSystemPrompt,
  buildPartUserPrompt,
  buildSummaryPrompt,
  PART_REVIEW_SCHEMA,
  REVIEW_SUMMARY_SCHEMA,
  type PartPromptInput
} from './aiReviewPrompt'
import { isReviewId, MAX_REVIEWS, readReviews, removeReview, writeReview, type ReviewWork, type StoredReview } from './aiReviewStore'
import { findUsages, readRepoRules, readReviewCommits } from './aiReviewUsage'
import { canCliReadRepo } from './aiCli'
import { transportOf } from './aiTransport'
import { parseLooseJson } from './grounding'
import { readProjectLanguage } from './projectLanguage'

/**
 * AI reviews run here, not in a screen: the renderer asks for one and may go
 * anywhere, reload or close the tab, and the review goes on. Each part is
 * saved as it is answered, so a review that stops — cancelled, out of plan,
 * the app closed — continues from the part it was on.
 *
 * The account's connection (`cfg`) is held in memory for the job only. The
 * record names the account; it never holds a key.
 */

/** Reviews running at the same time; the others wait their turn. */
const MAX_RUNNING = 2

interface Job {
  cfg: AIConfig
  controller: AbortController
}

const reviews = new Map<string, StoredReview>()
const jobs = new Map<string, Job>()
const queue: string[] = []
let loading: Promise<void> | null = null
/** The app is closing: running reviews are left as they are on disk, and the next start marks them stopped. */
let closing = false

const getRequestTag = (id: string): string => `ai-review:${id}`

function sendReviewEvent(event: ReviewEvent): void {
  for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.webContents.send('aiReviews:event', event)
}

/** The first call reads the disk; what was running when the app closed is stopped now. */
function loadReviews(): Promise<void> {
  loading ??= readReviews().then(async (all) => {
    for (const stored of all) {
      const { review } = stored
      if (isReviewActive(review)) {
        review.status = 'stopped'
        review.stopReason = 'appClosed'
        for (const part of review.parts) if (part.status === 'running') part.status = 'pending'
        await writeReview(stored).catch(() => undefined)
      }
      reviews.set(review.id, stored)
    }
  })
  return loading
}

/** Replaces the record, tells every window, and saves. A disk that refuses must not end the review. */
async function updateReview(id: string, patch: Partial<AIReview>, work?: ReviewWork | null): Promise<void> {
  const stored = reviews.get(id)
  if (!stored) return
  stored.review = { ...stored.review, ...patch }
  if (work === null) delete stored.work
  else if (work) stored.work = work
  sendReviewEvent({ type: 'changed', review: stored.review })
  await writeReview(stored).catch((err: Error) => console.warn('[aiReviews] not saved:', err.message))
  // Deleted while this was being written.
  if (!reviews.has(id)) await removeReview(id).catch(() => undefined)
}

/** The part that reads each earlier finding again: the one whose lines are nearest to it. */
export function assignPreviousPoints(findings: AIReview['findings'], parts: readonly ReviewPartInput[]): ReviewWork['previous'] {
  return findings.map((f, i) => {
    let part = -1
    let best = Infinity
    parts.forEach((p, index) => {
      for (const chunk of p.chunks) {
        if (chunk.path !== f.path && chunk.oldPath !== f.path) continue
        for (const line of chunk.lines) {
          const distance = Math.abs((line.newLine || line.oldLine) - f.line)
          if (distance < best) {
            best = distance
            part = index
          }
        }
      }
    })
    return { id: `P${i + 1}`, title: f.title, path: f.path, line: f.line, problem: f.problem, part }
  })
}

export function getStopReason(message: string): ReviewStopReason {
  if (message.startsWith(AI_CANCELLED)) return 'cancelled'
  if (message.startsWith(AI_LIMIT)) return 'spendingLimit'
  if (message.startsWith(AI_UNREACHABLE)) return 'unreachable'
  if (/quota|usage.limit|rate.?limit|hit your limit|too many requests|\b429\b/i.test(message)) return 'planLimit'
  return 'error'
}

interface PartReply {
  summary: string
  findings: RawReviewFinding[]
  files?: unknown
  positives?: unknown
  previous?: unknown
}

async function askPart(input: PartPromptInput, cfg: AIConfig, signal: AbortSignal): Promise<PartReply> {
  const ids = new Set(input.previous.map((p) => p.id))
  try {
    return await chatCompleteJson<PartReply>(
      cfg,
      [
        { role: 'system', content: buildPartSystemPrompt(input) },
        { role: 'user', content: buildPartUserPrompt(input) }
      ],
      'reviewPR',
      {
        name: 'part_review',
        schema: PART_REVIEW_SCHEMA,
        validate: (v) => validatePartReview(v, input.part, ids),
        signal,
        background: true
      }
    )
  } catch (err) {
    // Asked twice and one entry still cites something odd: the good ones are
    // kept (grounding drops the rest), rather than losing the whole part.
    const reply = err instanceof InvalidAIResponse ? parseLooseJson<PartReply>(err.lastReply) : null
    if (reply && typeof reply.summary === 'string' && Array.isArray(reply.findings)) return reply
    throw err
  }
}

async function reviewPart(id: string, index: number, job: Job): Promise<void> {
  const stored = reviews.get(id)
  const work = stored?.work
  if (!stored || !work) return
  const { review } = stored
  const part = work.parts[index]
  const setPart = (patch: Partial<AIReview['parts'][number]>): AIReview['parts'] =>
    (reviews.get(id)?.review.parts ?? review.parts).map((p, i) => (i === index ? { ...p, ...patch } : p))
  await updateReview(id, { parts: setPart({ status: 'running' }) })

  const { signal } = job.controller
  const canReadRepo = transportOf(job.cfg) === 'cli' && canCliReadRepo(job.cfg)
  const { steps } = review.template
  const { repoPath, pr } = review.target
  const [usages, repoRules] = await Promise.all([
    !canReadRepo && (steps.includes('usage') || steps.includes('dataOrigin')) ? findUsages(repoPath, part, pr?.headSha, signal) : '',
    steps.includes('repoRules') ? readRepoRules(repoPath, signal, part.chunks.map((c) => c.path)) : ''
  ])
  const points = work.previous.filter((p) => p.part === index)
  const reply = await askPart(
    {
      target: review.target,
      template: review.template,
      languageName: work.languageName,
      part,
      index,
      total: work.parts.length,
      previous: points,
      usages,
      commitsInBase: review.commits?.inBase,
      repoRules,
      ownRules: work.ownRules,
      canReadRepo
    },
    job.cfg,
    signal
  )
  if (signal.aborted) throw signal.reason
  const found = await checkReferences(groundReviewFindings(reply.findings, part, index), review.target, signal)
  if (signal.aborted) throw signal.reason
  const now = reviews.get(id)?.review
  if (!now) return
  const said = new Map(
    (Array.isArray(reply.previous) ? (reply.previous as ({ id?: unknown; status?: unknown } | null)[]) : []).map((p) => [p?.id, p?.status])
  )
  const statusOf = new Map<string, ReviewPrevious['status']>(
    points.map((p) => {
      const status = said.get(p.id)
      return [p.id, status === 'fixed' || status === 'open' ? status : 'unknown']
    })
  )
  const positives = Array.isArray(reply.positives)
    ? reply.positives.filter((p): p is string => typeof p === 'string' && !!p.trim()).slice(0, 2)
    : []
  await updateReview(id, {
    parts: setPart({ status: 'done', summary: reply.summary.trim() }),
    findings: sortFindings([...now.findings, ...found]),
    readFiles: mergeReadFiles(now.readFiles ?? [], getReadFiles(reply.files, part)),
    positives: [...now.positives, ...positives],
    previous: now.previous.map((p, i) => ({ ...p, status: statusOf.get(work.previous[i]?.id) ?? p.status }))
  })
}

async function summarizeReview(review: AIReview, work: ReviewWork, job: Job): Promise<string> {
  if (review.parts.length === 1) return review.parts[0].summary ?? ''
  const notes = [
    `Change: ${review.target.title}`,
    `Parts:\n${review.parts.map((p) => `- ${p.label}: ${p.summary ?? ''}`).join('\n')}`,
    `Problems:\n${review.findings.map((f) => `- ${f.severity} ${f.path}: ${f.title}`).join('\n') || '- none'}`
  ].join('\n\n')
  const reply = await chatCompleteJson<{ summary: string }>(
    job.cfg,
    [
      { role: 'system', content: buildSummaryPrompt(work.languageName) },
      { role: 'user', content: notes }
    ],
    'reviewPR',
    {
      name: 'review_summary',
      schema: REVIEW_SUMMARY_SCHEMA,
      validate: (v) => {
        const s = (v as { summary?: unknown } | null)?.summary
        return typeof s === 'string' && s.trim() ? [] : ['"summary" must be a non-empty string.']
      },
      signal: job.controller.signal,
      background: true
    }
  )
  return reply.summary.trim()
}

async function runReview(id: string, job: Job): Promise<void> {
  const work = reviews.get(id)?.work
  if (!work) return
  await updateReview(id, { status: 'running' })
  for (let i = 0; i < work.parts.length; i++) {
    if (job.controller.signal.aborted) throw job.controller.signal.reason
    if (reviews.get(id)?.review.parts[i]?.status !== 'done') await reviewPart(id, i, job)
  }
  const review = reviews.get(id)?.review
  if (!review) return
  const summary = await summarizeReview(review, work, job)
  if (job.controller.signal.aborted) throw job.controller.signal.reason
  const done: AIReview = { ...review, summary, status: 'done', finishedAt: Date.now() }
  let saved: Partial<AIReview> = {}
  if (work.saveToRepo)
    saved = await saveReviewToRepo(done).then(
      (savedFile) => ({ savedFile }),
      (err: Error) => {
        console.warn('[aiReviews] copy not written:', err.message)
        return { saveFailed: true }
      }
    )
  await updateReview(id, { summary, status: 'done', finishedAt: done.finishedAt, ...saved }, null)
  await deleteOldReviews()
}

async function stopReview(id: string, err: unknown): Promise<void> {
  const review = reviews.get(id)?.review
  // Closing the app aborts the calls; the record stays "running" for the next start to read.
  if (!review || closing) return
  const message = err instanceof Error ? err.message : String(err)
  const stopReason = getStopReason(message)
  // Before the screens hear of it: Continue may be the very next click.
  jobs.delete(id)
  await updateReview(id, {
    status: 'stopped',
    stopReason,
    finishedAt: Date.now(),
    // The user asked for it: nothing to be told about on the bell.
    seen: stopReason === 'cancelled',
    parts: review.parts.map((p) => (p.status === 'running' ? { ...p, status: 'pending' } : p)),
    ...(stopReason === 'error' || stopReason === 'planLimit' ? { error: redactSecrets(message).slice(0, 600) } : {})
  })
}

const running = new Set<Job>()

/** Starts what fits. Called whenever a review is queued or one ends. */
function startNextReviews(): void {
  while (running.size < MAX_RUNNING && queue.length) {
    const id = queue.shift() as string
    const job = jobs.get(id)
    if (!job) continue
    running.add(job)
    void runWithAIRequestTag(getRequestTag(id), () => runReview(id, job))
      .catch((err: unknown) => stopReview(id, err))
      .finally(() => {
        running.delete(job)
        if (jobs.get(id) === job) jobs.delete(id)
        startNextReviews()
      })
  }
}

/** Before the screens hear of the review: Cancel may be the very next click. */
function createJob(id: string, cfg: AIConfig): void {
  jobs.set(id, { cfg, controller: new AbortController() })
}

async function enqueueReview(id: string): Promise<void> {
  const signal = jobs.get(id)?.controller.signal
  // Cancelled before it got a place in the queue.
  if (signal?.aborted) {
    jobs.delete(id)
    return stopReview(id, signal.reason)
  }
  queue.push(id)
  startNextReviews()
}

async function deleteOldReviews(): Promise<void> {
  const ended = [...reviews.values()].map((s) => s.review).filter((r) => !isReviewActive(r))
  const extra = ended.sort((a, b) => b.createdAt - a.createdAt).slice(MAX_REVIEWS)
  // The review that just ended is done whatever happens to an old file.
  for (const r of extra)
    await deleteReview(r.id).catch((err: Error) => console.warn('[aiReviews] old review not deleted:', err.message))
}

export async function startReview(request: ReviewRequest, cfg: AIConfig): Promise<AIReview> {
  await loadReviews()
  const { target } = request
  // Before the look for a review of the same thing: no wait may come between that and the new record.
  const commits =
    target.pr || target.uncommitted ? undefined : await readReviewCommits(target.repoPath, target.target, target.source)
  const headCommit = target.uncommitted ? await readHeadCommit(target.repoPath) : undefined
  const same = [...reviews.values()].map((s) => s.review).filter((r) => isSameReviewTarget(r.target, target))
  // Two clicks are one review.
  const active = same.find(isReviewActive)
  if (active) return active

  const { steps } = request.template
  const plan = planReview(request.files, steps.includes('allParts') ? undefined : QUICK_REVIEW_PARTS)
  if (!plan.parts.length) throw new Error('[review:empty] No reviewable changes.')
  const last = same.filter((r) => r.status === 'done').sort((a, b) => b.createdAt - a.createdAt)[0]
  const earlier = steps.includes('previous') ? (last?.findings ?? []) : []
  const previous = assignPreviousPoints(earlier, plan.parts)
  const review: AIReview = {
    id: `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`,
    createdAt: Date.now(),
    target,
    round: last ? last.round + 1 : 1,
    template: request.template,
    templateLabel: request.templateLabel,
    labels: request.labels,
    accountLabel: request.accountLabel,
    status: 'queued',
    files: plan.files,
    ...(commits ? { commits } : {}),
    ...(headCommit ? { headCommit } : {}),
    readFiles: [],
    parts: plan.parts.map((p) => ({ label: p.label, files: p.files, status: 'pending' })),
    skipped: plan.skipped,
    ...(request.listTruncated ? { listTruncated: true } : {}),
    summary: '',
    findings: [],
    positives: [],
    previous: earlier.map((f) => ({ title: f.title, severity: f.severity, path: f.path, status: 'unknown' }))
  }
  reviews.set(review.id, {
    review,
    work: {
      parts: plan.parts,
      languageName: request.languageName,
      saveToRepo: request.saveToRepo,
      ...(request.ownRules ? { ownRules: request.ownRules } : {}),
      previous
    }
  })
  createJob(review.id, cfg)
  await updateReview(review.id, {})
  await enqueueReview(review.id)
  return reviews.get(review.id)?.review ?? review
}

/**
 * `labels`: the words of this version of the app, for a review an older one began.
 * `ownRules`: the user's rules as they are now, so turning them off holds for a review that goes on.
 */
export async function continueReview(
  id: string, cfg: AIConfig, accountLabel: string, labels?: ReviewLabels, ownRules = ''
): Promise<void> {
  await loadReviews()
  const stored = reviews.get(id)
  if (!stored?.work || stored.review.status !== 'stopped' || jobs.has(id)) return
  stored.work.ownRules = ownRules || undefined
  createJob(id, cfg)
  await updateReview(id, {
    status: 'queued',
    accountLabel,
    ...(labels ? { labels } : {}),
    stopReason: undefined,
    error: undefined,
    finishedAt: undefined,
    seen: undefined
  })
  await enqueueReview(id)
}

export async function cancelReview(id: string): Promise<void> {
  const job = jobs.get(id)
  if (!job) return
  const reason = new Error(`${AI_CANCELLED} Cancelled.`)
  job.controller.abort(reason)
  cancelAIRequestsByTag(getRequestTag(id))
  const waiting = queue.indexOf(id)
  if (waiting < 0) return
  queue.splice(waiting, 1)
  jobs.delete(id)
  await stopReview(id, reason)
}

export async function deleteReview(id: string): Promise<void> {
  await loadReviews()
  if (!reviews.has(id)) return
  // Out of the map first: the job that ends after this finds nothing to write.
  reviews.delete(id)
  await cancelReview(id)
  await removeReview(id)
  sendReviewEvent({ type: 'deleted', id })
}

/** What a screen may record on a review: that it was opened, and what was sent to the pull request. */
async function markReview(id: string, patch: unknown): Promise<void> {
  await loadReviews()
  const review = reviews.get(id)?.review
  if (!review || !patch || typeof patch !== 'object') return
  const { seen, publishedIds, publishedAt, publishStartedAt } = patch as Record<string, unknown>
  await updateReview(id, {
    ...(seen === true && !isReviewActive(review) ? { seen: true } : {}),
    ...(Array.isArray(publishedIds)
      ? { publishedIds: [...new Set([...(review.publishedIds ?? []), ...publishedIds.filter((x): x is string => typeof x === 'string')])] }
      : {}),
    ...(typeof publishedAt === 'number' ? { publishedAt } : {}),
    ...(typeof publishStartedAt === 'number' ? { publishStartedAt } : publishStartedAt === null ? { publishStartedAt: undefined } : {})
  })
}

export async function listReviews(): Promise<AIReview[]> {
  await loadReviews()
  return [...reviews.values()].map((s) => s.review)
}

export function registerAiReviewHandlers(): void {
  ipcMain.handle('aiReviews:list', () => listReviews())
  ipcMain.handle('aiReviews:start', (_e, request: ReviewRequest, cfg: AIConfig) => startReview(request, cfg))
  ipcMain.handle('aiReviews:continue', async (_e, id: unknown, cfg: AIConfig, accountLabel: unknown, labels: ReviewLabels, ownRules: unknown) => {
    if (!isReviewId(id)) return
    await continueReview(id, cfg, typeof accountLabel === 'string' ? accountLabel : '', labels, typeof ownRules === 'string' ? ownRules : '')
  })
  ipcMain.handle('aiReviews:cancel', async (_e, id: unknown) => {
    if (isReviewId(id)) await cancelReview(id)
  })
  ipcMain.handle('aiReviews:delete', async (_e, id: unknown) => {
    if (isReviewId(id)) await deleteReview(id)
  })
  ipcMain.handle('aiReviews:language', (_e, repoPath: unknown) =>
    typeof repoPath === 'string' && repoPath ? readProjectLanguage(repoPath) : null
  )
  ipcMain.handle('aiReviews:mark', async (_e, id: unknown, patch: unknown) => {
    if (isReviewId(id)) await markReview(id, patch)
  })
  // Ends the calls in flight, so an agent CLI does not outlive the app.
  app.on('will-quit', () => {
    closing = true
    for (const id of [...jobs.keys()]) void cancelReview(id)
  })
}
