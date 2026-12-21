import type { FileEntry } from '../../../shared/types'
import { menuActionIcon } from '../lib/menuActionIcons'
import { repoActions } from '../stores/repo'
import { useUIStore, type MenuItem } from '../stores/ui'
import { t } from '../i18n'

/** Stash every change, after asking for an optional message: the toolbar's, the composer's and the graph's way. */
export function promptStashAll(repoPath: string): void {
  useUIStore.getState().openModal({
    kind: 'input',
    title: t('stash.title'),
    label: t('stash.msgLabel'),
    placeholder: t('stash.msgPlaceholder'),
    allowEmpty: true,
    submitLabel: t('stash.submit'),
    onSubmit: (msg) => void repoActions.stash(repoPath, msg.trim() || undefined)
  })
}

/**
 * The graph's right-click on the working-tree row: what the commit panel offers
 * for every change at once, without opening it. Conflicted files are left out,
 * as Stage all and Discard everything leave them out there.
 */
export function getWipMenu(
  repoPath: string,
  staged: FileEntry[],
  unstaged: FileEntry[],
  conflicted: FileEntry[],
  branch: string | undefined
): MenuItem[] {
  const { openModal } = useUIStore.getState()
  // git refuses to stash while a conflict is open: say why rather than fail.
  const stashBlocked = conflicted.length > 0
  const stashTitle = stashBlocked ? t('wip.stashBlockedByConflicts') : undefined
  return [
    {
      ...menuActionIcon('stashFile'),
      label: t('stash.allChanges'),
      disabled: stashBlocked,
      title: stashTitle,
      onClick: () => promptStashAll(repoPath)
    },
    {
      ...menuActionIcon('stashFile'),
      label: t('stash.selectedFiles'),
      disabled: stashBlocked,
      title: stashTitle,
      onClick: () => openModal({ kind: 'stash-partial', repoPath })
    },
    { separator: true },
    {
      ...menuActionIcon('stageFile'),
      label: t('composer.stageAll'),
      disabled: unstaged.length === 0,
      onClick: () => void repoActions.stageAll(repoPath)
    },
    {
      ...menuActionIcon('unstageFile'),
      label: t('composer.unstageAll'),
      disabled: staged.length === 0,
      onClick: () => void repoActions.unstageAll(repoPath)
    },
    { separator: true },
    {
      ...menuActionIcon('createBranch'),
      label: t('wip.createBranchWithChanges'),
      title: t('wip.createBranchWithChangesTitle'),
      onClick: () => openModal({ kind: 'create-branch', path: repoPath, currentBranch: branch })
    },
    { separator: true },
    {
      ...menuActionIcon('discardChanges'),
      label: t('wip.discardAll'),
      danger: true,
      disabled: staged.length + unstaged.length === 0,
      // Confirms, naming what is lost, and keeps the content for Undo.
      onClick: () => void repoActions.discardChanges(repoPath, [...staged, ...unstaged], { all: true })
    }
  ]
}
