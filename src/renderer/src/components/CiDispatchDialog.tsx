import { useEffect, useMemo, useRef, useState } from 'react'
import { GitBranch, Loader2, Play, X, Zap } from 'lucide-react'
import type { CiDispatchInput, CiWorkflow } from '../../../shared/types'
import { gitApi, hostingApi } from '../infrastructure/api'
import { useRepoStore } from '../stores/repo'
import { useUIStore } from '../stores/ui'
import { interp, t as translateNow, useT } from '../i18n'
import type { CiTokens } from './useCiHost'

/**
 * "Trigger workflow": start a workflow / pipeline on a branch or tag, as if it
 * had been pushed. The ref is picked from the repository's branches (local and
 * remote) and tags. A GitHub workflow's typed inputs are read from its own
 * file in this clone, as it is on the picked ref, and asked for here.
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
  const [inputs, setInputs] = useState<CiDispatchInput[]>([])
  const [values, setValues] = useState<Record<string, string>>({})
  const panelRef = useRef<HTMLDivElement>(null)
  const branches = useRepoStore((s) => s.repos[repoPath]?.branches)
  const refs = useMemo(() => {
    const names = new Set<string>(defaultRef ? [defaultRef] : [])
    for (const b of branches?.locals ?? []) names.add(b.name)
    for (const b of branches?.remotes ?? []) if (b.name !== 'HEAD') names.add(b.name)
    const tags = (branches?.tags ?? []).map((tag) => tag.name).filter((n) => !names.has(n))
    return { branches: [...names].sort((a, b) => a.localeCompare(b)), tags: tags.sort((a, b) => b.localeCompare(a)) }
  }, [branches, defaultRef])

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

  // The picked workflow's inputs, from its file on the picked ref. Only GitHub
  // workflows (under .github/workflows/) have them; main reads nothing else.
  const workflowPath = workflows?.find((w) => w.id === workflowId)?.path
  useEffect(() => {
    let live = true
    if (!workflowPath || !ref.trim()) {
      setInputs([])
      return
    }
    gitApi
      .workflowDispatchInputs(repoPath, ref.trim(), workflowPath)
      .then((list) => {
        if (!live) return
        setInputs(list)
        setValues(Object.fromEntries(list.map((i) => [i.name, i.default ?? (i.type === 'boolean' ? 'false' : i.options?.[0] ?? '')])))
      })
      .catch(() => live && setInputs([]))
    return () => {
      live = false
    }
  }, [repoPath, workflowPath, ref])

  const missing = inputs.some((i) => i.required && i.type !== 'boolean' && !(values[i.name] ?? '').trim())

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('select, input')?.focus()
  }, [workflows !== null])

  const startWorkflow = async (): Promise<void> => {
    const toast = useUIStore.getState().toast
    setBusy(true)
    try {
      const sent = inputs.length ? Object.fromEntries(inputs.map((i) => [i.name, values[i.name] ?? ''])) : undefined
      await hostingApi.ciDispatch(repoPath, remoteUrl, tokens, workflowId, ref.trim(), sent)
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
          <h3 id="cis-dialog-title">
            <Zap size={16} aria-hidden="true" />
            {t('ciRuns.runWorkflow')}
          </h3>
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
          <span className="cis-field-ref">
            <GitBranch size={13} aria-hidden="true" />
            <select value={ref} onChange={(e) => setRef(e.target.value)}>
              <optgroup label={t('ciRuns.branch')}>
                {refs.branches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </optgroup>
              {refs.tags.length > 0 && (
                <optgroup label={t('ciRuns.tags')}>
                  {refs.tags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </span>
        </label>
        {inputs.map((input) =>
          input.type === 'boolean' ? (
            <label key={input.name} className="cis-field cis-field-check" title={input.description}>
              <span>
                <input
                  type="checkbox"
                  checked={values[input.name] === 'true'}
                  onChange={(e) => setValues((v) => ({ ...v, [input.name]: e.target.checked ? 'true' : 'false' }))}
                />{' '}
                {input.description || input.name}
              </span>
            </label>
          ) : (
            <label key={input.name} className="cis-field">
              <span>
                {input.description || input.name}
                {input.required && <span className="cis-required"> *</span>}
              </span>
              {input.type === 'choice' && input.options?.length ? (
                <select
                  value={values[input.name] ?? ''}
                  onChange={(e) => setValues((v) => ({ ...v, [input.name]: e.target.value }))}
                >
                  {input.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="modal-input"
                  type={input.type === 'number' ? 'number' : 'text'}
                  value={values[input.name] ?? ''}
                  onChange={(e) => setValues((v) => ({ ...v, [input.name]: e.target.value }))}
                />
              )}
            </label>
          )
        )}
        <div className="cis-dialog-actions">
          <button className="cis-btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="cis-btn primary" onClick={() => void startWorkflow()} disabled={busy || !workflowId || !ref.trim() || missing}>
            {busy ? <Loader2 size={13} className="spin" /> : <Play size={12} fill="currentColor" />} {t('ciRuns.start')}
          </button>
        </div>
      </div>
    </div>
  )
}
