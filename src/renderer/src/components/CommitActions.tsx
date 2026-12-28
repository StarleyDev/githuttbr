import { GitBranchPlus, MoreHorizontal, Undo2 } from 'lucide-react'
import { interp, useT } from '../i18n'
import { repoActions } from '../stores/repo'
import { useUIStore } from '../stores/ui'

/**
 * What can be done with the commit on show, said in words. The two most wanted
 * have a button; the rest is the menu the graph opens with a right click, which
 * nobody finds without being told.
 */
export function CommitActions({
  repoPath,
  hash,
  inGraph
}: {
  repoPath: string
  hash: string
  /** Whether the graph has loaded this commit: its menu works on the rows it holds. */
  inGraph: boolean
}): React.JSX.Element {
  const t = useT()
  const inflight = useUIStore((s) => s.inflight > 0)
  // The menu belongs to the graph: with a file or an editor over it, there is nobody to open it.
  const graphHidden = useUIStore(
    (s) =>
      s.fileView?.repoPath === repoPath ||
      s.conflictView?.repoPath === repoPath ||
      s.commitEditView?.repoPath === repoPath ||
      s.splitCommitView?.repoPath === repoPath
  )
  const createBranch = (): void =>
    useUIStore.getState().openModal({
      kind: 'input',
      title: t('modal.createBranch'),
      label: interp(t('commit.createBranchFrom'), { sha: hash.slice(0, 7) }),
      placeholder: t('commit.createBranchPlaceholder'),
      submitLabel: t('commit.createBranchSubmit'),
      onSubmit: (name) => void repoActions.createBranch(repoPath, name, hash)
    })
  return (
    <section className="commit-do" aria-label={t('commitActions.label')}>
      <div className="commit-do-row">
        <button type="button" className="btn ghost" onClick={createBranch} disabled={inflight}>
          <GitBranchPlus size={14} /> {t('commitActions.branch')}
        </button>
        <button
          type="button"
          className="btn ghost"
          title={t('commitActions.revertHint')}
          onClick={() => void repoActions.revertCommit(repoPath, hash)}
          disabled={inflight}
        >
          <Undo2 size={14} /> {t('commitActions.revert')}
        </button>
        <button
          type="button"
          className="btn ghost"
          aria-haspopup="menu"
          title={graphHidden ? t('commitActions.moreHidden') : inGraph ? undefined : t('commitActions.moreNotLoaded')}
          disabled={graphHidden || !inGraph}
          onClick={(e) => {
            const at = e.currentTarget.getBoundingClientRect()
            useUIStore.getState().requestCommitMenu({ hash, x: at.left, y: at.bottom + 4 })
          }}
        >
          <MoreHorizontal size={14} /> {t('commitActions.more')}
        </button>
      </div>
      <p className="commit-do-hint">{t('commitActions.revertHint')}</p>
    </section>
  )
}
