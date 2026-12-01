import { create } from 'zustand'
import { trimRepoPath } from '../../../shared/repoPathKey'
import { addErrorEntry, parseErrorHistory, type ErrorEntry } from '../lib/errorHistory'

// The last errors each repository showed, so one read too late from its toast
// can still be read, copied and acted on. Kept on this machine only, per
// repository, a handful each (lib/errorHistory.ts).
const STORAGE_KEY = 'githuttbr-error-history'

function load(): Record<string, ErrorEntry[]> {
  try {
    return parseErrorHistory(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'))
  } catch {
    return {}
  }
}

function save(history: Record<string, ErrorEntry[]>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
  } catch {
    /* ignore quota errors */
  }
}

let seq = 0

interface ErrorHistoryState {
  byRepo: Record<string, ErrorEntry[]>
  addError(repoPath: string, message: string): void
  removeError(repoPath: string, id: string): void
  clearErrors(repoPath: string): void
}

export const useErrorHistoryStore = create<ErrorHistoryState>((set, get) => {
  const write = (repoPath: string, list: ErrorEntry[]): void => {
    const byRepo = { ...get().byRepo }
    if (list.length) byRepo[repoPath] = list
    else delete byRepo[repoPath]
    set({ byRepo })
    save(byRepo)
  }
  return {
    byRepo: load(),
    addError: (repoPath, message) => {
      const key = trimRepoPath(repoPath)
      if (!key) return
      const at = Date.now()
      write(key, addErrorEntry(get().byRepo[key] ?? [], message, at, `${at}-${++seq}`))
    },
    removeError: (repoPath, id) => {
      const key = trimRepoPath(repoPath)
      write(key, (get().byRepo[key] ?? []).filter((e) => e.id !== id))
    },
    clearErrors: (repoPath) => write(trimRepoPath(repoPath), [])
  }
})

/** The errors kept for one repository, newest first. */
export function useRepoErrors(repoPath: string): ErrorEntry[] | undefined {
  const key = trimRepoPath(repoPath)
  return useErrorHistoryStore((s) => s.byRepo[key])
}
