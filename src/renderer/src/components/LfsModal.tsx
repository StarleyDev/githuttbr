import { useCallback, useEffect, useState } from 'react'
import { Boxes, Loader2, Plus, CircleMinus, Download, Trash, FileDown, AlertTriangle, MoreVertical, Lock, Unlock } from 'lucide-react'
import type { LfsInfo, LfsFile, LfsLock } from '../../../shared/types'
import { gitApi, shellApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { timeAgo } from '../lib/timeAgo'
import { useT, interp } from '../i18n'

export function LfsModal({ repoPath }: { repoPath: string }): React.JSX.Element {
  const closeModal = useUIStore((s) => s.closeModal)
  const toast = useUIStore((s) => s.toast)
  const openContextMenu = useUIStore((s) => s.openContextMenu)
  const t = useT()

  const fileMenu = (f: LfsFile, e: React.MouseEvent): void => {
    e.stopPropagation()
    const full = `${repoPath}/${f.path}`
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const lock = locks?.find((l) => l.path === f.path)
    openContextMenu(rect.right, rect.bottom + 4, [
      { label: t(shellApi.revealLabelKey), icon: <FileDown size={15} />, onClick: () => void shellApi.revealInFolder(full) },
      { label: t('lfs.openDefaultApp'), icon: <Download size={15} />, onClick: () => void shellApi.openPath(full) },
      { separator: true },
      lock
        ? { label: t('lfs.unlock'), icon: <Unlock size={15} />, onClick: () => unlockFile(lock) }
        : { label: t('lfs.lock'), icon: <Lock size={15} />, onClick: () => lockFile(f.path) }
    ])
  }

  // Locks live on the server: asked for on demand, never polled.
  const [locks, setLocks] = useState<LfsLock[] | null>(null)
  const [locksLoading, setLocksLoading] = useState(false)
  const loadLocks = async (): Promise<void> => {
    setLocksLoading(true)
    try {
      setLocks(await gitApi.lfsLocks(repoPath))
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setLocksLoading(false)
    }
  }
  const lockFile = (path: string): void =>
    void run(async () => {
      await gitApi.lfsLock(repoPath, path)
      setLocks(await gitApi.lfsLocks(repoPath))
    }, interp(t('lfs.locked'), { path }))
  const unlockFile = (lock: LfsLock): void => {
    const release = (force: boolean): void =>
      void run(async () => {
        await gitApi.lfsUnlock(repoPath, lock.path, force)
        setLocks(await gitApi.lfsLocks(repoPath))
      }, interp(t('lfs.unlocked'), { path: lock.path }))
    if (lock.ours) return release(false)
    // Someone else's lock: breaking it lets their unpushed work be overwritten.
    useUIStore.getState().openModal({
      kind: 'confirm',
      title: t('lfs.forceUnlockTitle'),
      message: interp(t('lfs.forceUnlockMessage'), { path: lock.path, owner: lock.owner || '?' }),
      confirmLabel: t('lfs.forceUnlock'),
      danger: true,
      onConfirm: () => release(true)
    })
  }

  const [info, setInfo] = useState<LfsInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [pattern, setPattern] = useState('')

  const load = useCallback(async (): Promise<void> => {
    setInfo(await gitApi.lfsInfo(repoPath))
  }, [repoPath])

  useEffect(() => {
    void load().finally(() => setLoading(false))
  }, [load])

  const run = async (fn: () => Promise<void>, ok?: string): Promise<void> => {
    setBusy(true)
    try {
      await fn()
      await load()
      if (ok) toast('success', ok)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const track = (): void => {
    const p = pattern.trim()
    if (!p) return
    setPattern('')
    void run(() => gitApi.lfsTrack(repoPath, p), interp(t('lfs.tracked'), { pattern: p }))
  }

  return (
    <>
      <h3>
        <Boxes size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
        {t('lfs.title')}
      </h3>

      {loading ? (
        <div className="lfs-empty">
          <Loader2 size={15} className="spin" /> {t('lfs.loading')}
        </div>
      ) : !info ? (
        <div className="lfs-empty">{t('lfs.error')}</div>
      ) : !info.installed ? (
        <div className="lfs-banner warn">
          <AlertTriangle size={14} />
          <span>
            {/* The link sits wherever the locale puts {link}, so the sentence keeps its own word order. */}
            {(() => {
              const [before, after = ''] = t('lfs.notInstalled').split('{link}')
              return (
                <>
                  {before}
                  <a href="#" onClick={(e) => { e.preventDefault(); void window.api.openExternal('https://git-lfs.com') }}>
                    git-lfs.com
                  </a>
                  {after}
                </>
              )
            })()}
          </span>
        </div>
      ) : (
        <>
          {!info.enabled && (
            <p className="lfs-hint">{t('lfs.noTracking')}</p>
          )}

          <div className="lfs-section-title">{t('lfs.trackedPatterns')}</div>
          <div className="lfs-track-add">
            <input
              className="modal-input"
              placeholder={t('lfs.patternPlaceholder')}
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') track()
              }}
            />
            <button className="btn ghost small" onClick={track} disabled={busy || !pattern.trim()}>
              <Plus size={13} /> {t('lfs.track')}
            </button>
          </div>
          {info.patterns.length > 0 && (
            <div className="lfs-list">
              {info.patterns.map((p) => (
                <div key={p} className="lfs-row">
                  <code className="lfs-pattern">{p}</code>
                  <button
                    className="icon-btn danger"
                    title={t('lfs.untrackTitle')}
                    onClick={() => void run(() => gitApi.lfsUntrack(repoPath, p), interp(t('lfs.untracked'), { pattern: p }))}
                    disabled={busy}
                  >
                    <CircleMinus size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {info.files.length > 0 && (
            <>
              <div className="lfs-section-title">
                {t('lfs.files')} <span className="lfs-count">{info.files.length}</span>
              </div>
              <div className="lfs-list">
                {info.files.map((f) => (
                  <div key={f.path} className="lfs-row" onContextMenu={(e) => { e.preventDefault(); fileMenu(f, e) }}>
                    <span
                      className={`lfs-state ${f.downloaded ? 'lfs-have' : 'lfs-pointer'}`}
                      title={f.downloaded ? t('lfs.downloaded') : t('lfs.pointerOnly')}
                    >
                      {f.downloaded ? <FileDown size={12} /> : '◌'}
                    </span>
                    <code className="lfs-file" title={f.path}>
                      {f.path}
                    </code>
                    <code className="lfs-oid">{f.oid.slice(0, 8)}</code>
                    <button className="icon-btn" title={t('lfs.openReveal')} onClick={(e) => fileMenu(f, e)}>
                      <MoreVertical size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="lfs-section-title">
            {t('lfs.locks')} {locks && <span className="lfs-count">{locks.length}</span>}
            <span className="crp-gap" />
            <button className="btn ghost tiny" onClick={() => void loadLocks()} disabled={locksLoading || busy}>
              {locksLoading ? <Loader2 size={12} className="spin" /> : <Lock size={12} />}{' '}
              {t(locks ? 'lfs.refreshLocks' : 'lfs.checkLocks')}
            </button>
          </div>
          {locks === null ? (
            <p className="lfs-hint">{t('lfs.locksHint')}</p>
          ) : locks.length === 0 ? (
            <p className="lfs-hint">{t('lfs.noLocks')}</p>
          ) : (
            <div className="lfs-list">
              {locks.map((l) => {
                const ago = timeAgo(l.lockedAt ? Date.parse(l.lockedAt) || null : null, Date.now())
                return (
                  <div key={l.id} className="lfs-row">
                    <Lock size={12} className={l.ours ? 'lfs-lock-ours' : 'lfs-lock-theirs'} />
                    <code className="lfs-file" title={l.path}>
                      {l.path}
                    </code>
                    <span className="lfs-lock-owner">
                      {l.ours ? t('lfs.lockYours') : l.owner}
                      {ago && ` · ${interp(t(ago.key), { n: ago.n })}`}
                    </span>
                    <button className="icon-btn" title={t('lfs.unlock')} onClick={() => unlockFile(l)} disabled={busy}>
                      <Unlock size={14} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          <div className="modal-actions lfs-actions">
            <button className="btn ghost" onClick={() => void run(() => gitApi.lfsPull(repoPath), t('lfs.pulled'))} disabled={busy}>
              <Download size={14} /> {t('lfs.pullObjects')}
            </button>
            <button className="btn ghost" onClick={() => void run(() => gitApi.lfsPrune(repoPath), t('lfs.pruned'))} disabled={busy}>
              <Trash size={14} /> {t('lfs.prune')}
            </button>
          </div>
        </>
      )}

      <div className="modal-actions">
        <button className="btn ghost" onClick={closeModal}>
          {t('rebase.cancel')}
        </button>
      </div>
    </>
  )
}
