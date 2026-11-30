import type { CiRun, CiRunJob } from '../../../shared/types'
import { runHeadline, runMatches } from './ciRuns'
import { formatCheckDuration, type Phrase } from './prChecksView'

// The CI runs page's list side, kept out of the component: the filters in its
// header bar (search, status, branch, workflow, event), the options each
// dropdown offers, which job a selected run opens on, and the small facts a
// run card draws. All of it reads the runs the page already listed — the last
// 50 at most — so no filter costs a request except the branch, which asks the
// host for that branch's runs.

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

/** Up to two letters for an avatar drawn without a picture: "sam" → "S", "Ana Lima" → "AL", "dev-bot" → "DB". */
export function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean)
  if (words.length === 0) return '?'
  const letters = words.length === 1 ? [...words[0]].slice(0, 1) : [[...words[0]][0], [...words[words.length - 1]][0]]
  return letters.join('').toUpperCase()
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

/** A duration in words, as the Checks tab says it — "4 min 24 s" — with a whole minute left whole: "8 min". */
export function getDurationPhrase(ms: number): Phrase {
  const total = Math.round(ms / 1000)
  if (total >= 60 && total < 3600 && total % 60 === 0) {
    return { key: 'ciRuns.durationMinutesOnly', vars: { m: String(total / 60) } }
  }
  return formatCheckDuration(ms)
}
