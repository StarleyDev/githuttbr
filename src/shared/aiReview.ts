import type { Language } from './types'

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

/** The language a project's Claude files ask for, and the file that said it. */
export interface ProjectLanguage {
  language: Language
  file: string
  /** The file is the user's own (`~/.claude`), not the project's. */
  isUser: boolean
}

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
  /** For a project that asks for none. */
  language: ReviewLanguage
  /** Languages picked by hand for a repository, by path: they win over what the project asks. */
  repoLanguages: Record<string, Language>
  /** Also write each finished review to the repository's `.reviews/`. */
  saveToRepo: boolean
}

export const DEFAULT_REVIEW_SETTINGS: AIReviewSettings = {
  templates: [],
  defaultTemplateId: 'full',
  repoTemplates: {},
  language: 'app',
  repoLanguages: {},
  saveToRepo: true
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
  /** Absent on a review made before the document had sections. */
  document?: ReviewDocumentLabels
}

/** The headings and fixed sentences of the whole document. */
export interface ReviewDocumentLabels {
  title: string
  /** With `{n}`. */
  round: string
  generalHeading: string
  overviewHeading: string
  scope: string
  /** With `{files}` and `{parts}`. */
  scopeText: string
  /** With `{n}`. */
  commits: string
  /** With `{list}`. */
  commitsInBase: string
  verdict: string
  checks: string
  checksText: string
  /** With `{list}`: the numbers of the blocks. */
  seeBlocks: string
  /** With `{n}`: the number of the last block. */
  seeLast: string
  status: string
  finding: string
  severity: string
  file: string
  problem: string
  scenario: string
  suggestion: string
  summaryHeading: string
}

/** A local branch's commits, told apart from those the base already has under another hash (a cherry-pick). */
export interface ReviewCommits {
  own: number
  /** Their subjects, the first ones. */
  inBase: string[]
  inBaseCount: number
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
  /** Only for a local branch. */
  commits?: ReviewCommits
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

/** A model's text, with a code block it left open closed: an open one swallows all that comes after it. */
function closeCodeBlock(text: string): string {
  let open = ''
  for (const line of text.split(/\r?\n/)) {
    const [, fence, rest] = /^\s*(`{3,}|~{3,})(.*)$/.exec(line) ?? []
    if (!fence) continue
    if (!open) {
      // Backticks with another backtick after them are inline code, not a block.
      if (fence[0] === '~' || !rest.includes('`')) open = fence
    } else if (fence[0] === open[0] && fence.length >= open.length && !rest.trim()) open = ''
  }
  return open ? `${text.trimEnd()}\n${open}` : text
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
    return [
      line.replace(/\{(\w+)\}/g, (all, k: string, at: number) => {
        if (!Object.hasOwn(values, k)) return all
        const value = closeCodeBlock(values[k])
        // A code block only opens at the start of a line.
        return at > 0 && /^\s*(?:`{3}|~{3})/.test(value) ? `\n\n${value.trimStart()}` : value
      })
    ]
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

/** A link the editor opens at the line: `/` is the root of the open folder. */
function getLocationLink(f: ReviewFinding): string {
  // A removed line's number counts in a file that is not there any more.
  if (f.side === 'old') return `\`${location(f)}\``
  // `encodeURIComponent` leaves parentheses, and one would end the Markdown link early.
  const path = f.path.split('/').map(encodeURIComponent).join('/').replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))
  return `[\`${location(f)}\`](/${path}#L${f.line})`
}

const toOneLine = (text: string): string => text.replace(/\s*\n\s*/g, ' ').trim()
const toCell = (text: string): string => toOneLine(text).replace(/\|/g, '\\|')
const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (all, k: string) => (Object.hasOwn(values, k) ? String(values[k]) : all))

function toTable(header: string[], rows: string[][]): string {
  const line = (cells: string[]): string => `| ${cells.join(' | ')} |`
  return [line(header), line(header.map(() => '---')), ...rows.map(line)].join('\n')
}

/**
 * The whole review as one Markdown document: what Copy and the saved file use.
 * The general comment comes first, ready to paste; then the overview, one block
 * per finding that makes sense on its own, the minor ones together, and a table.
 */
export function formatReviewDocument(review: AIReview): string {
  const { target, labels } = review
  const name = target.pr ? `#${target.pr.number} ${target.title}` : target.title
  const doc = labels.document
  if (!doc)
    return `# ${name}: ${target.source} → ${target.target} (R${review.round})\n\n${formatGeneralComment(review, review.findings, { detail: 'full' })}\n`

  const sorted = sortFindings(review.findings)
  const blocks = sorted.filter((f) => f.severity !== 'minor')
  const minor = sorted.filter((f) => f.severity === 'minor')
  const lastNumber = blocks.length + 1
  const getNumber = (f: ReviewFinding): number => (f.severity === 'minor' ? lastNumber : blocks.indexOf(f) + 1)
  const blocking = blocks.filter((f) => f.severity === 'blocking')
  const important = blocks.filter((f) => f.severity === 'important')
  const { commits } = review
  const more = commits ? commits.inBaseCount - commits.inBase.length : 0

  const overview = [
    `- **${doc.scope}:** ${target.pr || target.uncommitted ? `${toOneLine(name)} · ` : ''}${fill(doc.scopeText, { files: review.files, parts: review.parts.length })}${
      commits
        ? ` · ${fill(doc.commits, { n: commits.own })}${
            commits.inBase.length ? ` (${fill(doc.commitsInBase, { list: `${commits.inBase.map(toOneLine).join('; ')}${more > 0 ? `; +${more}` : ''}` })})` : ''
          }`
        : ''
    }`,
    `- **${doc.verdict}:** ${getVerdictLabel(review)}`,
    `- **${doc.checks}:** ${doc.checksText}`,
    blocking.length && `- ${SEVERITY_MARK.blocking} **${labels.blocking}:**\n${blocking.map((f) => `  ${getNumber(f)}. ${toOneLine(f.title)}`).join('\n')}`,
    important.length &&
      `- ${SEVERITY_MARK.important} **${labels.important}:** ${fill(doc.seeBlocks, { list: important.map((f) => `#${getNumber(f)}`).join(', ') })}`,
    minor.length && `- ${SEVERITY_MARK.minor} **${labels.minor}:** ${fill(doc.seeLast, { n: lastNumber })}`,
    review.positives.length && `- ✅ **${labels.positivesHeading}:**\n${review.positives.map((p) => `  - ${toOneLine(p)}`).join('\n')}`,
    review.skipped.length && `- **${labels.skippedHeading}:** ${review.skipped.map((s) => `\`${s.path}\``).join(', ')}`
  ].filter(Boolean)

  const hasOwnFormat = !!review.template.findingFormat.trim()
  const sections = [
    `# ${doc.title} — ${target.source} → ${target.target}${review.round > 1 ? ` — ${fill(doc.round, { n: review.round })}` : ''}`,
    // Without a pull request there is nowhere to paste it: its summary opens the overview.
    target.pr && `## ${doc.generalHeading}\n\n${formatGeneralComment(review, sorted, { detail: 'list' })}`,
    [
      `## ${doc.overviewHeading}`,
      !target.pr && review.summary,
      overview.join('\n'),
      review.previous.length &&
        `**${labels.previousHeading}**\n\n${toTable(
          ['#', doc.finding, doc.status],
          review.previous.map((p, i) => [`${i + 1}`, `${SEVERITY_MARK[p.severity]} ${toCell(p.title)}`, `${PREVIOUS_MARK[p.status]} ${labels[p.status]}`])
        )}`
    ]
      .filter(Boolean)
      .join('\n\n'),
    ...blocks.map((f) => {
      const body = hasOwnFormat
        ? formatFinding(review, f)
        : fillReviewFormat(`**${doc.problem}:** {problem}\n\n**${doc.scenario}:** {scenario}\n\n**${doc.suggestion}:** {suggestion}`, {
            problem: f.problem,
            scenario: f.scenario,
            suggestion: f.suggestion
          })
      return `---\n\n## ${getNumber(f)}. ${SEVERITY_MARK[f.severity]} ${toOneLine(f.title)} — ${getLocationLink(f)}\n\n${body}`
    }),
    minor.length &&
      `---\n\n## ${lastNumber}. ${SEVERITY_MARK.minor} ${labels.minor}\n\n${minor
        .map((f) => {
          const texts = [f.problem, f.suggestion].filter((x) => x.trim())
          const head = `- ${getLocationLink(f)} — **${toOneLine(f.title)}**:`
          if (!texts.some((x) => /^\s*(?:`{3}|~{3})/m.test(x))) return `${head} ${texts.map(toOneLine).join(' ')}`
          // With a code block the lines stay, under the item.
          return [head, ...texts.map((x) => closeCodeBlock(x).trim().replace(/^(?=.)/gm, '  '))].join('\n\n')
        })
        .join('\n')}`,
    sorted.length &&
      `---\n\n## ${doc.summaryHeading}\n\n${toTable(
        ['#', doc.severity, doc.file, doc.finding],
        sorted.map((f) => [`${getNumber(f)}`, `${SEVERITY_MARK[f.severity]} ${labels[f.severity]}`, getLocationLink(f).replace(/\|/g, '\\|'), toCell(f.title)])
      )}`
  ]
  return `${sections.filter(Boolean).join('\n\n')}\n`
}
