import {
  isBuiltinReviewId,
  type AIReview,
  type AIReviewSettings,
  type BuiltinReviewId,
  type ProjectLanguage,
  type ReviewLabels,
  type ReviewTemplate
} from '../../../shared/aiReview'
import type { Language } from '../../../shared/types'
import { translate, type TranslationKey } from '../i18n'

/** The words a review is written with, in the review's language rather than the app's. */

export const BUILTIN_REVIEW_KEYS: Record<BuiltinReviewId, { name: TranslationKey; hint: TranslationKey }> = {
  full: { name: 'aiReviews.templateFull', hint: 'aiReviews.templateFullHint' },
  quick: { name: 'aiReviews.templateQuick', hint: 'aiReviews.templateQuickHint' },
  security: { name: 'aiReviews.templateSecurity', hint: 'aiReviews.templateSecurityHint' }
}

export function getReviewTemplateName(template: ReviewTemplate, t: (key: TranslationKey) => string): string {
  if (template.name.trim()) return template.name.trim()
  return isBuiltinReviewId(template.id) ? t(BUILTIN_REVIEW_KEYS[template.id].name) : t('aiReviews.templateUnnamed')
}

export function getReviewLanguage(settings: Pick<AIReviewSettings, 'language'>, appLanguage: Language): Language {
  return settings.language === 'app' ? appLanguage : settings.language
}

/** The language a repository is reviewed in: the one picked for it, the one its files ask for, then the settings'. */
export function getReviewLanguageFor(
  settings: Pick<AIReviewSettings, 'language' | 'repoLanguages'>,
  repoPath: string,
  project: ProjectLanguage | null,
  appLanguage: Language
): Language {
  return settings.repoLanguages[repoPath] ?? project?.language ?? getReviewLanguage(settings, appLanguage)
}

export const REVIEW_LANGUAGE_KEYS: Record<Language, TranslationKey> = {
  'pt-BR': 'aiReviews.languagePtBr',
  en: 'aiReviews.languageEn'
}

/** The language as the model is told it. */
export const REVIEW_LANGUAGE_NAMES: Record<Language, string> = { en: 'English', 'pt-BR': 'Brazilian Portuguese' }

/** The language a review was written in, read off its own words: English is the only dictionary always loaded. */
export function getWrittenLanguage(review: Pick<AIReview, 'labels'>): Language {
  return review.labels.blocking === translate('en', 'aiReviews.severityBlocking') ? 'en' : 'pt-BR'
}

/** False on a review an older version of the app made: its words miss some of what the document says now. */
export function hasCurrentLabels(review: Pick<AIReview, 'labels'>): boolean {
  return !!(review.labels.document as { otherFiles?: string } | undefined)?.otherFiles && review.labels.generalFormat.includes('{overview}')
}

export function getReviewLabels(lang: Language): ReviewLabels {
  const say = (key: TranslationKey): string => translate(lang, key)
  return {
    verdictFix: say('aiReviews.verdictFix'),
    verdictAdjust: say('aiReviews.verdictAdjust'),
    verdictReady: say('aiReviews.verdictReady'),
    blocking: say('aiReviews.severityBlocking'),
    important: say('aiReviews.severityImportant'),
    minor: say('aiReviews.severityMinor'),
    fixed: say('aiReviews.previousFixed'),
    open: say('aiReviews.previousOpen'),
    unknown: say('aiReviews.previousUnknown'),
    previousHeading: say('aiReviews.previousHeading'),
    positivesHeading: say('aiReviews.positivesHeading'),
    skippedHeading: say('aiReviews.skippedHeading'),
    generalFormat: say('aiReviews.generalFormat'),
    findingFormat: say('aiReviews.findingFormat'),
    document: {
      title: say('aiReviews.docTitle'),
      round: say('aiReviews.docRound'),
      generalHeading: say('aiReviews.docGeneral'),
      overviewHeading: say('aiReviews.docOverview'),
      scope: say('aiReviews.docScope'),
      commits: say('aiReviews.docCommits'),
      commitsInBase: say('aiReviews.docCommitsInBase'),
      verdict: say('aiReviews.docVerdict'),
      checks: say('aiReviews.docChecks'),
      checksText: say('aiReviews.docChecksText'),
      status: say('aiReviews.docStatus'),
      finding: say('aiReviews.docFinding'),
      file: say('aiReviews.docFile'),
      problem: say('aiReviews.docProblem'),
      scenario: say('aiReviews.docScenario'),
      suggestion: say('aiReviews.docSuggestion'),
      files: say('aiReviews.docFiles'),
      filesOne: say('aiReviews.docFilesOne'),
      uncommitted: say('aiReviews.docUncommitted'),
      localChanges: say('aiReviews.docLocalChanges'),
      localFix: say('aiReviews.docLocalFix'),
      localAdjust: say('aiReviews.docLocalAdjust'),
      localReady: say('aiReviews.docLocalReady'),
      blockingList: say('aiReviews.docBlockingList'),
      importantList: say('aiReviews.docImportantList'),
      minorList: say('aiReviews.docMinorList'),
      item: say('aiReviews.docItem'),
      items: say('aiReviews.docItems'),
      readHeading: say('aiReviews.docReadHeading'),
      positivesHeading: say('aiReviews.docPositives'),
      and: say('aiReviews.docAnd'),
      otherFiles: say('aiReviews.docOtherFiles'),
      result: say('aiReviews.docResult'),
      nothing: say('aiReviews.docNothing'),
      line: say('aiReviews.docLine'),
      lines: say('aiReviews.docLines'),
      confirm: say('aiReviews.docConfirm')
    }
  }
}
