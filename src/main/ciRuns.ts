import type { CiJobLog, CiRun, CiRunAction, CiRunCapabilities, CiRunJob, CiWorkflow } from '../shared/types'

// The CI runs page talks to one of these per host. Each adapter is handed its
// requests already authenticated (as azurePr.ts is), so none of them imports
// hosting — and each can be tested with a fake fetch.

export interface CiRunsAdapter {
  capabilities: CiRunCapabilities
  /** Newest first. `branch` narrows to one branch; absent means all. */
  listRuns(branch?: string): Promise<CiRun[]>
  listJobs(runId: string): Promise<CiRunJob[]>
  /**
   * The end of a job's log — its last `maxBytes`, CI_LOG_TAIL_BYTES unless the
   * caller asks for more — or null when the host will not give it to the app.
   */
  getJobLog(runId: string, jobId: string, maxBytes?: number): Promise<string | null>
  /**
   * The log from `startLine` on, for a host that can serve part of one (Azure).
   * Absent where the host only hands over the whole log: the caller fetches it again.
   */
  getJobLogFrom?(runId: string, jobId: string, startLine: number): Promise<string | null>
  runAction(runId: string, action: CiRunAction): Promise<void>
  listWorkflows(): Promise<CiWorkflow[]>
  /** Start `workflowId` on `ref` (a branch name), with its typed inputs where the host takes them. */
  dispatchWorkflow(workflowId: string, ref: string, inputs?: Record<string, string>): Promise<void>
}

/** How much of a job log the page shows: the end, where a failure is. */
export const CI_LOG_TAIL_BYTES = 512 * 1024

/**
 * The most of a job log the log page reads. The page draws only the lines on
 * screen, so it can hold the whole log; the cap only keeps a runaway job (one
 * that printed gigabytes) from being read into memory whole.
 */
export const CI_LOG_FULL_BYTES = 64 * 1024 * 1024

/** How many runs a page load asks for. One request on every host. */
export const CI_RUNS_PAGE = 100

export const NO_CI_CAPABILITIES: CiRunCapabilities = { rerun: false, rerunFailed: false, cancel: false, dispatch: false }

/** An ISO date (or null) as epoch milliseconds, undefined when absent or unparsable. */
export function isoToMs(iso: string | null | undefined): number | undefined {
  if (!iso) return undefined
  const ms = Date.parse(iso)
  // Azure answers "0001-01-01T00:00:00" for a time that has not happened yet.
  return Number.isFinite(ms) && ms > 0 ? ms : undefined
}

/** `refs/heads/main` → `main`; anything else as it is. */
export function shortBranch(ref: string | null | undefined): string | null {
  if (!ref) return null
  return ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : ref
}

/**
 * The pull / merge request a run's ref names: GitLab's merge request pipelines
 * run on `refs/merge-requests/<iid>/head` (or `/merge`, `/train`), Azure's PR
 * builds on `refs/pull/<id>/merge`. Undefined for a branch or a tag.
 */
export function pullRequestFromRef(ref: string | null | undefined): number | undefined {
  const m = /^refs\/(?:merge-requests|pull)\/(\d+)\//.exec(ref ?? '')
  return m ? Number(m[1]) : undefined
}

/**
 * A job's whole log for the log page. With a `startLine`, a host that serves
 * part of a log (Azure) answers with the lines from there on; every other host
 * answers with the whole log again, and says so with `startLine: 0`.
 */
export async function readFullJobLog(
  adapter: CiRunsAdapter,
  runId: string,
  jobId: string,
  startLine: unknown
): Promise<CiJobLog | null> {
  const from = typeof startLine === 'number' && Number.isInteger(startLine) && startLine > 0 ? startLine : 0
  if (from > 0 && adapter.getJobLogFrom) {
    const text = await adapter.getJobLogFrom(runId, jobId, from)
    return text === null ? null : { text, startLine: from, truncated: false }
  }
  const text = await adapter.getJobLog(runId, jobId, CI_LOG_FULL_BYTES)
  if (text === null) return null
  // readTail drops at most the first, partial line of a cut log: one that fills
  // the cap to within a line was cut.
  return { text, startLine: 0, truncated: Buffer.byteLength(text, 'utf8') > CI_LOG_FULL_BYTES - 64 * 1024 }
}
