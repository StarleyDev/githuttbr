import { useCallback, useEffect, useState } from 'react'
import { Camera, RotateCcw, Trash2, RefreshCw, Clock, Zap, Shield } from 'lucide-react'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { repoActions } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { DiffViewer } from './DiffViewer'
import { isSecretFile } from '../lib/secrets'
import type { SnapshotInfo, SnapshotKind, FileEntry, PageContent } from '../../../shared/types'
import { useT, t as tr, interp, type TranslationKey } from '../i18n'
import { ToolPageShell } from './ToolPageShell'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { FileListView } from './FileListView'
import { ViewToggle } from './CommitComposer'

const INTERVALS: { labelKey: TranslationKey; min: number }[] = [
  { labelKey: 'snapshots.intervalOff', min: 0 },
  { labelKey: 'snapshots.interval5', min: 5 },
  { labelKey: 'snapshots.interval15', min: 15 },
  { labelKey: 'snapshots.interval30', min: 30 }
]

const KIND_LABEL: Record<SnapshotKind, TranslationKey> = {
  auto: 'snapshots.auto',
  manual: 'snapshots.manual',
  guard: 'snapshots.guard'
}

function KindIcon({ kind }: { kind: SnapshotKind }): React.JSX.Element {
  // Toned like every icon (Settings → Themes → Icon colours): a snapshot is work set aside (shelf), a
  // guard's is the safety net before a destructive action (guard).
  if (kind === 'auto') return <Zap size={14} className="tone-icon" data-tone="shelf" />
  if (kind === 'guard') return <Shield size={14} className="tone-icon" data-tone="guard" />
  return <Clock size={14} className="tone-icon" data-tone="shelf" />
}

function timeLabel(sec: number): string {
  const diff = Date.now() - sec * 1000
  const m = Math.round(diff / 60000)
  if (m < 1) return tr('time.justNow')
  if (m < 60) return interp(tr('time.minutesAgo'), { n: m })
  const h = Math.round(m / 60)
  if (h < 24) return interp(tr('time.hoursAgo'), { n: h })
  return new Date(sec * 1000).toLocaleString()
}

/**
 * WIP snapshots as a page of the repository (formerly the `snapshots` dialog):
 * the captures on the left, the chosen one's files and diff across the rest —
 * a diff wants the width a dialog could not give it.
 */
export function SnapshotsPage({
  page
}: {
  page: Extract<PageContent, { type: 'snapshots' }>
}): React.JSX.Element {
  const { repoPath } = page
  const t = useT()
  const sideWidth = useSidePaneWidth('snapshots')
  const filesWidth = useSidePaneWidth('snapshotFiles')
  const toast = useUIStore((s) => s.toast)
  const openModal = useUIStore((s) => s.openModal)
  const minutes = useSettingsStore((s) => s.settings.wipSnapshotMinutes)
  const guard = useSettingsStore((s) => s.settings.snapshotGuard !== false)
  const maskSecrets = useSettingsStore((s) => s.settings.maskSecrets)
  const update = useSettingsStore((s) => s.update)
  const [items, setItems] = useState<SnapshotInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [sel, setSel] = useState<SnapshotInfo | null>(null)
  const [files, setFiles] = useState<FileEntry[]>([])
  const [selFile, setSelFile] = useState('')
  const [diff, setDiff] = useState('')

  const reload = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      setItems(await gitApi.listSnapshots(repoPath))
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [repoPath, toast])

  useEffect(() => {
    void reload()
  }, [reload])

  // A snapshot is a plain commit, so its file list and per-file diff come from
  // the same plumbing commit views use.
  const select = useCallback(
    async (s: SnapshotInfo): Promise<void> => {
      setSel(s)
      setSelFile('')
      setDiff('')
      setFiles(await gitApi.commitFiles(repoPath, s.sha).catch(() => []))
    },
    [repoPath]
  )

  const selectFile = async (file: string): Promise<void> => {
    if (!sel) return
    setSelFile(file)
    setDiff(await gitApi.commitFileDiff(repoPath, sel.sha, file).catch(() => ''))
  }

  const snapNow = async (): Promise<void> => {
    const snap = await gitApi.createSnapshot(repoPath, 'manual').catch(() => null)
    if (snap)
      toast(
        'success',
        interp(t('snapshots.saved'), {
          n: snap.files,
          fileWord: snap.files === 1 ? t('snapshots.file') : t('snapshots.files')
        })
      )
    else toast('info', t('snapshots.clean'))
    await reload()
  }

  const restoreAll = (s: SnapshotInfo): void => {
    openModal({
      kind: 'confirm',
      title: t('snapshots.restoreTitle'),
      message: interp(t('snapshots.restoreConfirm'), {
        files: s.files,
        fileWord: s.files === 1 ? t('snapshots.file') : t('snapshots.files'),
        when: timeLabel(s.time)
      }),
      confirmLabel: t('snapshots.restore'),
      onConfirm: () => void repoActions.restoreSnapshot(repoPath, s.sha)
    })
  }

  const restoreFile = (file: string): void => {
    if (!sel) return
    void repoActions.restoreSnapshot(repoPath, sel.sha, [file])
  }

  // A deleted snapshot is gone — no undo reaches it — so it is asked first.
  const del = (s: SnapshotInfo): void => {
    openModal({
      kind: 'confirm',
      title: t('snapshots.delete'),
      message: interp(t('snapshots.deleteConfirm'), { oid: s.sha.slice(0, 7) }),
      danger: true,
      confirmLabel: t('snapshots.delete'),
      onConfirm: () => void deleteSnapshot(s)
    })
  }

  const deleteSnapshot = async (s: SnapshotInfo): Promise<void> => {
    await gitApi.deleteSnapshot(repoPath, s.ref).catch(() => {})
    if (sel?.ref === s.ref) {
      setSel(null)
      setFiles([])
      setSelFile('')
      setDiff('')
    }
    await reload()
  }

  return (
    <ToolPageShell
      repoPath={repoPath}
      icon={<Camera size={15} aria-hidden="true" />}
      title={t('snapshots.title')}
      className="snapshots-page"
      actions={
        <>
          <button
            className="cil-icon-btn"
            onClick={() => void reload()}
            title={t('snapshots.refresh')}
            aria-label={t('snapshots.refresh')}
          >
            <RefreshCw size={13} className={loading ? 'spin' : undefined} />
          </button>
          <button className="cis-btn primary" onClick={() => void snapNow()}>
            <Camera size={13} /> {t('snapshots.now')}
          </button>
        </>
      }
    >
      <div className="tool-subbar">
        <p className="tool-subbar-hint">{t('snapshots.intro')}</p>
        <div className="snapshots-interval">
          <span className="settings-hint" style={{ marginRight: 6 }}>
            {t('snapshots.autoEvery')}
          </span>
          <span className="cis-seg">
            {INTERVALS.map((iv) => (
              <button
                key={iv.min}
                className={`cis-seg-btn${minutes === iv.min ? ' active' : ''}`}
                onClick={() => update((s) => ({ ...s, wipSnapshotMinutes: iv.min }))}
              >
                {iv.min === 0 ? t('snapshots.off') : t(iv.labelKey)}
              </button>
            ))}
          </span>
        </div>
        <label className="snapshots-guard" title={t('snapshots.guardHint')}>
          <input
            type="checkbox"
            checked={guard}
            onChange={(e) => update((s) => ({ ...s, snapshotGuard: e.target.checked }))}
          />
          <Shield size={13} /> {t('snapshots.guardLabel')}
        </label>
      </div>

      {items.length === 0 ? (
        <div className="cis-empty">
          <p>{loading ? t('snapshots.loading') : t('snapshots.empty')}</p>
        </div>
      ) : (
        <div className="cis-split">
          <aside className="cis-list-pane" style={{ width: sideWidth }} aria-label={t('snapshots.title')}>
            <div className="cis-list-scroll">
              {items.map((s) => (
                <div
                  key={s.ref}
                  className={`snapshot-row ${sel?.ref === s.ref ? 'active' : ''}`}
                  onClick={() => void select(s)}
                >
                  <span className="snapshot-icon">
                    <KindIcon kind={s.kind} />
                  </span>
                  <span className="snapshot-body">
                    <span className="snapshot-when">{timeLabel(s.time)}</span>
                    <span className="snapshot-meta">
                      {t(KIND_LABEL[s.kind])} · {s.files}{' '}
                      {s.files === 1 ? t('snapshots.file') : t('snapshots.files')} · {s.sha.slice(0, 7)}
                    </span>
                  </span>
                  <button
                    className="snapshot-action danger"
                    title={t('snapshots.delete')}
                    aria-label={t('snapshots.delete')}
                    onClick={(e) => {
                      e.stopPropagation()
                      del(s)
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </aside>
          <SidePaneHandle pane="snapshots" />

          <main className="cis-detail snapshot-detail">
            {!sel ? (
              <div className="cis-empty">
                <p>{t('snapshots.select')}</p>
              </div>
            ) : (
              <>
                <div className="snapshot-detail-head">
                  <span className="snapshot-icon">
                    <KindIcon kind={sel.kind} />
                  </span>
                  <strong>{timeLabel(sel.time)}</strong>
                  <span className="snapshot-meta">
                    {t(KIND_LABEL[sel.kind])} · {sel.files}{' '}
                    {sel.files === 1 ? t('snapshots.file') : t('snapshots.files')} ·{' '}
                    <code>{sel.sha.slice(0, 7)}</code>
                  </span>
                  <span className="ci-runs-spacer" />
                  <button className="cis-btn" onClick={() => restoreAll(sel)}>
                    <RotateCcw size={13} /> {t('snapshots.restore')}
                  </button>
                </div>
                <div className="snapshot-body-split">
                  <div className="snapshot-files-pane" style={{ width: filesWidth }}>
                    <div className="panel-toolbar snapshot-files-head">
                      <span className="cis-caption">
                        {sel.files} {sel.files === 1 ? t('snapshots.file') : t('snapshots.files')}
                      </span>
                      <ViewToggle />
                    </div>
                    <div className="snapshot-files-scroll">
                      <FileListView
                        files={files}
                        current={selFile}
                        onFileClick={(f) => void selectFile(f.path)}
                        action={(f) => (
                          <button
                            className="file-action"
                            title={t('snapshots.restoreFile')}
                            aria-label={t('snapshots.restoreFile')}
                            onClick={(e) => {
                              e.stopPropagation()
                              restoreFile(f.path)
                            }}
                          >
                            <RotateCcw size={13} />
                          </button>
                        )}
                      />
                    </div>
                  </div>
                  <SidePaneHandle pane="snapshotFiles" />
                  <div className="snapshot-diff">
                    {selFile ? (
                      <DiffViewer
                        diff={diff}
                        file={selFile}
                        maskValues={maskSecrets && isSecretFile(selFile)}
                        repoPath={repoPath}
                      />
                    ) : (
                      <p className="settings-hint" style={{ padding: 10 }}>
                        {t('snapshots.selectFile')}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </main>
        </div>
      )}
    </ToolPageShell>
  )
}
