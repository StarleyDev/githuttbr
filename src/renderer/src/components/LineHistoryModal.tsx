import { useEffect, useState } from 'react'
import { GitCommitHorizontal, History, Loader2 } from 'lucide-react'
import type { LineHistoryEntry } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'
import { emojifyGitmoji } from '../../../shared/gitmoji'
import { DiffViewer } from './DiffViewer'

/**
 * How a block of lines got to be what it is: every commit that touched it
 * (`git log -L`), newest first, and for the one picked, the diff of that
 * block alone — not the whole commit. git follows the block as it moves.
 */
export function LineHistoryModal({
  repoPath,
  file,
  start,
  end,
  rev
}: {
  repoPath: string
  file: string
  start: number
  end: number
  rev?: string
}): React.JSX.Element {
  const t = useT()
  const closeModal = useUIStore((s) => s.closeModal)
  const [entries, setEntries] = useState<LineHistoryEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState(0)

  useEffect(() => {
    let cancelled = false
    gitApi
      .lineHistory(repoPath, file, start, end, rev)
      .then((list) => !cancelled && setEntries(list))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : String(err)))
    return () => {
      cancelled = true
    }
  }, [repoPath, file, start, end, rev])

  const current = entries?.[picked]

  return (
    <div className="line-history">
      <h3 className="modal-title-row">
        <History size={17} /> {interp(t('lineHistory.title'), { start, end })}
      </h3>
      <p className="modal-hint mono" title={file}>
        {file}
      </p>
      {error ? (
        <p className="line-history-empty line-history-error">{error}</p>
      ) : !entries ? (
        <div className="line-history-empty">
          <Loader2 size={18} className="spin" />
        </div>
      ) : entries.length === 0 ? (
        <p className="line-history-empty">{t('lineHistory.empty')}</p>
      ) : (
        <div className="line-history-body">
          <div className="line-history-list" role="listbox" aria-label={t('lineHistory.listLabel')}>
            {entries.map((e, i) => (
              <button
                key={e.hash}
                type="button"
                role="option"
                aria-selected={i === picked}
                className={`file-item line-history-row ${i === picked ? 'current' : ''}`}
                onClick={() => setPicked(i)}
              >
                <span className="line-history-subject">
                  <GitCommitHorizontal size={12} /> {emojifyGitmoji(e.subject)}
                </span>
                <span className="line-history-meta">
                  <code>{e.hash.slice(0, 7)}</code> · {e.author} · {new Date(e.date * 1000).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
          <div className="line-history-diff">
            {current && <DiffViewer diff={current.patch} file={file} repoPath={repoPath} />}
          </div>
        </div>
      )}
      <div className="modal-actions">
        <button className="btn ghost" onClick={closeModal}>
          {t('common.close')}
        </button>
      </div>
    </div>
  )
}
