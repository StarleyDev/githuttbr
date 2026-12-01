import { useEffect, useMemo, useState } from 'react'
import { AlignLeft, Check, Columns2, Copy, FileCode, FileText, FolderTree, Loader2 } from 'lucide-react'
import type { TagInfo, TimelineBlob, TimelineFile } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useT, interp, type TranslationKey } from '../i18n'
import { guessLanguage, highlightLine } from '../lib/highlight'
import { isSecretFile, maskSecretLine } from '../lib/secrets'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { DiffViewer } from './DiffViewer'
import { countDiffLines, splitTemplate, type TimelineEvent } from '../lib/timeline'
import { emojifyGitmoji } from '../../../shared/gitmoji'

export type InspectorView = 'split' | 'unified' | 'raw' | 'tree'
/** `head`, `parent`, or `tag:<name>`. */
export type CompareBase = string

/** Files past this many lines are cut in the raw view — a viewer, not an editor. */
const MAX_RAW_LINES = 2000

const VIEWS: { id: InspectorView; labelKey: TranslationKey; icon: typeof Columns2 }[] = [
  { id: 'split', labelKey: 'timeMachine.viewSplit', icon: Columns2 },
  { id: 'unified', labelKey: 'timeMachine.viewUnified', icon: AlignLeft },
  { id: 'raw', labelKey: 'timeMachine.viewRaw', icon: FileText },
  { id: 'tree', labelKey: 'timeMachine.viewTree', icon: FolderTree }
]

/** The revision a compare choice names, for `git diff <base> <point>`. */
export function compareRev(base: CompareBase, event: TimelineEvent, head: string): string {
  if (base === 'parent') return `${event.sha}^`
  if (base.startsWith('tag:')) return `refs/tags/${base.slice(4)}`
  return head || 'HEAD'
}

/**
 * The right-hand stage: what the point under the handle holds. Its changed
 * files, one of them as a diff against HEAD, the parent or a tag (the app's
 * own DiffViewer, with its highlighting and secret masking), the file as it
 * stood, or the list of what changed. Everything is read from the object
 * database: nothing is checked out.
 */
export function TimeMachineInspector({
  repoPath,
  event,
  files,
  file,
  onFile,
  view,
  onView,
  compare,
  onCompare,
  tags,
  head,
  blob
}: {
  repoPath: string
  event: TimelineEvent
  /** The point's changed files; null while they load. */
  files: TimelineFile[] | null
  file: string | null
  onFile: (path: string) => void
  view: InspectorView
  onView: (view: InspectorView) => void
  compare: CompareBase
  onCompare: (base: CompareBase) => void
  tags: TagInfo[]
  head: string
  /** The selected file at this point, read by the page (it also feeds Copy). */
  blob: TimelineBlob | null
}): React.JSX.Element {
  const t = useT()
  const maskSecrets = useSettingsStore((s) => s.settings.maskSecrets)
  const [copied, setCopied] = useState(false)

  const base = compareRev(compare, event, head)
  const [diff, setDiff] = useState<string | null>(null)
  const [diffError, setDiffError] = useState<string | null>(null)
  const wantsDiff = view === 'split' || view === 'unified'
  useEffect(() => {
    if (!file || !wantsDiff) return
    let live = true
    setDiff(null)
    setDiffError(null)
    gitApi
      .timelineDiff(repoPath, base, event.sha, file)
      .then((d) => live && setDiff(d))
      .catch((err) => live && setDiffError(err instanceof Error ? err.message : String(err)))
    return () => {
      live = false
    }
  }, [repoPath, base, event.sha, file, wantsDiff])

  const rawLines = useMemo(() => {
    if (!blob?.content || !file) return []
    const lang = guessLanguage(file)
    const mask = maskSecrets && isSecretFile(file)
    return blob.content
      .split('\n')
      .slice(0, MAX_RAW_LINES)
      .map((line) => highlightLine(mask ? maskSecretLine(line) : line, lang))
  }, [blob, file, maskSecrets])
  // The diff header's totals are the shown diff's, against whichever baseline.
  const totals = useMemo(() => (diff ? countDiffLines(diff) : null), [diff])
  const rawTotal = useMemo(() => (blob?.content ? blob.content.split('\n').length : 0), [blob])

  const copySha = (): void => {
    void navigator.clipboard.writeText(event.sha).then(() => {
      setCopied(true)
      useUIStore.getState().toast('success', interp(t('timeMachine.shaCopied'), { sha: event.shortSha }))
      window.setTimeout(() => setCopied(false), 1600)
    })
  }

  const current = files?.find((f) => f.path === file)
  const compareLabel =
    compare === 'parent'
      ? t('timeMachine.compareParentShort')
      : compare.startsWith('tag:')
        ? compare.slice(4)
        : interp(t('timeMachine.compareHeadShort'), { sha: head.slice(0, 7) })

  let body: React.JSX.Element
  if (files === null) {
    body = (
      <div className="tm-stage-empty">
        <Loader2 size={16} className="spin" />
      </div>
    )
  } else if (view === 'tree') {
    body = (
      <div className="tm-tree">
        <div className="tm-tree-head">
          <span>{interp(t('timeMachine.treeHeader'), { sha: event.shortSha })}</span>
          <span>{interp(t('timeMachine.changedCount'), { n: files.length })}</span>
        </div>
        {files.length === 0 ? (
          <p className="tm-stage-empty">{t('timeMachine.noFiles')}</p>
        ) : (
          <div className="tm-tree-list">
            {files.map((f) => (
              <button
                key={f.path}
                className="tm-tree-row"
                onClick={() => {
                  onFile(f.path)
                  onView('split')
                }}
              >
                <FileCode size={14} className="tm-tree-icon" />
                <span className="tm-tree-path">{f.path}</span>
                <span className={`tm-status status-${f.status}`}>{f.status}</span>
                <span className="tm-stat">
                  <span className="tm-add">+{f.additions}</span>
                  <span className="tm-del">-{f.deletions}</span>
                </span>
                <span className="tm-tree-go">{t('timeMachine.inspect')}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    )
  } else if (!file) {
    body = <p className="tm-stage-empty">{files.length ? t('timeMachine.pickFile') : t('timeMachine.noFiles')}</p>
  } else if (view === 'raw') {
    body =
      blob === null ? (
        <div className="tm-stage-empty">
          <Loader2 size={16} className="spin" />
        </div>
      ) : blob.tooLarge ? (
        <p className="tm-stage-empty">{t('timeMachine.tooLarge')}</p>
      ) : blob.binary ? (
        <p className="tm-stage-empty">{t('timeMachine.binary')}</p>
      ) : blob.content === null ? (
        <p className="tm-stage-empty">{interp(t('timeMachine.notHere'), { file })}</p>
      ) : (
        <div className="tm-raw">
          <div className="tm-raw-head">
            <span>
              {/* The path and the date stand out of the sentence; the words around
                  them keep the translation's order. */}
              {splitTemplate(t('timeMachine.rawHeader')).map((part, i) =>
                'text' in part ? (
                  <span key={i}>{part.text}</span>
                ) : part.var === 'file' ? (
                  <span key={i} className="tm-hl-file">
                    {file}
                  </span>
                ) : part.var === 'date' ? (
                  <span key={i} className="tm-hl-date">
                    {new Date(event.date * 1000).toLocaleString()}
                  </span>
                ) : null
              )}
            </span>
            <span>
              {rawTotal > MAX_RAW_LINES
                ? interp(t('timeMachine.rawCut'), { n: MAX_RAW_LINES, total: rawTotal })
                : interp(t('timeMachine.lineCount'), { n: rawTotal })}
            </span>
          </div>
          <pre className="tm-raw-code hljs">
            {rawLines.map((html, i) => (
              <div className="tm-raw-line" key={i}>
                <span className="tm-raw-no">{i + 1}</span>
                <span className="tm-raw-text" dangerouslySetInnerHTML={{ __html: html }} />
              </div>
            ))}
          </pre>
        </div>
      )
  } else if (diffError) {
    body = <p className="tm-stage-empty tm-error">{diffError}</p>
  } else if (diff === null) {
    body = (
      <div className="tm-stage-empty">
        <Loader2 size={16} className="spin" />
      </div>
    )
  } else {
    body = (
      <div className="tm-diff">
        <div className="tm-diff-head">
          <span className="tm-diff-side">
            {interp(t('timeMachine.diffBaseline'), { base: compareLabel })}
            {totals && <span className="tm-del">-{totals.deletions}</span>}
          </span>
          <span className="tm-diff-side">
            {interp(t('timeMachine.diffPoint'), { sha: event.shortSha, ref: event.ref || event.shortSha })}
            {totals && <span className="tm-add">+{totals.additions}</span>}
          </span>
        </div>
        <DiffViewer
          key={`${file}\n${base}\n${event.sha}`}
          diff={diff}
          file={file}
          lang={guessLanguage(file)}
          // Same rule as every other diff in the app: secret-looking files
          // show KEY=•••• while the setting is on.
          maskValues={maskSecrets && isSecretFile(file)}
          repoPath={repoPath}
          split={view === 'split'}
        />
      </div>
    )
  }

  return (
    <main className="tm-stage">
      <div className="tm-stage-head">
        <div className="tm-stage-row">
          <div className="tm-inspecting">
            <span className="tm-muted">{t('timeMachine.inspecting')}</span>
            <button className="tm-sha-btn" title={t('timeMachine.copySha')} onClick={copySha}>
              <span>{event.shortSha}</span>
              {copied ? <Check size={11} className="tm-add" /> : <Copy size={11} />}
            </button>
            <span className="tm-inspecting-title" title={event.subject}>
              {emojifyGitmoji(event.subject)}
            </span>
          </div>
          <label className="tm-compare">
            <span className="tm-muted">{t('timeMachine.compareVs')}</span>
            <select className="tm-select" value={compare} onChange={(e) => onCompare(e.target.value)}>
              <option value="head">{interp(t('timeMachine.compareHead'), { sha: head.slice(0, 7) })}</option>
              <option value="parent">{interp(t('timeMachine.compareParent'), { rev: `${event.shortSha}~1` })}</option>
              {tags.map((tag) => (
                <option key={tag.name} value={`tag:${tag.name}`}>
                  {interp(t('timeMachine.compareTag'), { tag: tag.name })}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="tm-stage-row">
          <div className="tm-seg" role="tablist">
            {VIEWS.map((v) => {
              const Icon = v.icon
              return (
                <button
                  key={v.id}
                  role="tab"
                  aria-selected={view === v.id}
                  className={`tm-seg-btn ${view === v.id ? 'active' : ''}`}
                  onClick={() => onView(v.id)}
                >
                  <Icon size={12} />
                  <span>{t(v.labelKey)}</span>
                </button>
              )
            })}
          </div>
          <label className="tm-file-pick">
            <span className="tm-muted">{interp(t('timeMachine.snapshotFiles'), { n: files?.length ?? 0 })}</span>
            <span className="tm-select-wrap">
              <FileCode size={13} />
              <select
                className="tm-select bare"
                value={file ?? ''}
                disabled={!files?.length}
                onChange={(e) => onFile(e.target.value)}
              >
                {file && !current && <option value={file}>{file}</option>}
                {files?.map((f) => (
                  <option key={f.path} value={f.path}>
                    {`${f.path} (+${f.additions} -${f.deletions})`}
                  </option>
                ))}
              </select>
            </span>
          </label>
        </div>
      </div>
      <div className="tm-stage-body">{body}</div>
    </main>
  )
}
