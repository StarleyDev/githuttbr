import { Fragment } from 'react'
import { ArrowRight, Calendar, Crosshair, Clock, ExternalLink, GitBranch, GitPullRequest, Globe, Loader2, RotateCcw, User, XCircle } from 'lucide-react'
import type { CiRun, CiRunAction, CiRunJob } from '../../../shared/types'
import { shellApi } from '../infrastructure/api'
import { interp, useT } from '../i18n'
import { ciStateKey, ciTone } from '../lib/ciRuns'
import { getRunProgress } from '../lib/ciRunsOverview'
import { timeAgo } from '../lib/timeAgo'
import { CiJobLog, type StepFocus } from './CiJobLog'
import { CiEventIcon, CiShaChip } from './CiRunList'
import { CiDuration, CiStatusIcon } from './CiRunBits'
import type { CiTokens } from './useCiHost'

/**
 * The right pane: the selected run — what it is about, how it went, what can
 * be done with it — its jobs as a strip, and the selected job's log. Three
 * full-width bands: the run with its jobs, the log's toolbar, the log.
 */
export function CiRunDetail({
  run,
  headline,
  jobs,
  jobsError,
  jobId,
  actions,
  now,
  repoPath,
  remoteUrl,
  tokens,
  focus,
  onSelectJob,
  onGoToRunning,
  onAction,
  onViewCommit,
  onOpenPullRequest,
  onJobUpdate
}: {
  run: CiRun
  headline: string
  jobs: CiRunJob[] | undefined
  jobsError: string | null
  jobId: string | null
  actions: { rerun: boolean; rerunFailed: boolean; cancel: boolean }
  now: number
  repoPath: string
  remoteUrl: string
  tokens: CiTokens
  focus: StepFocus | null
  onSelectJob: (id: string) => void
  /** Select the running job and follow its running step. */
  onGoToRunning: () => void
  onAction: (action: CiRunAction) => void
  onViewCommit: () => void
  onOpenPullRequest: () => void
  onJobUpdate: (job: CiRunJob) => void
}): React.JSX.Element {
  const t = useT()
  const tone = ciTone(run.phase, run.outcome)
  const ago = timeAgo(run.createdAt, now)
  const job = jobs?.find((j) => j.id === jobId) ?? null
  const progress = run.phase === 'running' && jobs ? getRunProgress(jobs) : null

  return (
    <div className="cis-detail-inner">
      <div className="cis-band">
        <header className="cis-dh">
          <div className="cis-dh-main">
            <div className="cis-dh-title">
              <h2>{run.name || t('ciRuns.unnamedWorkflow')}</h2>
              {run.number != null && <span className="cis-num">#{run.number}</span>}
              <span className={`cis-badge ${tone}`}>
                <CiStatusIcon phase={run.phase} outcome={run.outcome} size={12} />
                {t(ciStateKey(run.phase, run.outcome))}
              </span>
            </div>
            <div className="cis-dh-commit" title={headline}>
              {headline}
            </div>
            <div className="cis-dh-meta">
              {run.branch && (
                <span className="cis-branch wide" title={run.branch}>
                  <GitBranch size={12} aria-hidden="true" />
                  <span>{run.branch}</span>
                </span>
              )}
              {run.sha && <CiShaChip sha={run.sha} length={12} className="wide" />}
              {run.actor && (
                <span className="cis-meta-item">
                  <User size={12} aria-hidden="true" />
                  {run.actor}
                </span>
              )}
              {run.event && (
                <span className="cis-meta-item mono">
                  <CiEventIcon event={run.event} />
                  {run.event}
                </span>
              )}
              {run.pullRequest != null && (
                <button
                  className="cis-link"
                  title={interp(t('ciRuns.openPullRequest'), { number: String(run.pullRequest) })}
                  onClick={onOpenPullRequest}
                >
                  <GitPullRequest size={12} aria-hidden="true" />
                  {interp(t('ciRuns.pullRequest'), { number: String(run.pullRequest) })}
                </button>
              )}
              <span className="cis-meta-item mono">
                <Clock size={12} aria-hidden="true" />
                <CiDuration item={run} />
              </span>
              {ago && (
                <span className="cis-meta-item">
                  <Calendar size={12} aria-hidden="true" />
                  {interp(t(ago.key), { n: ago.n })}
                </span>
              )}
            </div>
            {progress && (
              <div className="cis-progress">
                <span>
                  {interp(t(progress.unit === 'step' ? 'ciRuns.runningStep' : 'ciRuns.runningJob'), {
                    current: String(progress.current),
                    total: String(progress.total)
                  })}
                </span>
                <span className="cis-progress-bar" aria-hidden="true">
                  <span style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }} />
                </span>
              </div>
            )}
          </div>
          <div className="cis-dh-actions">
            {actions.cancel && (
              <button className="cis-btn danger" onClick={() => onAction('cancel')}>
                <XCircle size={13} /> {t('ciRuns.cancel')}
              </button>
            )}
            {actions.rerunFailed && (
              <button className="cis-btn warn" onClick={() => onAction('rerun-failed')}>
                <RotateCcw size={13} /> {t('ciRuns.rerunFailedJobs')}
              </button>
            )}
            {actions.rerun && (
              <button className="cis-btn" onClick={() => onAction('rerun')}>
                <RotateCcw size={13} /> {t('ciRuns.rerunAll')}
              </button>
            )}
            {run.sha && (
              <button className="cis-btn" onClick={onViewCommit}>
                <ExternalLink size={13} /> {t('ciRuns.viewCommit')}
              </button>
            )}
            {run.url && (
              <button
                className="cil-icon-btn"
                aria-label={t('common.openInBrowser')}
                title={t('common.openInBrowser')}
                onClick={() => void shellApi.openExternal(run.url)}
              >
                <Globe size={13} />
              </button>
            )}
          </div>
        </header>

        <div className="cis-jobs">
          <div className="cis-jobs-head">
            <span className="cis-caption">{interp(t('ciRuns.pipelineJobs'), { count: String(jobs?.length ?? 0) })}</span>
            {jobs?.some((j) => j.phase === 'running') && (
              <button className="cis-link cis-go-running" title={t('ciRuns.goToRunningTitle')} onClick={onGoToRunning}>
                <Crosshair size={12} aria-hidden="true" />
                {t('ciRuns.goToRunning')}
              </button>
            )}
            <span className="ci-runs-spacer" />
            {job?.runner && <span className="cis-runner">{interp(t('ciRuns.runner'), { runner: job.runner })}</span>}
          </div>
          {jobsError && !jobs ? (
            <div className="ci-runs-error">{jobsError}</div>
          ) : !jobs ? (
            <div className="cil-empty cis-jobs-empty">
              <Loader2 size={14} className="spin" /> {t('common.loading')}
            </div>
          ) : jobs.length === 0 ? (
            <p className="cil-empty cis-jobs-empty">{t('ciRuns.noJobs')}</p>
          ) : (
            <div className="cis-strip" role="tablist" aria-label={t('ciRuns.jobs')}>
              {jobs.map((j, i) => (
                <Fragment key={j.id}>
                  {i > 0 && (
                    <span className="cis-connector" aria-hidden="true">
                      <span />
                      <ArrowRight size={12} />
                    </span>
                  )}
                  <button
                    role="tab"
                    aria-selected={j.id === jobId}
                    className={`cis-job ${ciTone(j.phase, j.outcome)}${j.id === jobId ? ' selected' : ''}`}
                    onClick={() => onSelectJob(j.id)}
                  >
                    <CiStatusIcon phase={j.phase} outcome={j.outcome} size={15} />
                    <span className="cis-job-text">
                      <span className="cis-job-name" title={j.name}>
                        {j.name}
                      </span>
                      <span className="cis-job-state">
                        {j.stage && <span className="cis-job-stage">{j.stage}</span>}
                        {t(ciStateKey(j.phase, j.outcome))}
                      </span>
                    </span>
                    <CiDuration item={j} className="cis-job-time" />
                  </button>
                </Fragment>
              ))}
            </div>
          )}
        </div>
      </div>

      {job ? (
        <CiJobLog
          key={`${run.id}\n${job.id}`}
          repoPath={repoPath}
          remoteUrl={remoteUrl}
          tokens={tokens}
          runId={run.id}
          job={job}
          focus={focus}
          onJobUpdate={onJobUpdate}
        />
      ) : null}
    </div>
  )
}
