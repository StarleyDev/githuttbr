import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Cloud, Filter, GitBranch, Layers, Loader2, Play, RefreshCw, Search, Workflow, X } from 'lucide-react'
import type { CiRun, CiRunAction, CiRunJob, CiRunList as CiRunListData, PageContent } from '../../../shared/types'
import { gitApi, hostingApi } from '../infrastructure/api'
import { repoActions, useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { interp, useT, type TranslationKey } from '../i18n'
import { ciPollDelayMs, hasActiveRuns, runActions, runHeadline, runsSignature } from '../lib/ciRuns'
import {
  NO_FILTERS,
  STATUS_FILTERS,
  filterRuns,
  getRunFilterOptions,
  getWorkflowSummaries,
  hasRunFilters,
  pickJob,
  type RunFilters,
  type StatusFilter,
  getRunningTarget
} from '../lib/ciRunsOverview'
import { CiDispatchDialog } from './CiDispatchDialog'
import { CiRunDetail } from './CiRunDetail'
import { CiRunList } from './CiRunList'
import { CiWorkflowCards } from './CiWorkflowCards'
import type { StepFocus } from './CiJobLog'
import { useCiHost } from './useCiHost'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

type CiRunsPageContent = Extract<PageContent, { type: 'ci-runs' }>

const STATUS_LABEL: Record<StatusFilter, TranslationKey> = {
  all: 'ciRuns.statusAll',
  running: 'ciRuns.stateRunning',
  success: 'ciRuns.statusSuccess',
  failed: 'ciRuns.stateFailure',
  cancelled: 'ciRuns.statusCancelled'
}

// Relative times ("3 min ago") move on this clock; a running duration ticks on its own.
const AGO_CLOCK_MS = 30_000

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/**
 * The repository's CI runs — GitHub Actions, GitLab pipelines, Azure Pipelines
 * builds, Forgejo Actions — on one split page: the runs on the left, filtered
 * from the bar above; the selected run on the right with its jobs as a strip
 * and the selected job's log under it, step by step. Re-run, cancel and
 * "Trigger workflow" where the host allows them.
 */
export function CiRunsPage({ page }: { page: CiRunsPageContent }): React.JSX.Element {
  const ciRunsWidth = useSidePaneWidth('ciRuns')
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const openModal = useUIStore((s) => s.openModal)
  const { repoPath } = page
  // Which remote's CI: origin unless picked — a fork's runs live on `upstream`.
  const [remoteName, setRemoteName] = useState<string | null>(null)
  const { repoLoaded, remoteUrl, remoteNames, tokens } = useCiHost(repoPath, remoteName)
  const commits = useRepoStore((s) => s.repos[repoPath]?.commits)
  const currentBranch = useRepoStore((s) => s.repos[repoPath]?.branches.current) ?? ''

  const [list, setList] = useState<CiRunListData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState<RunFilters>(NO_FILTERS)
  const [selectedRun, setSelectedRun] = useState<string | null>(page.runId ?? null)
  const [selectedJob, setSelectedJob] = useState<string | null>(page.jobId ?? null)
  const [stepFocus, setStepFocus] = useState<StepFocus | null>(
    page.step !== undefined ? { step: page.step, seq: 1 } : null
  )
  const [dispatchOpen, setDispatchOpen] = useState(false)
  const [workflowsOpen, setWorkflowsOpen] = useState(true)
  const [now, setNow] = useState(() => Date.now())
  const [jobsTick, setJobsTick] = useState(0)
  const [jobsByRun, setJobsByRun] = useState<Record<string, CiRunJob[]>>({})
  const [jobErrors, setJobErrors] = useState<Record<string, string>>({})
  const [visible, setVisible] = useState('')
  // Every branch a list has shown, so the dropdown keeps them while one is picked.
  const [seenBranches, setSeenBranches] = useState<string[]>([])

  // A link into the page (a tab restored from the old log page, say) names a
  // run, a job and a step: a fresh page object is a fresh request.
  const lastPage = useRef(page)
  useEffect(() => {
    if (lastPage.current === page) return
    lastPage.current = page
    if (!page.runId) return
    setSelectedRun(page.runId)
    setSelectedJob(page.jobId ?? null)
    const step = page.step
    setStepFocus(step !== undefined ? (f) => ({ step, seq: (f?.seq ?? 0) + 1 }) : null)
  }, [page])

  // The commit subjects the graph already loaded: GitLab's runs come without a title.
  const subjectOf = useMemo(() => {
    const bySha = new Map((commits ?? []).map((c) => [c.hash, c.subject]))
    return (sha: string): string | undefined => bySha.get(sha)
  }, [commits])

  // How many polls in a row came back unchanged — the poll slows down after a few.
  const unchangedPolls = useRef(0)
  const lastSignature = useRef('')
  const branch = filters.branch ?? undefined

  const loadRuns = useCallback(async (): Promise<void> => {
    if (!remoteUrl) return
    setLoading(true)
    try {
      const next = await hostingApi.ciRuns(repoPath, remoteUrl, tokens, branch)
      const signature = runsSignature(next.runs)
      unchangedPolls.current = signature === lastSignature.current ? unchangedPolls.current + 1 : 0
      lastSignature.current = signature
      setList(next)
      setError(null)
      setSeenBranches((cur) => {
        const add = [...new Set(next.runs.map((r) => r.branch).filter((b): b is string => !!b && !cur.includes(b)))]
        return add.length ? [...cur, ...add] : cur
      })
    } catch (err) {
      setError(errorText(err))
    } finally {
      setLoading(false)
      setNow(Date.now())
    }
  }, [repoPath, remoteUrl, tokens, branch])

  useEffect(() => {
    void loadRuns()
  }, [loadRuns])

  // Poll only while something is moving and someone is looking; a settled list
  // costs no requests, which matters against GitHub's hourly allowance. Each
  // wait is chosen after the previous answer, so a list that stopped changing
  // (a run waiting on an approval) is asked once a minute, not every 15 s.
  const active = !!list && hasActiveRuns(list.runs)
  useEffect(() => {
    if (!active) return
    let live = true
    let timer = 0
    const scheduleNextPoll = (): void => {
      timer = window.setTimeout(async () => {
        if (document.visibilityState === 'visible') {
          await loadRuns()
          setJobsTick((n) => n + 1)
        }
        if (live) scheduleNextPoll()
      }, ciPollDelayMs(unchangedPolls.current))
    }
    scheduleNextPoll()
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [active, loadRuns])

  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), AGO_CLOCK_MS)
    return () => window.clearInterval(clock)
  }, [])

  const runs = useMemo(() => filterRuns(list?.runs ?? [], filters, subjectOf), [list, filters, subjectOf])
  // The cards count the whole list, not the filtered one: a card is a workflow's health, not a search result.
  const workflows = useMemo(() => getWorkflowSummaries(list?.runs ?? [], jobsByRun, now), [list, jobsByRun, now])
  const options = useMemo(
    () => getRunFilterOptions(list?.runs ?? [], [currentBranch, ...seenBranches]),
    [list, currentBranch, seenBranches]
  )

  // With nothing asked for, the page opens on the newest failed run — which
  // test broke is what someone opens it for — else on the newest run.
  useEffect(() => {
    if (!list || selectedRun) return
    const first = list.runs.find((r) => r.phase === 'completed' && r.outcome === 'failure') ?? list.runs[0]
    if (first) setSelectedRun(first.id)
  }, [list, selectedRun])

  const run = useMemo(() => list?.runs.find((r) => r.id === selectedRun) ?? null, [list, selectedRun])

  // Jobs are asked for the selected run and for the cards in view (their dots).
  // A finished run's jobs do not change: asked once. A running one's again on
  // every poll, and any after an action on it.
  const settled = useRef<Record<string, boolean>>({})
  const askedAt = useRef<Record<string, number>>({})
  const jobsWanted = useMemo(() => {
    const ids = new Set(visible ? visible.split(',') : [])
    if (selectedRun) ids.add(selectedRun)
    return [...ids].sort().join(',')
  }, [visible, selectedRun])
  useEffect(() => {
    if (!remoteUrl || !jobsWanted || !list) return
    for (const id of jobsWanted.split(',')) {
      const listed = list.runs.find((r) => r.id === id)
      if (!listed) continue
      if (askedAt.current[id] === jobsTick) continue
      if (settled.current[id] && askedAt.current[id] !== undefined) continue
      askedAt.current[id] = jobsTick
      hostingApi
        .ciRunJobs(repoPath, remoteUrl, tokens, id)
        .then((jobs) => {
          settled.current[id] = listed.phase === 'completed' && jobs.every((j) => j.phase === 'completed')
          setJobsByRun((m) => ({ ...m, [id]: jobs }))
          setJobErrors((m) => {
            if (!(id in m)) return m
            const next = { ...m }
            delete next[id]
            return next
          })
        })
        .catch((err) => setJobErrors((m) => ({ ...m, [id]: errorText(err) })))
    }
  }, [jobsWanted, jobsTick, list, repoPath, remoteUrl, tokens])

  // A selected run opens on its most relevant job: failed, else running, else the last.
  const runJobs = selectedRun ? jobsByRun[selectedRun] : undefined
  useEffect(() => {
    if (!runJobs || runJobs.length === 0) return
    if (selectedJob && runJobs.some((j) => j.id === selectedJob)) return
    setSelectedJob(pickJob(runJobs)?.id ?? null)
  }, [runJobs, selectedJob])

  const selectRun = useCallback(
    (id: string): void => {
      if (id === selectedRun) return
      setSelectedRun(id)
      setSelectedJob(null)
      setStepFocus(null)
    },
    [selectedRun]
  )

  const onJobUpdate = useCallback(
    (job: CiRunJob): void => {
      if (!selectedRun) return
      setJobsByRun((m) => {
        const jobs = m[selectedRun]
        if (!jobs) return m
        return { ...m, [selectedRun]: jobs.map((j) => (j.id === job.id ? job : j)) }
      })
    },
    [selectedRun]
  )

  const onVisible = useCallback((ids: string[]): void => setVisible([...ids].sort().join(',')), [])

  const runAction = async (target: CiRun, action: CiRunAction): Promise<void> => {
    if (!remoteUrl) return
    try {
      await hostingApi.ciRunAction(repoPath, remoteUrl, tokens, target.id, action)
      toast('success', t(action === 'cancel' ? 'ciRuns.cancelled' : 'ciRuns.rerunStarted'))
      settled.current[target.id] = false
      await loadRuns()
      setJobsTick((n) => n + 1)
    } catch (err) {
      toast('error', interp(t('ciRuns.actionFailed'), { error: errorText(err) }))
    }
  }

  // Stopping a run throws away the work in progress — say so before doing it.
  const onAction = (target: CiRun, action: CiRunAction): void => {
    if (action !== 'cancel') {
      void runAction(target, action)
      return
    }
    openModal({
      kind: 'confirm',
      title: t('ciRuns.cancelTitle'),
      message: interp(t('ciRuns.cancelMessage'), { run: runHeadline(target, subjectOf) }),
      danger: true,
      confirmLabel: t('ciRuns.cancel'),
      onConfirm: () => void runAction(target, 'cancel')
    })
  }

  // The commit in the repository's graph, when this clone has it; a run on a
  // branch never fetched here says so instead of opening nothing.
  const viewCommit = async (target: CiRun): Promise<void> => {
    const found = await gitApi.getLocalCommits(repoPath, [target.sha]).catch(() => [] as string[])
    if (found.length > 0) await repoActions.showCommitInRepo(repoPath, target.sha)
    else toast('info', interp(t('ciRuns.commitNotHere'), { sha: target.sha.slice(0, 7) }))
  }

  const openPullRequest = (target: CiRun): void => {
    if (!remoteUrl || target.pullRequest == null) return
    useSettingsStore.getState().openPageTab({
      type: 'pr',
      repoPath,
      remoteUrl,
      number: target.pullRequest,
      title: runHeadline(target, subjectOf)
    })
  }

  const setFilter = <K extends keyof RunFilters>(key: K, value: RunFilters[K]): void =>
    setFilters((f) => ({ ...f, [key]: value }))
  const filtering = hasRunFilters(filters)
  const ready = repoLoaded && !!remoteUrl && !(list && !list.supported)

  let content: React.JSX.Element
  if (!repoLoaded) {
    content = (
      <div className="ci-runs-empty cis-pad">
        <Loader2 size={15} className="spin" /> {t('common.loading')}
      </div>
    )
  } else if (!remoteUrl) {
    content = <p className="ci-runs-empty cis-pad">{t('ciRuns.noRemote')}</p>
  } else if (list && !list.supported) {
    content = <p className="ci-runs-empty cis-pad">{t('ciRuns.unsupported')}</p>
  } else {
    content = (
      <>
      {/* Workflows span the whole page, above the runs and their checks. */}
      {workflows.length > 0 && (
        <CiWorkflowCards
          workflows={workflows}
          selected={filters.workflow}
          now={now}
          open={workflowsOpen}
          onToggleOpen={() => setWorkflowsOpen((v) => !v)}
          onSelect={(key) => setFilter('workflow', filters.workflow === key ? null : key)}
        />
      )}
      <div className="cis-split">
        <aside className="cis-list-pane" style={{ width: ciRunsWidth }} aria-label={t('ciRuns.recent')}>
          <div className="cis-list-head">
            <span className="cis-caption">{t('ciRuns.recent')}</span>
            <span className="ci-runs-spacer" />
            {filtering && (
              <button className="cis-link" onClick={() => setFilters(NO_FILTERS)}>
                {t('ciRuns.resetFilters')}
              </button>
            )}
          </div>
          <div className="cis-list-scroll">
            {error && (
              <div className="ci-runs-error cis-pad">
                {error}{' '}
                <button className="prp-link" onClick={() => void loadRuns()}>
                  {t('ciRuns.retry')}
                </button>
              </div>
            )}
            {!list && !error ? (
              <div className="ci-runs-empty cis-pad">
                <Loader2 size={15} className="spin" /> {t('common.loading')}
              </div>
            ) : list && runs.length === 0 && !error ? (
              <div className="cis-empty">
                <p>{filtering ? t('ciRuns.noMatches') : t('ciRuns.empty')}</p>
                {filtering && <p className="cis-empty-hint">{t('ciRuns.noMatchesHint')}</p>}
              </div>
            ) : (
              <CiRunList
                runs={runs}
                selected={selectedRun}
                jobsByRun={jobsByRun}
                subjectOf={subjectOf}
                now={now}
                onSelect={selectRun}
                onVisible={onVisible}
              />
            )}
          </div>
        </aside>
        <SidePaneHandle pane="ciRuns" />
        <main className="cis-detail">
          {run && remoteUrl ? (
            <CiRunDetail
              run={run}
              headline={runHeadline(run, subjectOf)}
              jobs={jobsByRun[run.id]}
              jobsError={jobErrors[run.id] ?? null}
              jobId={selectedJob}
              actions={list ? runActions(run, list.capabilities) : { rerun: false, rerunFailed: false, cancel: false }}
              now={now}
              repoPath={repoPath}
              remoteUrl={remoteUrl}
              tokens={tokens}
              focus={stepFocus}
              onSelectJob={(id) => {
                setSelectedJob(id)
                setStepFocus(null)
              }}
              onGoToRunning={() => {
                const target = getRunningTarget(jobsByRun[run.id] ?? [])
                if (!target) return
                setSelectedJob(target.jobId)
                setStepFocus((f) => ({ step: target.step ?? -1, seq: (f?.seq ?? 0) + 1, follow: true }))
              }}
              onAction={(action) => onAction(run, action)}
              onViewCommit={() => void viewCommit(run)}
              onOpenPullRequest={() => openPullRequest(run)}
              onJobUpdate={onJobUpdate}
            />
          ) : (
            list && <p className="ci-runs-empty cis-pad">{t('ciRuns.selectRun')}</p>
          )}
        </main>
      </div>
      </>
    )
  }

  return (
    <div className="ci-runs-page">
      <header className="cis-bar">
        <div className="cis-title">
          <h1 className="tool-page-title">
            <Workflow size={15} aria-hidden="true" />
            {t('ciRuns.title')}
          </h1>
          {list && <span className="cis-count">{runs.length}</span>}
        </div>
        <span className="ci-runs-spacer" />
        {remoteNames.length > 1 && (
          // The app's own menu, as on the radar's sort.
          <button
            type="button"
            className="btn ghost tiny"
            aria-haspopup="menu"
            title={t('ciRuns.remote')}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const current = remoteName ?? (remoteNames.includes('origin') ? 'origin' : remoteNames[0])
              useUIStore.getState().openContextMenu(
                r.left,
                r.bottom + 4,
                remoteNames.map((n) => ({
                  label: n,
                  checked: n === current,
                  onClick: () => {
                    // Another host's runs: what was selected belongs to the old one.
                    setSelectedRun(null)
                    setSelectedJob(null)
                    setRemoteName(n)
                  }
                }))
              )
            }}
          >
            <Cloud size={11} aria-hidden="true" />
            {remoteName ?? (remoteNames.includes('origin') ? 'origin' : remoteNames[0])}
            <ChevronDown size={11} aria-hidden="true" />
          </button>
        )}
        {ready && (
          <>
            <label className="cis-search">
              <Search size={13} aria-hidden="true" />
              <input
                type="text"
                value={filters.query}
                placeholder={t('ciRuns.filter')}
                aria-label={t('ciRuns.filter')}
                onChange={(e) => setFilter('query', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && filters.query) {
                    e.stopPropagation()
                    setFilter('query', '')
                  }
                }}
              />
              {filters.query && (
                <button className="cij-clear" aria-label={t('ciRuns.clearSearch')} title={t('ciRuns.clearSearch')} onClick={() => setFilter('query', '')}>
                  <X size={12} />
                </button>
              )}
            </label>
            <span className="cis-seg" role="group" aria-label={t('ciRuns.status')}>
              {STATUS_FILTERS.map((s) => (
                <button
                  key={s}
                  className={`cis-seg-btn ${s}${filters.status === s ? ' active' : ''}`}
                  aria-pressed={filters.status === s}
                  onClick={() => setFilter('status', s)}
                >
                  {t(STATUS_LABEL[s])}
                </button>
              ))}
            </span>
            <label className="cis-select mono">
              <GitBranch size={12} aria-hidden="true" />
              <select
                aria-label={t('ciRuns.branch')}
                title={t('ciRuns.branch')}
                value={filters.branch ?? ''}
                onChange={(e) => setFilter('branch', e.target.value || null)}
              >
                <option value="">{t('ciRuns.allBranches')}</option>
                {options.branches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <label className="cis-select">
              <Layers size={12} aria-hidden="true" />
              <select
                aria-label={t('ciRuns.workflow')}
                title={t('ciRuns.workflow')}
                value={filters.workflow ?? ''}
                onChange={(e) => setFilter('workflow', e.target.value || null)}
              >
                <option value="">{t('ciRuns.allWorkflows')}</option>
                {options.workflows.map((w) => (
                  <option key={w.key} value={w.key}>
                    {w.name || t('ciRuns.unnamedWorkflow')}
                  </option>
                ))}
              </select>
            </label>
            <label className="cis-select mono">
              <Filter size={12} aria-hidden="true" />
              <select
                aria-label={t('ciRuns.event')}
                title={t('ciRuns.event')}
                value={filters.event ?? ''}
                onChange={(e) => setFilter('event', e.target.value || null)}
              >
                <option value="">{t('ciRuns.allEvents')}</option>
                {options.events.map((ev) => (
                  <option key={ev} value={ev}>
                    {ev}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="cil-icon-btn"
              onClick={() => void loadRuns()}
              disabled={loading}
              aria-label={t('ciRuns.refresh')}
              title={t('ciRuns.refresh')}
            >
              <RefreshCw size={13} className={loading ? 'spin' : undefined} />
            </button>
            {list?.capabilities.dispatch && (
              <button className="cis-btn primary" onClick={() => setDispatchOpen(true)}>
                <Play size={12} fill="currentColor" /> {t('ciRuns.runWorkflow')}
              </button>
            )}
          </>
        )}
      </header>
      {content}
      {dispatchOpen && remoteUrl && (
        <CiDispatchDialog
          repoPath={repoPath}
          remoteUrl={remoteUrl}
          tokens={tokens}
          defaultRef={currentBranch}
          onClose={() => setDispatchOpen(false)}
          onStarted={() => {
            setDispatchOpen(false)
            // A dispatched run shows up a moment later, not in the same answer.
            window.setTimeout(() => void loadRuns(), 3000)
          }}
        />
      )}
    </div>
  )
}
