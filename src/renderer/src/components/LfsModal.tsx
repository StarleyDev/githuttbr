import { useCallback, useEffect, useMemo, useState } from 'react'
import { Boxes, Loader2, Plus, CircleMinus, Download, Trash, AlertTriangle, Lock, Unlock } from 'lucide-react'
import type { LfsInfo, LfsLock } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { timeAgo } from '../lib/timeAgo'
import { formatBytes } from '../lib/fileSize'
import { getLfsSummary, getTrackingPattern, isStaleLock } from '../lib/lfsView'
import { useT, interp, type TranslationKey } from '../i18n'
import { LfsFilesTab } from './LfsFilesTab'

type LfsTab = 'files' | 'patterns' | 'locks' | 'storage'

const TABS: { id: LfsTab; labelKey: TranslationKey }[] = [
  { id: 'files', labelKey: 'lfs.tabFiles' },
  { id: 'patterns', labelKey: 'lfs.tabPatterns' },
  { id: 'locks', labelKey: 'lfs.tabLocks' },
  { id: 'storage', labelKey: 'lfs.tabStorage' }
]

/**
 * The Git LFS manager: what the repository keeps in LFS, what of it is here or
 * only a pointer, and the patterns, locks and local storage behind it — one tab
 * each, in the large dialog the Git flow uses.
 */
export function LfsModal({ repoPath, initialTab }: { repoPath: string; initialTab?: LfsTab }): React.JSX.Element {
  const toast = useUIStore((s) => s.toast)
  const t = useT()
  const [tab, setTab] = useState<LfsTab>(initialTab ?? 'files')
  const [info, setInfo] = useState<LfsInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [pattern, setPattern] = useState('')
  // Locks live on the server: asked for on demand, never polled.
  const [locks, setLocks] = useState<LfsLock[] | null>(null)
  const [locksLoading, setLocksLoading] = useState(false)

  const load = useCallback(async (): Promise<void> => {
    setInfo(await gitApi.lfsInfo(repoPath))
  }, [repoPath])
  useEffect(() => {
    void load()
      .catch(() => setInfo(null))
      .finally(() => setLoading(false))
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
  const lockFiles = (paths: string[]): void =>
    void run(
      async () => {
        for (const p of paths) await gitApi.lfsLock(repoPath, p)
        setLocks(await gitApi.lfsLocks(repoPath))
      },
      paths.length === 1 ? interp(t('lfs.locked'), { path: paths[0] }) : interp(t('lfs.lockedMany'), { n: paths.length })
    )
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

  // Opened from the composer's lock warning: the locks are what was asked for.
  useEffect(() => {
    if (initialTab === 'locks') void loadLocks()
    // Once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [lockFilter, setLockFilter] = useState<'all' | 'mine' | 'theirs'>('all')
  const shownLocks = (locks ?? []).filter((l) => (lockFilter === 'all' ? true : lockFilter === 'mine' ? l.ours : !l.ours))
  const askToRelease = (lock: LfsLock): void => {
    void navigator.clipboard.writeText(interp(t('lfs.askReleaseText'), { owner: lock.owner || '', path: lock.path }))
    toast('success', t('lfs.askReleaseCopied'))
  }

  const track = (): void => {
    const p = pattern.trim()
    if (!p) return
    setPattern('')
    void run(() => gitApi.lfsTrack(repoPath, p), interp(t('lfs.tracked'), { pattern: p }))
  }

  const files = useMemo(() => info?.files ?? [], [info])
  const summary = useMemo(() => getLfsSummary(files), [files])
  const size = (n: number): string => (summary.hasSizes ? formatBytes(n) : '—')
  // Per pattern: the files it tracks (the last matching line wins, as in git).
  const perPattern = useMemo(() => {
    const m = new Map<string, { n: number; bytes: number }>()
    for (const f of files) {
      const p = getTrackingPattern(info?.patterns ?? [], f.path)
      if (!p) continue
      const e = m.get(p) ?? { n: 0, bytes: 0 }
      e.n++
      e.bytes += f.size ?? 0
      m.set(p, e)
    }
    return m
  }, [files, info])

  const header = (
    <div className="lfs-head">
      <h3>
        <Boxes size={16} aria-hidden="true" /> {t('lfs.title')}
      </h3>
    </div>
  )

  if (loading || !info || !info.installed) {
    return (
      <div className="lfs-manager">
        {header}
        {loading ? (
          <div className="lfs-empty">
            <Loader2 size={15} className="spin" /> {t('lfs.loading')}
          </div>
        ) : !info ? (
          <div className="lfs-empty">{t('lfs.error')}</div>
        ) : (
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
        )}
      </div>
    )
  }

  const mine = locks?.filter((l) => l.ours).length ?? 0
  return (
    <div className="lfs-manager">
      {header}
      <div className="lfs-summary">
        <div className="lfs-card">
          <span className="lfs-card-label">{t('lfs.sumRepo')}</span>
          <strong>{size(summary.bytes)}</strong>
          <span className="lfs-muted">{interp(t('lfs.sumRepoSub'), { n: summary.count, p: info.patterns.length })}</span>
        </div>
        <div className="lfs-card">
          <span className="lfs-card-label">{t('lfs.sumDownloaded')}</span>
          <strong className="lfs-ok">{size(summary.downloadedBytes)}</strong>
          <span className="lfs-muted">{interp(t('lfs.sumFiles'), { n: summary.downloadedCount })}</span>
        </div>
        <div className="lfs-card">
          <span className="lfs-card-label">{t('lfs.sumPointer')}</span>
          <strong>{size(summary.pointerBytes)}</strong>
          <span className="lfs-muted">{interp(t('lfs.sumPointerSub'), { n: summary.pointerCount })}</span>
        </div>
        <div className="lfs-card">
          <span className="lfs-card-label">{t('lfs.locks')}</span>
          <strong className="lfs-warn">{locks ? locks.length : '—'}</strong>
          <span className="lfs-muted">
            {locks ? interp(t('lfs.sumLocksSub'), { mine, theirs: locks.length - mine }) : t('lfs.sumLocksUnknown')}
          </span>
        </div>
      </div>

      <nav className="lfs-tabs" role="tablist" aria-label={t('lfs.title')}>
        {TABS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            className={`right-panel-tab${tab === x.id ? ' active' : ''}`}
            onClick={() => setTab(x.id)}
          >
            {t(x.labelKey)}
          </button>
        ))}
      </nav>

      <div className="lfs-body">
        {tab === 'files' &&
          (files.length === 0 ? (
            <p className="lfs-hint">{t('lfs.noTracking')}</p>
          ) : (
            <LfsFilesTab
              repoPath={repoPath}
              files={files}
              patterns={info.patterns}
              locks={locks}
              busy={busy}
              onDownload={(paths) =>
                void run(() => gitApi.lfsPullPaths(repoPath, paths), interp(t('lfs.downloadedSelected'), { n: paths.length }))
              }
              onLock={lockFiles}
            />
          ))}

        {tab === 'patterns' && (
          <div className="lfs-pane">
            {!info.enabled && <p className="lfs-hint">{t('lfs.noTracking')}</p>}
            <div className="lfs-track-add">
              <input
                className="modal-input"
                placeholder={t('lfs.patternPlaceholder')}
                aria-label={t('lfs.patternPlaceholder')}
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') track()
                }}
              />
              <button className="btn primary small" onClick={track} disabled={busy || !pattern.trim()}>
                <Plus size={13} /> {t('lfs.track')}
              </button>
            </div>
            {info.patterns.length > 0 && (
              <div className="lfs-list">
                {info.patterns.map((p) => {
                  const e = perPattern.get(p)
                  return (
                    <div key={p} className="lfs-row">
                      <code className="lfs-pattern">{p}</code>
                      <span className={`lfs-muted${e ? '' : ' lfs-warn'}`}>
                        {e ? interp(t('lfs.patternFiles'), { n: e.n, size: size(e.bytes) }) : t('lfs.patternNone')}
                      </span>
                      <span className="crp-gap" />
                      <button
                        className="icon-btn danger"
                        title={t('lfs.untrackTitle')}
                        aria-label={t('lfs.untrackTitle')}
                        onClick={() => void run(() => gitApi.lfsUntrack(repoPath, p), interp(t('lfs.untracked'), { pattern: p }))}
                        disabled={busy}
                      >
                        <CircleMinus size={14} />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'locks' && (
          <div className="lfs-pane">
            <div className="lfs-section-title">
              {t('lfs.locks')} {locks && <span className="lfs-count">{locks.length}</span>}
              <span className="crp-gap" />
              <button className="btn ghost tiny" onClick={() => void loadLocks()} disabled={locksLoading || busy}>
                {locksLoading ? <Loader2 size={12} className="spin" /> : <Lock size={12} />}{' '}
                {t(locks ? 'lfs.refreshLocks' : 'lfs.checkLocks')}
              </button>
            </div>
            {locks && locks.length > 0 && (
              <div className="lfs-toolbar lfs-toolbar-flat">
                {(['all', 'mine', 'theirs'] as const).map((f) => (
                  <button key={f} type="button" className={`crp-pill${lockFilter === f ? ' active' : ''}`} onClick={() => setLockFilter(f)}>
                    {t(f === 'all' ? 'lfs.locksAll' : f === 'mine' ? 'lfs.locksMine' : 'lfs.locksTheirs')}{' '}
                    <span className="crp-pill-count">
                      {f === 'all' ? locks.length : locks.filter((l) => (f === 'mine' ? l.ours : !l.ours)).length}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {locks === null ? (
              <p className="lfs-hint">{t('lfs.locksHint')}</p>
            ) : locks.length === 0 ? (
              <p className="lfs-hint">{t('lfs.noLocks')}</p>
            ) : (
              <div className="lfs-list">
                {shownLocks.map((l) => {
                  const ago = timeAgo(l.lockedAt ? Date.parse(l.lockedAt) || null : null, Date.now())
                  const stale = isStaleLock(l.lockedAt, Date.now())
                  return (
                    <div key={l.id} className={`lfs-row${stale ? ' lfs-row-stale' : ''}`}>
                      <Lock size={12} className={l.ours ? 'lfs-lock-ours' : 'lfs-lock-theirs'} />
                      <code className="lfs-file" title={l.path}>
                        {l.path}
                      </code>
                      <span className="lfs-lock-owner">
                        {l.ours ? t('lfs.lockYours') : l.owner}
                        {ago && ` · ${interp(t(ago.key), { n: ago.n })}`}
                      </span>
                      {stale && <span className="lfs-badge lfs-badge-lock" title={t('lfs.staleLockTitle')}>{t('lfs.staleLock')}</span>}
                      {!l.ours && (
                        <button type="button" className="btn ghost tiny" onClick={() => askToRelease(l)}>
                          {t('lfs.askRelease')}
                        </button>
                      )}
                      <button className="icon-btn" title={t('lfs.unlock')} aria-label={t('lfs.unlock')} onClick={() => unlockFile(l)} disabled={busy}>
                        <Unlock size={14} />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'storage' && (
          <div className="lfs-pane">
            <p className="lfs-hint">{t('lfs.storageHint')}</p>
            <div className="lfs-storage-actions">
              <button className="btn ghost" onClick={() => void run(() => gitApi.lfsPull(repoPath), t('lfs.pulled'))} disabled={busy}>
                <Download size={14} /> {t('lfs.pullObjects')}
              </button>
              <button className="btn ghost" onClick={() => void run(() => gitApi.lfsPrune(repoPath), t('lfs.pruned'))} disabled={busy}>
                <Trash size={14} /> {t('lfs.prune')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
