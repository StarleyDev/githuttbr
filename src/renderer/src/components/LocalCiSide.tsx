import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, History, ListTree, RotateCcw } from 'lucide-react'
import type { LocalCiWorkflow } from '../../../shared/localCi'
import type { CiRunOutcome, CiRunPhase } from '../../../shared/types'
import type { LocalCiRun } from '../stores/localCi'
import { useRepoStore } from '../stores/repo'
import { useT, interp, type TranslationKey } from '../i18n'
import type { LocalCiFocus, LocalCiOutput, LocalCiState } from '../lib/localCiOutput'
import { timeAgo } from '../lib/timeAgo'
import { emojifyGitmoji } from '../../../shared/gitmoji'
import { CiStatusIcon } from './CiRunBits'

type SideTab = 'current' | 'history'

const SIDE_TABS: { id: SideTab; labelKey: TranslationKey }[] = [
  { id: 'current', labelKey: 'localCi.tabCurrent' },
  { id: 'history', labelKey: 'localCi.tabHistory' }
]

// Relative times ("3 min ago") move on this clock.
const AGO_CLOCK_MS = 30_000

/** A parsed job or step state as the CI icons read it; one left running by a finished run was cut short. */
function getIconState(state: LocalCiState, live: boolean): { phase: CiRunPhase; outcome: CiRunOutcome | null } {
  if (state === 'running') return live ? { phase: 'running', outcome: null } : { phase: 'completed', outcome: 'cancelled' }
  return { phase: 'completed', outcome: state }
}

/**
 * The Local CI page's side column: the current run as jobs → steps (a step
 * picked narrows the console to it), or the verdicts recorded on commits so far.
 */
export function LocalCiSide({
  repoPath,
  output,
  run,
  workflows,
  focus,
  onFocus,
  onRunAgainAt
}: {
  repoPath: string
  output: LocalCiOutput
  run: LocalCiRun | null
  workflows: LocalCiWorkflow[]
  focus: LocalCiFocus | null
  onFocus: (focus: LocalCiFocus | null) => void
  onRunAgainAt: (sha: string, workflow: string) => void
}): React.JSX.Element {
  const t = useT()
  const [tab, setTab] = useState<SideTab>('current')
  return (
    <>
      <div className="cis-list-head">
        <span className="cis-seg" role="tablist" aria-label={t('localCi.title')}>
          {SIDE_TABS.map(({ id, labelKey }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={`cis-seg-btn${tab === id ? ' active' : ''}`}
              onClick={() => setTab(id)}
            >
              {id === 'current' ? <ListTree size={12} aria-hidden="true" /> : <History size={12} aria-hidden="true" />}{' '}
              {t(labelKey)}
            </button>
          ))}
        </span>
      </div>
      <div className="cis-list-scroll">
        {tab === 'current' ? (
          <RunTree output={output} run={run} focus={focus} onFocus={onFocus} />
        ) : (
          <VerdictHistory repoPath={repoPath} workflows={workflows} onRunAgainAt={onRunAgainAt} />
        )}
      </div>
    </>
  )
}

function RunTree({
  output,
  run,
  focus,
  onFocus
}: {
  output: LocalCiOutput
  run: LocalCiRun | null
  focus: LocalCiFocus | null
  onFocus: (focus: LocalCiFocus | null) => void
}): React.JSX.Element {
  const t = useT()
  // Jobs fold by hand; a new run opens them all again.
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  useEffect(() => setFolded({}), [run?.startedAt])
  const live = !!run?.running

  if (!run) return <p className="cis-empty-hint lci-pad">{t('localCi.noJobs')}</p>
  if (output.jobs.length === 0) {
    return <p className="cis-empty-hint lci-pad">{live ? t('localCi.jobsWaiting') : t('localCi.noJobsParsed')}</p>
  }
  return (
    <ul className="lci-tree">
      {output.jobs.map((job) => {
        const open = !folded[job.key]
        const jobFocused = focus?.job === job.key && focus.step === null
        const state = getIconState(job.state, live)
        return (
          <li key={job.key}>
            <div className={`lci-job${jobFocused ? ' selected' : ''}`}>
              <button
                className="lci-fold"
                aria-expanded={open}
                aria-label={job.name}
                onClick={() => setFolded((f) => ({ ...f, [job.key]: open }))}
              >
                {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>
              <button className="lci-job-name" onClick={() => onFocus(jobFocused ? null : { job: job.key, step: null })}>
                <CiStatusIcon phase={state.phase} outcome={state.outcome} size={14} />
                <span title={job.key}>{job.name}</span>
              </button>
            </div>
            {open && (
              <ul className="lci-steps">
                {job.steps.map((step, i) => {
                  const selected = focus?.job === job.key && focus.step === i
                  const s = getIconState(step.state, live)
                  return (
                    <li key={i}>
                      <button
                        className={`lci-step${selected ? ' selected' : ''}${step.state === 'failure' ? ' fail' : ''}`}
                        aria-pressed={selected}
                        onClick={() => onFocus(selected ? null : { job: job.key, step: i })}
                      >
                        <CiStatusIcon phase={s.phase} outcome={s.outcome} size={13} />
                        <span className="lci-step-name" title={step.name}>
                          {step.name}
                        </span>
                        {step.duration && <span className="lci-step-time">{step.duration}</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function VerdictHistory({
  repoPath,
  workflows,
  onRunAgainAt
}: {
  repoPath: string
  workflows: LocalCiWorkflow[]
  onRunAgainAt: (sha: string, workflow: string) => void
}): React.JSX.Element {
  const t = useT()
  const verdicts = useRepoStore((s) => s.repos[repoPath]?.localCiVerdicts)
  const commits = useRepoStore((s) => s.repos[repoPath]?.commits)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), AGO_CLOCK_MS)
    return () => window.clearInterval(clock)
  }, [])
  const rows = useMemo(
    () => Object.entries(verdicts ?? {}).map(([sha, v]) => ({ sha, ...v })).sort((a, b) => b.at - a.at),
    [verdicts]
  )
  const subjectOf = useMemo(() => new Map((commits ?? []).map((c) => [c.hash, c.subject])), [commits])
  const nameOf = useMemo(() => new Map(workflows.map((w) => [w.file, w.name])), [workflows])

  if (rows.length === 0) return <p className="cis-empty-hint lci-pad">{t('localCi.historyEmpty')}</p>
  return (
    <>
      <p className="cis-empty-hint lci-pad lci-history-hint">{t('localCi.historyHint')}</p>
      <ul className="cis-list">
        {rows.map((r) => {
          const ago = timeAgo(r.at, now)
          const subject = subjectOf.get(r.sha)
          return (
            <li key={r.sha} className="cis-card lci-verdict">
              <div className="cis-card-top">
                <CiStatusIcon phase="completed" outcome={r.ok ? 'success' : 'failure'} size={14} />
                <span className="cis-card-wf">{nameOf.get(r.workflow) ?? r.workflow}</span>
                <span className="ci-runs-spacer" />
                {ago && <span className="cis-ago cis-card-time">{interp(t(ago.key), { n: ago.n })}</span>}
              </div>
              <div className="cis-card-mid">
                <code className="lci-sha">{r.sha.slice(0, 7)}</code>
                <span className="lci-verdict-subject" title={subject ? emojifyGitmoji(subject) : r.sha}>
                  {subject ? emojifyGitmoji(subject) : t('localCi.commitNotLoaded')}
                </span>
                <button
                  className="cil-icon-btn"
                  title={t('localCi.runAgainOn')}
                  aria-label={t('localCi.runAgainOn')}
                  onClick={() => onRunAgainAt(r.sha, r.workflow)}
                >
                  <RotateCcw size={12} />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
