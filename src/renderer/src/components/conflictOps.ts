import { gitApi } from '../infrastructure/api'
import { getSettledPaths } from '../lib/conflictWorkspace'
import { repoActions } from '../stores/repo'
import { useUIStore } from '../stores/ui'
import { interp, t, type TranslationKey } from '../i18n'
import type { ConflictOpKind } from '../../../shared/types'

/** The button that ends the step. A rebase has more commits to go, so it continues. */
export const FINISH_KEYS: Record<ConflictOpKind, TranslationKey> = {
  merge: 'conflictWs.finishMerge',
  rebase: 'conflictWs.continueRebase',
  'cherry-pick': 'conflictWs.finishCherryPick',
  revert: 'conflictWs.finishRevert'
}

const ABORT_TITLE_KEYS: Record<ConflictOpKind, TranslationKey> = {
  merge: 'conflictWs.abortTitleMerge',
  rebase: 'conflictWs.abortTitleRebase',
  'cherry-pick': 'conflictWs.abortTitleCherryPick',
  revert: 'conflictWs.abortTitleRevert'
}

/** Ask, saying what is lost, then abort the operation. */
export function confirmConflictAbort(repoPath: string, kind: ConflictOpKind, target: string, onAborted?: () => void): void {
  const name = target || 'HEAD'
  useUIStore.getState().openModal({
    kind: 'confirm',
    danger: true,
    title: t(ABORT_TITLE_KEYS[kind]),
    message: interp(t('conflictWs.abortMessage'), { target: name }),
    highlight: [name],
    confirmLabel: t('conflict.abort'),
    onConfirm: () => {
      void repoActions.conflictAbort(repoPath, kind).then((ok) => ok && onAborted?.())
    }
  })
}

const NAMED_FILES = 5

/**
 * Mark conflicted files as resolved, as they are on disk. Asks first when any of
 * them is not settled — markers still in it, or a side nobody chose — naming
 * them: staging is how such a file reaches a commit.
 */
export async function markConflictsResolved(repoPath: string, files: string[]): Promise<void> {
  // Reading every conflicted file can take a moment in a large merge: show it.
  const ui = useUIStore.getState()
  ui.beginInflight()
  // A failed read counts every file as unsettled: it asks, never marks blind.
  const overview = await gitApi.conflictOverview(repoPath).catch(() => null).finally(() => ui.endInflight())
  const settled = new Set(getSettledPaths(overview?.files ?? []))
  const open = files.filter((f) => !settled.has(f))
  const mark = (): void => void repoActions.conflictMarkResolved(repoPath, files)
  if (open.length === 0) return mark()
  const named = open.slice(0, NAMED_FILES)
  useUIStore.getState().openModal({
    kind: 'confirm',
    danger: true,
    title: t('conflict.markOpenTitle'),
    message: interp(t('conflict.markOpenMessage'), {
      n: open.length,
      files: named.join(', ') + (open.length > named.length ? '…' : '')
    }),
    highlight: named,
    confirmLabel: t('conflict.markOpenConfirm'),
    onConfirm: mark
  })
}
