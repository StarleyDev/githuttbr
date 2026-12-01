import type { CiRun, CiRunJob } from '../../../shared/types'
import { ciElapsedMs, runHeadline, runMatches } from './ciRuns'
import { formatCheckDuration, type Phrase } from './prChecksView'

// The CI runs page's list side, kept out of the component: the filters in its
// header bar (search, status, branch, workflow, event), the options each
// dropdown offers, which job a selected run opens on, and the small facts a
// run card draws; the workflow cards above the list and a running run's
// progress. All of it reads the runs the page already listed — the last 50 at
// most — so no filter costs a request except the branch, which asks the host
// for that branch's runs.

/** The status pills above the list. */
export type StatusFilter = 'all' | 'running' | 'success' | 'failed' | 'cancelled'

export const STATUS_FILTERS: readonly StatusFilter[] = ['all', 'running', 'success', 'failed', 'cancelled']

export function runMatchesStatus(run: Pick<CiRun, 'phase' | 'outcome'>, status: StatusFilter): boolean {
  switch (status) {
    case 'running':
      return run.phase !== 'completed'
    case 'success':
      return run.phase === 'completed' && run.outcome === 'success'
    case 'failed':
      return run.phase === 'completed' && run.outcome === 'failure'
    case 'cancelled':
      return run.phase === 'completed' && run.outcome === 'cancelled'
    default:
      return true
  }
}

/** The key a run is grouped and filtered under. */
export function getWorkflowKey(run: Pick<CiRun, 'workflowId' | 'name'>): string {
  return run.workflowId ?? run.name
}

export interface RunFilters {
  query: string
  status: StatusFilter
  /** A branch name, or null for every branch. */
  branch: string | null
  /** A `getWorkflowKey`, or null for every workflow. */
  workflow: string | null
  /** An event as the host names it (push, pull_request…), or null for every event. */
  event: string | null
}

export const NO_FILTERS: RunFilters = { query: '', status: 'all', branch: null, workflow: null, event: null }

/** Whether any filter narrows the list — what shows "Reset filters". */
export function hasRunFilters(f: RunFilters): boolean {
  return !!f.query.trim() || f.status !== 'all' || f.branch !== null || f.workflow !== null || f.event !== null
}

/** The runs the filters leave, in the order the host listed them. */
export function filterRuns(
  runs: readonly CiRun[],
  f: RunFilters,
  subjectOf?: (sha: string) => string | undefined
): CiRun[] {
  return runs.filter(
    (r) =>
      runMatchesStatus(r, f.status) &&
      (f.branch === null || r.branch === f.branch) &&
      (f.workflow === null || getWorkflowKey(r) === f.workflow) &&
      (f.event === null || r.event === f.event) &&
      runMatches(r, f.query, runHeadline(r, subjectOf))
  )
}

export interface RunFilterOptions {
  /** Alphabetical, with `always` (the checked-out branch) in even when no listed run is on it. */
  branches: string[]
  /** By name; a workflow the host names none for is called by its key. */
  workflows: { key: string; name: string }[]
  /** The most frequent first. */
  events: string[]
}

/** What the Branch, Workflow and Event dropdowns offer, from the runs listed. */
export function getRunFilterOptions(runs: readonly CiRun[], always: readonly string[] = []): RunFilterOptions {
  const branches = new Set(always.filter(Boolean))
  const workflows = new Map<string, string>()
  const events = new Map<string, number>()
  for (const r of runs) {
    if (r.branch) branches.add(r.branch)
    const key = getWorkflowKey(r)
    if (key && !workflows.has(key)) workflows.set(key, r.name || key)
    if (r.event) events.set(r.event, (events.get(r.event) ?? 0) + 1)
  }
  return {
    branches: [...branches].sort((a, b) => a.localeCompare(b)),
    workflows: [...workflows.entries()].map(([key, name]) => ({ key, name })).sort((a, b) => a.name.localeCompare(b.name)),
    events: [...events.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([e]) => e)
  }
}

/**
 * The job a run opens on: the first that failed — the reason someone selects a
 * failed run — else the one running, else the last, which on a finished run is
 * the one that ran latest.
 */
export function pickJob(jobs: readonly CiRunJob[]): CiRunJob | null {
  return (
    jobs.find((j) => j.phase === 'completed' && j.outcome === 'failure') ??
    jobs.find((j) => j.phase === 'running') ??
    jobs[jobs.length - 1] ??
    null
  )
}

/**
 * Where "go to what is running" lands: the first running job, and in it the
 * running step (the first one not yet finished when none says running). `step`
 * is null for hosts that report no steps (GitLab, Forgejo) — the log's tail is
 * then the place.
 */
export function getRunningTarget(jobs: readonly CiRunJob[]): { jobId: string; step: number | null } | null {
  const job = jobs.find((j) => j.phase === 'running')
  if (!job) return null
  let step = job.steps.findIndex((s) => s.phase === 'running')
  if (step < 0) step = job.steps.findIndex((s) => s.phase !== 'completed')
  return { jobId: job.id, step: step < 0 ? null : step }
}

/** Which icon an event gets. The host's own word is what the card prints. */
export type EventKind = 'push' | 'pull-request' | 'manual' | 'schedule' | 'release' | 'other'

export function getEventKind(event: string | null): EventKind {
  const e = (event ?? '').toLowerCase()
  if (e === 'push' || e === 'individualci' || e === 'batchedci') return 'push'
  if (e.includes('pull') || e.includes('merge_request')) return 'pull-request'
  if (e === 'workflow_dispatch' || e === 'manual' || e === 'web' || e === 'api' || e === 'trigger') return 'manual'
  if (e === 'schedule') return 'schedule'
  if (e === 'release' || e === 'tag') return 'release'
  return 'other'
}

// ─── the workflow cards and a running run's progress ─────────────────────

/** How many of a workflow's runs its card draws as squares. */
export const RECENT_RUNS = 10

/** A run as one square on a workflow card. */
export type RunSquare = 'passed' | 'failed' | 'running' | 'cancelled'

export function getRunSquare(run: Pick<CiRun, 'phase' | 'outcome'>): RunSquare {
  if (run.phase !== 'completed') return 'running'
  if (run.outcome === 'success') return 'passed'
  if (run.outcome === 'failure') return 'failed'
  return 'cancelled'
}

/** Which colour a pass rate reads in: all but one in ten passing is healthy, under seven is not. */
export type PassRateTone = 'good' | 'warn' | 'bad'

export function getPassRateTone(rate: number): PassRateTone {
  if (rate >= 90) return 'good'
  if (rate >= 70) return 'warn'
  return 'bad'
}

/** What a card says after its average: the slowest job when known, else how the last run went. */
export type WorkflowNote =
  | { kind: 'slowest'; job: string }
  | { kind: 'cancelled' }
  | { kind: 'failed' }
  | { kind: 'ago'; at: number }

export interface WorkflowSummary {
  /** What the card filters by: the definition's id, else its name. */
  key: string
  /** Empty when the host names none (a GitLab pipeline without `workflow:name`). */
  name: string
  /** The events that started its runs, most frequent first. */
  triggers: string[]
  /** Percent of its finished runs among the recent ones that passed; null when none finished. */
  passRate: number | null
  /** Oldest first, so the newest run sits at the right end, next to "now". */
  recent: RunSquare[]
  passed: number
  failed: number
  /** The average time of its finished runs, null when none has times. */
  averageMs: number | null
  note: WorkflowNote | null
}


/** The job that took longest, among the jobs of one run. Null when none has times. */
export function getSlowestJob(jobs: readonly CiRunJob[], now: number): string | null {
  let best: { name: string; ms: number } | null = null
  for (const job of jobs) {
    if (job.phase !== 'completed') continue
    const ms = ciElapsedMs(job, now)
    if (ms !== null && (!best || ms > best.ms)) best = { name: job.name, ms }
  }
  return best?.name ?? null
}

/**
 * One summary per workflow, the most recently run first. `runs` is the list as
 * the host answered it, newest first; `jobsByRun` holds whatever jobs the page
 * already fetched, from which a card can name its slowest job.
 */
export function getWorkflowSummaries(
  runs: readonly CiRun[],
  jobsByRun: Readonly<Record<string, readonly CiRunJob[]>>,
  now: number
): WorkflowSummary[] {
  const groups = new Map<string, CiRun[]>()
  for (const run of runs) {
    const key = getWorkflowKey(run)
    const list = groups.get(key)
    if (list) list.push(run)
    else groups.set(key, [run])
  }

  return [...groups.entries()].map(([key, all]) => {
    const recent = all.slice(0, RECENT_RUNS)
    const squares = recent.map(getRunSquare)
    const finished = recent.filter((r) => r.phase === 'completed')
    const passed = squares.filter((s) => s === 'passed').length
    const failed = squares.filter((s) => s === 'failed').length

    const counts = new Map<string, number>()
    for (const r of all) if (r.event) counts.set(r.event, (counts.get(r.event) ?? 0) + 1)
    const triggers = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([event]) => event)

    const times = finished.map((r) => ciElapsedMs(r, now)).filter((ms): ms is number => ms !== null)
    const averageMs = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null

    return {
      key,
      name: all[0].name,
      triggers,
      passRate: finished.length ? Math.round((passed / finished.length) * 100) : null,
      recent: squares.reverse(),
      passed,
      failed,
      averageMs,
      note: getWorkflowNote(recent, jobsByRun, now)
    }
  })
}

function getWorkflowNote(
  recent: readonly CiRun[],
  jobsByRun: Readonly<Record<string, readonly CiRunJob[]>>,
  now: number
): WorkflowNote | null {
  // The newest finished run whose jobs the page holds speaks for the workflow.
  for (const run of recent) {
    const jobs = jobsByRun[run.id]
    if (run.phase !== 'completed' || !jobs) continue
    const job = getSlowestJob(jobs, now)
    if (job) return { kind: 'slowest', job }
  }
  const last = recent.find((r) => r.phase === 'completed')
  if (!last) return null
  if (last.outcome === 'cancelled') return { kind: 'cancelled' }
  if (last.outcome === 'failure') return { kind: 'failed' }
  return { kind: 'ago', at: last.finishedAt ?? last.createdAt }
}


/**
 * How far a running run has got: the step the running job is on, out of its
 * steps — or, for a host that reports no steps (GitLab, Forgejo), the job out
 * of the run's jobs. Null before any job has started.
 */
export interface RunProgress {
  unit: 'step' | 'job'
  current: number
  total: number
}

export function getRunProgress(jobs: readonly CiRunJob[]): RunProgress | null {
  const job = jobs.find((j) => j.phase === 'running')
  if (job && job.steps.length > 0) {
    const at = job.steps.findIndex((s) => s.phase !== 'completed')
    return { unit: 'step', current: at === -1 ? job.steps.length : at + 1, total: job.steps.length }
  }
  if (!job || jobs.length === 0) return null
  const done = jobs.filter((j) => j.phase === 'completed').length
  return { unit: 'job', current: Math.min(done + 1, jobs.length), total: jobs.length }
}

/** A duration in words, as the Checks tab says it — "4 min 24 s" — with a whole minute left whole: "8 min". */
export function getDurationPhrase(ms: number): Phrase {
  const total = Math.round(ms / 1000)
  if (total >= 60 && total < 3600 && total % 60 === 0) {
    return { key: 'ciRuns.durationMinutesOnly', vars: { m: String(total / 60) } }
  }
  return formatCheckDuration(ms)
}
