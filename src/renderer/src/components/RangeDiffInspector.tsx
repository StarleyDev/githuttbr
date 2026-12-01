import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, ExternalLink, Loader2 } from 'lucide-react'
import type { PrFile, RangeDiffCommit, RangeDiffEntry } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { showCommitInRepo } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { DiffViewer } from './DiffViewer'
import { ChangedFilesList } from './ChangedFilesList'
import { ViewToggle } from './CommitComposer'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { interpNodes } from './ConflictWorkspace'
import { useT, interp, type TranslationKey } from '../i18n'
import { emojifyGitmoji } from '../../../shared/gitmoji'
import { guessLanguage } from '../lib/highlight'
import { getChangedFileFromPrFile, splitDiffByFile } from '../lib/diffFiles'
import { isSecretFile, maskSecretLine } from '../lib/secrets'
import { timeAgo } from '../lib/timeAgo'
import {
  PAIR_CHANGE_KEY,
  RANGE_DIFF_KIND_KEY,
  getInterdiffStats,
  getMessageLines,
  getPairChange,
  getPairSummaryMessage,
  needsReview,
  pairPatchFiles,
  parseInterdiff,
  type InterdiffSection
} from '../lib/rangeDiffReview'

type InspectorTab = 'interdiff' | 'side' | 'message' | 'full'

const TABS: { id: InspectorTab; labelKey: TranslationKey }[] = [
  { id: 'interdiff', labelKey: 'rangeDiff.tab.interdiff' },
  { id: 'side', labelKey: 'rangeDiff.tab.side' },
  { id: 'message', labelKey: 'rangeDiff.tab.message' },
  { id: 'full', labelKey: 'rangeDiff.tab.full' }
]

const SECTION_KEY: Record<Exclude<InterdiffSection['kind'], 'file'>, TranslationKey> = {
  metadata: 'rangeDiff.section.metadata',
  message: 'rangeDiff.section.message'
}

/** The tab the inspector was last on — kept across pairs, so walking the list stays on one view. */
let lastTab: InspectorTab = 'interdiff'

/** Both sides of the selected pair, read once each: date, message, patch. */
function usePairCommits(
  repoPath: string,
  entry: RangeDiffEntry
): { before: RangeDiffCommit | null; after: RangeDiffCommit | null; loading: boolean } {
  const [state, setState] = useState<{ before: RangeDiffCommit | null; after: RangeDiffCommit | null; loading: boolean }>({
    before: null,
    after: null,
    loading: true
  })
  useEffect(() => {
    let live = true
    const read = (sha: string | null): Promise<RangeDiffCommit | null> =>
      sha ? gitApi.getRangeDiffCommit(repoPath, sha).catch(() => null) : Promise.resolve(null)
    void Promise.all([read(entry.oldSha), read(entry.newSha)]).then(([before, after]) => {
      if (live) setState({ before, after, loading: false })
    })
    return () => {
      live = false
    }
  }, [repoPath, entry.oldSha, entry.newSha])
  return state
}

/**
 * The selected pair, inspected: what kind of pair it is, its two commits, what
 * changed between them, and four ways to read that — the interdiff, the two
 * patches side by side, the two messages, and the branch's whole diff.
 */
export function RangeDiffInspector({
  repoPath,
  entry,
  beforeSha,
  afterSha,
  reviewed,
  onMarkAndNext
}: {
  repoPath: string
  entry: RangeDiffEntry
  /** The two tips compared, for the whole-branch diff. */
  beforeSha: string
  afterSha: string
  reviewed: boolean
  onMarkAndNext: () => void
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const [tab, setTabState] = useState<InspectorTab>(lastTab)
  const setTab = (next: InspectorTab): void => {
    lastTab = next
    setTabState(next)
  }
  const sides = usePairCommits(repoPath, entry)
  const sections = useMemo(() => parseInterdiff(entry.body), [entry.body])
  const stats = useMemo(() => getInterdiffStats(sections), [sections])
  const change = getPairChange(entry)
  const ago = (unix: number): string => {
    const a = timeAgo(unix * 1000, Date.now())
    return a ? interp(t(a.key), { n: a.n }) : ''
  }

  const copySummary = (): void => {
    const msg = getPairSummaryMessage(entry)
    const text = interp(t(msg.key), { ...msg.vars, ...(msg.changeKey ? { change: t(msg.changeKey) } : {}) })
    void navigator.clipboard.writeText(text).then(
      () => toast('success', t('rangeDiff.copied')),
      () => toast('error', t('rangeDiff.copyFailed'))
    )
  }

  const openNew = async (): Promise<void> => {
    if (!entry.newSha) return
    const sha = (await gitApi.resolveRev(repoPath, entry.newSha).catch(() => null)) ?? entry.newSha
    showCommitInRepo(repoPath, sha)
  }

  const filesWord = stats.files === 1 ? t('rangeDiff.files.one') : interp(t('rangeDiff.files.many'), { n: stats.files })
  const changedLine =
    entry.kind === 'modified'
      ? interpNodes(t('rangeDiff.changedLine'), {
          change: <b key="c">{t(PAIR_CHANGE_KEY[change ?? 'code'])}</b>,
          files: filesWord,
          added: (
            <span key="a" className="rdp-plus">
              +{stats.added}
            </span>
          ),
          removed: (
            <span key="r" className="rdp-minus">
              −{stats.removed}
            </span>
          )
        })
      : entry.kind === 'unchanged'
        ? interpNodes(t('rangeDiff.changedOnly'), { change: <b key="c">{t(PAIR_CHANGE_KEY.sha)}</b> })
        : t(entry.kind === 'added' ? 'rangeDiff.onlyAfter' : 'rangeDiff.onlyBefore')

  const side = (labelKey: TranslationKey, sha: string | null, commit: RangeDiffCommit | null, cls: string): React.ReactNode =>
    sha ? (
      <span>
        {interpNodes(t(labelKey), {
          sha: (
            <code key="s" className={`rdp-sha ${cls}`}>
              {sha.slice(0, 7)}
            </code>
          ),
          when: commit ? ago(commit.date) : '…'
        })}
      </span>
    ) : null

  return (
    <main className="rdp-inspector">
      <div className="rdp-insp-head">
        <div className="rdp-insp-title">
          <span className={`rdp-badge ${entry.kind}`}>{t(RANGE_DIFF_KIND_KEY[entry.kind])}</span>
          <h2 title={emojifyGitmoji(entry.subject)}>{emojifyGitmoji(entry.subject)}</h2>
          <span className="rdp-grow" />
          <button className="rdp-btn" onClick={copySummary}>
            <Copy size={13} /> {t('rangeDiff.copySummary')}
          </button>
          <button
            className="rdp-btn"
            disabled={!entry.newSha}
            title={entry.newSha ? undefined : t('rangeDiff.openNewNone')}
            onClick={() => void openNew()}
          >
            <ExternalLink size={13} /> {t('rangeDiff.openNew')}
          </button>
          <button
            className={`rdp-btn accent ${reviewed ? 'on' : ''}`}
            disabled={!needsReview(entry.kind)}
            title={needsReview(entry.kind) ? undefined : t('rangeDiff.seenBefore')}
            onClick={onMarkAndNext}
          >
            <Check size={13} /> {t(reviewed ? 'rangeDiff.unmark' : 'rangeDiff.markNext')}
          </button>
        </div>
        <div className="rdp-insp-meta">
          {side('rangeDiff.side.before', entry.oldSha, sides.before, 'before')}
          {side('rangeDiff.side.after', entry.newSha, sides.after, 'after')}
          <span>{changedLine}</span>
        </div>
        <div className="rdp-tabs" role="tablist" aria-label={t('rangeDiff.tabs')}>
          {TABS.map((x) => (
            <button
              key={x.id}
              role="tab"
              id={`rdp-tab-${x.id}`}
              aria-selected={tab === x.id}
              aria-controls="rdp-tabpanel"
              tabIndex={tab === x.id ? 0 : -1}
              className={tab === x.id ? 'active' : ''}
              onClick={() => setTab(x.id)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                const i = TABS.findIndex((y) => y.id === tab)
                const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]
                setTab(next.id)
                document.getElementById(`rdp-tab-${next.id}`)?.focus()
              }}
            >
              {t(x.labelKey)}
            </button>
          ))}
        </div>
      </div>
      <div
        className={`rdp-insp-body${tab === 'full' ? ' rdp-insp-body-full' : ''}`}
        role="tabpanel"
        id="rdp-tabpanel"
        aria-labelledby={`rdp-tab-${tab}`}
      >
        {tab === 'interdiff' && <InterdiffView entry={entry} sections={sections} />}
        {tab === 'side' && <SideBySideView entry={entry} before={sides.before} after={sides.after} loading={sides.loading} repoPath={repoPath} />}
        {tab === 'message' && <MessageView entry={entry} before={sides.before} after={sides.after} loading={sides.loading} />}
        {tab === 'full' && <FullDiffView repoPath={repoPath} beforeSha={beforeSha} afterSha={afterSha} />}
      </div>
    </main>
  )
}

/** Patch text with its secret values masked, when the file is one and masking is on. */
function useMask(): (path: string) => boolean {
  const maskSecrets = useSettingsStore((s) => s.settings.maskSecrets)
  return (path: string) => !!maskSecrets && isSecretFile(path)
}

function InterdiffView({ entry, sections }: { entry: RangeDiffEntry; sections: InterdiffSection[] }): React.JSX.Element {
  const t = useT()
  const masked = useMask()
  if (entry.kind !== 'modified') {
    return (
      <p className="rdp-note">
        {t(entry.kind === 'unchanged' ? 'rangeDiff.sameEverything' : entry.kind === 'added' ? 'rangeDiff.newOnly' : 'rangeDiff.droppedOnly')}
      </p>
    )
  }
  const shown = sections.filter((s) => s.lines.length > 0 && s.changed)
  return (
    <>
      <p className="rdp-note">
        {interpNodes(t('rangeDiff.interdiffExplain'), {
          plus: (
            <code key="p" className="rdp-plus">
              +
            </code>
          ),
          minus: (
            <code key="m" className="rdp-minus">
              −
            </code>
          )
        })}
      </p>
      {shown.length === 0 && <p className="rdp-note">{t('rangeDiff.noInterdiffLines')}</p>}
      {shown.map((s) => {
        const mask = s.kind === 'file' && masked(s.path)
        return (
          <div key={`${s.kind}:${s.path}`} className="rdp-file">
            <div className="rdp-file-head">
              <span className={s.kind === 'file' ? 'rdp-mono' : ''}>{s.kind === 'file' ? s.path : t(SECTION_KEY[s.kind])}</span>
              <span className="rdp-mono">
                <span className="rdp-plus">+{s.added}</span> <span className="rdp-minus">−{s.removed}</span>
              </span>
            </div>
            <div className="diff-viewer rdp-interdiff">
              {s.lines.map((l, i) => {
                // Lines range-diff skipped: a rule across the block, not a row of its own.
                if (l.mark === 'gap') return <div key={i} className="rdp-gap" aria-hidden="true" />
                // The patch's own hunk headers read as hunks inside the interdiff;
                // every other line starts with that patch's marker, kept unmasked.
                const isHunk = l.text.startsWith('@@')
                const text = mask && !isHunk ? `${l.text[0] ?? ''}${maskSecretLine(l.text.slice(1))}` : l.text
                const kind = l.mark === '+' ? 'add' : l.mark === '-' ? 'del' : isHunk ? 'hunk' : 'ctx'
                return (
                  <div key={i} className={`diff-line ${kind}`}>
                    <span className="diff-sign">{l.mark === '+' ? '+' : l.mark === '-' ? '−' : ' '}</span>
                    <span className="diff-text">{text || ' '}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </>
  )
}

function SideBySideView({
  entry,
  before,
  after,
  loading,
  repoPath
}: {
  entry: RangeDiffEntry
  before: RangeDiffCommit | null
  after: RangeDiffCommit | null
  loading: boolean
  repoPath: string
}): React.JSX.Element {
  const t = useT()
  const masked = useMask()
  const pairs = useMemo(
    () => pairPatchFiles(splitDiffByFile(before?.patch ?? ''), splitDiffByFile(after?.patch ?? '')),
    [before, after]
  )
  if (loading) return <Loading />
  const tooBig = (entry.oldSha && before?.truncated) || (entry.newSha && after?.truncated)
  const cell = (patch: string | undefined, path: string, sha: string | null): React.ReactNode =>
    !sha ? (
      <div className="rdp-side-none">{t(entry.kind === 'added' ? 'rangeDiff.noBefore' : 'rangeDiff.noAfter')}</div>
    ) : patch ? (
      <div className="rdp-side-scroll">
        <DiffViewer diff={patch} file={path} lang={guessLanguage(path)} maskValues={masked(path)} repoPath={repoPath} />
      </div>
    ) : (
      <div className="rdp-side-none">{t('rangeDiff.fileAbsent')}</div>
    )
  return (
    <>
      {tooBig && <p className="rdp-note">{t('rangeDiff.tooBig')}</p>}
      {pairs.length === 0 && !tooBig && <p className="rdp-note">{t('rangeDiff.noPatch')}</p>}
      {pairs.map((p) => (
        <div key={p.path} className="rdp-file">
          <div className="rdp-file-head">
            <span className="rdp-mono">{p.path}</span>
          </div>
          <div className="rdp-side">
            <div className="rdp-side-col">
              <div className="rdp-caps">{t('rangeDiff.before')}</div>
              {cell(p.before, p.path, entry.oldSha)}
            </div>
            <div className="rdp-side-col">
              <div className="rdp-caps">{t('rangeDiff.after')}</div>
              {cell(p.after, p.path, entry.newSha)}
            </div>
          </div>
        </div>
      ))}
    </>
  )
}

function MessageView({
  entry,
  before,
  after,
  loading
}: {
  entry: RangeDiffEntry
  before: RangeDiffCommit | null
  after: RangeDiffCommit | null
  loading: boolean
}): React.JSX.Element {
  const t = useT()
  const lines = useMemo(() => getMessageLines(before?.message ?? '', after?.message ?? ''), [before, after])
  if (loading) return <Loading />
  const col = (labelKey: TranslationKey, sha: string | null, list: { text: string; changed: boolean }[], kind: 'del' | 'add'): React.ReactNode => (
    <div className="rdp-side-col">
      <div className="rdp-caps">{t(labelKey)}</div>
      {sha ? (
        <div className="diff-viewer rdp-message">
          {list.map((l, i) => (
            <div key={i} className={`diff-line ${l.changed && entry.oldSha && entry.newSha ? kind : 'ctx'}`}>
              <span className="diff-text">{l.text || ' '}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rdp-side-none">{t(entry.kind === 'added' ? 'rangeDiff.noBefore' : 'rangeDiff.noAfter')}</div>
      )}
    </div>
  )
  return (
    <div className="rdp-file">
      <div className="rdp-side">
        {col('rangeDiff.before', entry.oldSha, lines.before, 'del')}
        {col('rangeDiff.after', entry.newSha, lines.after, 'add')}
      </div>
    </div>
  )
}

/**
 * `git diff <before> <after>` — the branch as a plain diff sees it, rebase noise
 * and all. The files are listed beside it, as paths or as a tree like the PR
 * page; picking one scrolls its diff into view.
 */
function FullDiffView({ repoPath, beforeSha, afterSha }: { repoPath: string; beforeSha: string; afterSha: string }): React.JSX.Element {
  const t = useT()
  const masked = useMask()
  const filesWidth = useSidePaneWidth('rangeDiffFiles')
  const [files, setFiles] = useState<PrFile[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [current, setCurrent] = useState<string | null>(null)
  const diffsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let live = true
    setFiles(null)
    setError(null)
    setCurrent(null)
    gitApi.getCommitRangeFiles(repoPath, beforeSha, afterSha).then(
      (list) => live && setFiles(list),
      (err: unknown) => live && setError(err instanceof Error ? err.message : String(err))
    )
    return () => {
      live = false
    }
  }, [repoPath, beforeSha, afterSha])
  const changed = useMemo(() => (files ?? []).map(getChangedFileFromPrFile), [files])
  const showFile = (path: string): void => {
    setCurrent(path)
    const el = [...(diffsRef.current?.querySelectorAll<HTMLElement>('[data-diff-path]') ?? [])].find(
      (n) => n.dataset.diffPath === path
    )
    el?.scrollIntoView({ block: 'start' })
  }
  const note = (
    <p className="rdp-note">
      {interpNodes(t('rangeDiff.fullExplain'), {
        before: (
          <code key="b" className="rdp-sha before">
            {beforeSha.slice(0, 7)}
          </code>
        ),
        after: (
          <code key="a" className="rdp-sha after">
            {afterSha.slice(0, 7)}
          </code>
        )
      })}
    </p>
  )
  if (error || !files || files.length === 0) {
    return (
      <div className="rdp-full-diffs">
        {note}
        {error ? (
          <p className="rdp-note rdp-error">{error}</p>
        ) : !files ? (
          <Loading />
        ) : (
          <p className="rdp-note">{t('rangeDiff.fullEmpty')}</p>
        )}
      </div>
    )
  }
  return (
    <>
      <aside className="rdp-full-files" style={{ width: filesWidth }} aria-label={t('rangeDiff.fullFiles')}>
        <div className="rdp-full-files-head">
          <span>{t('rangeDiff.fullFiles')}</span>
          <span className="rdp-full-files-count">{files.length}</span>
          <span className="rdp-full-files-toggle">
            <ViewToggle />
          </span>
        </div>
        <div className="rdp-full-files-list">
          <ChangedFilesList files={changed} current={current} onSelect={showFile} />
        </div>
      </aside>
      <SidePaneHandle pane="rangeDiffFiles" />
      <div className="rdp-full-diffs" ref={diffsRef}>
        {note}
        {files.map((f) => (
          <div key={f.filename} className="rdp-file" data-diff-path={f.filename}>
            <div className="rdp-file-head">
              <span className="rdp-mono">{f.filename}</span>
              <span className="rdp-mono">
                <span className="rdp-plus">+{f.additions}</span> <span className="rdp-minus">−{f.deletions}</span>
              </span>
            </div>
            {f.patch ? (
              <div className="rdp-side-scroll">
                <DiffViewer
                  diff={f.patch}
                  file={f.filename}
                  lang={guessLanguage(f.filename)}
                  maskValues={masked(f.filename)}
                  repoPath={repoPath}
                />
              </div>
            ) : (
              <div className="rdp-side-none">{t('rangeDiff.fullNoPatch')}</div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

function Loading(): React.JSX.Element {
  return (
    <div className="rdp-state">
      <Loader2 size={18} className="spin" />
    </div>
  )
}
