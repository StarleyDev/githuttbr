import { useState } from 'react'
import { FileCog, RotateCcw } from 'lucide-react'
import { interp, useT } from '../i18n'
import { getRepoItemCommentTemplate, hasItemCommentField, type LinkedItem } from '../lib/itemComment'
import { useSettingsStore } from '../stores/settings'
import { ItemCommentTemplateEditor } from './ItemCommentTemplateEditor'
import { MarkdownEditor, type MarkdownEditorProps } from './MarkdownEditor'

/** Create pull request: the comment to leave on each linked work item or issue once the pull request exists. */
export function ItemCommentField({
  repoPath,
  isAzure,
  items,
  skipped,
  onSkippedChange,
  isOn,
  onToggle,
  text,
  getFilledText,
  isEdited,
  onTextChange,
  mentions,
  getReferences,
  disabled
}: {
  repoPath: string
  /** Azure DevOps links work items; the other hosts, issues. */
  isAzure: boolean
  items: readonly LinkedItem[]
  /** The items unticked here: linked, but left without the comment. */
  skipped: readonly number[]
  onSkippedChange: (next: number[]) => void
  isOn: boolean
  onToggle: (on: boolean) => void
  text: string
  /** The text as it goes out, given what only exists once the pull request does. */
  getFilledText: (created: { link: string; number: string }) => string
  /** The text was changed here, so it no longer follows the template. */
  isEdited: boolean
  /** Null puts the template back. */
  onTextChange: (text: string | null) => void
  mentions: MarkdownEditorProps['mentions']
  getReferences: MarkdownEditorProps['getReferences']
  disabled: boolean
}): React.JSX.Element {
  const t = useT()
  const [isEditingTemplate, setIsEditingTemplate] = useState(false)
  const hasOwnTemplate = useSettingsStore((s) => getRepoItemCommentTemplate(s.settings, repoPath) !== null)
  const repoName = repoPath.split(/[\\/]/).pop() ?? repoPath
  return (
    <section className={`cpr-card cpr-item-comment ${isOn ? 'on' : ''}`}>
      <div className="cpr-item-comment-head">
        <label className="pr-draft">
          <input type="checkbox" checked={isOn} disabled={disabled} onChange={(e) => onToggle(e.target.checked)} />
          <span>{t(isAzure ? 'itemComment.onWorkItem' : 'itemComment.onIssue')}</span>
        </label>
        {isOn && (
          <div className="cpr-item-comment-actions">
            {isEdited && !isEditingTemplate && (
              <button type="button" className="btn-text" disabled={disabled} onClick={() => onTextChange(null)}>
                <RotateCcw size={12} aria-hidden="true" /> {t('itemComment.backToTemplate')}
              </button>
            )}
            <button type="button" className="btn-text" aria-expanded={isEditingTemplate} onClick={() => setIsEditingTemplate((v) => !v)}>
              <FileCog size={12} aria-hidden="true" /> {t(isEditingTemplate ? 'itemComment.templateDone' : 'itemComment.editTemplate')}
            </button>
          </div>
        )}
      </div>
      {isOn && (
        <>
          {isEditingTemplate ? (
            <>
              <ItemCommentTemplateEditor repoPath={hasOwnTemplate ? repoPath : null} />
              <p className="prmeta-hint">
                {hasOwnTemplate ? interp(t('itemComment.templateOfRepo'), { name: repoName }) : t('itemComment.templateOfAll')}
              </p>
            </>
          ) : (
            <>
              <MarkdownEditor
                inputClassName="pr-item-comment"
                value={text}
                onChange={onTextChange}
                ariaLabel={t('itemComment.label')}
                mentions={mentions}
                getReferences={getReferences}
                getPreviewText={() => getFilledText({ link: t('itemComment.linkLater'), number: t('itemComment.numberLater') })}
                // A dialog would cover the handbook page the full guide opens.
                helpLink={false}
              />
              {hasItemCommentField(text, 'link') && (
                <p className="prmeta-hint">{interp(t('itemComment.linkNote'), { field: `{${t('itemComment.fieldLink')}}` })}</p>
              )}
            </>
          )}
          {/* One item needs no list: the box above is its choice. One left unticked still shows. */}
          {(items.length > 1 || items.some((i) => skipped.includes(i.id))) && (
            <fieldset className="cpr-item-comment-targets">
              <legend>{t('itemComment.sendTo')}</legend>
              {items.map((i) => (
                <label key={i.id} className="pr-draft">
                  <input
                    type="checkbox"
                    checked={!skipped.includes(i.id)}
                    disabled={disabled}
                    onChange={(e) => onSkippedChange(e.target.checked ? skipped.filter((id) => id !== i.id) : [...skipped, i.id])}
                  />
                  <span>{`#${i.id} ${i.title}`}</span>
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
    </section>
  )
}
