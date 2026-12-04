import { useEffect, useMemo, useState } from 'react'
import { Loader2, Scissors } from 'lucide-react'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { repoActions } from '../stores/repo'
import { useT, interp } from '../i18n'
import { buildPartialPatch, parsePatchFiles, type PatchFile } from '../lib/splitPatch'

/**
 * Split a commit in two: tick the hunks that belong in a commit of their own,
 * name it, and it is placed right before the original, which keeps the rest.
 * Later commits only get new parents — their contents do not change.
 */
export function SplitCommitModal({
  repoPath,
  sha,
  subject
}: {
  repoPath: string
  sha: string
  subject: string
}): React.JSX.Element {
  const t = useT()
  const closeModal = useUIStore((s) => s.closeModal)
  const [files, setFiles] = useState<PatchFile[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<Set<string>>(() => new Set())
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    gitApi
      .commitDiff(repoPath, sha)
      .then((d) => live && setFiles(parsePatchFiles(d)))
      .catch((err) => live && setError(err instanceof Error ? err.message : String(err)))
    return () => {
      live = false
    }
  }, [repoPath, sha])

  const total = useMemo(() => (files ?? []).reduce((n, f) => n + (f.binary ? 0 : f.hunks.length), 0), [files])
  const toggle = (ids: string[], on: boolean): void =>
    setPicked((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })

  const canSplit = picked.size > 0 && picked.size < total && message.trim().length > 0 && !busy
  const split = (): void => {
    if (!files || !canSplit) return
    setBusy(true)
    void repoActions
      .splitCommit(repoPath, sha, buildPartialPatch(files, picked), message.trim())
      .then((ok) => {
        if (ok) closeModal()
      })
      .finally(() => setBusy(false))
  }

  return (
    <div className="split-commit">
      <h3 className="modal-title-row">
        <Scissors size={17} /> {t('split.title')}
      </h3>
      <p className="modal-hint">
        {interp(t('split.intro'), { sha: sha.slice(0, 7), subject })}
      </p>
      {error ? (
        <p className="line-history-empty line-history-error">{error}</p>
      ) : !files ? (
        <div className="line-history-empty">
          <Loader2 size={18} className="spin" />
        </div>
      ) : (
        <div className="split-files">
          {files.map((f) => {
            const ids = f.hunks.map((h) => h.id)
            const all = ids.length > 0 && ids.every((id) => picked.has(id))
            return (
              <section key={f.path} className="split-file">
                <label className="split-file-head">
                  <input
                    type="checkbox"
                    disabled={f.binary || !ids.length}
                    checked={all}
                    onChange={(e) => toggle(ids, e.target.checked)}
                  />
                  <span className="mono">{f.path}</span>
                  {f.binary && <span className="settings-hint">{t('split.binary')}</span>}
                </label>
                {f.hunks.map((h) => (
                  <label key={h.id} className={`split-hunk${picked.has(h.id) ? ' picked' : ''}`}>
                    <input type="checkbox" checked={picked.has(h.id)} onChange={(e) => toggle([h.id], e.target.checked)} />
                    <pre className="split-hunk-body mono">
                      <span className="split-hunk-header">{h.header}</span>
                      {h.lines.map((l, i) => (
                        <span key={i} className={l.startsWith('+') ? 'add' : l.startsWith('-') ? 'del' : ''}>
                          {l}
                        </span>
                      ))}
                    </pre>
                  </label>
                ))}
              </section>
            )
          })}
        </div>
      )}
      <label className="modal-label">{t('split.messageLabel')}</label>
      <input
        className="modal-input"
        value={message}
        placeholder={t('split.messagePlaceholder')}
        onChange={(e) => setMessage(e.target.value)}
      />
      <p className="settings-hint">
        {interp(t('split.summary'), { picked: picked.size, total })}
      </p>
      <div className="modal-actions">
        <button className="btn ghost" onClick={closeModal} disabled={busy}>
          {t('common.cancel')}
        </button>
        <button className="btn primary" onClick={split} disabled={!canSplit}>
          {busy ? <Loader2 size={13} className="spin" /> : <Scissors size={13} />} {t('split.run')}
        </button>
      </div>
    </div>
  )
}
