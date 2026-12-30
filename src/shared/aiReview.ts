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
  positivesHeading: string
  /** Joins the last two of a list. */
  and: string
  /** The files with nothing to point out, counted when there are many. */
  otherFiles: string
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

export type ReviewFormatField =
  | 'author' | 'overview' | 'verdict' | 'summary' | 'findings' | 'files' | 'previous' | 'positives' | 'skipped' | 'blocks'
  | 'number' | 'mark' | 'severity' | 'title' | 'path' | 'lines' | 'location' | 'problem' | 'scenario' | 'suggestion' | 'confirm' | 'elsewhere'

/**
 * What a format may call each field, besides its English name. The names of
 * every language count at once: a format written in one still works after
 * switching to the other.
 */
const FIELD_OF_NAME = new Map<string, ReviewFormatField>([
  ['autor', 'author'],
  ['visao', 'overview'],
  ['veredito', 'verdict'],
  ['resumo', 'summary'],
  ['apontamentos', 'findings'],
  ['arquivos', 'files'],
  ['anterior', 'previous'],
  ['positivos', 'positives'],
  ['ignorados', 'skipped'],
  ['blocos', 'blocks'],
  ['numero', 'number'],
  ['marca', 'mark'],
  ['severidade', 'severity'],
  ['titulo', 'title'],
  ['arquivo', 'path'],
  ['linhas', 'lines'],
  ['local', 'location'],
  ['problema', 'problem'],
  ['cenario', 'scenario'],
  ['sugestao', 'suggestion'],
  ['confirmar', 'confirm'],
  ['repete', 'elsewhere']
])
for (const field of [...FIELD_OF_NAME.values()]) FIELD_OF_NAME.set(field, field)

/** A name between braces. */
export const REVIEW_FORMAT_FIELD_RE = /\{([\p{L}\p{M}\w]+)\}/gu

/** The field `{name}` stands for, whatever its case or accents; null when it is only text in braces. */
export function getReviewFormatField(name: string): ReviewFormatField | null {
  return FIELD_OF_NAME.get(name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()) ?? null
}

/**
 * Fills a format's `{tokens}`. A line whose tokens all came out empty is left
 * out, so an absent failure scenario does not leave its heading behind. The
 * values are inserted in one pass: a `{token}` inside the model's text stays text.
 */
export function fillReviewFormat(format: string, values: Record<string, string>): string {
  const getValue = (name: string): string | undefined => {
    const key = Object.hasOwn(values, name) ? name : getReviewFormatField(name)
    return key !== null && Object.hasOwn(values, key) ? values[key] : undefined
  }
  const lines = format.split('\n').flatMap((line) => {
    const known = [...line.matchAll(REVIEW_FORMAT_FIELD_RE)].map((m) => getValue(m[1])).filter((v) => v !== undefined)
    if (known.length && known.every((v) => !v.trim())) return []
    return [
      line.replace(REVIEW_FORMAT_FIELD_RE, (all, name: string, at: number) => {
        const filled = getValue(name)
        if (filled === undefined) return all
        const value = closeCodeBlock(filled)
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

/** One finding, whole: a line comment (whose `location` stays out: it sits on it), or a block of the general one. */
export function formatFinding(review: AIReview, f: ReviewFinding, options: { isOnLine?: boolean } = {}): string {
  const format = review.template.findingFormat.trim() || review.labels.findingFormat
  return fillReviewFormat(format, {
    number: getFindingNumber(review, f),
    mark: SEVERITY_MARK[f.severity],
    severity: review.labels[f.severity],
    title: f.title,
    path: f.path,
    lines: getLinesText(review, f),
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

/** A file by its name alone, or by its whole path when the review speaks of another with the same name. */
function getFileNamer(review: AIReview): (path: string) => string {
  const baseOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
  const paths = new Set([
    ...(review.readFiles ?? []).map((f) => f.path),
    ...review.findings.flatMap((f) => [f.path, ...(f.references ?? []).map((r) => r.slice(0, r.lastIndexOf(':')))])
  ])
  const counts = new Map<string, number>()
  for (const path of paths) counts.set(baseOf(path), (counts.get(baseOf(path)) ?? 0) + 1)
  return (path) => ((counts.get(baseOf(path)) ?? 0) > 1 ? path : baseOf(path))
}

/** Links the places that were looked up, leaving code blocks as they are. */
function linkReferences(text: string, references: readonly string[] | undefined, getName: (path: string) => string): string {
  if (!references?.length) return text
  return text
    .split(/(^\s*`{3}[\s\S]*?^\s*`{3}[^\n]*$)/m)
    .map((piece, i) =>
      i % 2
        ? piece
        : piece.replace(REFERENCE_RE, (all, path: string, from: string, to?: string) =>
            references.includes(all.slice(1, -1))
              ? getFileLink(`${getName(path)}:${from}${to ? `-${to}` : ''}`, path, Number(from), to ? Number(to) : undefined)
              : all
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

/** The number of a finding's block; the minor ones share the last, as 10.1, 10.2. It never changes, whatever is left out of a comment. */
export function getFindingNumber(review: Pick<AIReview, 'findings'>, f: Pick<ReviewFinding, 'id'>): string {
  const { numbered, minor, minorNumber } = getReviewBlocks(review)
  const own = numbered.find((b) => b.finding.id === f.id)?.number
  return own ? `${own}` : `${minorNumber}.${minor.findIndex((m) => m.id === f.id) + 1}`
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
  const link = (text = ''): string => (hasLinks ? linkReferences(text, finding.references, getFileNamer(review)) : text)
  const f = {
    ...finding,
    problem: link(finding.problem),
    scenario: link(finding.scenario),
    suggestion: link(finding.suggestion),
    confirm: link(finding.confirm),
    elsewhere: link(finding.elsewhere)
  }
  const own = review.template.findingFormat.trim()
  // Its heading is for a comment: here the block already has one.
  if (own) return formatFinding({ ...review, template: { ...review.template, findingFormat: own.replace(/^#+ .*$/gm, '') || own } }, f)
  const { problem, scenario, suggestion, confirm } = review.labels.document
  return fillReviewFormat(
    `**${problem}:** {problem}\n\n**${scenario}:** {scenario}\n\n**${suggestion}:** {suggestion}\n\n**${confirm}:** {confirm}\n\n{elsewhere}`,
    { problem: f.problem, scenario: f.scenario, suggestion: f.suggestion, confirm: f.confirm, elsewhere: f.elsewhere }
  )
}

/** A minor finding in one line of the last list. Its code and tables stay on the screen. */
function formatMinorText(review: AIReview, f: ReviewFinding, { hasLinks }: ReviewTextOptions): string {
  const text = [f.problem, f.suggestion, f.confirm ?? '', f.elsewhere ?? '']
    .map((x) =>
      toOneLine(
        closeCodeBlock(x)
          .replace(/^\s*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\s*\1[^\n]*$/gm, '')
          .replace(/^\s*\|.*$/gm, '')
      )
        // What introduced the block.
        .replace(/:$/, '.')
    )
    .filter(Boolean)
    .join(' ')
  return hasLinks ? linkReferences(text, f.references, getFileNamer(review)) : text
}

/** "3 files, 2 commits": what the review covers. */
export function getScopeText(review: AIReview): string {
  const { target, commits } = review
  const doc = review.labels.document
  const more = commits ? commits.inBaseCount - commits.inBase.length : 0
  const inBase = commits?.inBase.length
    ? ` (${fill(doc.commitsInBase, { list: `${commits.inBase.map(toOneLine).join('; ')}${more > 0 ? `; +${more}` : ''}` })})`
    : ''
  const scope = [
    fill(review.files === 1 ? doc.filesOne : doc.files, { n: review.files }),
    target.uncommitted && doc.uncommitted,
    commits && `${fill(doc.commits, { n: commits.own })}${inBase}`
  ].filter(Boolean)
  return scope.join(', ')
}

/** "1, 2 and 3". */
const joinList = (items: readonly (string | number)[], and: string): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`

/** The summary's opening sentence, which says what the change does: the findings tell the rest. */
function getFirstSentence(text: string): string {
  const [first] = new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(toOneLine(text))
  return first?.segment.trim() ?? ''
}

export const getVerdictMark = (review: Pick<AIReview, 'findings'>): string =>
  ({ fix: SEVERITY_MARK.blocking, adjust: SEVERITY_MARK.important, ready: '✅' })[getReviewVerdict(review.findings)]

/** The part of a review's findings a text speaks of: all of them unless said otherwise. */
interface ReviewShare {
  /** The ones it tells. */
  told?: readonly ReviewFinding[]
  /** What the verdict counts, when some of it is on the pull request already. */
  judged?: readonly ReviewFinding[]
  /** Already said above it, by the title of the comment. */
  hasSummaryAbove?: boolean
  hasVerdictAbove?: boolean
}

/** The review's blocks under their own numbers, only with the findings given. */
function pickBlocks(review: AIReview, findings: readonly ReviewFinding[] = review.findings): ReviewBlocks {
  const ids = new Set(findings.map((f) => f.id))
  const { numbered, minor, minorNumber } = getReviewBlocks(review)
  return { numbered: numbered.filter((b) => ids.has(b.finding.id)), minor: minor.filter((f) => ids.has(f.id)), minorNumber }
}

/** Scope, checks, verdict, and the findings by name with the number of their block. */
export function formatReviewOverview(
  review: AIReview,
  { told, judged = review.findings, hasSummaryAbove, hasVerdictAbove }: ReviewShare = {}
): string {
  const doc = review.labels.document
  const verdict = getVerdictLabel(review, judged)
  const { numbered, minor, minorNumber } = pickBlocks(review, told)
  const blocking = numbered.filter((b) => b.finding.severity === 'blocking')
  // Markdown counts a list by itself: with a number missing, it would show others than the blocks have.
  const isCounted = blocking.every((b, i) => b.number === i + 1)
  const important = numbered.filter((b) => b.finding.severity === 'important')
  const others = [
    important.length &&
      `**${doc.importantList}:** ${SEVERITY_MARK.important} ${joinList(
        important.map((b) => `${fill(doc.item, { n: b.number })} (${toOneLine(b.finding.title)})`),
        doc.and
      )}.`,
    minor.length && `**${doc.minorList}:** ${SEVERITY_MARK.minor} ${fill(doc.item, { n: minorNumber })}.`
  ].filter(Boolean)
  return [
    [
      `- **${doc.scope}:** ${getScopeText(review)}.${review.summary && !hasSummaryAbove ? ` ${getFirstSentence(review.summary)}` : ''}`,
      `- **${doc.checks}:** ${doc.checksText}`,
      !hasVerdictAbove && `- **${doc.verdict}:** ${getVerdictMark({ findings: [...judged] })} ${verdict[0].toLowerCase()}${verdict.slice(1)}.`
    ]
      .filter(Boolean)
      .join('\n'),
    blocking.length &&
      `**${doc.blockingList}**\n${blocking.map((b) => `${isCounted ? `${b.number}.` : `- **${b.number}.**`} ${SEVERITY_MARK.blocking} ${toOneLine(b.finding.title)}`).join('\n')}`,
    others.join(' ')
  ]
    .filter(Boolean)
    .join('\n\n')
}

/** More files with nothing to point out than this are counted, not listed: the table is there to be read. */
const CLEAN_FILES_LISTED = 10
/** Each part of a review brings its own; past this they bury the findings. The screen has them all. */
const POSITIVES_LISTED = 6

/** The files that were read and how they came out: all of them on the screen. Empty on a review made before that was kept. */
export function formatReadFiles(
  review: AIReview,
  { hasLinks, isShort = hasLinks, judged = review.findings }: ReviewTextOptions & Pick<ReviewShare, 'judged'> & { isShort?: boolean }
): string {
  const doc = review.labels.document
  const { numbered, minor, minorNumber } = pickBlocks(review, judged)
  const kept = new Set(judged.map((f) => f.id))
  // The note of a file may tell a finding the user left out.
  const withLeftOut = new Set(review.findings.filter((f) => !kept.has(f.id)).map((f) => f.path))
  if (!review.readFiles?.length) return ''
  const getName = getFileNamer(review)
  const files = review.readFiles
    .map((file) => ({
      ...file,
      note: withLeftOut.has(file.path) ? '' : file.note,
      numbers: [
        ...numbered.filter((b) => b.finding.path === file.path).map((b) => b.number),
        ...(minor.some((f) => f.path === file.path) ? [minorNumber] : [])
      ]
    }))
    .filter((file) => file.numbers.length || !withLeftOut.has(file.path))
  const clean = files.filter((f) => !f.numbers.length).length
  const isCounted = isShort && clean > CLEAN_FILES_LISTED
  const rows = files
    .filter((f) => !isCounted || f.numbers.length)
    .map(({ path, from, to, note, numbers }) => {
      const items = numbers.length === 1 ? fill(doc.item, { n: numbers[0] }) : numbers.length ? fill(doc.items, { list: joinList(numbers, doc.and) }) : ''
      const said = note.trim().replace(/\.$/, '')
      const result = said && items ? `${said} (${items})` : said || (items ? `${items[0].toUpperCase()}${items.slice(1)}` : doc.nothing)
      return [hasLinks && from ? getFileLink(getName(path), path, from, to).replace(/\|/g, '\\|') : `\`${toCell(path)}\``, toCell(result)]
    })
  const table = rows.length ? toTable([doc.file, doc.result], rows) : ''
  return [table, isCounted && fill(doc.otherFiles, { n: clean })].filter(Boolean).join('\n\n')
}

/** One finding as its block of the document, under its number: what makes sense pasted alone on the line. */
export function formatFindingBlock(review: AIReview, f: ReviewFinding): string {
  return `## ${getFindingNumber(review, f)}. ${SEVERITY_MARK[f.severity]} ${getFindingLink(f, f.path)} — ${getLinesText(review, f)}\n\n${formatFindingBody(review, f, { hasLinks: true })}`
}

/** What the document and the general comment say alike, each part with its heading and empty when there is nothing. */
function formatReviewParts(
  review: AIReview,
  { hasLinks, ...share }: ReviewTextOptions & ReviewShare
): Record<'overview' | 'files' | 'previous' | 'positives' | 'skipped' | 'minor', string> {
  const { labels } = review
  const doc = labels.document
  const { told, judged } = share
  const { minor, minorNumber } = pickBlocks(review, told)
  const getName = getFileNamer(review)
  const files = formatReadFiles(review, { hasLinks, isShort: true, judged })
  const toPlace = (f: ReviewFinding): string =>
    hasLinks ? getFindingLink(f, formatFindingPlace({ ...f, path: getName(f.path) })) : `\`${formatFindingPlace(f)}\``
  return {
    overview: formatReviewOverview(review, share),
    files: files && `**${doc.readHeading}**\n\n${files}`,
    previous: review.previous.length
      ? `**${labels.previousHeading}**\n\n${toTable(
          ['#', doc.finding, doc.status],
          review.previous.map((p, i) => [`${i + 1}`, `${SEVERITY_MARK[p.severity]} ${toCell(p.title)}`, `${PREVIOUS_MARK[p.status]} ${labels[p.status]}`])
        )}`
      : '',
    positives: review.positives.length
      ? `**${doc.positivesHeading}**\n${review.positives.slice(0, POSITIVES_LISTED).map((p) => `- ✅ ${toOneLine(p)}`).join('\n')}`
      : '',
    skipped: review.skipped.length ? `**${labels.skippedHeading}:** ${review.skipped.map((s) => `\`${s.path}\``).join(', ')}` : '',
    minor: minor.length
      ? `## ${minorNumber}. ${SEVERITY_MARK.minor} ${doc.minorList}\n\n${minor
          .map((f) => `- **${getFindingNumber(review, f)}** ${toPlace(f)} — ${formatMinorText(review, f, { hasLinks })}`)
          .join('\n')}`
      : ''
  }
}

/**
 * The general comment, in the document's own form unless the user wrote another.
 * `detail: 'list'` names the findings (their text goes on the lines themselves);
 * `'full'` carries them whole. The minor ones are always told here, together: a
 * comment each would bury the others. No links: the document's open files in an editor,
 * and lead nowhere on a host.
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
  const judged = options.judged ?? findings
  const main = sortFindings(findings).filter((f) => f.severity !== 'minor')
  const loose = new Set((options.loose ?? []).map((f) => f.id))
  const isFull = options.detail === 'full'
  const own = review.template.generalFormat.trim() || review.labels.generalFormat
  const fields = new Set([...own.matchAll(REVIEW_FORMAT_FIELD_RE)].map((m) => getReviewFormatField(m[1])))
  const parts = formatReviewParts(review, {
    hasLinks: false,
    told: findings,
    judged,
    hasSummaryAbove: fields.has('summary'),
    hasVerdictAbove: fields.has('verdict')
  })
  const whole = main.filter((f) => isFull || loose.has(f.id)).map((f) => formatFinding(review, f))
  // Of the user's own format: the findings alone, wherever it puts them.
  const told = [
    main
      .filter((f) => !isFull && !loose.has(f.id))
      .map((f) => `- ${SEVERITY_MARK[f.severity]} ${f.title} (\`${formatFindingPlace(f)}\`)`)
      .join('\n'),
    ...(isFull ? [[...whole, parts.minor].filter(Boolean).join('\n\n---\n\n')] : [...whole, parts.minor])
  ]
    .filter(Boolean)
    .join('\n\n')
  const blocks = [...whole, parts.minor]
    .filter(Boolean)
    .map((b) => `---\n\n${b}`)
    .join('\n\n')
  const verdict = getVerdictLabel(review, judged)
  const text = fillReviewFormat(nameHeadingFields(own), {
    author: options.mention ?? '',
    // Of what goes with it: a finding the user left out must not hold the merge.
    verdict,
    headingVerdict: `${getVerdictMark({ findings: [...judged] })} ${verdict}`,
    summary: review.summary,
    headingSummary: getFirstSentence(review.summary).replace(/\.$/, '') || toOneLine(review.target.title),
    findings: told,
    overview: parts.overview,
    files: parts.files,
    previous: parts.previous,
    positives: parts.positives,
    skipped: parts.skipped,
    blocks
  })
  // No line comment tells these: a format with no place for them must not lose them.
  return isFull || fields.has('blocks') || fields.has('findings') ? text : [text, blocks].filter(Boolean).join('\n\n')
}

/** A heading is one short line: there, the summary is its first sentence and the verdict has its mark. */
function nameHeadingFields(format: string): string {
  return format.replace(/^#{1,6} .*$/gm, (line) =>
    line.replace(REVIEW_FORMAT_FIELD_RE, (all, name: string) => {
      const field = getReviewFormatField(name)
      return field === 'summary' ? '{headingSummary}' : field === 'verdict' ? '{headingVerdict}' : all
    })
  )
}

/**
 * The whole review as one Markdown document, for Copy and the saved file. One
 * overview, which is what goes in a pull request's general comment, then a block
 * per finding that makes sense on its own, and the minor ones in one list.
 */
export function formatReviewDocument(review: AIReview): string {
  const { target, labels } = review
  const doc = labels.document
  const parts = formatReviewParts(review, { hasLinks: true })
  const round = review.round > 1 ? ` (${fill(doc.round, { n: review.round })})` : ''
  const source = target.uncommitted ? `${target.source} (${doc.localChanges})` : target.source
  const base = target.uncommitted && review.headCommit ? `${target.target} \`${review.headCommit}\`` : target.target
  const sections = [
    `# ${doc.title}${round} — ${source} → ${base}`,
    `## ${target.pr ? doc.generalHeading : doc.overviewHeading}\n\n${parts.overview}`,
    parts.files,
    parts.previous,
    parts.positives,
    parts.skipped,
    ...getReviewBlocks(review).numbered.map((b) => `---\n\n${formatFindingBlock(review, b.finding)}`),
    parts.minor && `---\n\n${parts.minor}`
  ]
  return `${sections.filter(Boolean).join('\n\n')}\n`
}
