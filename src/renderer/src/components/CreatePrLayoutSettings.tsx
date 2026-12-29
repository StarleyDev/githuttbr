import { useContext, useEffect } from 'react'
import { GitPullRequest, MessageSquareText } from 'lucide-react'
import { useT, type TranslationKey } from '../i18n'
import { useSettingsStore } from '../stores/settings'
import { ThemeHoverContext } from './AppearancePreview'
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
  const showInPreview = useContext(ThemeHoverContext)
  // A button removed while focused sends no blur: the preview would keep the window on the next page.
  useEffect(() => () => showInPreview(null), [showInPreview])
  return (
    <SettingsCard icon={<GitPullRequest size={14} />} title={t('createPrLayout.title')} description={t('createPrLayout.hint')}>
      <div
        className="layout-segmented two"
        role="group"
        aria-label={t('createPrLayout.title')}
        // Off the cards, the one just picked stays in the preview until the focus goes elsewhere.
        onMouseLeave={(e) => showInPreview(e.currentTarget.contains(document.activeElement) ? { createPrLayout: layout } : null)}
        onBlur={() => showInPreview(null)}
      >
        {LAYOUTS.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`layout-seg-btn ${layout === l.id ? 'active' : ''}`}
            aria-pressed={layout === l.id}
            onMouseEnter={() => showInPreview({ createPrLayout: l.id })}
            onFocus={() => showInPreview({ createPrLayout: l.id })}
            onClick={() => update((s) => ({ ...s, createPrLayout: l.id }))}
          >
            <span className={`cpr-layout-drawing ${l.id}`} aria-hidden="true">
              <i className="title" />
              <i className="description" />
              <i className="people" />
              <i className="comment">
                <MessageSquareText size={12} />
              </i>
            </span>
            <strong>{t(l.labelKey)}</strong>
            <span>{t(l.hintKey)}</span>
          </button>
        ))}
      </div>
    </SettingsCard>
  )
}
