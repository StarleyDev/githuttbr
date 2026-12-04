import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import type { LfsLock } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { repoActions } from '../stores/repo'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'

/**
 * The commit composer's warning for a changed LFS file somebody else has
 * locked: committing it works, but the push is refused until the lock goes.
 * The server is asked when the set of changed files changes — not on every
 * refresh, and never while the composer is closed.
 */
export function LfsLockWarning({
  repoPath,
  changed,
  staged
}: {
  repoPath: string
  /** Every changed path, staged or not. */
  changed: string[]
  /** The staged ones, which "Leave out of the commit" unstages. */
  staged: string[]
}): React.JSX.Element | null {
  const t = useT()
  const [conflicts, setConflicts] = useState<LfsLock[]>([])
  const key = [...changed].sort().join('\n')

  useEffect(() => {
    let live = true
    const paths = key ? key.split('\n') : []
    if (!paths.length) {
      setConflicts([])
      return
    }
    gitApi
      .lfsLockConflicts(repoPath, paths)
      .then((list) => live && setConflicts(list))
      .catch(() => live && setConflicts([]))
    return () => {
      live = false
    }
  }, [repoPath, key])

  if (!conflicts.length) return null
  const stagedLocked = conflicts.map((l) => l.path).filter((p) => staged.includes(p))
  return (
    <div className="lfs-lock-warning" role="note">
      <Lock size={14} aria-hidden="true" />
      <div className="lfs-lock-warning-text">
        {conflicts.map((l) => (
          <strong key={l.id}>{interp(t('lfs.lockWarnFile'), { path: l.path, owner: l.owner || '?' })}</strong>
        ))}
        <span>{t('lfs.lockWarnBody')}</span>
        <span className="lfs-lock-warning-actions">
          {stagedLocked.length > 0 && (
            <button type="button" className="btn ghost tiny" onClick={() => void repoActions.unstage(repoPath, stagedLocked)}>
              {t('lfs.lockWarnUnstage')}
            </button>
          )}
          <button
            type="button"
            className="btn ghost tiny"
            onClick={() => useUIStore.getState().openModal({ kind: 'lfs', repoPath, tab: 'locks' })}
          >
            {t('lfs.lockWarnSee')}
          </button>
        </span>
      </div>
    </div>
  )
}
