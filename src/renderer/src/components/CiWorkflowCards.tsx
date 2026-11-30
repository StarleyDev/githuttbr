import { ChevronDown, ChevronRight } from 'lucide-react'
import { interp, useT } from '../i18n'
import { getPassRateTone, type WorkflowSummary } from '../lib/ciRunsOverview'
import { timeAgo } from '../lib/timeAgo'
import { sayDuration } from './CiRunBits'

/**
 * A full-width band above the runs: one compact card per workflow — its pass rate over
 * its last ten finished runs, those runs as squares (the newest on the right),
 * its average time and its slowest job or how its last run went. A click sets
 * the Workflow filter; a second click clears it. The section folds away to
 * give the list its room.
 */
export function CiWorkflowCards({
  workflows,
  selected,
  now,
  open,
  onToggleOpen,
  onSelect
}: {
  workflows: WorkflowSummary[]
  selected: string | null
  now: number
  open: boolean
  onToggleOpen: () => void
  onSelect: (key: string) => void
}): React.JSX.Element {
  const t = useT()
  return (
    <section className="cis-wf">
      <button className="cis-wf-head" aria-expanded={open} onClick={onToggleOpen}>
        {open ? <ChevronDown size={12} aria-hidden="true" /> : <ChevronRight size={12} aria-hidden="true" />}
        <span className="cis-caption">{t('ciRuns.workflows')}</span>
        <span className="cis-wf-count">{workflows.length}</span>
      </button>
      {open && (
        <div className="cis-wf-strip" role="group" aria-label={t('ciRuns.workflows')}>
          {workflows.map((w) => {
            const name = w.name || t('ciRuns.unnamedWorkflow')
            const note = w.note
            const noteText = !note
              ? null
              : note.kind === 'slowest'
                ? interp(t('ciRuns.slowestJob'), { job: note.job })
                : note.kind === 'cancelled'
                  ? t('ciRuns.lastRunCancelled')
                  : note.kind === 'failed'
                    ? t('ciRuns.lastRunFailed')
                    : (() => {
                        const ago = timeAgo(note.at, now)
                        return ago ? interp(t('ciRuns.lastRunAgo'), { ago: interp(t(ago.key), { n: ago.n }) }) : null
                      })()
            const average = w.averageMs !== null ? interp(t('ciRuns.averageTime'), { duration: sayDuration(w.averageMs) }) : null
            return (
              <button
                key={w.key}
                className={`cis-wf-card${selected === w.key ? ' active' : ''}`}
                aria-pressed={selected === w.key}
                title={interp(t('ciRuns.filterByWorkflow'), { workflow: name })}
                onClick={() => onSelect(w.key)}
              >
                <span className="cis-wf-top">
                  <b className="cis-wf-name">{name}</b>
                  <span className="ci-runs-spacer" />
                  {w.passRate !== null && (
                    <span className={`cis-wf-rate ${getPassRateTone(w.passRate)}`}>
                      {interp(t('ciRuns.passRate'), { rate: String(w.passRate) })}
                    </span>
                  )}
                </span>
                <span
                  className="cis-wf-squares"
                  role="img"
                  aria-label={interp(t('ciRuns.recentRuns'), {
                    count: String(w.recent.length),
                    passed: String(w.passed),
                    failed: String(w.failed)
                  })}
                >
                  {w.recent.map((square, i) => (
                    <span key={i} className={`cis-wf-square ${square}`} />
                  ))}
                </span>
                {(average || noteText) && (
                  <span className="cis-wf-foot">
                    {average && <span>{average}</span>}
                    {noteText && <span>{noteText}</span>}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
