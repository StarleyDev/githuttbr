import { CheckCheck, GitMerge } from 'lucide-react'
import { useUIStore } from '../stores/ui'
import { repoActions, useRepoStore, type RepoData } from '../stores/repo'
import { interp, useT, type TranslationKey } from '../i18n'
import { getSettledPaths } from '../lib/conflictWorkspace'
import { useConflictOverview } from '../lib/useConflictOverview'
import type { ConflictOpKind } from '../../../shared/types'
import { confirmConflictAbort, FINISH_KEYS } from './conflictOps'

const VERB_KEYS: Record<ConflictOpKind, TranslationKey> = {
  merge: 'conflict.opMerge',
  'cherry-pick': 'conflict.opCherryPick',
  rebase: 'conflict.opRebase',
  revert: 'conflict.opRevert'
}

/**
 * The operation in progress, and the one step that comes next: resolve the
 * files, mark as resolved those settled in another editor, or finish.
 */
export function ConflictBanner({ repo }: { repo: RepoData }): React.JSX.Element | null {
  const t = useT()
  const setConflictView = useUIStore((s) => s.setConflictView)
  const select = useRepoStore((s) => s.select)
  // The conflict workspace carries its own operation bar; two would compete.
  const workspaceOpen = useUIStore((s) => s.conflictView?.repoPath === repo.path)
  const conflicted = repo.status?.conflicted ?? []
  const kind = repo.mergeState
  const overview = useConflictOverview(repo.path, !!kind && !workspaceOpen && conflicted.length > 0)
  if (!kind || workspaceOpen) return null

  const settled = new Set(getSettledPaths(overview?.files ?? []))
  const open = conflicted.filter((f) => !settled.has(f.path))
  // Only what status still lists: the two are read one after the other.
  const ready = conflicted.length - open.length
  const done = conflicted.length === 0
  const ctx = repo.conflictContext

  const message = done
    ? t(kind === 'rebase' ? 'conflict.doneRebase' : 'conflict.doneCommit')
    : [
        open.length > 0 && interp(t('conflict.toResolve'), { n: open.length }),
        ready > 0 && interp(t('conflict.settledOutside'), { n: ready })
      ]
        .filter(Boolean)
        .join(' · ')

  return (
    <div className={`conflict-banner${done ? ' done' : ''}`}>
      <GitMerge size={15} />
      <span>
        {ctx?.source && ctx?.target ? (
          <strong className="conflict-merging">
            {t(VERB_KEYS[ctx.kind])} <span className="conflict-ref src">{ctx.source}</span>{' '}
            {ctx.kind === 'rebase' ? t('conflict.onto') : t('conflict.into')}{' '}
            <span className="conflict-ref tgt">{ctx.target}</span>
          </strong>
        ) : (
          <strong>{interp(t('conflict.inProgress'), { kind: t(VERB_KEYS[kind]) })}</strong>
        )}
        {` — ${message}`}
      </span>
      <div className="conflict-banner-actions">
        <button className="btn ghost small" onClick={() => confirmConflictAbort(repo.path, kind, ctx?.target ?? '')}>
          {t('conflict.abort')}
        </button>
        {!done && (
          <button
            className={`btn ${open.length > 0 ? 'primary' : 'ghost'} small`}
            onClick={() => {
              select(repo.path, { type: 'wip' })
              setConflictView({ repoPath: repo.path, file: (open[0] ?? conflicted[0]).path })
            }}
          >
            {open.length > 0 ? t('conflict.resolveFiles') : t('conflict.reviewFiles')}
          </button>
        )}
        {ready > 0 && (
          <button
            className={`btn ${open.length > 0 ? 'ghost' : 'primary'} small`}
            title={t('conflict.stageSettledHint')}
            onClick={() => void repoActions.conflictStageSettled(repo.path)}
          >
            <CheckCheck size={13} /> {interp(t('conflict.stageSettled'), { n: ready })}
          </button>
        )}
        {done && (
          <button className="btn primary small" onClick={() => void repoActions.conflictContinue(repo.path, kind)}>
            {t(FINISH_KEYS[kind])}
          </button>
        )}
      </div>
    </div>
  )
}
