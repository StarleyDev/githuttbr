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
  /** The user's own rules, for every model. Only what they typed here is sent. */
  ownRules: string
  /** Off keeps the text and sends none of it. */
  useOwnRules: boolean
}

export const DEFAULT_REVIEW_SETTINGS: AIReviewSettings = {
  templates: [],
  defaultTemplateId: 'full',
  repoTemplates: {},
  language: 'app',
  repoLanguages: {},
  saveToRepo: true,
  ownRules: '',
  useOwnRules: true
}

export function getReviewSettings(saved: Partial<AIReviewSettings> | undefined): AIReviewSettings {
  return { ...DEFAULT_REVIEW_SETTINGS, ...(saved ?? {}) }
}

/** The user's own rules as a review takes them: none while they are off. */
export function getOwnRules(settings: AIReviewSettings): string {
  return settings.useOwnRules ? settings.ownRules.trim() : ''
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
  /** The last line, when it spans more than one. */
  endLine?: number
  /** `old` for a removed line, whose number counts in the old file. */
  side: 'new' | 'old'
  /** The line's text, to find it again when the pull request moved since. */
  code: string
  title: string
  problem: string
  /** When it goes wrong, concretely. May be empty. */
  scenario: string
  suggestion: string
  /** What only a person can answer, such as a contract with another system. */
  confirm?: string
  /** Where else the same problem is. */
  elsewhere?: string
  /** The `path:line` places in the texts that were looked up and exist. */
  references?: string[]
}

/** A file the AI read, and how it came out. */
export interface ReviewReadFile {
  path: string
  /** The lines the change touched, first and last. Absent when it only removed. */
  from?: number
  to?: number
  note: string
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
  document: ReviewDocumentLabels
}

/** The headings and fixed sentences of the whole document. */
export interface ReviewDocumentLabels {
  title: string
  /** With `{n}`. */
  round: string
  generalHeading: string
  overviewHeading: string
  scope: string
  /** With `{n}`. */
  files: string
  filesOne: string
  uncommitted: string
  /** The branch's name in the title, when what is reviewed is not committed. */
  localChanges: string
  /** With `{n}`. */
  commits: string
  /** With `{list}`. */
  commitsInBase: string
  verdict: string
  /** The verdicts for changes not committed yet. */
  localFix: string
  localAdjust: string
  localReady: string
  checks: string
  checksText: string
  blockingList: string
  importantList: string
  minorList: string
  /** With `{n}`: the number of a block. */
  item: string
  /** With `{list}`: the numbers of the blocks. */
  items: string
  readHeading: string
  result: string
  nothing: string
  /** With `{n}`. */
  line: string
  /** With `{from}` and `{to}`. */
  lines: string
  status: string
  finding: string
  file: string
  problem: string
  scenario: string
  suggestion: string
  confirm: string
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
  /** The commit uncommitted changes sit on. */
  headCommit?: string
  /** Absent on a review made before it was kept. */
  readFiles?: ReviewReadFile[]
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
  /** `getOwnRules` of the settings. */
  ownRules?: string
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
        // A code block or a table only opens at the start of a line.
        return at > 0 && /^\s*(?:`{3}|~{3}|\|)/.test(value) ? `\n\n${value.trimStart()}` : value
      })
    ]
  })
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

export const formatFindingPlace = (f: Pick<ReviewFinding, 'path' | 'line' | 'endLine'>): string => `${f.path}:${f.line}${f.endLine ? `-${f.endLine}` : ''}`

/** A place named in a finding's text: `src/a.ts:42` or `src/a.ts:42-51`, as inline code. Not one that is a link already. */
export const REFERENCE_RE = /(?<![[`])`([^`\s:]+):(\d+)(?:-(\d+))?`(?!`)/g

/** One finding, whole: a line comment (which needs no location: it sits on it), or a block of the general one. */
export function formatFinding(review: AIReview, f: ReviewFinding, options: { isOnLine?: boolean } = {}): string {
  const format = review.template.findingFormat.trim() || review.labels.findingFormat
  return fillReviewFormat(format, {
    mark: SEVERITY_MARK[f.severity],
    severity: review.labels[f.severity],
    title: f.title,
    location: options.isOnLine ? '' : formatFindingPlace(f),
    problem: f.problem,
    scenario: f.scenario,
    suggestion: f.suggestion,
    confirm: f.confirm ?? '',
    elsewhere: f.elsewhere ?? ''
  })
}

export function getVerdictLabel(review: AIReview, findings: readonly ReviewFinding[] = review.findings): string {
  const { verdictFix, verdictAdjust, verdictReady, document } = review.labels
  if (review.target.uncommitted)
    return { fix: document.localFix, adjust: document.localAdjust, ready: document.localReady }[getReviewVerdict(findings)]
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
          list(sorted.filter((f) => !loose.has(f.id)).map((f) => `${SEVERITY_MARK[f.severity]} ${f.title} (\`${formatFindingPlace(f)}\`)`)),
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
function getFileLink(text: string, path: string, from?: number, to?: number): string {
  // `encodeURIComponent` leaves parentheses, and one would end the Markdown link early.
  const url = path.split('/').map(encodeURIComponent).join('/').replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))
  return `[\`${text}\`](/${url}${from ? `#L${from}${to && to > from ? `-L${to}` : ''}` : ''})`
}

/** The place of a finding. A removed line's number counts in a file that is not there any more: no link. */
function getFindingLink(f: ReviewFinding, text: string): string {
  return f.side === 'old' ? `\`${text}\`` : getFileLink(text, f.path, f.line, f.endLine)
}

/** Links the places that were looked up, leaving code blocks as they are. */
function linkReferences(text: string, references: readonly string[] | undefined): string {
  if (!references?.length) return text
  return text
    .split(/(^\s*`{3}[\s\S]*?^\s*`{3}[^\n]*$)/m)
    .map((piece, i) =>
      i % 2
        ? piece
        : piece.replace(REFERENCE_RE, (all, path: string, from: string, to?: string) =>
            references.includes(all.slice(1, -1)) ? getFileLink(all.slice(1, -1), path, Number(from), to ? Number(to) : undefined) : all
          )
    )
    .join('')
}

const toOneLine = (text: string): string => text.replace(/\s*\n\s*/g, ' ').trim()
const toCell = (text: string): string => toOneLine(text).replace(/\|/g, '\\|')
const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (all, k: string) => (Object.hasOwn(values, k) ? String(values[k]) : all))

function toTable(header: string[], rows: string[][]): string {
  const line = (cells: string[]): string => `| ${cells.join(' | ')} |`
  return [line(header), line(header.map(() => '---')), ...rows.map(line)].join('\n')
}

/** The document's blocks: one per blocking or important finding, then all the minor ones under the last number. */
export interface ReviewBlocks {
  numbered: { number: number; finding: ReviewFinding }[]
  minor: ReviewFinding[]
  minorNumber: number
}

export function getReviewBlocks(review: Pick<AIReview, 'findings'>): ReviewBlocks {
  const sorted = sortFindings(review.findings)
  const numbered = sorted.filter((f) => f.severity !== 'minor').map((finding, i) => ({ number: i + 1, finding }))
  return { numbered, minor: sorted.filter((f) => f.severity === 'minor'), minorNumber: numbered.length + 1 }
}

export const getSeverityMark = (severity: ReviewSeverity): string => SEVERITY_MARK[severity]

/** "lines 536–547", as a block's heading says it. */
export function getLinesText(review: AIReview, f: ReviewFinding): string {
  const { line, lines } = review.labels.document
  return f.endLine ? fill(lines, { from: f.line, to: f.endLine }) : fill(line, { n: f.line })
}

/** How a text is written for where it is read: the app's screen has no use for the editor's links. */
export interface ReviewTextOptions {
  hasLinks: boolean
}

/** The text under a block's heading: problem, scenario, suggestion, and what is left to confirm. */
export function formatFindingBody(review: AIReview, finding: ReviewFinding, { hasLinks }: ReviewTextOptions): string {
  const link = (text = ''): string => (hasLinks ? linkReferences(text, finding.references) : text)
  const f = {
    ...finding,
    problem: link(finding.problem),
    scenario: link(finding.scenario),
    suggestion: link(finding.suggestion),
    confirm: link(finding.confirm),
    elsewhere: link(finding.elsewhere)
  }
  if (review.template.findingFormat.trim()) return formatFinding(review, f)
  const { problem, scenario, suggestion, confirm } = review.labels.document
  return fillReviewFormat(
    `**${problem}:** {problem}\n\n**${scenario}:** {scenario}\n\n**${suggestion}:** {suggestion}\n\n**${confirm}:** {confirm}\n\n{elsewhere}`,
    { problem: f.problem, scenario: f.scenario, suggestion: f.suggestion, confirm: f.confirm, elsewhere: f.elsewhere }
  )
}

/** A minor finding's text, for its place in the last list. */
export function formatMinorText(finding: ReviewFinding, { hasLinks }: ReviewTextOptions): string {
  const texts = [finding.problem, finding.suggestion, finding.confirm ?? '', finding.elsewhere ?? ''].filter((x) => x.trim())
  // With a code block or a table the lines stay.
  const isBlock = texts.some((x) => /^\s*(?:`{3}|~{3}|\|)/m.test(x))
  const text = isBlock ? texts.map((x) => closeCodeBlock(x).trim()).join('\n\n') : texts.map(toOneLine).join(' ')
  return hasLinks ? linkReferences(text, finding.references) : text
}

/** Scope, checks, verdict, and the findings by name with the number of their block. */
export function formatReviewOverview(review: AIReview): string {
  const { target, labels, commits } = review
  const doc = labels.document
  const { numbered, minor, minorNumber } = getReviewBlocks(review)
  const blocking = numbered.filter((b) => b.finding.severity === 'blocking')
  const important = numbered.filter((b) => b.finding.severity === 'important')
  const more = commits ? commits.inBaseCount - commits.inBase.length : 0
  const inBase = commits?.inBase.length
    ? ` (${fill(doc.commitsInBase, { list: `${commits.inBase.map(toOneLine).join('; ')}${more > 0 ? `; +${more}` : ''}` })})`
    : ''
  const scope = [
    fill(review.files === 1 ? doc.filesOne : doc.files, { n: review.files }),
    target.uncommitted && doc.uncommitted,
    commits && `${fill(doc.commits, { n: commits.own })}${inBase}`
  ].filter(Boolean)
  const mark = { fix: SEVERITY_MARK.blocking, adjust: SEVERITY_MARK.important, ready: '✅' }[getReviewVerdict(review.findings)]
  const others = [
    important.length &&
      `**${doc.importantList}:** ${SEVERITY_MARK.important} ${important
        .map((b) => `${fill(doc.item, { n: b.number })} (${toOneLine(b.finding.title)})`)
        .join(', ')}.`,
    minor.length && `**${doc.minorList}:** ${SEVERITY_MARK.minor} ${fill(doc.item, { n: minorNumber })}.`
  ].filter(Boolean)
  return [
    [
      `- **${doc.scope}:** ${scope.join(', ')}.${review.summary ? ` ${toOneLine(review.summary)}` : ''}`,
      `- **${doc.checks}:** ${doc.checksText}`,
      `- **${doc.verdict}:** ${mark} ${getVerdictLabel(review)}.`
    ].join('\n'),
    blocking.length &&
      `**${doc.blockingList}**\n${blocking.map((b) => `${b.number}. ${SEVERITY_MARK.blocking} ${toOneLine(b.finding.title)}`).join('\n')}`,
    others.join(' ')
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** Every file that was read and how it came out. Empty on a review made before that was kept. */
export function formatReadFiles(review: AIReview, { hasLinks }: ReviewTextOptions): string {
  const doc = review.labels.document
  const { numbered, minor, minorNumber } = getReviewBlocks(review)
  if (!review.readFiles?.length) return ''
  const rows = review.readFiles.map(({ path, from, to, note }) => {
    const numbers = [
      ...numbered.filter((b) => b.finding.path === path).map((b) => b.number),
      ...(minor.some((f) => f.path === path) ? [minorNumber] : [])
    ]
    const items = numbers.length === 1 ? fill(doc.item, { n: numbers[0] }) : numbers.length ? fill(doc.items, { list: numbers.join(', ') }) : ''
    const result = note && items ? `${note} (${items})` : note || (items ? `${items[0].toUpperCase()}${items.slice(1)}` : doc.nothing)
    return [hasLinks && from ? getFileLink(path, path, from, to).replace(/\|/g, '\\|') : `\`${toCell(path)}\``, toCell(result)]
  })
  return toTable([doc.file, doc.result], rows)
}

/**
 * The whole review as one Markdown document: what Copy and the saved file use,
 * and what the review's screen shows. The overview, then one block per finding
 * that makes sense on its own, and the minor ones together. With a pull request
 * its general comment comes first, ready to paste.
 */
export function formatReviewDocument(review: AIReview): string {
  const { target, labels } = review
  const doc = labels.document
  const { numbered, minor, minorNumber } = getReviewBlocks(review)
  const files = formatReadFiles(review, { hasLinks: true })
  const round = review.round > 1 ? ` (${fill(doc.round, { n: review.round })})` : ''
  const source = target.uncommitted ? `${target.source} (${doc.localChanges})` : target.source
  const base = target.uncommitted && review.headCommit ? `${target.target} \`${review.headCommit}\`` : target.target
  const sections = [
    `# ${doc.title}${round} — ${source} → ${base}`,
    target.pr && `## ${doc.generalHeading}\n\n${formatGeneralComment(review, review.findings, { detail: 'list' })}`,
    `## ${doc.overviewHeading}\n\n${formatReviewOverview(review)}`,
    files && `**${doc.readHeading}**\n\n${files}`,
    review.previous.length &&
      `**${labels.previousHeading}**\n\n${toTable(
        ['#', doc.finding, doc.status],
        review.previous.map((p, i) => [`${i + 1}`, `${SEVERITY_MARK[p.severity]} ${toCell(p.title)}`, `${PREVIOUS_MARK[p.status]} ${labels[p.status]}`])
      )}`,
    review.positives.length && `**${labels.positivesHeading}**\n${review.positives.map((p) => `- ✅ ${toOneLine(p)}`).join('\n')}`,
    review.skipped.length && `**${labels.skippedHeading}:** ${review.skipped.map((s) => `\`${s.path}\``).join(', ')}`,
    ...numbered.map(
      ({ number, finding: f }) =>
        `---\n\n## ${number}. ${SEVERITY_MARK[f.severity]} ${getFindingLink(f, f.path)} — ${getLinesText(review, f)}\n\n${formatFindingBody(review, f, { hasLinks: true })}`
    ),
    minor.length &&
      `---\n\n## ${minorNumber}. ${SEVERITY_MARK.minor} ${doc.minorList}\n\n${minor
        .map((f) => {
          const text = formatMinorText(f, { hasLinks: true })
          const head = `- ${getFindingLink(f, formatFindingPlace(f))} —`
          return text.includes('\n') ? `${head}\n\n${text.replace(/^(?=.)/gm, '  ')}` : `${head} ${text}`
        })
        .join('\n')}`
  ]
  return `${sections.filter(Boolean).join('\n\n')}\n`
}
