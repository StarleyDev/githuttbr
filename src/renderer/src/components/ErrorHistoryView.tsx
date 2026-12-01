import { useState } from 'react'
import { Check, Copy, Trash2, X } from 'lucide-react'
import { useUIStore } from '../stores/ui'
import { useErrorHistoryStore, useRepoErrors } from '../stores/errorHistory'
import { useT, interp } from '../i18n'
import { DockTabs } from './ProblemsPanel'
import { ERRORS_KEPT } from '../lib/errorHistory'

/**
 * The dock's Errors tab: the last errors this repository showed, each in full —
 * a toast leaves after a few seconds, and a long git error cannot be read, let
 * alone copied, in that time. Kept on this machine, a handful per repository.
 */
export function ErrorHistoryView({ repoPath }: { repoPath: string }): React.JSX.Element {
  const t = useT()
  const errors = useRepoErrors(repoPath) ?? []
  const removeError = useErrorHistoryStore((s) => s.removeError)
  const clearErrors = useErrorHistoryStore((s) => s.clearErrors)
  const setProblemsOpen = useUIStore((s) => s.setProblemsOpen)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const copy = (id: string, message: string): void => {
    void navigator.clipboard?.writeText(message).then(() => {
      setCopiedId(id)
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500)
    })
  }

  return (
    <section className="problems-panel" aria-label={t('errorHistory.title')}>
      <header className="problems-head">
        <DockTabs />
        <span className="problems-head-spacer" />
        <button
          className="icon-btn"
          title={t('errorHistory.clearAll')}
          aria-label={t('errorHistory.clearAll')}
          disabled={errors.length === 0}
          onClick={() => clearErrors(repoPath)}
        >
          <Trash2 size={13} />
        </button>
        <button className="icon-btn" title={t('problems.close')} onClick={() => setProblemsOpen(repoPath, false)}>
          <X size={13} />
        </button>
      </header>
      <div className="problems-body">
        {errors.length === 0 ? (
          <p className="problems-empty">{interp(t('errorHistory.empty'), { count: String(ERRORS_KEPT) })}</p>
        ) : (
          <ul className="error-history">
            {errors.map((e) => (
              <li key={e.id} className="error-history-item">
                <div className="error-history-head">
                  <time dateTime={new Date(e.at).toISOString()}>{new Date(e.at).toLocaleString()}</time>
                  <span className="problems-head-spacer" />
                  <button className="btn ghost tiny" onClick={() => copy(e.id, e.message)}>
                    {copiedId === e.id ? <Check size={12} /> : <Copy size={12} />}
                    {copiedId === e.id ? t('errorHistory.copied') : t('errorHistory.copy')}
                  </button>
                  <button
                    className="icon-btn"
                    title={t('errorHistory.delete')}
                    aria-label={t('errorHistory.delete')}
                    onClick={() => removeError(repoPath, e.id)}
                  >
                    <X size={12} />
                  </button>
                </div>
                <pre className="error-history-msg">{e.message}</pre>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
