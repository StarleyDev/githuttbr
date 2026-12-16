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
