import {
  countBySeverity,
  countDoneParts,
  getReviewBlocks,
  isReviewActive,
  isSameReviewTarget,
  REVIEW_SEVERITIES,
  type AIReview,
  type ReviewFinding,
  type ReviewSeverity,
  type ReviewStopReason,
  type ReviewTarget
} from '../../../shared/aiReview'
import type { PrFile, PrLineAnchor } from '../../../shared/types'
import type { TranslationKey } from '../i18n'
import { parseDiff, type DiffLine } from './diff'
import { getLineAnchor } from './prLineComment'
import { foldText } from './serviceSearch'

/** What the review screens say, as keys and values, and where a finding lands in the pull request's diff. */

export type ReviewTone = 'running' | 'ready' | 'warn' | 'muted'

export interface ReviewText {
  key: TranslationKey
  vars: Record<string, string | number>
}

export function getReviewName(target: ReviewTarget): string {
  return target.pr ? `#${target.pr.number} ${target.title}` : target.title
}

/** "#42", or the branch: how a sentence names the review. */
export function getReviewShortName(target: ReviewTarget): string {
  return target.pr ? `#${target.pr.number}` : target.title
}

export const STOP_KEYS: Record<ReviewStopReason, TranslationKey> = {
  cancelled: 'aiReviews.stopCancelled',
  appClosed: 'aiReviews.stopAppClosed',
  planLimit: 'aiReviews.stopPlanLimit',
  spendingLimit: 'aiReviews.stopSpendingLimit',
  unreachable: 'aiReviews.stopUnreachable',
  error: 'aiReviews.stopError'
}

export const SEVERITY_KEYS: Record<ReviewSeverity, TranslationKey> = {
  blocking: 'aiReviews.severityBlocking',
  important: 'aiReviews.severityImportant',
  minor: 'aiReviews.severityMinor'
}

/** Where a review stands, in one line with its colour. */
export function getReviewStatus(review: AIReview): { tone: ReviewTone; text: ReviewText } {
  if (review.status === 'queued') return { tone: 'running', text: { key: 'aiReviews.statusQueued', vars: {} } }
  if (review.status === 'running')
    return { tone: 'running', text: { key: 'aiReviews.statusRunning', vars: { done: countDoneParts(review), total: review.parts.length } } }
  if (review.status === 'stopped') return { tone: 'warn', text: { key: STOP_KEYS[review.stopReason ?? 'error'], vars: {} } }
  if (review.publishedAt) return { tone: 'muted', text: { key: 'aiReviews.statusPublished', vars: {} } }
  if (!review.target.pr) return { tone: 'ready', text: { key: 'aiReviews.statusReadyLocal', vars: {} } }
  return { tone: 'ready', text: { key: 'aiReviews.statusReady', vars: {} } }
}

const COUNT_KEYS: Record<ReviewSeverity, { one: TranslationKey; many: TranslationKey }> = {
  blocking: { one: 'aiReviews.countBlockingOne', many: 'aiReviews.countBlocking' },
  important: { one: 'aiReviews.countImportantOne', many: 'aiReviews.countImportant' },
  minor: { one: 'aiReviews.countMinorOne', many: 'aiReviews.countMinor' }
}

/** "1 blocking", "2 important": the severities that have any, worst first. */
export function getSeverityCounts(findings: readonly Pick<ReviewFinding, 'severity'>[]): ReviewText[] {
  const counts = countBySeverity(findings)
  return REVIEW_SEVERITIES.filter((s) => counts[s] > 0).map((s) => ({
    key: counts[s] === 1 ? COUNT_KEYS[s].one : COUNT_KEYS[s].many,
    vars: { n: counts[s] }
  }))
}

/** `pending`: not finished, a stopped one included. */
export type ReviewFilter = 'all' | 'pending' | 'ready'

/** Newest first. */
export function sortReviews(reviews: Iterable<AIReview>): AIReview[] {
  return [...reviews].sort((a, b) => b.createdAt - a.createdAt)
}

/** Whether the texts hold every word of the query, whatever the accents and capitals. */
function hasEveryWord(query: string, texts: readonly (string | undefined)[]): boolean {
  const words = foldText(query).split(/\s+/).filter(Boolean)
  const all = foldText(texts.filter(Boolean).join('\n'))
  return words.every((w) => all.includes(w))
}

export function filterReviews(reviews: readonly AIReview[], filter: ReviewFilter, query = ''): AIReview[] {
  return reviews.filter(
    (r) =>
      (filter === 'all' || (filter === 'ready') === (r.status === 'done')) &&
      hasEveryWord(query, [getReviewName(r.target), r.target.source, r.target.pr?.author, r.accountLabel])
  )
}

/** A finding with the number it has in the document. The minor ones share the last one there: 3.1, 3.2. */
export interface ReviewPoint {
  label: string
  finding: ReviewFinding
}

export function getReviewPoints(review: Pick<AIReview, 'findings'>): ReviewPoint[] {
  const { numbered, minor, minorNumber } = getReviewBlocks(review)
  return [
    ...numbered.map(({ number, finding }) => ({ label: String(number), finding })),
    ...minor.map((finding, i) => ({ label: `${minorNumber}.${i + 1}`, finding }))
  ]
}

/** What narrows the findings on screen. Empty fields narrow nothing. */
export interface PointFilter {
  severity: ReviewSeverity | 'all'
  query: string
  path: string
}

export function filterPoints(points: readonly ReviewPoint[], { severity, query, path }: PointFilter): ReviewPoint[] {
  return points.filter(
    ({ finding: f }) =>
      (severity === 'all' || f.severity === severity) &&
      (!path || f.path === path) &&
      hasEveryWord(query, [f.title, f.path, f.problem, f.scenario, f.suggestion, f.confirm, f.elsewhere])
  )
}

/** The point before or after the current one, going round at the ends. The first when the current one is filtered out. */
export function getNextPoint(shown: readonly ReviewPoint[], currentId: string | null, step: 1 | -1): ReviewPoint | undefined {
  const at = shown.findIndex((p) => p.finding.id === currentId)
  return at < 0 ? shown[0] : shown[(at + step + shown.length) % shown.length]
}

/** The newest review of each pull request or branch, from a list already sorted newest first. */
export function getLatestReviews(sorted: readonly AIReview[]): AIReview[] {
  return sorted.filter((r, i) => sorted.findIndex((o) => isSameReviewTarget(o.target, r.target)) === i)
}

/** The rounds of one pull request, newest first. */
export function getPrReviews(sorted: readonly AIReview[], repoPath: string, remoteUrl: string, number: number): AIReview[] {
  return sorted.filter((r) => r.target.repoPath === repoPath && r.target.pr?.number === number && r.target.pr.remoteUrl === remoteUrl)
}

/** The round picked on a pull request's tab; the newest when none is, or when the picked one was deleted. */
export function getShownRound(sorted: readonly AIReview[], pickedId: string | null): AIReview | undefined {
  return sorted.find((r) => r.id === pickedId) ?? sorted[0]
}

/** Ended, and nobody has opened it yet: what the bell counts. */
export function isReviewUnseen(review: AIReview): boolean {
  return !isReviewActive(review) && !review.seen
}

/** The part a stopped review goes on from, counted from 1. */
export function getNextPart(review: Pick<AIReview, 'parts'>): number {
  const at = review.parts.findIndex((p) => p.status !== 'done')
  return at < 0 ? review.parts.length : at + 1
}

export interface LocatedFinding {
  finding: ReviewFinding
  anchor: PrLineAnchor
  /** Its file's patch, kept with a pending comment. */
  patch: string
}

/** The review kept a long line cut, marked with "…". */
const isSameCode = (raw: string, code: string): boolean => {
  // The review reads a Windows file without the \r its diff keeps.
  const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
  return line === code || (code.endsWith('…') && line.startsWith(code.slice(0, -1)))
}

/** A pull request's file by its path, or by the one it had: a removed line of a renamed file is told by the old name. */
export function findPrFile(files: readonly PrFile[], path: string | null): PrFile | undefined {
  return files.find((f) => f.filename === path) ?? files.find((f) => !!path && f.previousFilename === path)
}

/**
 * Each finding on its line of the pull request's diff as it is now. The line's
 * text decides, not its number: after a push the same number may be other code,
 * and the same code may have moved. One whose line is gone has nowhere to hang
 * a comment, so it goes whole in the general one (`loose`).
 */
export function locateFindings(
  findings: readonly ReviewFinding[],
  files: readonly PrFile[]
): { located: LocatedFinding[]; loose: ReviewFinding[] } {
  const parsed = new Map<string, DiffLine[]>()
  const located: LocatedFinding[] = []
  const loose: ReviewFinding[] = []
  for (const finding of findings) {
    const file = findPrFile(files, finding.path)
    if (!file?.patch) {
      loose.push(finding)
      continue
    }
    const lines = parsed.get(file.filename) ?? parseDiff(file.patch)
    parsed.set(file.filename, lines)
    const numberOf = (l: DiffLine): number | null => (finding.side === 'old' ? l.oldNo : l.newNo)
    let best: DiffLine | null = null
    for (const line of lines) {
      const n = numberOf(line)
      // A blank or one-brace line proves nothing away from its own number.
      if (n === null || !isSameCode(line.text, finding.code)) continue
      if (n !== finding.line && finding.code.trim().length < 4) continue
      if (!best || Math.abs(n - finding.line) < Math.abs((numberOf(best) ?? 0) - finding.line)) best = line
    }
    const anchor = best && getLineAnchor(best, file)
    if (anchor) located.push({ finding, anchor, patch: file.patch })
    else loose.push(finding)
  }
  return { located, loose }
}

/** The finding as its line comment tells it: where its code is now, not where the review read it. */
export function getFindingOnLine({ finding, anchor }: Pick<LocatedFinding, 'finding' | 'anchor'>): ReviewFinding {
  const line = (finding.side === 'old' ? anchor.oldLine : anchor.newLine) ?? finding.line
  const endLine = finding.endLine && finding.endLine + line - finding.line
  return { ...finding, path: anchor.path, line, endLine }
}

/** The tag added to or taken out of a text the user already edited, touching nothing else. */
export function setMentionInText(text: string, mention: string, isOn: boolean): string {
  if (!mention) return text
  // A list or a heading has to start its own line.
  if (isOn) return text.includes(mention) ? text : `${mention}${/^\s*(?:[-*#>|]\s|\d+\.\s)/.test(text) ? '\n\n' : ' '}${text}`
  return text.startsWith(mention) ? text.slice(mention.length).trimStart() : text.replace(`${mention} `, '').replace(mention, '')
}
