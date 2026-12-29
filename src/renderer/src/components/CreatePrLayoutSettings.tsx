import { GitPullRequest } from 'lucide-react'
import { useT, type TranslationKey } from '../i18n'
import { useSettingsStore } from '../stores/settings'
import { SettingsCard } from './SettingsCard'

const LAYOUTS: { id: 'compact' | 'columns'; labelKey: TranslationKey; hintKey: TranslationKey }[] = [
  { id: 'compact', labelKey: 'createPrLayout.compact', hintKey: 'createPrLayout.compactHint' },
  { id: 'columns', labelKey: 'createPrLayout.columns', hintKey: 'createPrLayout.columnsHint' }
]

/** Settings → Appearance → Theme: how the Create pull request window lays out its fields, each choice drawn small. */
export function CreatePrLayoutSettings(): React.JSX.Element {
  const t = useT()
  const layout = useSettingsStore((s) => s.settings.createPrLayout) ?? 'compact'
  const update = useSettingsStore((s) => s.update)
  return (
    <SettingsCard icon={<GitPullRequest size={14} />} title={t('createPrLayout.title')} description={t('createPrLayout.hint')}>
      <div className="layout-segmented two" role="group" aria-label={t('createPrLayout.title')}>
        {LAYOUTS.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`layout-seg-btn ${layout === l.id ? 'active' : ''}`}
            aria-pressed={layout === l.id}
            onClick={() => update((s) => ({ ...s, createPrLayout: l.id }))}
          >
            <span className={`cpr-layout-drawing ${l.id}`} aria-hidden="true">
              <i className="title" />
              <i className="description" />
              <i className="people" />
              <i className="comment" />
            </span>
            <strong>{t(l.labelKey)}</strong>
            <span>{t(l.hintKey)}</span>
          </button>
        ))}
      </div>
    </SettingsCard>
  )
}
