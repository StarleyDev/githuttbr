import { useEffect, useMemo, useState } from 'react'
import { CircleMinus, History, Lightbulb, Loader2, Plus } from 'lucide-react'
import { gitApi } from '../infrastructure/api'
import { repoActions } from '../stores/repo'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'
import { formatBytes } from '../lib/fileSize'
import { getLfsSuggestions, type LfsSuggestion } from '../lib/lfsView'

/**
 * The LFS manager's Patterns tab: the tracked patterns with what each one
 * covers, and the big binaries still outside LFS — track them from now on, or
 * also move them out of the branch's history, after a preview of what that
 * rewrites.
 */
export function LfsPatternsTab({
  repoPath,
  patterns,
  perPattern,
  enabled,
  hasSizes,
  busy,
  onTrack,
  onUntrack,
  onChanged
}: {
  repoPath: string
  patterns: string[]
  perPattern: Map<string, { n: number; bytes: number }>
  enabled: boolean
  hasSizes: boolean
  busy: boolean
  onTrack: (patterns: string[]) => Promise<void>
  onUntrack: (pattern: string) => void
  onChanged: () => void
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const [pattern, setPattern] = useState('')
  const [large, setLarge] = useState<{ path: string; bytes: number }[] | null>(null)
  const [picked, setPicked] = useState<Set<string>>(() => new Set())
  const [previewing, setPreviewing] = useState(false)

  // Read when the tab opens, and again after a track or a migration changed the answer.
  const [stamp, setStamp] = useState(0)
  useEffect(() => {
    let live = true
    gitApi
      .lfsLargeFiles(repoPath)
      .then((list) => live && setLarge(list))
      .catch(() => live && setLarge([]))
    return () => {
      live = false
    }
  }, [repoPath, stamp])
  const suggestions = useMemo(() => getLfsSuggestions(large ?? []), [large])
  useEffect(() => setPicked(new Set(suggestions.map((s) => s.pattern))), [suggestions])
  const chosen = suggestions.filter((s) => picked.has(s.pattern)).map((s) => s.pattern)

  const add = (): void => {
    const p = pattern.trim()
    if (!p) return
    setPattern('')
    void onTrack([p])
  }

  const trackChosen = (): void =>
    void onTrack(chosen).then(() => setStamp((n) => n + 1))

  const migrateChosen = async (): Promise<void> => {
    setPreviewing(true)
    try {
      const p = await gitApi.lfsMigratePreview(repoPath, chosen)
      const list = chosen.join(', ')
      useUIStore.getState().openModal({
        kind: 'confirm',
        warning: true,
        wide: true,
        title: t('lfs.migrateTitle'),
        message: interp(t(p.pushed ? 'lfs.migrateConfirmPushed' : 'lfs.migrateConfirm'), {
          patterns: list,
          commits: p.commits,
          size: formatBytes(p.bytes)
        }),
        confirmLabel: t('lfs.migrateRun'),
        onConfirm: () =>
          void repoActions.lfsMigrate(repoPath, chosen).then(() => {
            setStamp((n) => n + 1)
            onChanged()
          })
      })
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setPreviewing(false)
    }
  }

  const row = (s: LfsSuggestion): React.JSX.Element => (
    <label key={s.pattern} className="lfs-suggestion">
      <input
        type="checkbox"
        checked={picked.has(s.pattern)}
        onChange={(e) =>
          setPicked((prev) => {
            const next = new Set(prev)
            if (e.target.checked) next.add(s.pattern)
            else next.delete(s.pattern)
            return next
          })
        }
      />
      <code>{s.pattern}</code>
      <span className="lfs-muted">
        {interp(t(s.count === 1 ? 'lfs.suggestOne' : 'lfs.suggestMany'), {
          n: s.count,
          size: formatBytes(s.bytes),
          largest: s.largest.path
        })}
      </span>
    </label>
  )

  return (
    <div className="lfs-pane">
      {!enabled && <p className="lfs-hint">{t('lfs.patternsEmpty')}</p>}
      <div className="lfs-track-add">
        <input
          className="modal-input"
          placeholder={t('lfs.patternPlaceholder')}
          aria-label={t('lfs.patternPlaceholder')}
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add()
          }}
        />
        <button className="btn primary small" onClick={add} disabled={busy || !pattern.trim()}>
          <Plus size={13} /> {t('lfs.track')}
        </button>
      </div>
      {patterns.length > 0 && (
        <div className="lfs-list">
          {patterns.map((p) => {
            const e = perPattern.get(p)
            return (
              <div key={p} className="lfs-row">
                <code className="lfs-pattern">{p}</code>
                <span className={`lfs-muted${e ? '' : ' lfs-warn'}`}>
                  {e ? interp(t(e.n === 1 ? 'lfs.patternFilesOne' : 'lfs.patternFiles'), { n: e.n, size: hasSizes ? formatBytes(e.bytes) : '—' }) : t('lfs.patternNone')}
                </span>
                <span className="crp-gap" />
                <button
                  className="icon-btn danger"
                  title={t('lfs.untrackTitle')}
                  aria-label={t('lfs.untrackTitle')}
                  onClick={() => onUntrack(p)}
                  disabled={busy}
                >
                  <CircleMinus size={14} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <section className="lfs-card lfs-suggestions">
        <strong className="lfs-card-title">
          <Lightbulb size={14} aria-hidden="true" /> {t('lfs.suggestTitle')}
        </strong>
        {large === null ? (
          <span className="lfs-muted">
            <Loader2 size={12} className="spin" /> {t('lfs.loading')}
          </span>
        ) : suggestions.length === 0 ? (
          <p className="lfs-muted">{t('lfs.suggestNone')}</p>
        ) : (
          <>
            <p className="lfs-muted">{t('lfs.suggestHint')}</p>
            <div className="lfs-suggestion-list">
              <label className="lfs-suggestion lfs-suggestion-all">
                <input
                  type="checkbox"
                  checked={chosen.length === suggestions.length}
                  ref={(el) => {
                    if (el) el.indeterminate = chosen.length > 0 && chosen.length < suggestions.length
                  }}
                  onChange={(e) => setPicked(e.target.checked ? new Set(suggestions.map((s) => s.pattern)) : new Set())}
                />
                <span>{t('lfs.suggestAll')}</span>
              </label>
              {suggestions.map(row)}
            </div>
            <span className="lfs-card-actions">
              <button type="button" className="btn primary small" disabled={busy || !chosen.length} onClick={trackChosen}>
                <Plus size={13} /> {interp(t('lfs.suggestTrack'), { n: chosen.length })}
              </button>
              <button
                type="button"
                className="btn ghost small"
                disabled={busy || previewing || !chosen.length}
                onClick={() => void migrateChosen()}
              >
                {previewing ? <Loader2 size={13} className="spin" /> : <History size={13} />} {t('lfs.migrateOpen')}
              </button>
            </span>
            <p className="lfs-muted">{t('lfs.migrateHint')}</p>
          </>
        )}
      </section>
    </div>
  )
}
