import {
  formatFinding,
  formatGeneralComment,
  getReviewFormatField,
  REVIEW_FORMAT_FIELD_RE,
  type AIReview,
  type ReviewFinding,
  type ReviewFormatField,
  type ReviewTemplate
} from '../../../shared/aiReview'
import type { Language } from '../../../shared/types'
import { translate, type TranslationKey } from '../i18n'
import { getReviewLabels } from './aiReviewLabels'

/** The two texts of a review model a person can write: their `{fields}`, and how they read. No React. */

export type ReviewFormatKind = 'general' | 'finding'

interface FormatField {
  field: ReviewFormatField
  nameKey: TranslationKey
  hintKey: TranslationKey
}

/** The fields each format takes, in the order the editor offers them. */
export const REVIEW_FORMAT_FIELDS: Record<ReviewFormatKind, readonly FormatField[]> = {
  general: [
    { field: 'author', nameKey: 'aiReviews.fieldAuthor', hintKey: 'aiReviews.tokenAuthor' },
    { field: 'overview', nameKey: 'aiReviews.fieldOverview', hintKey: 'aiReviews.tokenOverview' },
    { field: 'verdict', nameKey: 'aiReviews.fieldVerdict', hintKey: 'aiReviews.tokenVerdict' },
    { field: 'summary', nameKey: 'aiReviews.fieldSummary', hintKey: 'aiReviews.tokenSummary' },
    { field: 'findings', nameKey: 'aiReviews.fieldFindings', hintKey: 'aiReviews.tokenFindings' },
    { field: 'files', nameKey: 'aiReviews.fieldFiles', hintKey: 'aiReviews.tokenFiles' },
    { field: 'previous', nameKey: 'aiReviews.fieldPrevious', hintKey: 'aiReviews.tokenPrevious' },
    { field: 'positives', nameKey: 'aiReviews.fieldPositives', hintKey: 'aiReviews.tokenPositives' },
    { field: 'skipped', nameKey: 'aiReviews.fieldSkipped', hintKey: 'aiReviews.tokenSkipped' },
    { field: 'blocks', nameKey: 'aiReviews.fieldBlocks', hintKey: 'aiReviews.tokenBlocks' }
  ],
  finding: [
    { field: 'number', nameKey: 'aiReviews.fieldNumber', hintKey: 'aiReviews.tokenNumber' },
    { field: 'mark', nameKey: 'aiReviews.fieldMark', hintKey: 'aiReviews.tokenMark' },
    { field: 'severity', nameKey: 'aiReviews.fieldSeverity', hintKey: 'aiReviews.tokenSeverity' },
    { field: 'title', nameKey: 'aiReviews.fieldTitle', hintKey: 'aiReviews.tokenTitle' },
    { field: 'path', nameKey: 'aiReviews.fieldPath', hintKey: 'aiReviews.tokenPath' },
    { field: 'lines', nameKey: 'aiReviews.fieldLines', hintKey: 'aiReviews.tokenLines' },
    { field: 'location', nameKey: 'aiReviews.fieldLocation', hintKey: 'aiReviews.tokenLocation' },
    { field: 'problem', nameKey: 'aiReviews.fieldProblem', hintKey: 'aiReviews.tokenProblem' },
    { field: 'scenario', nameKey: 'aiReviews.fieldScenario', hintKey: 'aiReviews.tokenScenario' },
    { field: 'suggestion', nameKey: 'aiReviews.fieldSuggestion', hintKey: 'aiReviews.tokenSuggestion' },
    { field: 'confirm', nameKey: 'aiReviews.fieldConfirm', hintKey: 'aiReviews.tokenConfirm' },
    { field: 'elsewhere', nameKey: 'aiReviews.fieldElsewhere', hintKey: 'aiReviews.tokenElsewhere' }
  ]
}

/** The names between braces in a format, and the field of this kind each stands for. */
function readFields(kind: ReviewFormatKind, format: string): { name: string; field: ReviewFormatField | null }[] {
  return [...format.matchAll(REVIEW_FORMAT_FIELD_RE)].map(([, name]) => {
    const field = getReviewFormatField(name)
    return { name, field: REVIEW_FORMAT_FIELDS[kind].some((f) => f.field === field) ? field : null }
  })
}

export function getUsedFormatFields(kind: ReviewFormatKind, format: string): Set<ReviewFormatField> {
  return new Set(readFields(kind, format).flatMap((f) => f.field ?? []))
}

/** Names that stand for nothing here: the app would send them as they were typed. */
export function getUnknownFormatFields(kind: ReviewFormatKind, format: string): string[] {
  return [...new Set(readFields(kind, format).flatMap((f) => (f.field ? [] : f.name)))]
}

/** The app's own format: its words in the review's language, its fields named in the app's. */
export function getDefaultReviewFormat(kind: ReviewFormatKind, reviewLanguage: Language, t: (key: TranslationKey) => string): string {
  const names = new Map(REVIEW_FORMAT_FIELDS[kind].map((f) => [f.field, t(f.nameKey)]))
  return translate(reviewLanguage, kind === 'general' ? 'aiReviews.generalFormat' : 'aiReviews.findingFormat').replace(
    REVIEW_FORMAT_FIELD_RE,
    (whole, name: string) => {
      const field = getReviewFormatField(name)
      return field && names.has(field) ? `{${names.get(field)}}` : whole
    }
  )
}

/** A made-up review with something in every field, so each one shows in the preview. */
function createSampleReview(template: ReviewTemplate, language: Language): AIReview {
  const say = (key: TranslationKey): string => translate(language, key)
  const createFinding = (over: Partial<ReviewFinding> & Pick<ReviewFinding, 'id' | 'severity' | 'title' | 'problem'>): ReviewFinding => ({
    part: 0,
    path: 'src/search.ts',
    line: 12,
    side: 'new',
    code: '',
    scenario: '',
    suggestion: '',
    ...over
  })
  return {
    id: 'sample',
    createdAt: 0,
    round: 2,
    template,
    templateLabel: '',
    labels: getReviewLabels(language),
    accountLabel: '',
    status: 'done',
    target: { repoPath: '', title: '', source: 'feature/search', target: 'main', pr: { number: 57, remoteUrl: '', author: 'ana', url: '' } },
    files: 2,
    parts: [],
    skipped: [{ path: 'package-lock.json', reason: 'generated' }],
    summary: say('aiReviews.sampleSummary'),
    readFiles: [
      { path: 'src/search.ts', from: 12, to: 40, note: say('aiReviews.sampleFileNote') },
      { path: 'src/list.ts', from: 3, to: 9, note: '' }
    ],
    findings: [
      createFinding({
        id: '1',
        severity: 'blocking',
        endLine: 18,
        title: say('aiReviews.sampleTitle'),
        problem: say('aiReviews.sampleProblem'),
        scenario: say('aiReviews.sampleScenario'),
        suggestion: say('aiReviews.sampleSuggestion'),
        confirm: say('aiReviews.sampleConfirm'),
        elsewhere: say('aiReviews.sampleElsewhere')
      }),
      createFinding({ id: '2', severity: 'minor', line: 31, title: say('aiReviews.sampleMinorTitle'), problem: say('aiReviews.sampleMinorProblem') })
    ],
    positives: [say('aiReviews.samplePositive')],
    previous: [{ title: say('aiReviews.samplePrevious'), severity: 'important', path: 'src/list.ts', status: 'fixed' }]
  }
}

/** How a format reads once the app fills it. The general one as a whole review, where every field has something to say. */
export function formatReviewSample(kind: ReviewFormatKind, template: ReviewTemplate, language: Language): string {
  const review = createSampleReview(template, language)
  return kind === 'general'
    ? formatGeneralComment(review, review.findings, { mention: '@ana', detail: 'full' })
    : formatFinding(review, review.findings[0])
}
