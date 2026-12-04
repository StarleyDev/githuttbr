import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  LocateFixed,
  Calendar,
  Check,
  Copy,
  CornerUpLeft,
  FileCode,
  GitBranch,
  History,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  X
} from 'lucide-react'
import type { TimelineBlob, TimelineFile, TimelineSources } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useT, interp } from '../i18n'
import { useRepoStore, repoActions } from '../stores/repo'
import { useUIStore } from '../stores/ui'
import {
  TIMELINE_FILTERS,
  buildTimeline,
  filterTimeline,
  recoveryBranchName,
  resolveJump,
  stepCursor,
  type TimelineFilter
} from '../lib/timeline'
import { TimeMachineTrack } from './TimeMachineTrack'
import { TimeMachineEventList } from './TimeMachineEventList'
import { TimeMachineInspector, type CompareBase, type InspectorView } from './TimeMachineInspector'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

/** How many points one read brings in; "Load more" asks for this many again. */
const PAGE_SIZE = 300
/** How long the inspector waits after the handle stops before reading git. */
const SCRUB_DEBOUNCE_MS = 120
/** One timelapse step. */
const PLAY_STEP_MS = 1500

type Mode = 'snapshot' | 'file'

/**
 * Time Machine — the repository's past on one track: commits, the reflog's
 * resets, amends and checkouts, stashes and tags, oldest to newest. Scrub to a
 * point and see what it held; take a file, a branch or the whole HEAD back
 * from it.
 *
 * Everything shown is read from the object database (`diff-tree`, `cat-file`,
 * `diff` between two commits), so scrubbing never checks anything out: HEAD,
 * the index and the working tree only change through the footer's actions,
 * each confirmed and each undoable where git can undo it.
 */
export function TimeMachinePage({ repoPath, view: openOn }: { repoPath: string; view?: 'reflog' }): React.JSX.Element {
  const timeMachineWidth = useSidePaneWidth('timeMachine')
  const t = useT()
  const repo = useRepoStore((s) => s.repos[repoPath])
  const openModal = useUIStore((s) => s.openModal)

  const [mode, setMode] = useState<Mode>('snapshot')
  const [trackedFile, setTrackedFile] = useState<string | null>(null)
  const [trackedDraft, setTrackedDraft] = useState('')
  const [allFiles, setAllFiles] = useState<string[]>([])
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [sources, setSources] = useState<TimelineSources | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filter, setFilter] = useState<TimelineFilter>(openOn === 'reflog' ? 'reflog' : 'all')
  // Whose reflog the track reads: HEAD's ('') or a local branch's.
  const [reflogBranch, setReflogBranch] = useState('')
  // Opened again on the reflog (the toolbar, the palette): show it.
  useEffect(() => {
    if (openOn === 'reflog') setFilter('reflog')
  }, [openOn])
  // The branch picked is only visible on the Reflog filter: leaving it goes back
  // to HEAD's, so "All events" never reads a branch's reflog unseen.
  useEffect(() => {
    if (filter !== 'reflog') setReflogBranch('')
  }, [filter])
  const [query, setQuery] = useState('')
  const [jump, setJump] = useState('')
  const [cursorId, setCursorId] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState<InspectorView>('split')
  const [compare, setCompare] = useState<CompareBase>('head')
  const [file, setFile] = useState<string | null>(null)
  const [copiedFile, setCopiedFile] = useState(false)

  // Re-read the track when the repository moves under it: a commit, a reset,
  // a checkout, a stash or a tag — including the ones this page makes.
  const current = repo?.branches.current ?? ''
  const tipSha = repo?.branches.locals.find((b) => b.isCurrent)?.sha ?? repo?.commits[0]?.hash ?? ''
  const stashKey = repo?.stashes.map((s) => s.sha).join(',') ?? ''
  const tagCount = repo?.branches.tags.length ?? 0
  const repoKey = `${current}\n${tipSha}\n${stashKey}\n${tagCount}`

  const fileMode = mode === 'file'
  useEffect(() => {
    if (fileMode && !trackedFile) return
    let live = true
    setLoadError(null)
    gitApi
      .timelineSources(repoPath, limit, fileMode ? (trackedFile ?? undefined) : undefined, reflogBranch || undefined)
      .then((s) => live && setSources(s))
      .catch((err) => live && setLoadError(err instanceof Error ? err.message : String(err)))
    return () => {
      live = false
    }
  }, [repoPath, limit, fileMode, trackedFile, repoKey, reflogBranch])

  // The file picker's list, read once File history is first asked for.
  useEffect(() => {
    if (!fileMode || allFiles.length) return
    let live = true
    gitApi
      .listTrackedFiles(repoPath)
      .then((list) => live && setAllFiles(list))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [repoPath, fileMode, allFiles.length])

  const { events, more } = useMemo(
    () =>
      sources
        ? buildTimeline(sources, limit, fileMode ? (trackedFile ?? undefined) : undefined)
        : { events: [], more: false },
    [sources, limit, fileMode, trackedFile]
  )
  const order = useMemo(() => filterTimeline(events, filter, query), [events, filter, query])

  // The cursor is kept by identity, so a reload (a new commit, "Load more")
  // leaves the handle on the same point rather than the same position.
  const found = cursorId ? events.findIndex((e) => e.id === cursorId) : -1
  const cursor = found >= 0 ? found : events.length - 1
  const event = events[cursor]
  const select = useCallback(
    (index: number, keepPlaying = false) => {
      if (!keepPlaying) setPlaying(false)
      const e = events[index]
      if (e) setCursorId(e.id)
    },
    [events]
  )
  const step = useCallback((delta: number) => select(stepCursor(cursor, delta, events.length)), [select, cursor, events.length])

  // The inspector follows the handle once it settles, not on every pixel of a drag.
  const [settledId, setSettledId] = useState<string | null>(null)
  useEffect(() => {
    const id = event?.id ?? null
    const timer = window.setTimeout(() => setSettledId(id), SCRUB_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [event?.id])
  const settled = events.find((e) => e.id === settledId) ?? null
  const settledSha = settled?.sha ?? ''

  // Timelapse: one point every PLAY_STEP_MS, stopping at the newest.
  useEffect(() => {
    if (!playing) return
    if (cursor >= events.length - 1) {
      setPlaying(false)
      useUIStore.getState().toast('info', t('timeMachine.reachedNewest'))
      return
    }
    const timer = window.setTimeout(() => select(cursor + 1, true), PLAY_STEP_MS)
    return () => window.clearTimeout(timer)
  }, [playing, cursor, events.length, select, t])
  const togglePlay = (): void => {
    if (playing) return setPlaying(false)
    // From the newest point there is nothing ahead: start over from the oldest.
    if (cursor >= events.length - 1) select(0)
    setPlaying(true)
  }

  // The point's changed files.
  const [files, setFiles] = useState<TimelineFile[] | null>(null)
  useEffect(() => {
    if (!settledSha) return
    let live = true
    setFiles(null)
    gitApi
      .timelineFiles(repoPath, settledSha)
      .then((list) => live && setFiles(list))
      .catch(() => live && setFiles([]))
    return () => {
      live = false
    }
  }, [repoPath, settledSha])

  // Which file the inspector shows: the tracked one in File history; otherwise
  // the one picked, as long as this point changed it — else its first file.
  // In File history, the name the file had at that point: before a rename, the old one.
  const shownFile = fileMode
    ? (sources?.paths?.[settledSha] ?? trackedFile)
    : file && files?.some((f) => f.path === file)
      ? file
      : (files?.[0]?.path ?? null)

  // That file as it stood at the point — the raw view, Copy and Restore all need it.
  const [blob, setBlob] = useState<TimelineBlob | null>(null)
  useEffect(() => {
    setBlob(null)
    if (!settledSha || !shownFile) return
    let live = true
    gitApi
      .timelineBlob(repoPath, settledSha, shownFile)
      .then((b) => live && setBlob(b))
      .catch(() => live && setBlob({ content: null, tooLarge: false, binary: false }))
    return () => {
      live = false
    }
  }, [repoPath, settledSha, shownFile])

  const head = sources?.head ?? ''
  const fileHere = !!blob && (blob.content !== null || blob.tooLarge || blob.binary)

  // ─── actions ───────────────────────────────────────────────────────────────

  const onJump = (e: React.FormEvent): void => {
    e.preventDefault()
    const q = jump.trim()
    if (!q) return
    const index = resolveJump(events, q)
    if (index < 0) {
      useUIStore.getState().toast('info', interp(t('timeMachine.jumpMiss'), { q }))
      return
    }
    select(index)
    setJump('')
  }

  const copyFile = (): void => {
    if (!settled || !shownFile || blob?.content == null) return
    const content = blob.content
    void navigator.clipboard.writeText(content).then(() => {
      setCopiedFile(true)
      useUIStore
        .getState()
        .toast('success', interp(t('timeMachine.fileCopied'), { file: shownFile, sha: settled.shortSha }))
      window.setTimeout(() => setCopiedFile(false), 1600)
    })
  }

  const createBranch = (): void => {
    if (!settled) return
    setPlaying(false)
    const sha = settled.sha
    openModal({
      kind: 'input',
      title: interp(t('timeMachine.branchTitle'), { sha: settled.shortSha }),
      label: interp(t('timeMachine.branchLabel'), { sha: settled.shortSha }),
      initial: recoveryBranchName(sha),
      submitLabel: t('timeMachine.branchSubmit'),
      onSubmit: (name) => {
        const clean = name.trim()
        if (clean) void repoActions.createBranch(repoPath, clean, sha)
      }
    })
  }

  // Stand on the point itself, detached — what the old Reflog dialog's "check out" did.
  const checkoutHere = (): void => {
    if (!settled) return
    setPlaying(false)
    void repoActions.checkout(repoPath, settled.sha)
  }

  const restoreFile = (): void => {
    if (!settled || !shownFile || !fileHere) return
    setPlaying(false)
    const status = repo?.status
    const dirty = !!status && [...status.staged, ...status.unstaged, ...status.conflicted].some((f) => f.path === shownFile)
    const sha = settled.sha
    const path = shownFile
    // i18n-ignore the git command itself, shown verbatim
    const command = `git checkout ${settled.shortSha} -- ${path}`
    openModal({
      kind: 'confirm',
      title: interp(t('timeMachine.restoreTitle'), { file: path, sha: settled.shortSha }),
      message: interp(t(dirty ? 'timeMachine.restoreDirty' : 'timeMachine.restoreClean'), {
        file: path,
        sha: settled.shortSha,
        command
      }),
      danger: dirty,
      confirmLabel: t('timeMachine.restoreConfirm'),
      onConfirm: () => void repoActions.checkoutFileAt(repoPath, sha, path, !dirty)
    })
  }

  const hardReset = (): void => {
    if (!settled) return
    setPlaying(false)
    const sha = settled.sha
    const prev = head
    const branch = current || 'HEAD'
    openModal({
      kind: 'confirm',
      title: interp(t('timeMachine.resetTitle'), { branch, sha: settled.shortSha }),
      message: interp(t('timeMachine.resetMessage'), {
        branch,
        sha: settled.shortSha,
        head: prev.slice(0, 7),
        ref: 'HEAD@{1}',
        // i18n-ignore the git command itself, shown verbatim
        command: `git reset --hard ${settled.shortSha}`
      }),
      danger: true,
      confirmLabel: t('timeMachine.resetConfirm'),
      onConfirm: () => void repoActions.hardResetTo(repoPath, sha, prev)
    })
  }

  const chooseMode = (next: Mode): void => {
    setMode(next)
    if (next === 'file' && !trackedFile) {
      const start = shownFile ?? null
      setTrackedFile(start)
      setTrackedDraft(start ?? '')
    }
  }
  const trackFile = (path: string): void => {
    setTrackedDraft(path)
    if (allFiles.includes(path)) {
      setTrackedFile(path)
      setCursorId(null)
    }
  }

  // ─── layout ────────────────────────────────────────────────────────────────

  let main: React.JSX.Element
  if (loadError) {
    main = <p className="tm-page-empty tm-error">{loadError}</p>
  } else if (fileMode && !trackedFile) {
    main = <p className="tm-page-empty">{t('timeMachine.pickTracked')}</p>
  } else if (!sources) {
    main = (
      <div className="tm-page-empty">
        <Loader2 size={16} className="spin" /> {t('common.loading')}
      </div>
    )
  } else if (!event) {
    main = <p className="tm-page-empty">{fileMode ? t('timeMachine.noFileHistory') : t('timeMachine.noHistory')}</p>
  } else {
    main = (
      <TimeMachineInspector
        repoPath={repoPath}
        event={settled ?? event}
        files={settled ? files : null}
        file={shownFile}
        onFile={(path) => (fileMode ? trackFile(path) : setFile(path))}
        view={view}
        onView={setView}
        compare={compare}
        onCompare={setCompare}
        tags={repo?.branches.tags ?? []}
        head={head}
        blob={blob}
      />
    )
  }

  return (
    <div className="tm-page">
      <header className="tm-header">
        <div className="tm-title">
          <span className="tm-branch" title={current}>
            <GitBranch size={12} />
            <span>{current || 'HEAD'}</span>
          </span>
          <span className="tm-title-sep">/</span>
          <History size={15} className="tm-title-icon" />
          <h1>{t('timeMachine.title')}</h1>
        </div>

        <div className="tm-seg tm-modes" role="tablist">
          <button
            role="tab"
            aria-selected={mode === 'file'}
            className={`tm-seg-btn ${mode === 'file' ? 'active' : ''}`}
            onClick={() => chooseMode('file')}
          >
            <FileCode size={13} className="tm-mode-file" />
            <span>{t('timeMachine.modeFile')}</span>
          </button>
          <button
            role="tab"
            aria-selected={mode === 'snapshot'}
            className={`tm-seg-btn ${mode === 'snapshot' ? 'active' : ''}`}
            onClick={() => chooseMode('snapshot')}
          >
            <Layers size={13} className="tm-mode-snap" />
            <span>{t('timeMachine.modeSnapshot')}</span>
          </button>
        </div>

        <div className="tm-header-tools">
          <label className="tm-search">
            <Search size={13} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('timeMachine.filterPlaceholder')}
              aria-label={t('timeMachine.filterPlaceholder')}
            />
            {query && (
              <button className="tm-search-clear" title={t('timeMachine.clearFilter')} onClick={() => setQuery('')}>
                <X size={12} />
              </button>
            )}
          </label>
          <form className="tm-search tm-jump" onSubmit={onJump} title={interp(t('timeMachine.jumpTitle'), { example: 'HEAD@{3}' })}>
            <Calendar size={12} />
            <input
              value={jump}
              onChange={(e) => setJump(e.target.value)}
              placeholder={t('timeMachine.jumpPlaceholder')}
              aria-label={t('timeMachine.jumpPlaceholder')}
            />
          </form>
          <button
            className="btn primary tm-restore"
            disabled={!settled || (fileMode && !fileHere)}
            onClick={fileMode ? restoreFile : createBranch}
          >
            <RotateCcw size={13} />
            {fileMode ? t('timeMachine.restoreFileShort') : t('timeMachine.restoreSnapshot')}
          </button>
        </div>
      </header>

      {events.length > 0 && (
        <TimeMachineTrack
          events={events}
          cursor={cursor}
          playing={playing}
          onSelect={(i) => select(i)}
          onStep={step}
          onTogglePlay={togglePlay}
        />
      )}

      <div className="tm-body">
        <aside className="tm-side" style={{ width: timeMachineWidth }}>
          <div className="tm-filters" role="tablist">
            {TIMELINE_FILTERS.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={filter === f.id}
                className={`tm-filter ${filter === f.id ? 'active' : ''}`}
                onClick={() => setFilter(f.id)}
              >
                {t(f.labelKey)}
              </button>
            ))}
          </div>
          {filter === 'reflog' && (
            <label className="tm-tracking tm-reflog-ref">
              <span>{t('timeMachine.reflogOf')}</span>
              <select value={reflogBranch} onChange={(e) => setReflogBranch(e.target.value)}>
                <option value="">HEAD</option>
                {(repo?.branches.locals ?? []).map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {fileMode && (
            <label className="tm-tracking">
              <span>{t('timeMachine.trackingFile')}</span>
              <input
                list="tm-tracked-files"
                value={trackedDraft}
                placeholder={t('timeMachine.trackingPlaceholder')}
                onChange={(e) => trackFile(e.target.value)}
              />
              <datalist id="tm-tracked-files">
                {allFiles.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>
          )}
          <TimeMachineEventList events={events} order={order} cursor={cursor} onSelect={(i) => select(i)} />
          {sources && (
            <div className="tm-cap">
              <span>
                {more
                  ? interp(t('timeMachine.cappedNote'), { n: events.length })
                  : interp(t('timeMachine.allNote'), { n: events.length })}
              </span>
              {more && (
                <button className="tm-link" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                  {interp(t('timeMachine.loadMore'), { n: PAGE_SIZE })}
                </button>
              )}
            </div>
          )}
        </aside>
        <SidePaneHandle pane="timeMachine" />

        <div className="tm-main">
          {main}
          <footer className="tm-footer">
            <button className="tm-btn" disabled={blob?.content == null} onClick={copyFile}>
              {copiedFile ? <Check size={13} className="tm-add" /> : <Copy size={13} />}
              {copiedFile ? t('timeMachine.fileCopiedShort') : t('timeMachine.copyFile')}
            </button>
            <div className="tm-footer-risk">
              <button className="tm-risk safe" title={t('timeMachine.riskSafe')} disabled={!settled} onClick={createBranch}>
                <span className="tm-risk-dot" />
                <GitBranch size={13} />
                {t('timeMachine.createBranch')}
              </button>
              <button
                className="tm-risk medium"
                title={t('timeMachine.checkoutHereTitle')}
                disabled={!settled}
                onClick={checkoutHere}
              >
                <span className="tm-risk-dot" />
                <LocateFixed size={13} />
                {t('timeMachine.checkoutHere')}
              </button>
              <button
                className="tm-risk medium"
                title={t('timeMachine.riskMedium')}
                disabled={!settled || !shownFile || !fileHere}
                onClick={restoreFile}
              >
                <span className="tm-risk-dot" />
                <CornerUpLeft size={13} />
                {t('timeMachine.restoreFile')}
              </button>
              <button className="tm-risk danger" title={t('timeMachine.riskDanger')} disabled={!settled} onClick={hardReset}>
                <span className="tm-risk-dot" />
                <ShieldAlert size={13} />
                {t('timeMachine.hardReset')}
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}
