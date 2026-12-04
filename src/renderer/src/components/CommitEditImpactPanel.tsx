import { Loader2 } from 'lucide-react'
import type { CommitEditPreview } from '../../../shared/types'
import { useT, interp } from '../i18n'
import { firstConflictFile } from '../lib/commitEditPanel'

/**
 * The commit editor's two actions, Preview cascade and Rewrite history. The
 * chain and the notes that used to sit above them were dropped: the graph
 * already shows the commits above, and the apply confirm says what a rewrite
 * of a pushed commit costs. Only a preview's conflict, which blocks applying,
 * is still spelled out.
 */
export function CommitEditImpactPanel({
  preview,
  canPreview,
  canApply,
  busy,
  onPreview,
  onApply
}: {
  preview: CommitEditPreview | null
  canPreview: boolean
  canApply: boolean
  busy: boolean
  onPreview: () => void
  onApply: () => void
}): React.JSX.Element {
  const t = useT()
  const conflictFile = firstConflictFile(preview)

  return (
    <div className="commitedit-impact">
      <button className="btn commitedit-impact-preview" onClick={onPreview} disabled={!canPreview}>
        {busy && <Loader2 size={13} className="spin" />}
        {preview ? t('commitEdit.previewAgain') : t('commitEdit.preview')}
      </button>
      <button className="btn primary commitedit-impact-apply" onClick={onApply} disabled={!canApply}>
        {t('commitEdit.apply')}
      </button>
      {preview?.newTip === null && (
        <p className="commitedit-impact-hint">
          {conflictFile ? interp(t('commitEdit.conflictLine'), { file: conflictFile }) : t('commitEdit.conflictHint')}
        </p>
      )}
    </div>
  )
}
