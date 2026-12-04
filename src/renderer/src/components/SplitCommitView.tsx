import { useEffect, useMemo, useState } from 'react'
import { Loader2, Scissors, X } from 'lucide-react'
import type { FileChangeKind, FileEntry } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { repoActions, useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { emojifyGitmoji } from '../../../shared/gitmoji'
import { useT, interp } from '../i18n'
import { buildPartialPatch, parsePatchFiles, type PatchFile } from '../lib/splitPatch'
import { CommitMessageEditor } from './CommitMessageEditor'
import { CommitAIGenerate } from './CommitAIGenerate'
import { useCommitGeneration } from './useCommitGeneration'
import { FileListView } from './FileListView'
import { ViewToggle } from './CommitComposer'
import { DetailsPanelHandle, useDetailsPanelWidth } from './SidePaneHandle'
import { DiffViewer } from './DiffViewer'
import { guessLanguage } from '../lib/highlight'

const NO_SCOPES: string[] = []

/** A file's status for the list, read from its diff header. */
function getPatchFileStatus(f: PatchFile): FileChangeKind {
  if (f.head.some((l) => l.startsWith('new file mode'))) return 'A'
  if (f.head.some((l) => l.startsWith('deleted file mode'))) return 'D'
  if (f.head.some((l) => l.startsWith('rename from'))) return 'R'
  return 'M'
}

/**
 * Open "Split commit" in the centre pane, where the graph is: the same place
 * and shape as "Edit this commit", so splitting never leaves the repository.
 */
export function openSplitCommit(target: { repoPath: string; sha: string; subject: string }): void {
  const ui = useUIStore.getState()
  // The centre pane shows one thing: a file or a clean commit editor gives way.
  if (ui.fileView) ui.setFileView(null)
  if (ui.commitEditView && !ui.commitEditView.draft?.dirty) ui.setCommitEditView(null)
  ui.setSplitCommitView(target)
}

/**
 * Split a commit, in the centre pane: the hunks of the picked file across the
 * view (tick the ones that belong in a commit of their own) and, on the right,
 * the commit's files (list or tree, ticked at the start of the row as on a PR's
 * file tree) above the commit composer, with the type, the
 * co-authors, the description and the AI, for the new commit's message. The
 * new commit goes right before the original, which keeps the rest; later
 * commits keep their contents and only get new hashes.
 */
export function SplitCommitView({ repoPath, sha, subject }: { repoPath: string; sha: string; subject: string }): React.JSX.Element {
  const t = useT()
  // As wide as the details panel it replaces, so the layout does not jump.
  const listWidth = useDetailsPanelWidth()
  const branch = useRepoStore((s) => s.repos[repoPath]?.branches.current) ?? ''
  // The repository's declared commit scopes (.githuttbr.json), as the composer offers them.
  const scopes = useRepoStore((s) => s.repos[repoPath]?.config?.config?.commit?.scopes) ?? NO_SCOPES
  const aiEnabled = useSettingsStore((s) => s.activeAI().enabled !== false)
  const [files, setFiles] = useState<PatchFile[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [current, setCurrent] = useState<string | null>(null)
  const [picked, setPicked] = useState<Set<string>>(() => new Set())
  const [summary, setSummary] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    gitApi
      .commitDiff(repoPath, sha)
      .then((d) => {
        if (!live) return
        const parsed = parsePatchFiles(d)
        setFiles(parsed)
        setCurrent(parsed.find((f) => !f.binary)?.path ?? parsed[0]?.path ?? null)
      })
      .catch((err) => live && setError(err instanceof Error ? err.message : String(err)))
    return () => {
      live = false
    }
  }, [repoPath, sha])

  const entries = useMemo<FileEntry[]>(() => (files ?? []).map((f) => ({ path: f.path, status: getPatchFileStatus(f) })), [files])
  const total = useMemo(() => (files ?? []).reduce((n, f) => n + (f.binary ? 0 : f.hunks.length), 0), [files])
  const shown = files?.find((f) => f.path === current) ?? null
  // The picked file's own patch, for the diff viewer: its header and its hunks.
  const shownDiff = useMemo(
    () => (shown ? [...shown.head, ...shown.hunks.flatMap((h) => [h.header, ...h.lines])].join('\n') : ''),
    [shown]
  )
  const patch = useMemo(() => (files ? buildPartialPatch(files, picked) : ''), [files, picked])

  const toggle = (ids: string[], on: boolean): void =>
    setPicked((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })

  // The AI writes the new commit's message from the picked changes alone.
  const generation = useCommitGeneration({
    repoPath,
    keepKey: `split:${repoPath}:${sha}`,
    branch,
    diff: async () => patch,
    current: { summary, description },
    apply: (draft) => {
      setSummary(draft.summary)
      setDescription(draft.description)
    }
  })

  const message = description.trim() ? `${summary.trim()}\n\n${description.trim()}` : summary.trim()
  const canSplit = picked.size > 0 && picked.size < total && !!summary.trim() && !busy

  const close = (): void => useUIStore.getState().setSplitCommitView(null)

  // Escape closes it, as it closes "Edit this commit", unless a dialog or a
  // field already has the key.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || useUIStore.getState().modal) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return
      useUIStore.getState().setSplitCommitView(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const split = (): void => {
    if (!canSplit) return
    setBusy(true)
    void repoActions
      .splitCommit(repoPath, sha, patch, message)
      .then((ok) => {
        if (ok) close()
      })
      .finally(() => setBusy(false))
  }

  return (
    <div className="file-viewer commitedit-view split-view">
      <div className="fv-header commitedit-header">
        <span className="commitedit-title">
          <Scissors size={16} aria-hidden="true" />
          <h1 className="commitedit-heading">{t('split.title')}</h1>
          <span className="commitedit-sha">{sha.slice(0, 7)}</span>
          <span className="commitedit-subject" title={subject}>
            {emojifyGitmoji(subject)}
          </span>
        </span>
        <button className="icon-btn" title={t('common.close')} aria-label={t('common.close')} onClick={close}>
          <X size={15} />
        </button>
      </div>
      <p className="settings-hint split-view-intro">{interp(t('split.intro'), { sha: sha.slice(0, 7), subject })}</p>

      {error ? (
        <p className="line-history-empty line-history-error">{error}</p>
      ) : !files ? (
        <div className="line-history-empty">
          <Loader2 size={18} className="spin" />
        </div>
      ) : (
        <div className="split-page-body">
          <main className="split-page-hunks">
            {shown ? (
              <>
                <div className="split-page-file-head">
                  <span className="mono">{shown.path}</span>
                  {!shown.binary && (
                    <span className="gf-gap" />
                  )}
                  {!shown.binary && (
                    <>
                      <button type="button" className="btn ghost tiny" onClick={() => toggle(shown.hunks.map((h) => h.id), true)}>
                        {t('split.pickAll')}
                      </button>
                      <button type="button" className="btn ghost tiny" onClick={() => toggle(shown.hunks.map((h) => h.id), false)}>
                        {t('split.pickNone')}
                      </button>
                    </>
                  )}
                </div>
                {shown.binary ? (
                  <p className="settings-hint">{t('split.binary')}</p>
                ) : (
                  // The same diff as a pull request's files and "Edit this
                  // commit", with each hunk's checkbox at the start of its @@ bar.
                  <div className="split-page-diff">
                    <DiffViewer
                      diff={shownDiff}
                      file={shown.path}
                      lang={guessLanguage(shown.path)}
                      repoPath={repoPath}
                      hunkLead={(idx) => {
                        const h = shown.hunks[idx]
                        if (!h) return null
                        return (
                          <input
                            type="checkbox"
                            className="split-hunk-check"
                            aria-label={interp(t('split.pickHunk'), { hunk: h.header })}
                            checked={picked.has(h.id)}
                            onChange={(e) => toggle([h.id], e.target.checked)}
                          />
                        )
                      }}
                    />
                  </div>
                )}
              </>
            ) : (
              <p className="settings-hint">{t('split.pickFileHint')}</p>
            )}
          </main>
          <DetailsPanelHandle />
          <aside className="split-page-files" style={{ width: listWidth }}>
            <div className="crp-list-head">
              <span>{interp(t('split.filesCount'), { n: files.length })}</span>
              <ViewToggle />
            </div>
            <div className="split-page-list">
              <FileListView
                files={entries}
                current={current}
                onFileClick={(f) => setCurrent(f.path)}
                folderLead={(folder) => {
                  // A folder ticks every change of every file under it.
                  const under = files.filter((x) => !x.binary && x.path.startsWith(`${folder}/`))
                  const ids = under.flatMap((x) => x.hunks.map((h) => h.id))
                  if (!ids.length) return null
                  const n = ids.filter((id) => picked.has(id)).length
                  return (
                    <span className="split-file-mark" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={interp(t('split.pickFolder'), { folder })}
                        checked={n === ids.length}
                        ref={(el) => {
                          if (el) el.indeterminate = n > 0 && n < ids.length
                        }}
                        onChange={(e) => toggle(ids, e.target.checked)}
                      />
                    </span>
                  )
                }}
                lead={(f) => {
                  const pf = files.find((x) => x.path === f.path)
                  if (!pf || pf.binary) return null
                  const ids = pf.hunks.map((h) => h.id)
                  const n = ids.filter((id) => picked.has(id)).length
                  return (
                    <span className="split-file-mark" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={interp(t('split.pickFile'), { file: f.path })}
                        checked={ids.length > 0 && n === ids.length}
                        ref={(el) => {
                          if (el) el.indeterminate = n > 0 && n < ids.length
                        }}
                        onChange={(e) => toggle(ids, e.target.checked)}
                      />
                    </span>
                  )
                }}
                action={(f) => {
                  const pf = files.find((x) => x.path === f.path)
                  if (!pf || pf.binary) return <span className="settings-hint">{t('split.binaryShort')}</span>
                  const n = pf.hunks.filter((h) => picked.has(h.id)).length
                  return <span className="settings-hint split-file-count">{`${n}/${pf.hunks.length}`}</span>
                }}
              />
            </div>
          <div className="commit-box split-view-composer">
            <CommitMessageEditor
              repoPath={repoPath}
              branch={branch}
              scopes={scopes}
              summary={summary}
              description={description}
              setSummary={setSummary}
              setDescription={setDescription}
              readOnly={generation.state.phase === 'generating'}
              afterDescription={aiEnabled && <CommitAIGenerate gen={generation} disabled={picked.size === 0} />}
            />
            <div className="commit-actions">
              <span className="settings-hint split-page-summary">{interp(t('split.summary'), { picked: picked.size, total })}</span>
              <button className="btn primary commit-btn" disabled={!canSplit} onClick={split}>
                {busy ? <Loader2 size={13} className="spin" /> : <Scissors size={13} />} {t('split.run')}
              </button>
            </div>
          </div>
          </aside>
        </div>
      )}
    </div>
  )
}
