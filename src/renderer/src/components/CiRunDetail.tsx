import { ArrowRight, CircleStop, ExternalLink, GitBranch, GitCommitHorizontal, GitPullRequest, Loader2, RefreshCw, RotateCcw, Server } from 'lucide-react'
import type { CiRun, CiRunAction, CiRunJob } from '../../../shared/types'
import { shellApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { interp, useT } from '../i18n'
import { ciDot, ciStateKey } from '../lib/ciRuns'
import { timeAgo } from '../lib/timeAgo'
import { CiJobLog, type StepFocus } from './CiJobLog'
import { CiEventIcon } from './CiRunList'
import { CiDuration, CiStatusIcon } from './CiRunBits'
import type { CiTokens } from './useCiHost'

/**
 * The right pane: the selected run — what it is about, how it went, what can
 * be done with it — its jobs as a strip, and the selected job's log.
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
  onAction: (action: CiRunAction) => void
  onViewCommit: () => void
  onOpenPullRequest: () => void
  onJobUpdate: (job: CiRunJob) => void
}): React.JSX.Element {
  const t = useT()
  const dot = ciDot(run.phase, run.outcome)
  const ago = timeAgo(run.createdAt, now)
  const job = jobs?.find((j) => j.id === jobId) ?? null

  const copySha = (): void => {
    void navigator.clipboard.writeText(run.sha).then(() => useUIStore.getState().toast('success', t('ciRuns.shaCopied')))
  }

  return (
    <div className="cis-detail-inner">
      <header className="cis-dh">
        <div className="cis-dh-main">
          <div className="cis-dh-title">
            <h2>{run.name || t('ciRuns.unnamedWorkflow')}</h2>
            {run.number != null && <span className="cis-num">#{run.number}</span>}
            <span className={`cis-badge ${dot}`}>
              <CiStatusIcon phase={run.phase} outcome={run.outcome} size={12} />
              {t(ciStateKey(run.phase, run.outcome))}
            </span>
          </div>
          <div className="cis-dh-commit" title={headline}>
            {headline}
          </div>
          <div className="cis-dh-meta">
            {run.branch && (
              <span className="cis-branch" title={run.branch}>
                <GitBranch size={11} aria-hidden="true" />
                <span>{run.branch}</span>
              </span>
            )}
            {run.sha && (
              <button className="cis-sha" title={t('ciRuns.copySha')} onClick={copySha}>
                <GitCommitHorizontal size={12} aria-hidden="true" />
                {run.sha.slice(0, 12)}
              </button>
            )}
            {run.actor && <span>{run.actor}</span>}
            {run.event && (
              <span className="cis-event">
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
            <CiDuration item={run} />
            {ago && <span>{interp(t(ago.key), { n: ago.n })}</span>}
          </div>
        </div>
        <div className="cis-dh-actions">
          {actions.cancel && (
            <button className="cis-btn danger" onClick={() => onAction('cancel')}>
              <CircleStop size={13} /> {t('ciRuns.cancel')}
            </button>
          )}
          {actions.rerunFailed && (
            <button className="cis-btn" onClick={() => onAction('rerun-failed')}>
              <RotateCcw size={13} /> {t('ciRuns.rerunFailedJobs')}
            </button>
          )}
          {actions.rerun && (
            <button className="cis-btn" onClick={() => onAction('rerun')}>
              <RefreshCw size={13} /> {t('ciRuns.rerunAll')}
            </button>
          )}
          {run.sha && (
            <button className="cis-btn" onClick={onViewCommit}>
              <GitCommitHorizontal size={13} /> {t('ciRuns.viewCommit')}
            </button>
          )}
          {run.url && (
            <button
              className="cil-icon-btn"
              aria-label={t('common.openInBrowser')}
              title={t('common.openInBrowser')}
              onClick={() => void shellApi.openExternal(run.url)}
            >
              <ExternalLink size={13} />
            </button>
          )}
        </div>
      </header>

      <div className="cis-jobs-head">
        <span className="cis-caption">{interp(t('ciRuns.pipelineJobs'), { count: String(jobs?.length ?? 0) })}</span>
        <span className="ci-runs-spacer" />
        {job?.runner && (
          <span className="cis-runner" title={interp(t('ciRuns.runner'), { runner: job.runner })}>
            <Server size={12} aria-hidden="true" />
            {job.runner}
          </span>
        )}
      </div>
      {jobsError && !jobs ? (
        <div className="ci-runs-error cis-pad">{jobsError}</div>
      ) : !jobs ? (
        <div className="cil-empty">
          <Loader2 size={14} className="spin" /> {t('common.loading')}
        </div>
      ) : jobs.length === 0 ? (
        <p className="cil-empty">{t('ciRuns.noJobs')}</p>
      ) : (
        <div className="cis-strip" role="tablist" aria-label={t('ciRuns.jobs')}>
          {jobs.map((j, i) => (
            <div key={j.id} className="cis-strip-item">
              {i > 0 && <ArrowRight size={14} className="cis-arrow" aria-hidden="true" />}
              <button
                role="tab"
                aria-selected={j.id === jobId}
                className={`cis-job ${ciDot(j.phase, j.outcome)}${j.id === jobId ? ' selected' : ''}`}
                onClick={() => onSelectJob(j.id)}
              >
                <CiStatusIcon phase={j.phase} outcome={j.outcome} size={14} />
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
            </div>
          ))}
        </div>
      )}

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
