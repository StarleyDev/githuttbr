import { useEffect, useRef, useState } from 'react'
import { Loader2, Play, X } from 'lucide-react'
import type { CiWorkflow } from '../../../shared/types'
import { hostingApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { interp, t as translateNow, useT } from '../i18n'
import type { CiTokens } from './useCiHost'

/**
 * "Trigger workflow": start a workflow / pipeline on a branch or tag, as if it
 * had been pushed. Only what every host's API takes — the workflow and the
 * ref; GitHub's typed inputs and runner choices stay on GitHub.
 */
export function CiDispatchDialog({
  repoPath,
  remoteUrl,
  tokens,
  defaultRef,
  onClose,
  onStarted
}: {
  repoPath: string
  remoteUrl: string
  tokens: CiTokens
  defaultRef: string
  onClose: () => void
  onStarted: () => void
}): React.JSX.Element {
  const t = useT()
  const [workflows, setWorkflows] = useState<CiWorkflow[] | null>(null)
  const [workflowId, setWorkflowId] = useState('')
  const [ref, setRef] = useState(defaultRef)
  const [busy, setBusy] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    hostingApi
      .ciWorkflows(repoPath, remoteUrl, tokens)
      .then((list) => {
        if (!live) return
        setWorkflows(list)
        setWorkflowId((cur) => cur || list[0]?.id || '')
      })
      .catch((err) => {
        if (!live) return
        setWorkflows([])
        // The non-reactive t and the store's toast: `useT()` hands out a new
        // function every render, and as a dependency here it re-ran this fetch
        // after every answer — a request loop for as long as the dialog was open.
        useUIStore
          .getState()
          .toast('error', interp(translateNow('ciRuns.actionFailed'), { error: err instanceof Error ? err.message : String(err) }))
      })
    return () => {
      live = false
    }
  }, [repoPath, remoteUrl, tokens])

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('select, input')?.focus()
  }, [workflows !== null])

  const startWorkflow = async (): Promise<void> => {
    const toast = useUIStore.getState().toast
    setBusy(true)
    try {
      await hostingApi.ciDispatch(repoPath, remoteUrl, tokens, workflowId, ref.trim())
      toast('success', interp(t('ciRuns.dispatched'), { ref: ref.trim() }))
      onStarted()
    } catch (err) {
      toast('error', interp(t('ciRuns.actionFailed'), { error: err instanceof Error ? err.message : String(err) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        }
      }}
    >
      <div ref={panelRef} className="cis-dialog" role="dialog" aria-modal="true" aria-labelledby="cis-dialog-title">
        <div className="cis-dialog-head">
          <h3 id="cis-dialog-title">{t('ciRuns.runWorkflow')}</h3>
          <button className="cil-icon-btn" aria-label={t('common.close')} title={t('common.close')} onClick={onClose}>
            <X size={14} />
          </button>
        </div>
        <p className="cis-dialog-hint">{t('ciRuns.dispatchHint')}</p>
        <label className="cis-field">
          {t('ciRuns.workflow')}
          <select value={workflowId} onChange={(e) => setWorkflowId(e.target.value)} disabled={!workflows?.length}>
            {(workflows ?? []).map((w) => (
              <option key={w.id} value={w.id} title={w.path}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        {workflows !== null && workflows.length === 0 && <p className="cis-dialog-hint">{t('ciRuns.noWorkflows')}</p>}
        <label className="cis-field">
          {t('ciRuns.dispatchRef')}
          <input
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && workflowId && ref.trim() && !busy) void startWorkflow()
            }}
          />
        </label>
        <div className="cis-dialog-actions">
          <button className="cis-btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="cis-btn primary" onClick={() => void startWorkflow()} disabled={busy || !workflowId || !ref.trim()}>
            {busy ? <Loader2 size={13} className="spin" /> : <Play size={13} />} {t('ciRuns.start')}
          </button>
        </div>
      </div>
    </div>
  )
}
