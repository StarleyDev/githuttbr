import { useEffect, useRef, useState } from 'react'
import { Loader2, Pencil } from 'lucide-react'
import { useT } from '../i18n'
import { useUIStore } from '../stores/ui'
import { isEditChanged, type CommentEditDraft } from '../lib/commentEdit'
import { MarkdownEditor } from './MarkdownEditor'
import { MarkdownHtml } from './MarkdownHtml'

/**
 * Open edits, per repo and page. Module-level because the wiki is a page tab:
 * switching tabs unmounts it, and coming back must find the edit where it was.
 */
const drafts = new Map<string, CommentEditDraft>()

/**
 * A wiki page's Markdown with an Edit button, the same gestures as editing a
 * comment on a pull request: the text opens in place in the shared editor,
 * ⌘/Ctrl+Enter saves, Escape cancels — asking first when something changed.
 * The page owns what a save does.
 */
export function EditableWikiPage({
  draftKey,
  markdown,
  edited,
  disabled,
  onSave
}: {
  /** One edit per repo and page. */
  draftKey: string
  markdown: string
  edited?: boolean
  /** A run is writing the wiki: its result would replace the edit. */
  disabled: boolean
  onSave: (text: string) => Promise<boolean>
}): React.JSX.Element {
  const t = useT()
  const [draft, setDraft] = useState<CommentEditDraft | null>(() => drafts.get(draftKey) ?? null)
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  // Another page of the same wiki reuses this component: pick up that page's edit.
  useEffect(() => setDraft(drafts.get(draftKey) ?? null), [draftKey])
  const editing = !!draft
  useEffect(() => {
    if (editing) ref.current?.focus()
  }, [editing, draftKey])

  const keep = (next: CommentEditDraft | null): void => {
    setDraft(next)
    if (next) drafts.set(draftKey, next)
    else drafts.delete(draftKey)
  }
  const cancel = (): void => keep(null)
  const escape = (): void => {
    if (!isEditChanged(draft ?? undefined)) return cancel()
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t('prComment.discardTitle'),
      message: t('wiki.discardMessage'),
      danger: true,
      confirmLabel: t('prComment.discard'),
      onConfirm: cancel
    })
  }
  const save = (): void => {
    if (!draft || !draft.text.trim() || busy || disabled) return
    if (!isEditChanged(draft)) return cancel()
    setBusy(true)
    void onSave(draft.text)
      .then((ok) => ok && keep(null))
      .finally(() => setBusy(false))
  }

  return (
    <>
      <div className="wiki-page-tools">
        {edited && <em className="comment-edited">{t('prComment.edited')}</em>}
        {!editing && (
          <span className="comment-actions">
            <button
              type="button"
              className="icon-btn"
              data-tone="edit"
              title={t('wiki.edit')}
              aria-label={t('wiki.edit')}
              onClick={() => keep({ text: markdown, original: markdown })}
              disabled={disabled}
            >
              <Pencil size={12} />
            </button>
          </span>
        )}
      </div>
      {editing ? (
        <div className="comment-edit wiki-edit">
          <MarkdownEditor
            inputRef={ref}
            ariaLabel={t('wiki.editLabel')}
            value={draft.text}
            onChange={(text) => keep({ ...draft, text })}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                escape()
              } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                save()
              }
            }}
          />
          <div className="comment-edit-actions">
            <span className="comment-edit-hint">{t('prComment.editHint')}</span>
            <button type="button" className="btn ghost tiny" onClick={escape}>
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn primary tiny"
              onClick={save}
              disabled={busy || disabled || !draft.text.trim()}
            >
              {busy && <Loader2 size={12} className="spin" />} {t('prComment.save')}
            </button>
          </div>
        </div>
      ) : (
        <MarkdownHtml className="md-preview" markdown={markdown} />
      )}
    </>
  )
}

/** Any wiki page of this repo holds an edit nobody saved. */
export function hasUnsavedWikiEdit(repoPath: string): boolean {
  for (const [key, draft] of drafts) if (key.startsWith(`${repoPath}\n`) && isEditChanged(draft)) return true
  return false
}

/** Forgets this repo's open edits: the pages they were made on are gone or rewritten. */
export function clearWikiDrafts(repoPath: string): void {
  for (const key of [...drafts.keys()]) if (key.startsWith(`${repoPath}\n`)) drafts.delete(key)
}

/** The key EditableWikiPage keeps one page's edit under. */
export function wikiDraftKey(repoPath: string, slug: string): string {
  return `${repoPath}\n${slug}`
}
