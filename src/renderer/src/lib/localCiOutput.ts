// Reading act's console output into jobs and steps, for the Local CI page.
// act prefixes every line a job prints with `[Workflow/Job]` and marks the
// steps with emoji: `⭐ Run <step>`, `✅  Success - <step> [1.2s]`,
// `❌  Failure - <step> [1.2s]`, `🏁  Job succeeded` / `🏁  Job failed`.
// Pure: no React, no IPC — the page re-reads the whole log as it grows.

/** Where a job or step stands. `running` also covers one a cancel cut short. */
export type LocalCiState = 'running' | 'success' | 'failure'

export interface LocalCiStep {
  /** As act names it, without the `Main ` stage word (`Pre `/`Post ` stay). */
  name: string
  state: LocalCiState
  /** act's own duration (`1.2s`, `350ms`, `1m2s`) when it printed one. */
  duration: string | null
  /** Indices into `lines`, the step's own output included. */
  lines: number[]
}

export interface LocalCiJob {
  /** The whole bracket, `Workflow/Job` — unique per job within a run. */
  key: string
  /** The job part, for display. */
  name: string
  state: LocalCiState
  steps: LocalCiStep[]
  /** Indices into `lines` printed by the job outside any step (setup, teardown). */
  lines: number[]
}

export type LocalCiLineKind = 'start' | 'success' | 'failure' | 'job-end' | 'error' | 'plain'

export interface LocalCiLine {
  /** The line without ANSI codes and without act's job prefix. */
  text: string
  /** The job's key, or null for act's own lines outside any job. */
  job: string | null
  /** Index of the step in its job, or null outside a step. */
  step: number | null
  kind: LocalCiLineKind
}

export interface LocalCiOutput {
  lines: LocalCiLine[]
  jobs: LocalCiJob[]
}

// CSI sequences (colours, cursor moves) and OSC titles, which act prints on a TTY-less pipe too.
// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g

/** A string without its ANSI escape codes. */
export function stripAnsi(text: string): string {
  return text.replace(ANSI, '')
}

const JOB_PREFIX = /^\[([^\]]+)\]\s?(.*)$/
const STEP_START = /^\s*⭐\s*Run\s+(.+?)\s*$/u
const STEP_END = /^\s*(✅|❌)\s+(Success|Failure)\s+-\s+(.+?)\s*(?:\[([0-9][0-9.]*[a-zµ]+(?:[0-9.]+[a-zµ]+)*)\])?\s*$/u
const JOB_END = /^\s*🏁\s+Job\s+(succeeded|failed)\s*$/u
const EXIT_LINE = /^\s*exitcode\s+'\d+':/
const ERROR_LINE = /^\s*(?:Error:|::error|level=error|error:)/i

/** The step name as the page shows it: act's `Main` stage is the default, so it goes. */
function getStepName(raw: string): string {
  return raw.replace(/^Main\s+/, '')
}

/** The job part of act's `Workflow/Job` bracket. */
function getJobName(key: string): string {
  const slash = key.indexOf('/')
  return slash >= 0 ? key.slice(slash + 1) : key
}

/**
 * Split act's output into lines and the jobs → steps tree they describe.
 * Jobs that run in parallel interleave their lines; each is followed on its
 * own. A trailing partial line (a chunk cut mid-line) is kept as a line.
 */
export function parseActOutput(text: string): LocalCiOutput {
  const lines: LocalCiLine[] = []
  const jobs: LocalCiJob[] = []
  const byKey = new Map<string, LocalCiJob>()
  // The step each job is inside, until its verdict line.
  const open = new Map<string, number>()
  const raw = stripAnsi(text).split(/\r?\n/)
  if (raw.length && raw[raw.length - 1] === '') raw.pop()

  for (const rawLine of raw) {
    const m = JOB_PREFIX.exec(rawLine)
    if (!m) {
      lines.push({ text: rawLine, job: null, step: null, kind: ERROR_LINE.test(rawLine) ? 'error' : 'plain' })
      continue
    }
    // act pads the bracket so parallel jobs line up: `[CI/test ]` is the job `test`.
    const key = m[1].trim()
    const body = m[2]
    let job = byKey.get(key)
    if (!job) {
      job = { key, name: getJobName(key), state: 'running', steps: [], lines: [] }
      byKey.set(key, job)
      jobs.push(job)
    }
    const index = lines.length

    const start = STEP_START.exec(body)
    if (start) {
      job.steps.push({ name: getStepName(start[1]), state: 'running', duration: null, lines: [index] })
      open.set(key, job.steps.length - 1)
      lines.push({ text: body, job: key, step: job.steps.length - 1, kind: 'start' })
      continue
    }
    const end = STEP_END.exec(body)
    const current = open.get(key)
    if (end && current !== undefined) {
      const step = job.steps[current]
      step.state = end[2] === 'Success' ? 'success' : 'failure'
      step.duration = end[4] ?? null
      step.lines.push(index)
      open.delete(key)
      lines.push({ text: body, job: key, step: current, kind: step.state === 'success' ? 'success' : 'failure' })
      continue
    }
    const jobEnd = JOB_END.exec(body)
    if (jobEnd) {
      job.state = jobEnd[1] === 'succeeded' ? 'success' : 'failure'
      job.lines.push(index)
      lines.push({ text: body, job: key, step: null, kind: 'job-end' })
      continue
    }
    const kind: LocalCiLineKind = ERROR_LINE.test(body) || EXIT_LINE.test(body) ? 'error' : 'plain'
    if (current !== undefined) {
      job.steps[current].lines.push(index)
      lines.push({ text: body, job: key, step: current, kind })
    } else {
      job.lines.push(index)
      lines.push({ text: body, job: key, step: null, kind })
    }
  }
  return { lines, jobs }
}

/** The first job that failed and, when act named it, the step inside it that did. */
export function getFirstFailure(out: LocalCiOutput): { job: LocalCiJob; step: LocalCiStep | null } | null {
  for (const job of out.jobs) {
    const step = job.steps.find((s) => s.state === 'failure') ?? null
    if (step || job.state === 'failure') return { job, step }
  }
  return null
}

/** What the console shows: one job, one step of it, or everything. */
export interface LocalCiFocus {
  job: string
  step: number | null
}

/**
 * The indices of the lines the console shows, in order: the focused job or
 * step only, when one is picked, then narrowed to lines containing `query`
 * (case-insensitive).
 */
export function getConsoleLines(out: LocalCiOutput, focus: LocalCiFocus | null, query: string): number[] {
  const q = query.trim().toLowerCase()
  const picked: number[] = []
  out.lines.forEach((line, i) => {
    if (focus) {
      if (line.job !== focus.job) return
      if (focus.step !== null && line.step !== focus.step) return
    }
    if (q && !line.text.toLowerCase().includes(q)) return
    picked.push(i)
  })
  return picked
}

/**
 * The events a workflow runs on, read from its `on:` key without a YAML
 * parser: `on: push`, `on: [push, pull_request]`, or a block of event keys.
 * Empty when the key is missing or written in a shape this does not follow.
 */
export function parseWorkflowTriggers(yaml: string): string[] {
  const lines = yaml.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    // YAML 1.1 reads a bare `on` as true, so workflows sometimes quote it.
    const m = /^(?:on|'on'|"on"|true)\s*:\s*(.*?)\s*(?:#.*)?$/.exec(lines[i])
    if (!m) continue
    const inline = m[1]
    if (inline.startsWith('[')) {
      return inline
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean)
    }
    if (inline) return [inline.replace(/^['"]|['"]$/g, '')]
    // A block: the keys (or list items) one level in, until the indentation closes.
    const out: string[] = []
    let indent = -1
    for (let j = i + 1; j < lines.length; j++) {
      const line = lines[j]
      if (!line.trim() || /^\s*#/.test(line)) continue
      const lead = line.length - line.trimStart().length
      if (lead === 0) break
      if (indent < 0) indent = lead
      if (lead !== indent) continue
      const item = /^\s*(?:-\s+)?['"]?([A-Za-z_][\w-]*)['"]?\s*:?/.exec(line)
      if (item) out.push(item[1])
    }
    return out
  }
  return []
}

/** The most of a run's output the console keeps: a long build's log is megabytes. */
export const LOCAL_CI_LOG_LIMIT = 2_000_000

/**
 * The tail of `log` within the limit, cut at a line break so no line is shown
 * half — the beginning goes first, as in a terminal's scrollback.
 */
export function getLogTail(log: string, limit = LOCAL_CI_LOG_LIMIT): string {
  if (log.length <= limit) return log
  const tail = log.slice(log.length - limit)
  const nl = tail.indexOf('\n')
  return nl >= 0 ? tail.slice(nl + 1) : tail
}
