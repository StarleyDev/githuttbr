/**
 * The branch cleanup page's worktree section, as pure logic: which linked
 * worktrees can go, which are held back and why, and what is ticked when the
 * page opens. No React, no IPC — the page and the tests share it.
 *
 * Stricter than the branch rules on purpose: removing a worktree deletes a
 * folder, and its ignored files (.env, node_modules, build output) are not
 * something git counts or an undo brings back.
 */
import type { TranslationKey } from '../i18n'
import type {
  BranchInfo,
  WorktreeCleanupCandidate,
  WorktreeCleanupRequest,
  WorktreeCleanupResult,
  WorktreeInfo
} from '../../../shared/types'

/** Why a listed worktree cannot be ticked. Checked in this order; the first one wins. */
export type WorktreeHold = 'locked' | 'open' | 'changes'

export interface WorktreeCleanupRow {
  worktree: WorktreeCleanupCandidate
  /** What keeps it from being removed here, or null when it can be. */
  hold: WorktreeHold | null
  /** Ticked when the page opens: removable, and its branch has no commits of its own. */
  recommended: boolean
  /** The branch goes too: removable, a branch is checked out, and it has no commits of its own. */
  deletesBranch: boolean
}

const HOLD_KEYS: Record<WorktreeHold, TranslationKey> = {
  locked: 'worktreeCleanup.holdLocked',
  open: 'worktreeCleanup.holdOpen',
  changes: 'worktreeCleanup.holdChanges'
}

/** The dictionary key that says why a worktree is held back. */
export function getWorktreeHoldKey(hold: WorktreeHold): TranslationKey {
  return HOLD_KEYS[hold]
}

/** Paths compare without a trailing slash: tabs and git's list do not always agree on one. */
export function normalizeWorktreePath(path: string): string {
  return path.replace(/[/\\]+$/, '')
}

/**
 * The rows of the section, missing folders last. `openPaths` are the folders
 * open in a tab: removing one would leave the tab pointing at nothing.
 */
export function getWorktreeCleanupRows(
  worktrees: WorktreeCleanupCandidate[],
  openPaths: Set<string>
): { removable: WorktreeCleanupRow[]; missing: WorktreeCleanupCandidate[] } {
  const open = new Set([...openPaths].map(normalizeWorktreePath))
  const removable: WorktreeCleanupRow[] = []
  const missing: WorktreeCleanupCandidate[] = []
  for (const w of worktrees) {
    if (w.missing) {
      // Locked ones are skipped by `git worktree prune`, and an unplugged
      // drive looks exactly like a deleted folder: not offered at all.
      if (!w.locked) missing.push(w)
      continue
    }
    const hold: WorktreeHold | null = w.locked
      ? 'locked'
      : open.has(normalizeWorktreePath(w.path))
        ? 'open'
        : w.changes > 0
          ? 'changes'
          : null
    const deletesBranch = hold === null && w.branch !== null && w.uniqueCommits === 0
    removable.push({ worktree: w, hold, recommended: deletesBranch, deletesBranch })
  }
  // What can go first: the ticked ones, then those that keep their branch, then
  // the held ones — each group in the order git listed them.
  const rank = (r: WorktreeCleanupRow): number => (r.recommended ? 0 : r.hold === null ? 1 : 2)
  removable.sort((a, b) => rank(a) - rank(b))
  return { removable, missing }
}

/** The paths ticked when the page opens. */
export function getDefaultWorktreeSelection(rows: WorktreeCleanupRow[]): Set<string> {
  return new Set(rows.filter((r) => r.recommended).map((r) => r.worktree.path))
}

/** The requests for the ticked rows; a held row is never sent, ticked or not. */
export function getWorktreeCleanupRequests(rows: WorktreeCleanupRow[], selected: Set<string>): WorktreeCleanupRequest[] {
  return rows
    .filter((r) => r.hold === null && selected.has(r.worktree.path))
    .map((r) => ({ path: r.worktree.path, branch: r.worktree.branch, head: r.worktree.head, deleteBranch: r.deletesBranch }))
}

/** What the confirm states: how many worktrees, how many branches go with them, which branches stay. */
export function getWorktreeConfirmSummary(
  rows: WorktreeCleanupRow[],
  selected: Set<string>
): { worktrees: number; branches: number; keptBranches: string[] } {
  const chosen = rows.filter((r) => r.hold === null && selected.has(r.worktree.path))
  return {
    worktrees: chosen.length,
    branches: chosen.filter((r) => r.deletesBranch).length,
    keptBranches: chosen.filter((r) => !r.deletesBranch && r.worktree.branch).map((r) => r.worktree.branch as string)
  }
}

/** Removed, refused and failed, for the toast after a cleanup. */
export function tallyWorktreeResults(results: WorktreeCleanupResult[]): {
  removed: number
  branches: number
  refused: number
  failed: number
} {
  return {
    removed: results.filter((r) => r.status === 'removed').length,
    branches: results.filter((r) => r.branchDeleted).length,
    refused: results.filter((r) => r.status === 'refused').length,
    failed: results.filter((r) => r.status === 'failed').length
  }
}

/** The last folder of a worktree path: how a row is named. */
export function getWorktreeFolderName(path: string): string {
  const parts = normalizeWorktreePath(path).split(/[/\\]/)
  return parts[parts.length - 1] || path
}

/**
 * Linked worktrees whose branch is already merged into the checked-out branch,
 * for the sidebar's hint that the cleanup page has something for them. Read
 * from what the sidebar already holds — no git call — so it is a hint, not the
 * cleanup's verdict: "gone" needs a fetch the sidebar does not track, and a
 * fresh branch still at the current tip is not counted.
 */
export function countMergedWorktrees(worktrees: WorktreeInfo[], locals: BranchInfo[]): number {
  const current = locals.find((b) => b.isCurrent)
  const byName = new Map(locals.map((b) => [b.name, b]))
  return worktrees.filter((w) => {
    if (w.isMain || w.isCurrent || w.prunable || !w.branch) return false
    const b = byName.get(w.branch)
    return !!b && b.mergedIntoCurrent && !b.isCurrent && b.sha !== current?.sha
  }).length
}
