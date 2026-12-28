import {
  isBuiltinReviewId,
  type AIReviewSettings,
  type BuiltinReviewId,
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
    findingFormat: say('aiReviews.findingFormat')
  }
}
