import { create } from 'zustand'
import type { BisectStatus } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'

/** A `git bisect run` in progress or just ended, kept for the session. */
export interface BisectRun {
  running: boolean
  /** The command's output, the last 20 000 characters of it. */
  output: string
}

export const EMPTY_BISECT_RUN: BisectRun = { running: false, output: '' }

interface BisectRunState {
  runs: Record<string, BisectRun>
  /** Run `command` at every step of `repoPath`'s bisect; resolves with git's verdict. */
  startBisectRun: (repoPath: string, command: string) => Promise<BisectStatus>
  clearBisectRun: (repoPath: string) => void
}

// The output channel names no repository: it belongs to the run started last.
let streamingRepo: string | null = null
let listening = false

/**
 * The run lives here, not in the page: a search that takes minutes outlasts a
 * look at the graph, and coming back must find it still running, with its
 * output — not an idle page that would start a second run behind the first.
 */
export const useBisectRunStore = create<BisectRunState>((set, get) => ({
  runs: {},
  startBisectRun: async (repoPath, command) => {
    if (!listening) {
      listening = true
      gitApi.onBisectOutput((chunk) => {
        const repo = streamingRepo
        if (!repo) return
        const prev = get().runs[repo] ?? EMPTY_BISECT_RUN
        set((s) => ({ runs: { ...s.runs, [repo]: { ...prev, output: (prev.output + chunk).slice(-20000) } } }))
      })
    }
    streamingRepo = repoPath
    set((s) => ({ runs: { ...s.runs, [repoPath]: { running: true, output: '' } } }))
    try {
      return await gitApi.bisectRunScript(repoPath, command)
    } finally {
      const prev = get().runs[repoPath] ?? EMPTY_BISECT_RUN
      set((s) => ({ runs: { ...s.runs, [repoPath]: { ...prev, running: false } } }))
    }
  },
  clearBisectRun: (repoPath) =>
    set((s) => {
      const runs = { ...s.runs }
      delete runs[repoPath]
      return { runs }
    })
}))
