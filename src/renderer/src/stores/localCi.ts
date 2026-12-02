import { create } from 'zustand'
import type { LocalCiSweepProgress } from '../../../shared/localCi'
import { localCiApi } from '../infrastructure/api'
import { interp, t } from '../i18n'
import { useRepoStore } from './repo'
import { useUIStore } from './ui'
import { getLogTail } from '../lib/localCiOutput'

// The Local CI page's run state, per repository. In a store rather than in the
// page because a run outlives the page being on screen: act keeps going in
// main while the user looks at the graph, and coming back must find its output.

export interface LocalCiSweepRow {
  sha: string
  subject: string
  state: 'pending' | 'running' | 'pass' | 'fail'
  /** The commit's own output, kept once its run is over so it can be shown again. */
  log?: string
}

export interface LocalCiRun {
  workflow: string
  running: boolean
  /** act's exit code; null while running, or when the run was stopped. */
  exit: number | null
  startedAt: number
  finishedAt: number | null
  /** The commit a range run is testing; null for a run of the working tree. */
  sha: string | null
}

export interface LocalCiSession {
  /** The workflow file picked in the page's bar ('' until the list arrives). */
  workflow: string
  /** The console: the current (or last) run's raw output. */
  log: string
  run: LocalCiRun | null
  /** "Test a commit or range": the spec, its budget, and the commits it resolved to. */
  spec: string
  budget: number
  rows: LocalCiSweepRow[] | null
  rangeTotal: number
  sweepBusy: boolean
}

export const EMPTY_LOCAL_CI_SESSION: LocalCiSession = {
  workflow: '',
  log: '',
  run: null,
  spec: '',
  budget: 5,
  rows: null,
  rangeTotal: 0,
  sweepBusy: false
}

interface LocalCiState {
  sessions: Record<string, LocalCiSession>
  setLocalCiSession(repoPath: string, patch: Partial<LocalCiSession>): void
  startLocalCiRun(repoPath: string): Promise<void>
  stopLocalCiRun(repoPath: string): void
  previewSweepRange(repoPath: string): Promise<void>
  startSweep(repoPath: string): Promise<void>
  /** Bring a finished range commit's output back into the console. */
  showSweepRowLog(repoPath: string, sha: string): void
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function getSession(repoPath: string): LocalCiSession {
  return useLocalCiStore.getState().sessions[repoPath] ?? EMPTY_LOCAL_CI_SESSION
}

/** Re-read the verdict notes into the repo store, so the graph's badges and the History tab follow. */
async function refreshVerdicts(repoPath: string): Promise<void> {
  const v = await localCiApi.verdicts(repoPath).catch(() => null)
  if (v) useRepoStore.getState().patch(repoPath, { localCiVerdicts: v })
}

export const useLocalCiStore = create<LocalCiState>((set, get) => ({
  sessions: {},

  setLocalCiSession: (repoPath, patch) =>
    set((s) => ({ sessions: { ...s.sessions, [repoPath]: { ...(s.sessions[repoPath] ?? EMPTY_LOCAL_CI_SESSION), ...patch } } })),

  startLocalCiRun: async (repoPath) => {
    const { workflow } = getSession(repoPath)
    if (!workflow) return
    const toast = useUIStore.getState().toast
    get().setLocalCiSession(repoPath, {
      log: '',
      run: { workflow, running: true, exit: null, startedAt: Date.now(), finishedAt: null, sha: null }
    })
    try {
      const exit = await localCiApi.run(repoPath, workflow)
      const run = getSession(repoPath).run
      get().setLocalCiSession(repoPath, {
        run: run ? { ...run, running: false, exit, finishedAt: Date.now() } : null
      })
      // Pin the verdict to HEAD so the graph remembers it — only when the tree
      // is clean, because a dirty run tested something no commit contains.
      if (exit !== null) {
        const rec = await localCiApi.record(repoPath, workflow, exit === 0).catch(() => null)
        if (rec && !rec.recorded) toast('info', t('localCi.notRecorded'))
        if (rec?.recorded) await refreshVerdicts(repoPath)
      }
    } catch (err) {
      get().setLocalCiSession(repoPath, { run: null })
      toast('error', errorText(err))
    }
  },

  stopLocalCiRun: (repoPath) => {
    void localCiApi.cancel(repoPath)
  },

  previewSweepRange: async (repoPath) => {
    const { spec, budget } = getSession(repoPath)
    try {
      const r = await localCiApi.resolveRange(repoPath, spec, budget)
      get().setLocalCiSession(repoPath, {
        rangeTotal: r.total,
        rows: r.shas.map((sha) => ({ sha, subject: r.subjects[sha] ?? '', state: 'pending' as const }))
      })
    } catch (err) {
      get().setLocalCiSession(repoPath, { rows: null })
      useUIStore.getState().toast('error', errorText(err))
    }
  },

  startSweep: async (repoPath) => {
    const { rows, workflow } = getSession(repoPath)
    if (!rows || rows.length === 0 || !workflow) return
    const toast = useUIStore.getState().toast
    get().setLocalCiSession(repoPath, {
      sweepBusy: true,
      log: '',
      run: null,
      rows: rows.map((r) => ({ sha: r.sha, subject: r.subject, state: 'pending' as const }))
    })
    try {
      const result = await localCiApi.sweep(repoPath, workflow, rows.map((r) => r.sha))
      const pass = result.results.filter((r) => r.ok).length
      toast(
        result.aborted ? 'info' : pass === result.results.length ? 'success' : 'error',
        interp(t('localCi.sweepDone'), { pass, fail: result.results.length - pass })
      )
      await refreshVerdicts(repoPath)
    } catch (err) {
      toast('error', errorText(err))
    } finally {
      get().setLocalCiSession(repoPath, { sweepBusy: false })
    }
  },

  showSweepRowLog: (repoPath, sha) => {
    const session = getSession(repoPath)
    const row = session.rows?.find((r) => r.sha === sha)
    if (!row || row.log === undefined || session.sweepBusy) return
    get().setLocalCiSession(repoPath, {
      log: row.log,
      run: {
        workflow: session.workflow,
        running: false,
        exit: row.state === 'pass' ? 0 : 1,
        startedAt: 0,
        finishedAt: null,
        sha
      }
    })
  }
}))

/** Each commit of a range run gets a console of its own: the last one's output is filed on its row. */
function applySweepProgress(p: LocalCiSweepProgress): void {
  const store = useLocalCiStore.getState()
  const session = store.sessions[p.repoPath]
  if (!session?.rows) return
  if (p.phase === 'start') {
    store.setLocalCiSession(p.repoPath, {
      log: '',
      run: { workflow: session.workflow, running: true, exit: null, startedAt: Date.now(), finishedAt: null, sha: p.sha },
      rows: session.rows.map((r) => (r.sha === p.sha ? { ...r, state: 'running' } : r))
    })
    return
  }
  store.setLocalCiSession(p.repoPath, {
    run: session.run ? { ...session.run, running: false, exit: p.exit ?? null, finishedAt: Date.now() } : null,
    rows: session.rows.map((r) => (r.sha === p.sha ? { ...r, state: p.ok ? 'pass' : 'fail', log: session.log } : r))
  })
}

let listening = false

/**
 * Subscribe once, for the app's lifetime, to act's output and range progress.
 * Not per page: output that arrives while the page is off screen still has to
 * land in its console.
 */
export function listenToLocalCiOutput(): void {
  if (listening) return
  listening = true
  localCiApi.onData((p) => {
    const store = useLocalCiStore.getState()
    const session = store.sessions[p.repoPath]
    if (!session) return
    store.setLocalCiSession(p.repoPath, { log: getLogTail(session.log + p.chunk) })
  })
  localCiApi.onSweepProgress(applySweepProgress)
}
