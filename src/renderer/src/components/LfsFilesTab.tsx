import { useMemo, useState } from 'react'
import { Download, FolderSearch, Lock, Search } from 'lucide-react'
import type { FileEntry, LfsFile, LfsLock } from '../../../shared/types'
import { shellApi } from '../infrastructure/api'
import { useT, interp, type TranslationKey } from '../i18n'
import { formatBytes } from '../lib/fileSize'
import {
  filterLfsFiles,
  getLfsFilesUnder,
  getLfsSelection,
  getTrackingPattern,
  type LfsFileFilter
} from '../lib/lfsView'
import { FileListView } from './FileListView'
import { ViewToggle } from './CommitComposer'

const FILTERS: { id: LfsFileFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'lfs.filterAll' },
  { id: 'downloaded', labelKey: 'lfs.filterDownloaded' },
  { id: 'pointer', labelKey: 'lfs.filterPointer' },
  { id: 'locked', labelKey: 'lfs.filterLocked' }
]

// A size the old git-lfs did not report.
const NO_SIZE = '—'

/**
 * The LFS manager's Files tab: the tracked files as a list or a tree, each with
 * its size and whether its content is here or only its pointer. Tick files or
 * whole folders and download just those — a repository of gigabytes of art no
 * longer has to come down at once.
 */
export function LfsFilesTab({
  repoPath,
  files,
  patterns,
  locks,
  busy,
  onDownload,
  onLock
}: {
  repoPath: string
  files: LfsFile[]
  patterns: string[]
  /** null until the locks were checked: they live on the server. */
  locks: LfsLock[] | null
  busy: boolean
  onDownload: (paths: string[]) => void
  onLock: (paths: string[]) => void
}): React.JSX.Element {
  const t = useT()
  const [filter, setFilter] = useState<LfsFileFilter>('all')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Set<string>>(() => new Set())
  const [current, setCurrent] = useState<string | null>(null)

  const byPath = useMemo(() => new Map(files.map((f) => [f.path, f])), [files])
  const lockByPath = useMemo(() => new Map((locks ?? []).map((l) => [l.path, l])), [locks])
  const shown = useMemo(() => filterLfsFiles(files, filter, query, locks), [files, filter, query, locks])
  const entries = useMemo<FileEntry[]>(() => shown.map((f) => ({ path: f.path, status: 'M' })), [shown])
  const selection = useMemo(() => getLfsSelection(files, picked), [files, picked])
  const counts: Record<LfsFileFilter, number> = {
    all: files.length,
    downloaded: files.filter((f) => f.downloaded).length,
    pointer: files.filter((f) => !f.downloaded).length,
    locked: files.filter((f) => lockByPath.has(f.path)).length
  }

  const size = (n: number | undefined): string => (typeof n === 'number' ? formatBytes(n) : NO_SIZE)
  const toggle = (paths: string[], on: boolean): void =>
    setPicked((prev) => {
      const next = new Set(prev)
      for (const p of paths) {
        if (on) next.add(p)
        else next.delete(p)
      }
      return next
    })

  const checkbox = (paths: string[], label: string): React.JSX.Element => {
    const n = paths.filter((p) => picked.has(p)).length
    return (
      <span className="lfs-pick" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          aria-label={label}
          checked={paths.length > 0 && n === paths.length}
          ref={(el) => {
            if (el) el.indeterminate = n > 0 && n < paths.length
          }}
          onChange={(e) => toggle(paths, e.target.checked)}
        />
      </span>
    )
  }

  const cur = current ? byPath.get(current) : undefined
  const curLock = cur ? lockByPath.get(cur.path) : undefined

  return (
    <div className="lfs-files">
      <div className="lfs-files-main">
        <div className="lfs-toolbar">
          <label className="lfs-search">
            <Search size={13} aria-hidden="true" />
            <input value={query} placeholder={t('lfs.searchPlaceholder')} aria-label={t('lfs.searchPlaceholder')} onChange={(e) => setQuery(e.target.value)} />
          </label>
          {FILTERS.map((f) =>
            f.id === 'locked' && locks === null ? null : (
              <button key={f.id} type="button" className={`crp-pill${filter === f.id ? ' active' : ''}`} onClick={() => setFilter(f.id)}>
                {t(f.labelKey)} <span className="crp-pill-count">{counts[f.id]}</span>
              </button>
            )
          )}
          <span className="crp-gap" />
          <ViewToggle />
        </div>
        <div className="lfs-tree">
          {shown.length === 0 ? (
            <p className="lfs-hint">{t('lfs.noFilesMatch')}</p>
          ) : (
            <FileListView
              files={entries}
              hideStatus
              current={current}
              onFileClick={(f) => setCurrent(f.path)}
              lead={(f) => checkbox([f.path], interp(t('lfs.pickFile'), { file: f.path }))}
              folderLead={(folder) => {
                const under = getLfsFilesUnder(shown, folder).map((f) => f.path)
                return under.length ? checkbox(under, interp(t('lfs.pickFolder'), { folder })) : null
              }}
              action={(e) => {
                const f = byPath.get(e.path)
                if (!f) return null
                const lock = lockByPath.get(f.path)
                return (
                  <span className="lfs-row-meta">
                    {lock && (
                      <span className="lfs-badge lfs-badge-lock">
                        {lock.ours ? t('lfs.badgeLockedYou') : interp(t('lfs.badgeLockedBy'), { owner: lock.owner || '?' })}
                      </span>
                    )}
                    <span className={`lfs-badge ${f.downloaded ? 'lfs-badge-have' : 'lfs-badge-pointer'}`}>
                      {f.downloaded ? t('lfs.badgeDownloaded') : t('lfs.badgePointer')}
                    </span>
                    <span className="lfs-size">{size(f.size)}</span>
                  </span>
                )
              }}
              folderAction={(folder) => {
                const under = getLfsFilesUnder(shown, folder)
                const have = under.filter((f) => f.downloaded).length
                const bytes = under.reduce((n, f) => n + (f.size ?? 0), 0)
                return (
                  <span className="lfs-row-meta">
                    <span className="lfs-badge lfs-badge-pointer">{interp(t('lfs.folderDownloaded'), { n: have, total: under.length })}</span>
                    <span className="lfs-size">{formatBytes(bytes)}</span>
                  </span>
                )
              }}
            />
          )}
        </div>
        <div className="lfs-selbar">
          <span>
            <strong>{interp(t('lfs.selection'), { n: selection.count, size: formatBytes(selection.bytes) })}</strong>
            {selection.pointerPaths.length > 0 && (
              <span className="lfs-muted">
                {' · '}
                {interp(t('lfs.selectionPointer'), { n: selection.pointerPaths.length, size: formatBytes(selection.pointerBytes) })}
              </span>
            )}
          </span>
          <span className="crp-gap" />
          <button type="button" className="btn ghost small" disabled={busy || selection.count === 0} onClick={() => onLock([...picked])}>
            <Lock size={13} /> {t('lfs.lockSelected')}
          </button>
          <button
            type="button"
            className="btn primary small"
            disabled={busy || selection.pointerPaths.length === 0}
            onClick={() => {
              onDownload(selection.pointerPaths)
              setPicked(new Set())
            }}
          >
            <Download size={13} /> {t('lfs.downloadSelected')}
          </button>
        </div>
      </div>

      <aside className="lfs-detail" aria-label={t('lfs.detailTitle')}>
        {!cur ? (
          <p className="lfs-hint">{t('lfs.detailPick')}</p>
        ) : (
          <>
            {!cur.downloaded && (
              <div className="lfs-detail-pointer">
                <Download size={22} aria-hidden="true" />
                <span>{t('lfs.detailPointerHint')}</span>
                <button type="button" className="btn ghost small" disabled={busy} onClick={() => onDownload([cur.path])}>
                  {interp(t('lfs.downloadThis'), { size: size(cur.size) })}
                </button>
              </div>
            )}
            <div className="lfs-detail-path mono">{cur.path}</div>
            <dl className="lfs-detail-grid">
              <dt>{t('lfs.detailSize')}</dt>
              <dd>{size(cur.size)}</dd>
              <dt>{t('lfs.detailPattern')}</dt>
              <dd className="mono">{getTrackingPattern(patterns, cur.path) ?? NO_SIZE}</dd>
              <dt>{t('lfs.detailObject')}</dt>
              <dd className="mono">{cur.oid.slice(0, 12)}</dd>
              <dt>{t('lfs.detailLock')}</dt>
              <dd>
                {locks === null
                  ? t('lfs.detailLocksUnknown')
                  : curLock
                    ? curLock.ours
                      ? t('lfs.lockYours')
                      : curLock.owner || '?'
                    : t('lfs.detailNoLock')}
              </dd>
            </dl>
            {curLock && !curLock.ours && (
              <div className="lfs-banner warn">{interp(t('lfs.lockTheirsWarn'), { owner: curLock.owner || '?' })}</div>
            )}
            <span className="crp-gap" />
            <button type="button" className="btn ghost small" onClick={() => void shellApi.revealInFolder(`${repoPath}/${cur.path}`)}>
              <FolderSearch size={13} /> {t(shellApi.revealLabelKey)}
            </button>
          </>
        )}
      </aside>
    </div>
  )
}
