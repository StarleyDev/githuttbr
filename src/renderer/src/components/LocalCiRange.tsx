import { Eye, Loader2, Play, Square } from 'lucide-react'
import { EMPTY_LOCAL_CI_SESSION, useLocalCiStore } from '../stores/localCi'
import { useT, interp } from '../i18n'
import { emojifyGitmoji } from '../../../shared/gitmoji'
import { NumberField } from './NumberField'
import { CiStatusIcon } from './CiRunBits'

/**
 * "Test a commit or range": the selected workflow run against commits you are
 * not on, each in a throwaway worktree. The spec resolves to real commits —
 * and its cost is shown — before anything runs.
 */
export function LocalCiRange({
  repoPath,
  ready,
  onShowLog
}: {
  repoPath: string
  ready: boolean
  /** A finished commit's output was put back in the console: show it. */
  onShowLog: () => void
}): React.JSX.Element {
  const t = useT()
  const stored = useLocalCiStore((s) => s.sessions[repoPath])
  const session = stored ?? EMPTY_LOCAL_CI_SESSION
  const { setLocalCiSession, previewSweepRange, startSweep, stopLocalCiRun, showSweepRowLog } = useLocalCiStore.getState()
  const { spec, budget, rows, rangeTotal, sweepBusy } = session
  const runBusy = !!session.run?.running && !sweepBusy

  return (
    <div className="lci-range">
      <p className="settings-hint">{t('localCi.rangeHint')}</p>
      <div className="lci-range-form">
        <input
          className="modal-input"
          value={spec}
          spellCheck={false}
          disabled={sweepBusy}
          aria-label={t('localCi.rangeTitle')}
          placeholder="main..HEAD" // i18n-ignore a git revision spec, not prose
          onChange={(e) => setLocalCiSession(repoPath, { spec: e.target.value, rows: null })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && spec.trim()) void previewSweepRange(repoPath)
          }}
        />
        <NumberField
          className="modal-input localci-budget"
          min={1}
          max={50}
          value={budget}
          ariaLabel={t('localCi.budgetLabel')}
          title={t('localCi.budgetLabel')}
          onChange={(n) => setLocalCiSession(repoPath, { budget: n, rows: null })}
        />
        <button className="cis-btn" disabled={!spec.trim() || sweepBusy} onClick={() => void previewSweepRange(repoPath)}>
          <Eye size={12} /> {t('localCi.preview')}
        </button>
        {sweepBusy ? (
          <button className="cis-btn danger" onClick={() => stopLocalCiRun(repoPath)}>
            <Square size={12} fill="currentColor" /> {t('localCi.stop')}
          </button>
        ) : (
          <button
            className="cis-btn primary"
            disabled={!rows || rows.length === 0 || !ready || runBusy || !session.workflow}
            onClick={() => void startSweep(repoPath)}
          >
            <Play size={12} fill="currentColor" /> {interp(t('localCi.runRange'), { n: rows?.length ?? 0 })}
          </button>
        )}
      </div>
      {rows && (
        <>
          <p className="settings-hint">
            {rows.length === 0
              ? t('localCi.rangeEmpty')
              : interp(t('localCi.rangeCount'), { total: rangeTotal, n: rows.length })}
          </p>
          <ul className="lci-range-rows">
            {rows.map((r) => (
              <li key={r.sha} className={`lci-range-row${session.run?.sha === r.sha ? ' current' : ''}`}>
                {r.state === 'pending' ? (
                  <span className="lci-pending" aria-hidden="true" />
                ) : r.state === 'running' ? (
                  <Loader2 size={13} className="spin ci-icon running" />
                ) : (
                  <CiStatusIcon phase="completed" outcome={r.state === 'pass' ? 'success' : 'failure'} size={13} />
                )}
                <code className="lci-sha">{r.sha.slice(0, 7)}</code>
                <span className="lci-verdict-subject" title={emojifyGitmoji(r.subject)}>
                  {emojifyGitmoji(r.subject)}
                </span>
                {r.log !== undefined && !sweepBusy && (
                  <button className="cis-link" onClick={() => {
                      showSweepRowLog(repoPath, r.sha)
                      onShowLog()
                    }}>
                    {t('localCi.showLog')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
