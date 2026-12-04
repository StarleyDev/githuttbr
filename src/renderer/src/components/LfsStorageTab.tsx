import { useCallback, useEffect, useState } from 'react'
import { CloudUpload, Download, Loader2, Trash } from 'lucide-react'
import type { LfsStorage } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'
import { formatBytes } from '../lib/fileSize'

/**
 * The LFS manager's Storage tab: how much of the disk the local LFS store takes,
 * what a prune would free (shown before it runs), what the next push still has
 * to upload, and the repository's download preferences. Read when the tab
 * opens and after each action — never in the background.
 */
export function LfsStorageTab({ repoPath, onChanged }: { repoPath: string; onChanged: () => void }): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const [st, setSt] = useState<LfsStorage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [exclude, setExclude] = useState('')
  const [skipSmudge, setSkipSmudge] = useState(false)

  const load = useCallback(async (): Promise<void> => {
    setError(null)
    const next = await gitApi.lfsStorage(repoPath)
    setSt(next)
    setExclude(next.fetchExclude)
    setSkipSmudge(next.skipSmudge)
  }, [repoPath])
  useEffect(() => {
    // A failed read says so, with a retry: never a spinner that does not end.
    void load().catch((err) => setError(err instanceof Error ? err.message : String(err)))
  }, [load])

  const run = async (fn: () => Promise<void>, ok: string): Promise<void> => {
    setBusy(true)
    try {
      await fn()
      await load()
      onChanged()
      toast('success', ok)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  if (error && !st) {
    return (
      <div className="lfs-pane">
        <div className="lfs-banner warn">{interp(t('lfs.storageError'), { error })}</div>
        <span className="lfs-card-actions">
          <button
            type="button"
            className="btn ghost small"
            onClick={() => void load().catch((err) => setError(err instanceof Error ? err.message : String(err)))}
          >
            {t('lfs.retry')}
          </button>
        </span>
      </div>
    )
  }

  if (!st) {
    return (
      <div className="lfs-empty">
        <Loader2 size={15} className="spin" /> {t('lfs.loading')}
      </div>
    )
  }

  const pendingBytes = (st.pending ?? []).reduce((n, p) => n + p.bytes, 0)
  const keptBytes = Math.max(0, st.localBytes - st.prunableBytes - pendingBytes)
  const pct = (n: number): string => `${st.localBytes ? (n / st.localBytes) * 100 : 0}%`
  const prefsChanged = exclude.trim() !== st.fetchExclude || skipSmudge !== st.skipSmudge

  return (
    <div className="lfs-pane lfs-storage">
      <section className="lfs-card lfs-storage-usage">
        <div className="lfs-storage-total">
          <span className="lfs-card-label">{t('lfs.storageUsed')}</span>
          <strong>{formatBytes(st.localBytes)}</strong>
          <span className="lfs-muted">{interp(t('lfs.sumFiles'), { n: st.localObjects })}</span>
        </div>
        <div className="lfs-storage-bar" role="img" aria-label={t('lfs.storageUsed')}>
          <span className="lfs-seg-kept" style={{ width: pct(keptBytes) }} />
          <span className="lfs-seg-prunable" style={{ width: pct(st.prunableBytes) }} />
          <span className="lfs-seg-pending" style={{ width: pct(pendingBytes) }} />
        </div>
        <div className="lfs-storage-legend">
          <span><i className="lfs-seg-kept" />{interp(t('lfs.storageKept'), { size: formatBytes(keptBytes) })}</span>
          <span><i className="lfs-seg-prunable" />{interp(t('lfs.storagePrunable'), { size: formatBytes(st.prunableBytes) })}</span>
          <span><i className="lfs-seg-pending" />{interp(t('lfs.storagePending'), { size: formatBytes(pendingBytes) })}</span>
        </div>
      </section>

      <div className="lfs-storage-grid">
        <section className="lfs-card">
          <strong className="lfs-card-title">{t('lfs.pruneTitle')}</strong>
          <p className="lfs-muted">{t('lfs.pruneHint')}</p>
          <p>
            {st.prunableObjects
              ? interp(t('lfs.prunePreview'), { n: st.prunableObjects, size: formatBytes(st.prunableBytes) })
              : t('lfs.pruneNothing')}
          </p>
          <span className="lfs-card-actions">
            <button
              type="button"
              className="btn primary small"
              disabled={busy || !st.prunableObjects}
              onClick={() => void run(() => gitApi.lfsPrune(repoPath), interp(t('lfs.prunedSize'), { size: formatBytes(st.prunableBytes) }))}
            >
              <Trash size={13} /> {st.prunableObjects ? interp(t('lfs.pruneRun'), { size: formatBytes(st.prunableBytes) }) : t('lfs.pruneTitle')}
            </button>
          </span>
        </section>

        <section className="lfs-card">
          <strong className="lfs-card-title">{t('lfs.pendingTitle')}</strong>
          {st.pending === null ? (
            <p className="lfs-muted">{t('lfs.pendingNoRemote')}</p>
          ) : st.pending.length === 0 ? (
            <p className="lfs-muted">{t('lfs.pendingNone')}</p>
          ) : (
            <>
              <p className="lfs-muted">{t('lfs.pendingHint')}</p>
              <ul className="lfs-pending-list">
                {st.pending.map((p) => (
                  <li key={p.oid}>
                    <code>{p.path}</code>
                    <span className="lfs-size">{formatBytes(p.bytes)}</span>
                  </li>
                ))}
              </ul>
              <span className="lfs-card-actions">
                <button
                  type="button"
                  className="btn ghost small"
                  disabled={busy || !st.remote}
                  onClick={() => void run(() => gitApi.lfsPushObjects(repoPath, st.remote ?? ''), t('lfs.pushedObjects'))}
                >
                  <CloudUpload size={13} /> {interp(t('lfs.pushObjects'), { remote: st.remote ?? '' })}
                </button>
              </span>
            </>
          )}
        </section>
      </div>

      <section className="lfs-card">
        <strong className="lfs-card-title">{t('lfs.prefsTitle')}</strong>
        <label className="lfs-field">
          <span>{t('lfs.prefsExclude')}</span>
          <input className="modal-input mono" value={exclude} placeholder={t('lfs.prefsExcludePlaceholder')} onChange={(e) => setExclude(e.target.value)} />
        </label>
        <label className="lfs-check">
          <input type="checkbox" checked={skipSmudge} onChange={(e) => setSkipSmudge(e.target.checked)} />
          <span>
            {t('lfs.prefsSkipSmudge')}
            <span className="lfs-muted"> — {t('lfs.prefsSkipSmudgeHint')}</span>
          </span>
        </label>
        <p className="lfs-muted">{t('lfs.prefsWhere')}</p>
        <span className="lfs-card-actions">
          <button
            type="button"
            className="btn primary small"
            disabled={busy || !prefsChanged}
            onClick={() => void run(() => gitApi.lfsSetFetchSettings(repoPath, { fetchExclude: exclude, skipSmudge }), t('lfs.prefsSaved'))}
          >
            {t('lfs.prefsSave')}
          </button>
          <button type="button" className="btn ghost small" disabled={busy} onClick={() => void run(() => gitApi.lfsPull(repoPath), t('lfs.pulled'))}>
            <Download size={13} /> {t('lfs.pullObjects')}
          </button>
        </span>
      </section>
    </div>
  )
}
