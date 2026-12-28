import {
  isBuiltinReviewId,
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
      scopeText: say('aiReviews.docScopeText'),
      commits: say('aiReviews.docCommits'),
      commitsInBase: say('aiReviews.docCommitsInBase'),
      verdict: say('aiReviews.docVerdict'),
      checks: say('aiReviews.docChecks'),
      checksText: say('aiReviews.docChecksText'),
      seeBlocks: say('aiReviews.docSeeBlocks'),
      seeLast: say('aiReviews.docSeeLast'),
      status: say('aiReviews.docStatus'),
      finding: say('aiReviews.docFinding'),
      severity: say('aiReviews.docSeverity'),
      file: say('aiReviews.docFile'),
      problem: say('aiReviews.docProblem'),
      scenario: say('aiReviews.docScenario'),
      suggestion: say('aiReviews.docSuggestion'),
      summaryHeading: say('aiReviews.docSummary')
    }
  }
}
