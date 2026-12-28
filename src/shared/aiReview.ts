/**
 * AI reviews: the shapes that cross the boundary, the built-in review models,
 * and how a finished review is written out as Markdown. Pure, so main (which
 * saves the file) and the renderer (which shows, copies and publishes it) say
 * the same thing.
 */

export type ReviewSeverity = 'blocking' | 'important' | 'minor'
export const REVIEW_SEVERITIES: readonly ReviewSeverity[] = ['blocking', 'important', 'minor']

/** How the AI goes about it: what it reads and what it answers besides the findings. */
export type ReviewStep = 'allParts' | 'usage' | 'dataOrigin' | 'repoRules' | 'previous' | 'positives'
export const REVIEW_STEPS: readonly ReviewStep[] = ['allParts', 'usage', 'dataOrigin', 'repoRules', 'previous', 'positives']

/** What it looks for. */
export type ReviewFocus = 'bugs' | 'security' | 'performance' | 'tests' | 'naming' | 'minor'
export const REVIEW_FOCUSES: readonly ReviewFocus[] = ['bugs', 'security', 'performance', 'tests', 'naming', 'minor']

/** Without "read every part", only this many are read; the rest is listed as left out. */
export const QUICK_REVIEW_PARTS = 5
/** The most team rules a model holds: they go along with every part. */
export const MAX_RULES_CHARS = 20_000

/** The language a review is written in: the app's own, or one picked for reviews. */
export type ReviewLanguage = 'app' | 'en' | 'pt-BR'

export type BuiltinReviewId = 'full' | 'quick' | 'security'

/** One way of reviewing. An empty format means the app's own, in the review's language. */
export interface ReviewTemplate {
  id: string
  /** Empty for a built-in one: its name comes from the dictionary. */
  name: string
  steps: ReviewStep[]
  focus: ReviewFocus[]
  /** The team's own rules, sent to the model as written. */
  rules: string
  /** The general comment, with `{tokens}`. */
  generalFormat: string
  /** Each finding, with `{tokens}`. */
  findingFormat: string
}

export const BUILTIN_REVIEW_TEMPLATES: readonly ReviewTemplate[] = [
  { id: 'full', name: '', steps: [...REVIEW_STEPS], focus: [...REVIEW_FOCUSES], rules: '', generalFormat: '', findingFormat: '' },
  { id: 'quick', name: '', steps: ['previous'], focus: ['bugs'], rules: '', generalFormat: '', findingFormat: '' },
  {
    id: 'security',
    name: '',
    steps: ['allParts', 'usage', 'dataOrigin', 'previous'],
    focus: ['security'],
    rules: '',
    generalFormat: '',
    findingFormat: ''
  }
]

export function isBuiltinReviewId(id: string): id is BuiltinReviewId {
  return BUILTIN_REVIEW_TEMPLATES.some((t) => t.id === id)
}

/** Settings → AI → Review. Absent fields read as the defaults. */
export interface AIReviewSettings {
  /** Models the user made, and built-in ones they changed (same id). */
  templates: ReviewTemplate[]
  defaultTemplateId: string
  /** A repository with a model of its own, by path. */
  repoTemplates: Record<string, string>
  language: ReviewLanguage
  /** Also write each finished review to the repository's `.reviews/`. */
  saveToRepo: boolean
}

export const DEFAULT_REVIEW_SETTINGS: AIReviewSettings = {
  templates: [],
  defaultTemplateId: 'full',
  repoTemplates: {},
  language: 'app',
  saveToRepo: false
}

export function getReviewSettings(saved: Partial<AIReviewSettings> | undefined): AIReviewSettings {
  return { ...DEFAULT_REVIEW_SETTINGS, ...(saved ?? {}) }
}

/** Every model on offer: the built-in ones (as the user left them), then the user's own. */
export function listReviewTemplates(settings: AIReviewSettings): ReviewTemplate[] {
  const saved = new Map(settings.templates.map((t) => [t.id, t]))
  return [
    ...BUILTIN_REVIEW_TEMPLATES.map((t) => saved.get(t.id) ?? t),
    ...settings.templates.filter((t) => !isBuiltinReviewId(t.id))
  ]
}

/** The model a repository is reviewed with; one that was deleted falls back to the default, then to Full. */
export function getReviewTemplateFor(settings: AIReviewSettings, repoPath: string): ReviewTemplate {
  const all = listReviewTemplates(settings)
  const find = (id: string | undefined): ReviewTemplate | undefined => all.find((t) => t.id === id)
  return find(settings.repoTemplates[repoPath]) ?? find(settings.defaultTemplateId) ?? all[0]
}

/** One changed file handed to a review. `patch` is absent when nobody could read its diff. */
export interface ReviewFileInput {
  path: string
  oldPath?: string
  patch?: string
}

export interface ReviewPullRequest {
  number: number
  remoteUrl: string
  author: string
  url: string
  /** The head commit that was reviewed, to notice commits pushed since. */
  headSha?: string
}

export interface ReviewTarget {
  repoPath: string
  title: string
  source: string
  target: string
  /** The changes not committed yet, instead of a branch. */
  uncommitted?: boolean
  /** Absent for a local branch or uncommitted changes. */
  pr?: ReviewPullRequest
}

export interface ReviewFinding {
  id: string
  /** Index of the part it came from. */
  part: number
  severity: ReviewSeverity
  path: string
  line: number
  /** `old` for a removed line, whose number counts in the old file. */
  side: 'new' | 'old'
  /** The line's text, to find it again when the pull request moved since. */
  code: string
  title: string
  problem: string
  /** When it goes wrong, concretely. May be empty. */
  scenario: string
  suggestion: string
}

/** What the "New review" form opens filled with. */
export type ReviewDraft =
  | { kind?: undefined }
  | { kind: 'pr'; number: number; remoteUrl: string; title: string }
  | { kind: 'branch'; source: string; target: string }
  | { kind: 'uncommitted' }

export type ReviewPartStatus = 'pending' | 'running' | 'done'
export interface ReviewPart {
  label: string
  files: number
  status: ReviewPartStatus
  /** What the AI said of this part, folded into the summary at the end. */
  summary?: string
}

/** A finding of the round before, and what became of it. */
export interface ReviewPrevious {
  title: string
  severity: ReviewSeverity
  path: string
  /** `unknown`: its file is not in the diff any more, or that part was not read. */
  status: 'fixed' | 'open' | 'unknown'
}

/** Why a file was not reviewed. `left`: it fell past the parts this review reads. */
export type ReviewSkipReason = 'noDiff' | 'generated' | 'secret' | 'left'
export interface ReviewSkippedFile {
  path: string
  reason: ReviewSkipReason
}

export type ReviewStatus = 'queued' | 'running' | 'done' | 'stopped'
export type ReviewStopReason = 'cancelled' | 'appClosed' | 'planLimit' | 'spendingLimit' | 'unreachable' | 'error'

/** The words a review is written with, kept with it: it reads the same after a language switch. */
export interface ReviewLabels {
  verdictFix: string
  verdictAdjust: string
  verdictReady: string
  blocking: string
  important: string
  minor: string
  fixed: string
  open: string
  unknown: string
  previousHeading: string
  positivesHeading: string
  skippedHeading: string
  generalFormat: string
  findingFormat: string
}

export interface AIReview {
  id: string
  createdAt: number
  finishedAt?: number
  target: ReviewTarget
  /** 1 for the first review of this target. */
  round: number
  template: ReviewTemplate
  templateLabel: string
  labels: ReviewLabels
  /** Which account answers, as the user named it. */
  accountLabel: string
  status: ReviewStatus
  stopReason?: ReviewStopReason
  /** The provider's own words, when it failed. Secrets masked. */
  error?: string
  files: number
  parts: ReviewPart[]
  skipped: ReviewSkippedFile[]
  /** The host listed only some of the pull request's files. */
  listTruncated?: boolean
  summary: string
  findings: ReviewFinding[]
  positives: string[]
  previous: ReviewPrevious[]
  /** Findings already sent to the pull request. */
  publishedIds?: string[]
  /** Set once the whole review was sent. */
  publishedAt?: number
  /** A publish was started and never confirmed whole: some of it may be on the pull request. */
  publishStartedAt?: number
  /** Opened after it ended: it stops counting on the bell. */
  seen?: boolean
  /** Repo-relative path of the copy in `.reviews/`. */
  savedFile?: string
  /** That copy was asked for and could not be written. */
  saveFailed?: boolean
}

/** What the renderer asks main to review. */
export interface ReviewRequest {
  target: ReviewTarget
  files: ReviewFileInput[]
  listTruncated?: boolean
  template: ReviewTemplate
  templateLabel: string
  labels: ReviewLabels
  accountLabel: string
  /** The language's English name, for the model. */
  languageName: string
  saveToRepo: boolean
}

export type ReviewEvent = { type: 'changed'; review: AIReview } | { type: 'deleted'; id: string }

/** Two reviews of the same thing: one pull request, or one local branch. */
export function isSameReviewTarget(a: ReviewTarget, b: ReviewTarget): boolean {
  if (a.repoPath !== b.repoPath) return false
  if (a.pr || b.pr) return a.pr?.number === b.pr?.number && a.pr?.remoteUrl === b.pr?.remoteUrl
  return !!a.uncommitted === !!b.uncommitted && a.source === b.source && a.target === b.target
}

export function isReviewActive(review: Pick<AIReview, 'status'>): boolean {
  return review.status === 'running' || review.status === 'queued'
}

export function countDoneParts(review: Pick<AIReview, 'parts'>): number {
  return review.parts.filter((p) => p.status === 'done').length
}

export function countBySeverity(findings: readonly Pick<ReviewFinding, 'severity'>[]): Record<ReviewSeverity, number> {
  const out: Record<ReviewSeverity, number> = { blocking: 0, important: 0, minor: 0 }
  for (const f of findings) out[f.severity]++
  return out
}

export type ReviewVerdict = 'fix' | 'adjust' | 'ready'

/** Read off the findings, never asked of the model: the same findings always give the same verdict. */
export function getReviewVerdict(findings: readonly Pick<ReviewFinding, 'severity'>[]): ReviewVerdict {
  const n = countBySeverity(findings)
  return n.blocking ? 'fix' : n.important ? 'adjust' : 'ready'
}

const SEVERITY_MARK: Record<ReviewSeverity, string> = { blocking: '🔴', important: '🟠', minor: '🟡' }
const PREVIOUS_MARK: Record<ReviewPrevious['status'], string> = { fixed: '✅', open: '❌', unknown: '⏸️' }

/** Findings as they are read: by severity, then file and line. */
export function sortFindings(findings: readonly ReviewFinding[]): ReviewFinding[] {
  const rank = (f: ReviewFinding): number => REVIEW_SEVERITIES.indexOf(f.severity)
  return [...findings].sort((a, b) => rank(a) - rank(b) || a.path.localeCompare(b.path) || a.line - b.line)
}

/**
 * Fills a format's `{tokens}`. A line whose tokens all came out empty is left
 * out, so an absent failure scenario does not leave its heading behind. The
 * values are inserted in one pass: a `{token}` inside the model's text stays text.
 */
export function fillReviewFormat(format: string, values: Record<string, string>): string {
  const lines = format.split('\n').flatMap((line) => {
    const known = [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => Object.hasOwn(values, k))
    if (known.length && known.every((k) => !values[k].trim())) return []
    return [line.replace(/\{(\w+)\}/g, (all, k: string) => (Object.hasOwn(values, k) ? values[k] : all))]
  })
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

const location = (f: Pick<ReviewFinding, 'path' | 'line'>): string => `${f.path}:${f.line}`

/** One finding, whole: a line comment (which needs no location: it sits on it), or a block of the general one. */
export function formatFinding(review: AIReview, f: ReviewFinding, options: { isOnLine?: boolean } = {}): string {
  const format = review.template.findingFormat.trim() || review.labels.findingFormat
  return fillReviewFormat(format, {
    mark: SEVERITY_MARK[f.severity],
    severity: review.labels[f.severity],
    title: f.title,
    location: options.isOnLine ? '' : location(f),
    problem: f.problem,
    scenario: f.scenario,
    suggestion: f.suggestion
  })
}

export function getVerdictLabel(review: AIReview, findings: readonly ReviewFinding[] = review.findings): string {
  const { verdictFix, verdictAdjust, verdictReady } = review.labels
  return { fix: verdictFix, adjust: verdictAdjust, ready: verdictReady }[getReviewVerdict(findings)]
}

/**
 * The general comment. `detail: 'list'` names each finding in one line (their
 * text goes on the lines themselves); `'full'` carries them whole.
 */
export function formatGeneralComment(
  review: AIReview,
  findings: readonly ReviewFinding[],
  options: {
    mention?: string
    detail: 'list' | 'full'
    /** Told whole in a `list` comment: the diff has no line for them. */
    loose?: readonly ReviewFinding[]
    /** What the verdict counts, when some of it is on the pull request already. */
    judged?: readonly ReviewFinding[]
  }
): string {
  const { labels } = review
  const sorted = sortFindings(findings)
  const loose = new Set((options.loose ?? []).map((f) => f.id))
  const list = (items: string[]): string => items.map((x) => `- ${x}`).join('\n')
  const block = (heading: string, body: string): string => (body ? `**${heading}**\n\n${body}` : '')
  const told =
    options.detail === 'full'
      ? sorted.map((f) => formatFinding(review, f)).join('\n\n---\n\n')
      : [
          list(sorted.filter((f) => !loose.has(f.id)).map((f) => `${SEVERITY_MARK[f.severity]} ${f.title} (\`${location(f)}\`)`)),
          ...sorted.filter((f) => loose.has(f.id)).map((f) => formatFinding(review, f))
        ]
          .filter(Boolean)
          .join('\n\n')
  const format = review.template.generalFormat.trim() || labels.generalFormat
  return fillReviewFormat(format, {
    author: options.mention ?? '',
    // Of what goes with it: a finding the user left out must not hold the merge.
    verdict: getVerdictLabel(review, options.judged ?? findings),
    summary: review.summary,
    findings: told,
    previous: block(labels.previousHeading, list(review.previous.map((p) => `${PREVIOUS_MARK[p.status]} ${p.title}: ${labels[p.status]}`))),
    positives: block(labels.positivesHeading, list(review.positives)),
    skipped: block(labels.skippedHeading, list(review.skipped.map((s) => `\`${s.path}\``)))
  })
}

/** The whole review as one Markdown document: what Copy, the saved file and "one comment" use. */
export function formatReviewDocument(review: AIReview): string {
  const { target } = review
  const name = target.pr ? `#${target.pr.number} ${target.title}` : target.title
  return `# ${name}: ${target.source} → ${target.target} (R${review.round})\n\n${formatGeneralComment(review, review.findings, { detail: 'full' })}\n`
}
