import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, ChevronDown, ChevronRight, ChevronUp, Copy, Download, ExternalLink, FileText, ListFilter, Loader2, Radio, Search, Terminal, WrapText, X } from 'lucide-react'
import type { CiJobLog as CiJobLogText, CiRunJob } from '../../../shared/types'
import { hostingApi, shellApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { interp, useT, useUiLanguage } from '../i18n'
import {
  appendLogLines,
  findLogSections,
  getDefaultOpenSteps,
  getFirstErrorLine,
  getLineNumber,
  getLinesText,
  getLogRows,
  getMatchFrom,
  getNewChunkLines,
  getNextErrorLine,
  getRailSteps,
  getStepAtLine,
  getStepExitCode,
  getStepMatchCounts,
  getStepRange,
  mergeWholeLog,
  searchLog,
  splitLogText,
  type CiLogLines,
  type LogMatch
} from '../lib/ciLogView'
import { getFailedTests } from '../lib/testFailures'
import { CiLogLinesView, type LogJump } from './CiLogLinesView'
import { CiDuration, CiStatusIcon } from './CiRunBits'
import { FailedTests } from './PrChecksSection'
import type { CiTokens } from './useCiHost'

/** How often a running job's log is asked again. Never on a page clock. */
const LIVE_POLL_MS = 5000

type LogState = 'loading' | 'ready' | 'waiting' | 'unavailable'

/** A request from the page to show one step: `seq` makes the same step a new request. */
export interface StepFocus {
  /** The step to open and show; -1 for none (a host without steps). */
  step: number
  seq: number
  /** Keep following the log's tail afterwards (what is running now). */
  follow?: boolean
}

/**
 * The selected job's log, under the job strip: its steps as an accordion —
 * each step a header row, the failed and running ones open — or the whole log
 * raw, both drawn a screen at a time by `CiLogLinesView`. Search, the first
 * error and download sit in its toolbar; a running
 * job is asked again every few seconds and followed with Live tail.
 */
export function CiJobLog({
  repoPath,
  remoteUrl,
  tokens,
  runId,
  job,
  focus,
  onJobUpdate
}: {
  repoPath: string
  remoteUrl: string
  tokens: CiTokens
  runId: string
  job: CiRunJob
  focus: StepFocus | null
  /** The job as a live poll found it, for the strip and the list. */
  onJobUpdate: (job: CiRunJob) => void
}): React.JSX.Element {
  const t = useT()
  const lang = useUiLanguage()
  const toast = useUIStore((s) => s.toast)

  const [log, setLog] = useState<CiLogLines | null>(null)
  const [logState, setLogState] = useState<LogState>('loading')
  const [bytes, setBytes] = useState(0)
  const [truncated, setTruncated] = useState(false)
  const logRef = useRef<CiLogLines | null>(null)
  // The text as the host sent it, for "Download log" and the failed tests.
  const textRef = useRef('')

  const running = job.phase !== 'completed'
  const jobRef = useRef(job)
  jobRef.current = job
  const onJobUpdateRef = useRef(onJobUpdate)
  onJobUpdateRef.current = onJobUpdate

  // A finished job's log is read once. A running one is asked again every few
  // seconds while the window is visible — what is new where the host can say
  // (Azure), else the whole log merged in — and the job with it, so its steps
  // move. When it finishes, `running` flips and this runs once more: the
  // final read.
  useEffect(() => {
    let live = true
    let timer = 0

    const readLogText = async (stillRunning: boolean): Promise<void> => {
      const held = logRef.current
      const from = stillRunning && held && held.raw.length > 0 ? held.raw.length : undefined
      let answer: CiJobLogText | null
      try {
        answer = await hostingApi.ciJobLogFull(repoPath, remoteUrl, tokens, runId, jobRef.current.id, from)
      } catch {
        answer = null
      }
      if (!live) return
      if (!answer) {
        if (!logRef.current) setLogState(stillRunning ? 'waiting' : 'unavailable')
        return
      }
      const split = splitLogText(answer.text)
      let next: CiLogLines
      if (answer.startLine > 0 && held) {
        const fresh = getNewChunkLines(held.raw, split.lines)
        const skip = split.lines.length - fresh.length
        next = appendLogLines(held, fresh, split.times ? split.times.slice(skip) : null)
        // The download keeps the host's own text: the same new lines, timestamps and all.
        const sent = answer.text.replace(/\n$/, '').split('\n').slice(skip)
        if (fresh.length) textRef.current += (textRef.current.endsWith('\n') ? '' : '\n') + sent.join('\n') + '\n'
      } else {
        next = mergeWholeLog(held, split.lines, split.times).lines
        textRef.current = answer.text
      }
      logRef.current = next
      setLog(next)
      setBytes(new TextEncoder().encode(textRef.current).length)
      setTruncated(answer.truncated)
      setLogState('ready')
    }

    const poll = async (): Promise<void> => {
      if (document.visibilityState !== 'visible' && logRef.current) {
        timer = window.setTimeout(() => void poll(), LIVE_POLL_MS)
        return
      }
      let current = jobRef.current
      if (running) {
        try {
          const jobs = await hostingApi.ciRunJobs(repoPath, remoteUrl, tokens, runId)
          const found = jobs.find((j) => j.id === current.id)
          if (!live) return
          if (found) {
            onJobUpdateRef.current(found)
            current = found
          }
        } catch {
          // The next ask tries again; the log already held stays on screen.
        }
        // It just finished: the job prop flips, and the effect's next run reads the final log.
        if (current.phase === 'completed') return
      }
      const stillRunning = current.phase !== 'completed'
      if (current.hasLog) await readLogText(stillRunning)
      else if (!logRef.current) setLogState(stillRunning ? 'waiting' : 'unavailable')
      if (live && stillRunning) timer = window.setTimeout(() => void poll(), LIVE_POLL_MS)
    }

    void poll()
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [repoPath, remoteUrl, tokens, runId, job.id, running])

  // ── what the log holds ──
  const sections = useMemo(() => (log ? findLogSections(log.raw, log.plain) : []), [log])
  const rail = useMemo(() => getRailSteps(job.steps, sections), [job.steps, sections])
  const failedStep = rail.findIndex((s) => s.step?.outcome === 'failure')
  const firstError = useMemo(() => {
    if (!log) return -1
    const range = failedStep >= 0 ? getStepRange(rail, failedStep, log.raw.length) : null
    const inStep = range ? getFirstErrorLine(log.kinds, range.from, range.to) : -1
    return inStep >= 0 ? inStep : getFirstErrorLine(log.kinds)
  }, [log, rail, failedStep])
  const exitCodes = useMemo(() => {
    const codes = new Map<number, string>()
    if (!log) return codes
    rail.forEach((s, i) => {
      if (s.step?.outcome !== 'failure') return
      const code = getStepExitCode(log.plain, log.kinds, getStepRange(rail, i, log.raw.length))
      if (code !== null) codes.set(i, code)
    })
    return codes
  }, [log, rail])
  const failures = useMemo(
    () => (log && !running && job.outcome === 'failure' ? getFailedTests(textRef.current) : []),
    [log, running, job.outcome]
  )

  // ── toolbar state ──
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [raw, setRaw] = useState(false)
  const [onlyProblems, setOnlyProblems] = useState(false)
  const [wrap, setWrap] = useState(false)
  const [follow, setFollow] = useState(running)
  const [open, setOpen] = useState<Set<number>>(() => new Set())
  const [jump, setJump] = useState<LogJump | null>(null)
  const [matchIndex, setMatchIndex] = useState(-1)
  const topLine = useRef(0)
  const searchRef = useRef<HTMLInputElement>(null)

  const accordion = !raw && rail.length > 0
  const rows = useMemo(
    () => (log ? getLogRows(log.kinds, accordion ? rail : null, open, onlyProblems) : null),
    [log, accordion, rail, open, onlyProblems]
  )
  const matches = useMemo<LogMatch[]>(() => {
    if (!log || !deferredQuery) return []
    const all = searchLog(log.plain, deferredQuery)
    return onlyProblems ? all.filter((m) => log.kinds[m.line] !== 0) : all
  }, [log, deferredQuery, onlyProblems])
  const stepMatches = useMemo(() => (accordion && deferredQuery ? getStepMatchCounts(matches, rail) : null), [accordion, deferredQuery, matches, rail])

  /** Bring a line into view, opening its step first when the accordion has it closed. */
  const showLine = useCallback(
    (line: number, mark = true): void => {
      if (accordion) {
        const step = getStepAtLine(rail, line)
        if (step >= 0) setOpen((cur) => (cur.has(step) ? cur : new Set(cur).add(step)))
      }
      setJump((j) => ({ line, seq: (j?.seq ?? 0) + 1, mark }))
    },
    [accordion, rail]
  )

  // The steps open the first time the log is read, and where it opens: the
  // failure, or the end of a running job. A running job followed keeps its
  // running step open as the steps move on.
  const opened = useRef(false)
  useEffect(() => {
    if (!log) return
    const defaults = getDefaultOpenSteps(rail, log.kinds, job.outcome === 'failure')
    if (!opened.current) {
      opened.current = true
      setOpen(defaults)
      if (!running && firstError >= 0) showLine(firstError)
      return
    }
    if (running && follow) setOpen((cur) => (([...defaults].every((s) => cur.has(s)) ? cur : new Set([...cur, ...defaults]))))
    // Keyed on what the log and its steps say; the reader's own toggles are theirs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log, rail])

  // A step asked for by the page (a link from elsewhere): open it and go there.
  useEffect(() => {
    if (!focus || !log) return
    const line = focus.step >= 0 ? rail[focus.step]?.line : null
    if (line != null) showLine(line)
    // "Go to what is running" follows the tail; a plain link to a step stops following.
    if (focus.follow) setFollow(true)
    else if (line != null) setFollow(false)
    // Once per request, when the log is there to show it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, log === null])

  // A new search starts at the first match from where the reader is. New lines
  // of a running job only add matches: the view stays where the reader is.
  const searched = useRef({ query: '', onlyProblems: false })
  useEffect(() => {
    const same = searched.current.query === deferredQuery && searched.current.onlyProblems === onlyProblems
    searched.current = { query: deferredQuery, onlyProblems }
    if (matches.length === 0) {
      setMatchIndex(-1)
      return
    }
    if (same && matchIndex >= 0) {
      setMatchIndex((i) => Math.min(Math.max(0, i), matches.length - 1))
      return
    }
    const at = getMatchFrom(matches, topLine.current)
    setMatchIndex(at)
    setFollow(false)
    showLine(matches[at].line, false)
    // Only a new list of matches moves the view; reading on does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches])

  const stepMatch = (delta: number): void => {
    if (matches.length === 0) return
    const at = (Math.max(0, matchIndex) + delta + matches.length) % matches.length
    setMatchIndex(at)
    setFollow(false)
    showLine(matches[at].line, false)
  }

  const onTopLine = useCallback((line: number): void => {
    topLine.current = line
  }, [])

  const goToNextError = (): void => {
    if (!log) return
    const next = getNextErrorLine(log.kinds, topLine.current)
    if (next >= 0) {
      setFollow(false)
      showLine(next)
    }
  }

  // The step being read — the one at the top of the view, else the failed one —
  // or the whole log when it is shown raw or has no steps.
  const copyStep = (): void => {
    if (!log) return
    const at = accordion ? getStepAtLine(rail, topLine.current) : -1
    const index = at >= 0 && open.has(at) ? at : accordion && failedStep >= 0 ? failedStep : at
    const range = accordion && index >= 0 ? getStepRange(rail, index, log.raw.length) : null
    const text = range ? getLinesText(log.plain, range.from, range.to) : getLinesText(log.plain, 0, log.raw.length - 1)
    void navigator.clipboard.writeText(text).then(() => toast('success', t(range ? 'ciLog.stepCopied' : 'prChecks.logCopied')))
  }

  const downloadLog = async (): Promise<void> => {
    const name = `${job.name.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'job'}.log`
    const saved = await shellApi.saveTextFile(name, textRef.current, [{ name: t('ciLog.downloadFilter'), extensions: ['log', 'txt'] }])
    if (saved) toast('success', interp(t('ciLog.downloaded'), { path: saved }))
  }

  // Shortcuts belong to the log while it has focus — nothing global.
  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>): void => {
    const typing = (e.target as HTMLElement).closest('input[type="text"], input:not([type]), textarea')
    const mod = e.ctrlKey || e.metaKey
    if (mod && !e.altKey && e.key.toLowerCase() === 'f') {
      e.preventDefault()
      e.stopPropagation()
      searchRef.current?.focus()
      searchRef.current?.select()
    } else if (e.key === 'F3') {
      e.preventDefault()
      e.stopPropagation()
      stepMatch(e.shiftKey ? -1 : 1)
    } else if (!typing && !mod && !e.altKey && e.key.toLowerCase() === 'e') {
      e.preventDefault()
      e.stopPropagation()
      goToNextError()
    }
  }

  const fmt = useMemo(() => new Intl.NumberFormat(lang), [lang])
  const formatNumber = useCallback((n: number) => fmt.format(n), [fmt])
  const timeFmt = useMemo(() => new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3, hour12: false }), [lang])
  const formatTime = useCallback((iso: string): string => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '' : timeFmt.format(d)
  }, [timeFmt])
  const sizeText =
    bytes >= 1024 * 1024
      ? interp(t('ciLog.sizeMb'), { n: new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024)) })
      : interp(t('ciLog.sizeKb'), { n: fmt.format(Math.max(1, Math.round(bytes / 1024))) })
  const isMac = shellApi.platform === 'darwin'

  const toggleStep = useCallback((step: number): void => {
    setOpen((cur) => {
      const next = new Set(cur)
      if (next.has(step)) next.delete(step)
      else next.add(step)
      return next
    })
  }, [])

  const renderHeader = useCallback(
    (index: number): React.ReactNode => {
      const s = rail[index]
      if (!s) return null
      const isOpen = open.has(index)
      const empty = s.line === null
      const failed = s.step?.outcome === 'failure'
      const code = exitCodes.get(index)
      const hits = stepMatches?.[index] ?? 0
      return (
        <button
          className={`cil-step-head${failed ? ' fail' : ''}${isOpen && !empty ? ' open' : ''}`}
          aria-expanded={empty ? undefined : isOpen}
          disabled={empty}
          title={empty ? t('ciLog.stepNoLines') : undefined}
          onClick={() => toggleStep(index)}
        >
          {isOpen && !empty ? <ChevronDown size={13} className="cil-chev" /> : <ChevronRight size={13} className="cil-chev" />}
          {s.step ? <CiStatusIcon phase={s.step.phase} outcome={s.step.outcome} size={13} /> : <span className="cil-step-bullet" aria-hidden="true" />}
          <span className="cil-step-name">{s.name}</span>
          {failed && (
            <span className="cil-exit">{code !== undefined ? interp(t('ciLog.exitCode'), { code }) : t('ciRuns.stateFailure')}</span>
          )}
          {hits > 0 && <span className="cil-step-hits">{fmt.format(hits)}</span>}
          <span className="ci-runs-spacer" />
          {s.step?.outcome === 'skipped' ? (
            <span className="cil-step-time">{t('ciRuns.jobStateSkipped')}</span>
          ) : s.step ? (
            <CiDuration item={s.step} className="cil-step-time" />
          ) : null}
        </button>
      )
    },
    [rail, open, exitCodes, stepMatches, t, fmt, toggleStep]
  )

  const browserUrl = job.url
  // The number the gutter shows for the first error: within its step, or in the whole log.
  const firstErrorText =
    firstError >= 0 && rows
      ? interp(t('ciLog.firstError'), { line: fmt.format(getLineNumber(rows, firstError)) })
      : ''
  const stepCount = interp(t('ciLog.stepCount'), { count: fmt.format(rail.length) })

  let body: React.JSX.Element
  if (logState === 'loading') {
    body = (
      <div className="cil-empty">
        <Loader2 size={14} className="spin" /> {t('common.loading')}
      </div>
    )
  } else if (logState === 'waiting') {
    body = <p className="cil-empty">{t('ciLog.waiting')}</p>
  } else if (logState === 'unavailable' || !log || !rows) {
    body = (
      <div className="cil-empty">
        {t('prPage.logUnavailable')}{' '}
        {browserUrl && (
          <button className="prp-link" onClick={() => void shellApi.openExternal(browserUrl)}>
            {t('common.openInBrowser')} <ExternalLink size={11} />
          </button>
        )}
      </div>
    )
  } else if (log.raw.length === 0) {
    body = <p className="cil-empty">{t('ciLog.empty')}</p>
  } else {
    body = (
      <CiLogLinesView
        log={log}
        rows={rows}
        wrap={wrap}
        query={deferredQuery}
        current={matchIndex >= 0 ? (matches[matchIndex] ?? null) : null}
        renderHeader={renderHeader}
        jump={jump}
        live={running}
        follow={follow}
        onFollowChange={setFollow}
        onTopLine={onTopLine}
        formatNumber={formatNumber}
        formatTime={formatTime}
      />
    )
  }

  return (
    <section className="cij" aria-label={t('ciLog.region')} onKeyDown={onKeyDown}>
      <div className="cij-toolbar">
        <span className="cij-title">
          <Terminal size={14} className="cij-term" aria-hidden="true" />
          <b>{job.name}</b>
          {rail.length > 0 && <span className="cij-steps">{stepCount}</span>}
        </span>
        <span className="ci-runs-spacer" />
        <label className="cij-search" title={interp(t('ciLog.shortcuts'), { mod: isMac ? '⌘' : 'Ctrl' })}>
          <Search size={12} aria-hidden="true" />
          <input
            ref={searchRef}
            type="text"
            value={query}
            placeholder={t('ciLog.search')}
            aria-label={t('ciLog.search')}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                stepMatch(e.shiftKey ? -1 : 1)
              } else if (e.key === 'Escape' && query) {
                e.preventDefault()
                e.stopPropagation()
                setQuery('')
              }
            }}
          />
          {query && (
            <>
              <span className="cil-count">
                {matches.length === 0
                  ? t('ciLog.noMatches')
                  : interp(t('ciLog.matchCount'), { n: fmt.format(Math.max(0, matchIndex) + 1), total: fmt.format(matches.length) })}
              </span>
              <button className="cij-clear" aria-label={t('ciRuns.clearSearch')} title={t('ciRuns.clearSearch')} onClick={() => setQuery('')}>
                <X size={12} />
              </button>
            </>
          )}
        </label>
        <button className="cil-icon-btn" aria-label={t('ciLog.previous')} title={t('ciLog.previous')} disabled={matches.length === 0} onClick={() => stepMatch(-1)}>
          <ChevronUp size={13} />
        </button>
        <button className="cil-icon-btn" aria-label={t('ciLog.next')} title={t('ciLog.next')} disabled={matches.length === 0} onClick={() => stepMatch(1)}>
          <ChevronDown size={13} />
        </button>
        <span className="cil-sep" aria-hidden="true" />
        {firstError >= 0 ? (
          <button
            className="cij-first-error"
            title={firstErrorText}
            onClick={() => {
              setFollow(false)
              showLine(firstError)
            }}
          >
            <AlertCircle size={12} aria-hidden="true" />
            <span className="cij-first-error-text">{firstErrorText}</span>
          </button>
        ) : (
          <button className="cil-icon-btn" aria-label={t('ciLog.noErrors')} title={t('ciLog.noErrors')} disabled>
            <AlertCircle size={13} />
          </button>
        )}
        <button
          className={`cil-icon-btn toggle${onlyProblems ? ' on' : ''}`}
          aria-pressed={onlyProblems}
          aria-label={t('ciLog.onlyProblems')}
          title={t('ciLog.onlyProblems')}
          onClick={() => setOnlyProblems((v) => !v)}
        >
          <ListFilter size={13} />
        </button>
        <button
          className={`cil-icon-btn toggle${wrap ? ' on' : ''}`}
          aria-pressed={wrap}
          aria-label={t('ciLog.wrap')}
          title={t('ciLog.wrap')}
          onClick={() => setWrap((v) => !v)}
        >
          <WrapText size={13} />
        </button>
        <button
          className="cil-icon-btn"
          aria-label={t(accordion ? 'ciLog.copyStep' : 'ciLog.copyLog')}
          title={t(accordion ? 'ciLog.copyStep' : 'ciLog.copyLog')}
          disabled={!log || log.raw.length === 0}
          onClick={copyStep}
        >
          <Copy size={13} />
        </button>
        <button className="cil-icon-btn" aria-label={t('ciLog.download')} title={t('ciLog.download')} disabled={!log} onClick={() => void downloadLog()}>
          <Download size={13} />
        </button>
        <button
          className={`cij-toggle live${running && follow ? ' on' : ''}`}
          aria-pressed={running && follow}
          aria-label={t('ciLog.liveTail')}
          disabled={!running}
          title={running ? t('ciLog.liveTail') : t('ciLog.liveTailDone')}
          onClick={() => setFollow((v) => !v)}
        >
          <Radio size={12} className={running && follow ? 'cij-pulse' : undefined} aria-hidden="true" />
          <span>{t('ciLog.liveTail')}</span>
        </button>
        <button
          className={`cij-toggle raw${raw || rail.length === 0 ? ' on' : ''}`}
          aria-pressed={raw || rail.length === 0}
          aria-label={t('ciLog.rawLogs')}
          title={t('ciLog.rawLogs')}
          disabled={rail.length === 0}
          onClick={() => setRaw((v) => !v)}
        >
          <FileText size={12} aria-hidden="true" />
          <span>{t('ciLog.rawLogs')}</span>
        </button>
      </div>
      {failures.length > 0 && (
        <div className="cij-failures">
          <FailedTests
            failures={failures}
            repoPath={repoPath}
            prFiles={null}
            onShowFile={() => undefined}
            heading={(tests) => interp(t('ciRuns.jobTestsFailed'), { job: job.name, tests })}
          />
        </div>
      )}
      {truncated && log && <p className="cij-note">{interp(t('ciLog.truncatedNote'), { size: sizeText })}</p>}
      <div className="cij-view">{body}</div>
    </section>
  )
}
