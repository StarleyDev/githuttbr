import { useEffect, useMemo, useState } from 'react'
import { Loader2, Scissors } from 'lucide-react'
import type { FileChangeKind, FileEntry } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { repoActions, useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { useT, interp } from '../i18n'
import { buildPartialPatch, parsePatchFiles, type PatchFile } from '../lib/splitPatch'
import { CommitMessageEditor } from './CommitMessageEditor'
import { CommitAIGenerate } from './CommitAIGenerate'
import { useCommitGeneration } from './useCommitGeneration'
import { FileListView } from './FileListView'
import { ViewToggle } from './CommitComposer'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

const NO_SCOPES: string[] = []

/** A file's status for the list, read from its diff header. */
function getPatchFileStatus(f: PatchFile): FileChangeKind {
  if (f.head.some((l) => l.startsWith('new file mode'))) return 'A'
  if (f.head.some((l) => l.startsWith('deleted file mode'))) return 'D'
  if (f.head.some((l) => l.startsWith('rename from'))) return 'R'
  return 'M'
}

/**
 * Split a commit, as a page: the commit's files on the left (list or tree),
 * the hunks of the one picked on the right — tick the ones that belong in a
 * commit of their own — and the commit composer below, with the type, the
 * co-authors, the description and the AI, for the new commit's message. The
 * new commit goes right before the original, which keeps the rest; later
 * commits keep their contents and only get new hashes.
 */
export function SplitCommitPage({ repoPath, sha, subject }: { repoPath: string; sha: string; subject: string }): React.JSX.Element {
  const t = useT()
  const listWidth = useSidePaneWidth('splitCommitFiles')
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

  const closeSelf = (): void => {
    const st = useSettingsStore.getState()
    for (const tab of st.settings.tabs) {
      if (tab.kind === 'page') continue
      const i = (tab.pages ?? []).findIndex((p) => p.type === 'split-commit' && p.repoPath === repoPath)
      if (i >= 0) return st.closeRepoPage(tab.id, i)
    }
  }

  const split = (): void => {
    if (!canSplit) return
    setBusy(true)
    void repoActions
      .splitCommit(repoPath, sha, patch, message)
      .then((ok) => {
        if (ok) closeSelf()
      })
      .finally(() => setBusy(false))
  }

  return (
    <div className="split-page">
      <header className="split-page-head">
        <Scissors size={18} className="gf-head-icon" />
        <div className="split-page-title">
          <h1>{t('split.title')}</h1>
          <span className="settings-hint">{interp(t('split.intro'), { sha: sha.slice(0, 7), subject })}</span>
        </div>
      </header>

      {error ? (
        <p className="line-history-empty line-history-error">{error}</p>
      ) : !files ? (
        <div className="line-history-empty">
          <Loader2 size={18} className="spin" />
        </div>
      ) : (
        <div className="split-page-body">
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
                action={(f) => {
                  const pf = files.find((x) => x.path === f.path)
                  if (!pf || pf.binary) return <span className="settings-hint">{t('split.binaryShort')}</span>
                  const ids = pf.hunks.map((h) => h.id)
                  const n = ids.filter((id) => picked.has(id)).length
                  return (
                    <span className="split-file-mark" onClick={(e) => e.stopPropagation()}>
                      <span className="settings-hint">{`${n}/${ids.length}`}</span>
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
              />
            </div>
          </aside>
          <SidePaneHandle pane="splitCommitFiles" />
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
                  shown.hunks.map((h) => (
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
                  ))
                )}
              </>
            ) : (
              <p className="settings-hint">{t('split.pickFileHint')}</p>
            )}
          </main>
        </div>
      )}

      <div className="commit-box split-page-composer">
        <span className="gf-overline">{t('split.messageLabel')}</span>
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
    </div>
  )
}
