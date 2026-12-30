import { useEffect, useId, useRef, useState } from 'react'
import { Copy, FileUp, RotateCcw, Trash2, X } from 'lucide-react'
import {
  getReviewSettings,
  isBuiltinReviewId,
  listReviewTemplates,
  MAX_RULES_CHARS,
  REVIEW_FOCUSES,
  REVIEW_STEPS,
  type AIReviewSettings as ReviewSettings,
  type ReviewFocus,
  type ReviewLanguage,
  type ReviewStep,
  type ReviewTemplate
} from '../../../shared/aiReview'
import { tabRepos, type AIConfig, type Language } from '../../../shared/types'
import { interp, loadLocale, useT, useUiLanguage, type TranslationKey } from '../i18n'
import { MarkdownHtml } from './MarkdownHtml'
import { SettingsCard } from './SettingsCard'
import { TemplateFieldsEditor, type TemplateField } from './TemplateFieldsEditor'
import {
  formatReviewSample,
  getDefaultReviewFormat,
  getUnknownFormatFields,
  getUsedFormatFields,
  REVIEW_FORMAT_FIELDS,
  type ReviewFormatKind
} from '../lib/aiReviewFormat'
import { BUILTIN_REVIEW_KEYS, getReviewLanguage, getReviewTemplateName } from '../lib/aiReviewLabels'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'

const STEP_KEYS: Record<ReviewStep, TranslationKey> = {
  allParts: 'aiReviews.stepAllParts',
  usage: 'aiReviews.stepUsage',
  dataOrigin: 'aiReviews.stepDataOrigin',
  repoRules: 'aiReviews.stepRepoRules',
  previous: 'aiReviews.stepPrevious',
  positives: 'aiReviews.stepPositives'
}

const FOCUS_KEYS: Record<ReviewFocus, TranslationKey> = {
  bugs: 'aiReviews.focusBugs',
  security: 'aiReviews.focusSecurity',
  performance: 'aiReviews.focusPerformance',
  tests: 'aiReviews.focusTests',
  naming: 'aiReviews.focusNaming',
  minor: 'aiReviews.focusMinor'
}

const LANGUAGES: { id: ReviewLanguage; key: TranslationKey }[] = [
  { id: 'app', key: 'aiReviews.languageApp' },
  { id: 'pt-BR', key: 'aiReviews.languagePtBr' },
  { id: 'en', key: 'aiReviews.languageEn' }
]

function toggleItem<T>(list: readonly T[], item: T, order: readonly T[]): T[] {
  const next = list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
  return order.filter((x) => next.includes(x))
}

const FORMATS: Record<ReviewFormatKind, { part: 'generalFormat' | 'findingFormat'; name: TranslationKey; hint: TranslationKey; preview: TranslationKey }> = {
  general: {
    part: 'generalFormat',
    name: 'aiReviews.formatGeneral',
    hint: 'aiReviews.formatGeneralHint',
    preview: 'aiReviews.formatGeneralPreview'
  },
  finding: {
    part: 'findingFormat',
    name: 'aiReviews.settingsFindingFormat',
    hint: 'aiReviews.settingsFindingFormatHint',
    preview: 'aiReviews.formatFindingPreview'
  }
}
const FORMAT_KINDS: readonly ReviewFormatKind[] = ['general', 'finding']

/** How a model writes what it publishes: one of its two texts at a time, with the result beside it. */
function ReviewFormatCard({
  template,
  language,
  onChange
}: {
  template: ReviewTemplate
  /** The review's, which the app's own format is written in. */
  language: Language
  onChange: (patch: Partial<ReviewTemplate>) => void
}): React.JSX.Element {
  const t = useT()
  const [kind, setKind] = useState<ReviewFormatKind>('general')
  const format = FORMATS[kind]
  const saved = template[format.part]
  const fallback = getDefaultReviewFormat(kind, language, t)
  const getFields = (text: string): TemplateField[] => {
    const used = getUsedFormatFields(kind, text)
    return REVIEW_FORMAT_FIELDS[kind].map((f) => ({ name: t(f.nameKey), hint: t(f.hintKey), isUsed: used.has(f.field) }))
  }
  const getWarning = (text: string): string | null => {
    const unknown = getUnknownFormatFields(kind, text)
    if (!unknown.length) return null
    const names = unknown.map((n) => `{${n}}`).join(', ')
    return interp(t(unknown.length === 1 ? 'aiReviews.formatUnknown' : 'aiReviews.formatUnknownMany'), { names })
  }

  return (
    <SettingsCard title={t('aiReviews.settingsFormat')} description={t('aiReviews.settingsFormatHint')} setting="aiReviews.settingsFormat">
      <div className="layout-segmented two" role="group" aria-label={t('aiReviews.settingsFormat')}>
        {FORMAT_KINDS.map((k) => (
          <button key={k} type="button" className={`layout-seg-btn ${k === kind ? 'active' : ''}`} aria-pressed={k === kind} onClick={() => setKind(k)}>
            <strong>{t(FORMATS[k].name)}</strong>
            <span>{t(FORMATS[k].hint)}</span>
          </button>
        ))}
      </div>
      <div className="settings-field wide item-comment-columns air-format-columns">
        <TemplateFieldsEditor
          key={`${template.id} ${kind}`}
          label={t('aiReviews.formatText')}
          hint={t('aiReviews.formatTextHint')}
          value={saved || fallback}
          rows={14}
          getFields={getFields}
          getWarning={getWarning}
          resetLabel={t('aiReviews.formatReset')}
          onChange={(text) => onChange({ [format.part]: !text.trim() || text === fallback ? '' : text })}
          onReset={saved ? () => onChange({ [format.part]: '' }) : undefined}
        />
        <div className="item-comment-sample">
          <span className="settings-field-label">{t('aiReviews.formatPreview')}</span>
          <span className="settings-hint">{t(format.preview)}</span>
          <MarkdownHtml className="md-preview item-comment-preview air-format-preview" markdown={formatReviewSample(kind, template, language)} />
        </div>
      </div>
    </SettingsCard>
  )
}

/** Settings → AI → Review: how the AI reviews and how it answers. Every change is saved as it is made. */
export function AIReviewSettings({ ai, onChange }: { ai: AIConfig; onChange: (next: AIConfig) => void }): React.JSX.Element {
  const t = useT()
  const appLanguage = useUiLanguage()
  const radios = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const toast = useUIStore((s) => s.toast)
  const openDialog = useUIStore((s) => s.openDialog)
  const tabs = useSettingsStore((s) => s.settings.tabs)
  const settings = getReviewSettings(ai.review)
  const templates = listReviewTemplates(settings)
  const [openId, setOpenId] = useState(settings.defaultTemplateId)
  const template = templates.find((x) => x.id === openId) ?? templates[0]
  const isBuiltin = isBuiltinReviewId(template.id)
  const isChanged = isBuiltin && settings.templates.some((x) => x.id === template.id)
  const isDefault = (templates.find((x) => x.id === settings.defaultTemplateId) ?? templates[0]).id === template.id
  const language = getReviewLanguage(settings, appLanguage)
  // The formats below are shown in the review's language, whose dictionary may not be loaded.
  const [, setLoadedLanguage] = useState(language)
  useEffect(() => void loadLocale(language).then(() => setLoadedLanguage(language)), [language])

  const saveSettings = (patch: Partial<ReviewSettings>): void => onChange({ ...ai, review: { ...settings, ...patch } })
  const saveTemplate = (patch: Partial<ReviewTemplate>): void => {
    const next = { ...template, ...patch }
    const isSaved = settings.templates.some((x) => x.id === next.id)
    saveSettings({ templates: isSaved ? settings.templates.map((x) => (x.id === next.id ? next : x)) : [...settings.templates, next] })
  }
  const addTemplate = (added: ReviewTemplate): void => {
    saveSettings({ templates: [...settings.templates, added] })
    setOpenId(added.id)
  }
  const duplicateTemplate = (): void =>
    addTemplate({
      ...template,
      id: `own-${crypto.randomUUID()}`,
      name: interp(t('aiReviews.copyName'), { name: getReviewTemplateName(template, t) })
    })
  const importTemplate = async (file: File): Promise<void> => {
    const rules = (await file.text()).trim()
    if (!rules) return toast('info', t('aiReviews.importEmpty'))
    // Cut in half, a list of rules would still look whole.
    if (rules.length > MAX_RULES_CHARS)
      return toast('error', interp(t('aiReviews.importTooLong'), { max: MAX_RULES_CHARS.toLocaleString(appLanguage) }))
    const base = templates[0]
    addTemplate({ ...base, id: `own-${crypto.randomUUID()}`, name: file.name.replace(/\.(md|markdown|txt)$/i, ''), rules })
    toast('success', t('aiReviews.imported'))
  }
  const removeTemplate = (): void => {
    saveSettings({
      templates: settings.templates.filter((x) => x.id !== template.id),
      repoTemplates: Object.fromEntries(Object.entries(settings.repoTemplates).filter(([, id]) => id !== template.id)),
      ...(settings.defaultTemplateId === template.id ? { defaultTemplateId: 'full' } : {})
    })
    setOpenId('full')
  }
  const askToRestore = (): void =>
    openDialog({
      kind: 'confirm',
      title: t('aiReviews.restoreTitle'),
      message: t('aiReviews.restoreMessage'),
      danger: true,
      confirmLabel: t('aiReviews.restore'),
      onConfirm: () => saveSettings({ templates: settings.templates.filter((x) => x.id !== template.id) })
    })
  const askToRemove = (): void =>
    openDialog({
      kind: 'confirm',
      title: t('aiReviews.removeTitle'),
      message: interp(t('aiReviews.removeMessage'), { name: getReviewTemplateName(template, t) }),
      danger: true,
      confirmLabel: t('aiReviews.remove'),
      onConfirm: removeTemplate
    })

  const repoName = (path: string): string => path.split(/[\\/]/).pop() || path
  const itsRepos = Object.keys(settings.repoTemplates).filter((path) => settings.repoTemplates[path] === template.id)
  const otherRepos = [...new Set(tabs.flatMap(tabRepos).map((r) => r.path))].filter((path) => settings.repoTemplates[path] !== template.id)

  return (
    <div className="ai-behaviour">
      <SettingsCard title={t('aiReviews.settingsModel')} description={t('aiReviews.settingsModelHint')}>
        <div className="air-models" role="radiogroup" aria-label={t('aiReviews.settingsModel')} data-setting="aiReviews.settingsModel">
          {templates.map((x) => (
            <label key={x.id} className={`air-model ${x.id === template.id ? 'active' : ''}`}>
              <input type="radio" name={radios} checked={x.id === template.id} onChange={() => setOpenId(x.id)} />
              <strong>
                {getReviewTemplateName(x, t)}
                {x.id === settings.defaultTemplateId && ` ${t('aiReviews.defaultMark')}`}
              </strong>
              <span>{t(isBuiltinReviewId(x.id) ? BUILTIN_REVIEW_KEYS[x.id].hint : 'aiReviews.templateOwnHint')}</span>
            </label>
          ))}
        </div>
        <div className="air-actions is-plain">
          <button type="button" className="btn ghost" onClick={duplicateTemplate}>
            <Copy size={14} /> {t('aiReviews.duplicate')}
          </button>
          <button type="button" className="btn ghost" onClick={() => fileInput.current?.click()}>
            <FileUp size={14} /> {t('aiReviews.import')}
          </button>
          <input
            ref={fileInput}
            type="file"
            hidden
            accept=".md,.markdown,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0]
              // Picking the same file twice must ask again.
              e.target.value = ''
              if (file) void importTemplate(file)
            }}
          />
          {isBuiltin ? (
            <button type="button" className="btn ghost" disabled={!isChanged} onClick={askToRestore}>
              <RotateCcw size={14} /> {t('aiReviews.restore')}
            </button>
          ) : (
            <button type="button" className="btn ghost danger" onClick={askToRemove}>
              <Trash2 size={14} /> {t('aiReviews.remove')}
            </button>
          )}
        </div>
        {!isBuiltin && (
          <label className="settings-field">
            <span className="settings-field-label">{t('aiReviews.templateName')}</span>
            <input value={template.name} placeholder={t('aiReviews.templateUnnamed')} onChange={(e) => saveTemplate({ name: e.target.value })} />
          </label>
        )}
      </SettingsCard>

      <SettingsCard className="air-settings-asks">
        <div className="air-settings-columns">
          <fieldset className="ai-card air-checks" data-setting="aiReviews.settingsSteps">
            <legend>{t('aiReviews.settingsSteps')}</legend>
            {REVIEW_STEPS.map((step) => (
              <label key={step}>
                <input type="checkbox" checked={template.steps.includes(step)} onChange={() => saveTemplate({ steps: toggleItem(template.steps, step, REVIEW_STEPS) })} />
                {t(STEP_KEYS[step])}
              </label>
            ))}
          </fieldset>
          <fieldset className="ai-card air-checks" data-setting="aiReviews.settingsFocus">
            <legend>{t('aiReviews.settingsFocus')}</legend>
            {REVIEW_FOCUSES.map((focus) => (
              <label key={focus}>
                <input
                  type="checkbox"
                  checked={template.focus.includes(focus)}
                  // With nothing to look for there is no review.
                  disabled={template.focus.length === 1 && template.focus[0] === focus}
                  onChange={() => saveTemplate({ focus: toggleItem(template.focus, focus, REVIEW_FOCUSES) })}
                />
                {t(FOCUS_KEYS[focus])}
              </label>
            ))}
          </fieldset>
        </div>
        <label className="settings-field" data-setting="aiReviews.settingsRules">
          <span className="settings-field-label">{t('aiReviews.settingsRules')}</span>
          <span className="settings-hint">{t('aiReviews.settingsRulesHint')}</span>
          <textarea
            rows={6}
            maxLength={MAX_RULES_CHARS}
            value={template.rules}
            placeholder={t('aiReviews.settingsRulesPlaceholder')}
            onChange={(e) => saveTemplate({ rules: e.target.value })}
          />
        </label>
      </SettingsCard>

      <ReviewFormatCard template={template} language={language} onChange={saveTemplate} />

      <SettingsCard title={t('aiReviews.settingsUse')}>
        <label className="air-choice" data-setting="aiReviews.useEverywhere">
          <input type="checkbox" checked={isDefault} disabled={isDefault} onChange={() => saveSettings({ defaultTemplateId: template.id })} />
          <span>
            <strong>{t('aiReviews.useEverywhere')}</strong>
            <span>{t('aiReviews.useEverywhereHint')}</span>
          </span>
        </label>
        <div className="settings-field" data-setting="aiReviews.useInRepos">
          <span className="settings-field-label">{t('aiReviews.useInRepos')}</span>
          {itsRepos.length > 0 && (
            <ul className="air-repos">
              {itsRepos.map((path) => (
                <li key={path} title={path}>
                  {repoName(path)}
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={interp(t('aiReviews.stopUsingIn'), { repo: repoName(path) })}
                    onClick={() => saveSettings({ repoTemplates: Object.fromEntries(Object.entries(settings.repoTemplates).filter(([p]) => p !== path)) })}
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <select
            aria-label={t('aiReviews.useInRepos')}
            value=""
            disabled={!otherRepos.length}
            onChange={(e) => e.target.value && saveSettings({ repoTemplates: { ...settings.repoTemplates, [e.target.value]: template.id } })}
          >
            <option value="">{t(otherRepos.length ? 'aiReviews.pickRepo' : 'aiReviews.noOpenRepos')}</option>
            {otherRepos.map((path) => (
              <option key={path} value={path}>
                {repoName(path)}
              </option>
            ))}
          </select>
        </div>
      </SettingsCard>

      <SettingsCard title={t('aiReviews.ownRules')}>
        <label className="air-choice" data-setting="aiReviews.useOwnRules">
          <input type="checkbox" checked={settings.useOwnRules} onChange={(e) => saveSettings({ useOwnRules: e.target.checked })} />
          <span>
            <strong>{t('aiReviews.useOwnRules')}</strong>
            <span>{t('aiReviews.useOwnRulesHint')}</span>
          </span>
        </label>
        <label className="settings-field" data-setting="aiReviews.ownRules">
          <span className="settings-hint">{t('aiReviews.ownRulesHint')}</span>
          <textarea
            aria-label={t('aiReviews.ownRules')}
            rows={8}
            maxLength={MAX_RULES_CHARS}
            value={settings.ownRules}
            disabled={!settings.useOwnRules}
            placeholder={t('aiReviews.ownRulesPlaceholder')}
            onChange={(e) => saveSettings({ ownRules: e.target.value })}
          />
        </label>
      </SettingsCard>

      <SettingsCard title={t('aiReviews.settingsAll')}>
        <label className="settings-field" data-setting="aiReviews.settingsLanguage">
          <span className="settings-field-label">{t('aiReviews.settingsLanguage')}</span>
          <select value={settings.language} onChange={(e) => saveSettings({ language: e.target.value as ReviewLanguage })}>
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {t(l.key)}
              </option>
            ))}
          </select>
        </label>
        <label className="air-choice" data-setting="aiReviews.settingsSave">
          <input type="checkbox" checked={settings.saveToRepo} onChange={(e) => saveSettings({ saveToRepo: e.target.checked })} />
          <span>
            <strong>{t('aiReviews.settingsSave')}</strong>
            <span>{t('aiReviews.settingsSaveHint')}</span>
          </span>
        </label>
      </SettingsCard>
    </div>
  )
}
