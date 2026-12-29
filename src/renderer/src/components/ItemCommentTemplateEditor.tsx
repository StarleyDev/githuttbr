import { useId, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useT } from '../i18n'
import {
  getDefaultItemCommentTemplate,
  getItemCommentTemplate,
  getRepoItemCommentTemplate,
  ITEM_COMMENT_FIELDS
} from '../lib/itemComment'
import { useSettingsStore } from '../stores/settings'

/**
 * The template of the comment left on linked items: every repository's, or one
 * repository's own. Saved as it is typed. Shared by Settings and Create PR.
 */
export function ItemCommentTemplateEditor({ repoPath }: { repoPath: string | null }): React.JSX.Element {
  const t = useT()
  const id = useId()
  const settings = useSettingsStore((s) => s.settings)
  const setItemCommentTemplate = useSettingsStore((s) => s.setItemCommentTemplate)
  const ref = useRef<HTMLTextAreaElement>(null)
  // An untouched box reports its cursor at the start: a field picked then goes to the end.
  const wasFocused = useRef(false)
  // Kept while typing: an emptied box stays empty to write in, and shows the fallback once left.
  const [typed, setTyped] = useState<string | null>(null)
  const saved = repoPath === null ? settings.prItemCommentTemplate || null : getRepoItemCommentTemplate(settings, repoPath)
  const fallback = repoPath === null ? getDefaultItemCommentTemplate(t) : getItemCommentTemplate(settings, null, t)
  const value = typed ?? saved ?? fallback

  const saveTemplate = (text: string): void => {
    setTyped(text)
    setItemCommentTemplate(repoPath, text === fallback ? null : text)
  }
  const addField = (name: string): void => {
    const el = ref.current
    const [start, end] = el && wasFocused.current ? [el.selectionStart, el.selectionEnd] : [value.length, value.length]
    const token = `{${name}}`
    saveTemplate(value.slice(0, start) + token + value.slice(end))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  return (
    <div className="item-comment-template">
      <label className="settings-field-label" htmlFor={id}>
        {t('itemComment.template')}
      </label>
      <span className="settings-hint">{t('itemComment.templateHint')}</span>
      <div className="item-comment-fields">
        {ITEM_COMMENT_FIELDS.map((f) => (
          <button key={f.field} type="button" className="btn ghost tiny" title={t(f.hintKey)} onClick={() => addField(t(f.nameKey))}>
            <code>{`{${t(f.nameKey)}}`}</code>
          </button>
        ))}
      </div>
      <textarea
        id={id}
        ref={ref}
        rows={8}
        value={value}
        onChange={(e) => saveTemplate(e.target.value)}
        onFocus={() => (wasFocused.current = true)}
        onBlur={() => setTyped(null)}
      />
      {saved !== null && (
        <button
          type="button"
          className="btn-text"
          onClick={() => {
            setTyped(null)
            setItemCommentTemplate(repoPath, null)
          }}
        >
          <RotateCcw size={12} aria-hidden="true" /> {t(repoPath === null ? 'itemComment.useOriginal' : 'itemComment.useGeneral')}
        </button>
      )}
    </div>
  )
}
