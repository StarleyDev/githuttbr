import { useState } from 'react'
import { useT } from '../i18n'
import { type WorkItem } from '../lib/workItem'
import { getLinkChange } from '../lib/linkChange'
import type { PrWorkItem, PrLinkChange } from '../../../shared/types'
import { WorkItemPicker } from './WorkItemPicker'

/** A linked work item as the picker draws it. */
export const toWorkItem = (w: PrWorkItem): WorkItem => ({
  id: w.id,
  title: w.title,
  type: w.type ?? '',
  ...(w.state ? { state: w.state } : {})
})

/**
 * The work items of an open Azure DevOps pull request being edited in the
 * sidebar: what is linked as removable chips, and a number to add more. Only
 * the difference is sent, so a link someone else made meanwhile stays.
 */
export function PrWorkItemsEditor({
  repoPath,
  remoteUrl,
  azureToken,
  linked,
  busy,
  onSave,
  onClose
}: {
  repoPath: string
  remoteUrl: string
  azureToken: string | undefined
  linked: PrWorkItem[]
  busy: boolean
  onSave: (change: PrLinkChange, items: WorkItem[]) => void
  onClose: () => void
}): React.JSX.Element {
  const t = useT()
  const [items, setItems] = useState<WorkItem[]>(() => linked.map(toWorkItem))
  const [text, setText] = useState('')
  const change = getLinkChange(
    linked.map((w) => w.id),
    items.map((w) => w.id)
  )
  // Everything ever on screen, so the toast and the undo can name the ones taken off.
  const known = [...items, ...linked.map(toWorkItem).filter((w) => !items.some((i) => i.id === w.id))]

  return (
    <div className="prp-meta-edit">
      <WorkItemPicker
        repoPath={repoPath}
        remoteUrl={remoteUrl}
        azureToken={azureToken}
        value={items}
        onChange={setItems}
        text={text}
        onTextChange={setText}
        disabled={busy}
      />
      {text.trim() && <p className="prmeta-hint">{t('linkedItems.pendingHint')}</p>}
      <div className="prp-meta-actions">
        <button type="button" className="btn ghost small" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </button>
        <button
          type="button"
          className="btn primary small"
          onClick={() => (change ? onSave(change, known) : onClose())}
          disabled={busy || !change || !!text.trim()}
        >
          {t('common.save')}
        </button>
      </div>
    </div>
  )
}
