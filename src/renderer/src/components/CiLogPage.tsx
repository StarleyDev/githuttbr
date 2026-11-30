import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, ChevronDown, ChevronUp, Copy, Download, ExternalLink, Loader2, RefreshCw, Search } from 'lucide-react'
import type { CiJobLog, CiRun, CiRunCapabilities, CiRunJob, PageContent } from '../../../shared/types'
import { hostingApi, shellApi } from '../infrastructure/api'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { interp, t as translateNow, useT, useUiLanguage } from '../i18n'
import { ciDot, ciElapsedMs, ciStateKey, runActions, runHeadline, runMetaName } from '../lib/ciRuns'
import { getDurationPhrase } from '../lib/ciRunsOverview'
import { timeAgo } from '../lib/timeAgo'
import {
  appendLogLines,
  findLogSections,
  getFirstErrorLine,
  getLinesText,
  getMatchFrom,
  getNewChunkLines,
  getNextErrorLine,
  getProblemLines,
  getRailSteps,
  getStepAtLine,
  getStepRange,
  mergeWholeLog,
  searchLog,
  splitLogLines,
  type CiLogLines,
  type LogMatch
} from '../lib/ciLogView'
import { CiLogLinesView, type LogJump } from './CiLogLinesView'
import { useCiHost } from './useCiHost'

type CiLogPageContent = Extract<PageContent, { type: 'ci-log' }>

/** How often a running job's log is asked again. Never on the page's clock. */
const LIVE_POLL_MS = 5000

type LogState = 'loading' | 'ready' | 'waiting' | 'unavailable'

function sayDuration(ms: number): string {
  const p = getDurationPhrase(ms)
  return interp(translateNow(p.key), p.vars)
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/**
 * One CI job's log on a page of its own: the whole log, drawn a screen at a
 * time, with the job's steps beside it, search, the errors and warnings, and a
 * running job followed as it prints. Replaces the log that used to open inside
 * the CI runs list, where a big log froze the app.
 */
export function CiLogPage({ page }: { page: CiLogPageContent }): React.JSX.Element {
  const t = useT()
  const lang = useUiLanguage()
  const toast = useUIStore((s) => s.toast)
  const openModal = useUIStore((s) => s.openModal)
  const { repoPath, runId, jobId } = page
  const { repoLoaded, remoteUrl, tokens } = useCiHost(repoPath)

  const [run, setRun] = useState<CiRun | null>(null)
  const [caps, setCaps] = useState<CiRunCapabilities | null>(null)
  // undefined while the first answer is out; null when the run no longer has this job.
  const [job, setJob] = useState<CiRunJob | null | undefined>(undefined)
  const [jobError, setJobError] = useState<string | null>(null)
  const [log, setLog] = useState<CiLogLines | null>(null)
  const [logState, setLogState] = useState<LogState>('loading')
  const [bytes, setBytes] = useState(0)
  const [truncated, setTruncated] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const logRef = useRef<CiLogLines | null>(null)
  // The text as the host sent it, for "Download log".
  const textRef = useRef('')
  const bytesOf = (text: string): number => new TextEncoder().encode(text).length

  // The run, for the header and its actions. Once, and again after an action.
  useEffect(() => {
    if (!remoteUrl) return
    let live = true
    hostingApi
      .ciRuns(repoPath, remoteUrl, tokens)
      .then((list) => {
        if (!live) return
        setCaps(list.capabilities)
        setRun(list.runs.find((r) => r.id === runId) ?? null)
      })
      // The header reads without the run's details; the log is what the page is for.
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [repoPath, remoteUrl, tokens, runId, reloadTick])

  // The job and its log. A finished job is read once; a running one is asked
  // again every few seconds while the window is visible, each time for what is
  // new where the host can say (Azure), else the whole log merged in.
  useEffect(() => {
    if (!remoteUrl) return
    let live = true
    let timer = 0

    const readLogText = async (running: boolean): Promise<void> => {
      const held = logRef.current
      const from = running && held && held.raw.length > 0 ? held.raw.length : undefined
      let answer: CiJobLog | null
      try {
        answer = await hostingApi.ciJobLogFull(repoPath, remoteUrl, tokens, runId, jobId, from)
      } catch {
        answer = null
      }
      if (!live) return
      if (!answer) {
        if (!logRef.current) setLogState(running ? 'waiting' : 'unavailable')
        return
      }
      let next: CiLogLines
      if (answer.startLine > 0 && held) {
        const chunk = splitLogLines(answer.text)
        const fresh = getNewChunkLines(held.raw, chunk)
        next = appendLogLines(held, fresh)
        // The download keeps the host's own text: the same new lines, timestamps and all.
        const sent = answer.text.replace(/\n$/, '').split('\n').slice(chunk.length - fresh.length)
        if (fresh.length) textRef.current += (textRef.current.endsWith('\n') ? '' : '\n') + sent.join('\n') + '\n'
      } else {
        next = mergeWholeLog(held, splitLogLines(answer.text)).lines
        textRef.current = answer.text
      }
      logRef.current = next
      setLog(next)
      setBytes(bytesOf(textRef.current))
      setTruncated(answer.truncated)
      setLogState('ready')
      setUpdatedAt(Date.now())
    }

    const poll = async (): Promise<void> => {
      if (document.visibilityState !== 'visible' && logRef.current) {
        timer = window.setTimeout(() => void poll(), LIVE_POLL_MS)
        return
      }
      let found: CiRunJob | null | undefined
      try {
        const jobs = await hostingApi.ciRunJobs(repoPath, remoteUrl, tokens, runId)
        found = jobs.find((j) => j.id === jobId) ?? null
        if (!live) return
        setJob(found)
        setJobError(null)
      } catch (err) {
        if (!live) return
        setJobError(errorText(err))
      }
      const running = !!found && found.phase !== 'completed'
      // A job the host says has no log yet is waited for; an unknown one is tried anyway.
      if (found === undefined || found === null || found.hasLog) await readLogText(running)
      else if (!logRef.current) setLogState(running ? 'waiting' : 'unavailable')
      if (live && running) timer = window.setTimeout(() => void poll(), LIVE_POLL_MS)
    }

    void poll()
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [repoPath, remoteUrl, tokens, runId, jobId, reloadTick])

  const running = !!job && job.phase !== 'completed'

  // ── what the log holds ──
  const sections = useMemo(() => (log ? findLogSections(log.raw, log.plain) : []), [log])
  const rail = useMemo(() => getRailSteps(job?.steps ?? [], sections), [job, sections])
  const failedStep = rail.findIndex((s) => s.step?.outcome === 'failure')
  const firstError = useMemo(() => {
    if (!log) return -1
    const range = failedStep >= 0 ? getStepRange(rail, failedStep, log.raw.length) : null
    const inStep = range ? getFirstErrorLine(log.kinds, range.from, range.to) : -1
    return inStep >= 0 ? inStep : getFirstErrorLine(log.kinds)
  }, [log, rail, failedStep])
  const problems = useMemo(() => (log ? getProblemLines(log.kinds) : []), [log])
  // Where each step opens, for the header row the log draws there.
  const stepStarts = useMemo(() => {
    const m = new Map<number, string>()
    for (const s of rail) if (s.line !== null) m.set(s.line, s.name)
    return m
  }, [rail])

  // ── toolbar state ──
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [onlyProblems, setOnlyProblems] = useState(false)
  const [wrap, setWrap] = useState(false)
  const [follow, setFollow] = useState(true)
  const [jump, setJump] = useState<LogJump | null>(null)
  const [matchIndex, setMatchIndex] = useState(-1)
  const [currentStep, setCurrentStep] = useState(-1)
  const topLine = useRef(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const rows = onlyProblems ? problems : null
  const matches = useMemo<LogMatch[]>(() => {
    if (!log || !deferredQuery) return []
    const all = searchLog(log.plain, deferredQuery)
    return onlyProblems ? all.filter((m) => log.kinds[m.line] !== 0) : all
  }, [log, deferredQuery, onlyProblems])

  const jumpTo = useCallback((line: number, mark = true): void => {
    setJump((j) => ({ line, seq: (j?.seq ?? 0) + 1, mark }))
  }, [])

  // A new search starts at the first match from where the reader is.
  useEffect(() => {
    if (matches.length === 0) {
      setMatchIndex(-1)
      return
    }
    const at = getMatchFrom(matches, topLine.current)
    setMatchIndex(at)
    jumpTo(matches[at].line, false)
    // Only a new list of matches moves the view; reading on does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matches])

  const stepMatch = (delta: number): void => {
    if (matches.length === 0) return
    const at = (Math.max(0, matchIndex) + delta + matches.length) % matches.length
    setMatchIndex(at)
    jumpTo(matches[at].line, false)
  }

  // Where the page opens: the step it was asked for, else the failure, else the
  // end of a running job. Once per log and once per request from the runs page.
  const opened = useRef<{ step: number | undefined; page: CiLogPageContent } | null>(null)
  useEffect(() => {
    if (!log || !job) return
    if (opened.current?.page === page) return
    const first = opened.current === null
    opened.current = { step: page.step, page }
    if (page.step !== undefined) {
      const line = rail[page.step]?.line
      if (line != null) {
        setFollow(false)
        jumpTo(line)
        return
      }
    }
    if (!first) return
    if (job.phase !== 'completed') setFollow(true)
    else {
      setFollow(false)
      if (firstError >= 0) jumpTo(firstError)
    }
  }, [log, job, page, rail, firstError, jumpTo])

  const onTopLine = useCallback(
    (line: number): void => {
      topLine.current = line
      const step = getStepAtLine(rail, line)
      setCurrentStep((cur) => (cur === step ? cur : step))
    },
    [rail]
  )

  const goToNextError = (): void => {
    if (!log) return
    const next = getNextErrorLine(log.kinds, topLine.current)
    if (next >= 0) {
      setFollow(false)
      jumpTo(next)
    }
  }

  const copyStep = (): void => {
    if (!log) return
    const index = currentStep >= 0 ? currentStep : failedStep
    const range = rail.length > 0 && index >= 0 ? getStepRange(rail, index, log.raw.length) : null
    const text = range ? getLinesText(log.plain, range.from, range.to) : getLinesText(log.plain, 0, log.raw.length - 1)
    void navigator.clipboard.writeText(text).then(() => toast('success', t(range ? 'ciLog.stepCopied' : 'prChecks.logCopied')))
  }

  const downloadLog = async (): Promise<void> => {
    const name = `${(job?.name ?? page.job).replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'job'}.log`
    const saved = await shellApi.saveTextFile(name, textRef.current, [{ name: t('ciLog.downloadFilter'), extensions: ['log', 'txt'] }])
    if (saved) toast('success', interp(t('ciLog.downloaded'), { path: saved }))
  }

  const actions = run && caps ? runActions(run, caps) : { rerun: false, rerunFailed: false, cancel: false }
  const runAction = async (action: 'rerun-failed' | 'cancel'): Promise<void> => {
    if (!remoteUrl) return
    try {
      await hostingApi.ciRunAction(repoPath, remoteUrl, tokens, runId, action)
      toast('success', t(action === 'cancel' ? 'ciRuns.cancelled' : 'ciRuns.rerunStarted'))
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast('error', interp(t('ciRuns.actionFailed'), { error: errorText(err) }))
    }
  }
  const confirmCancel = (): void => {
    if (!run) return
    openModal({
      kind: 'confirm',
      title: t('ciRuns.cancelTitle'),
      message: interp(t('ciRuns.cancelMessage'), { run: runHeadline(run, () => undefined) }),
      danger: true,
      confirmLabel: t('ciRuns.cancel'),
      onConfirm: () => void runAction('cancel')
    })
  }

  // Shortcuts belong to this page while it has focus — nothing global.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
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

  // The page takes focus when it opens, so its shortcuts work right away.
  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true })
  }, [])

  const openRuns = (): void => useSettingsStore.getState().openPageTab({ type: 'ci-runs', repoPath })
  const openPullRequest = (): void => {
    if (!remoteUrl || !run || run.pullRequest == null) return
    useSettingsStore.getState().openPageTab({
      type: 'pr',
      repoPath,
      remoteUrl,
      number: run.pullRequest,
      title: runHeadline(run, () => undefined)
    })
  }
  const copySha = (): void => {
    if (!run) return
    void navigator.clipboard.writeText(run.sha).then(() => toast('success', t('ciRuns.shaCopied')))
  }

  const fmt = useMemo(() => new Intl.NumberFormat(lang), [lang])
  const sizeText =
    bytes >= 1024 * 1024
      ? interp(t('ciLog.sizeMb'), { n: new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024)) })
      : interp(t('ciLog.sizeKb'), { n: fmt.format(Math.max(1, Math.round(bytes / 1024))) })
  const isMac = shellApi.platform === 'darwin'
  const browserUrl = job?.url || run?.url || ''
  const dot = job ? ciDot(job.phase, job.outcome) : 'neutral'
  const headline = run ? runHeadline(run, () => undefined) : null
  const metaName = run && headline ? runMetaName(run, headline) : null
  const workflowLabel = run ? [metaName, run.number != null ? `#${run.number}` : null].filter(Boolean).join(' ') : ''

  let body: React.JSX.Element
  if (!repoLoaded || (remoteUrl && job === undefined && !jobError)) {
    body = (
      <div className="cil-empty">
        <Loader2 size={14} className="spin" /> {t('common.loading')}
      </div>
    )
  } else if (!remoteUrl) {
    body = <p className="cil-empty">{t('ciRuns.noRemote')}</p>
  } else if (jobError && job === undefined) {
    body = (
      <div className="cil-empty ci-runs-error">
        {jobError}{' '}
        <button className="prp-link" onClick={() => setReloadTick((n) => n + 1)}>
          {t('ciRuns.retry')}
        </button>
      </div>
    )
  } else if (job === null) {
    body = <p className="cil-empty">{t('ciLog.jobMissing')}</p>
  } else {
    body = (
      <div className="cil-body">
        <nav className="cil-rail" aria-label={t('ciLog.steps')}>
          <span className="cil-rail-title">{t('ciLog.steps')}</span>
          {rail.length === 0 && <span className="cil-rail-none">{t('ciLog.noSteps')}</span>}
          {rail.map((s, i) => (
            <RailButton
              key={i}
              name={s.name}
              step={s.step}
              line={s.line}
              current={i === currentStep}
              onClick={() => {
                if (s.line === null) return
                setFollow(false)
                jumpTo(s.line)
              }}
            />
          ))}
          <span className="cil-rail-hint">{t('ciLog.stepsHint')}</span>
        </nav>

        <section className="cil-log" aria-label={t('ciLog.region')}>
          <div className="cil-toolbar">
            <label className="cil-search">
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
                <span className="cil-count">
                  {matches.length === 0
                    ? t('ciLog.noMatches')
                    : interp(t('ciLog.matchCount'), {
                        n: fmt.format(Math.max(0, matchIndex) + 1),
                        total: fmt.format(matches.length)
                      })}
                </span>
              )}
            </label>
            <button className="cil-icon-btn" aria-label={t('ciLog.previous')} title={t('ciLog.previous')} disabled={matches.length === 0} onClick={() => stepMatch(-1)}>
              <ChevronUp size={13} />
            </button>
            <button className="cil-icon-btn" aria-label={t('ciLog.next')} title={t('ciLog.next')} disabled={matches.length === 0} onClick={() => stepMatch(1)}>
              <ChevronDown size={13} />
            </button>
            <span className="cil-sep" aria-hidden="true" />
            {firstError >= 0 && (
              <button
                className="cil-error-btn"
                onClick={() => {
                  setFollow(false)
                  jumpTo(firstError)
                }}
              >
                <AlertCircle size={12} /> {interp(t('ciLog.firstError'), { line: fmt.format(firstError + 1) })}
              </button>
            )}
            <label className="cil-check">
              <input
                type="checkbox"
                checked={onlyProblems}
                disabled={problems.length === 0 && !onlyProblems}
                onChange={(e) => setOnlyProblems(e.target.checked)}
              />
              {t('ciLog.onlyProblems')}
            </label>
            <label className="cil-check">
              <input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} />
              {t('ciLog.wrap')}
            </label>
            {running && (
              <label className="cil-check">
                <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
                {t('ciLog.follow')}
              </label>
            )}
            {running && updatedAt && <UpdatedAgo at={updatedAt} />}
            <span className="ci-runs-spacer" />
            <button className="cil-btn small" onClick={copyStep} disabled={!log || log.raw.length === 0}>
              <Copy size={12} /> {t(rail.length > 0 ? 'ciLog.copyStep' : 'ciLog.copyLog')}
            </button>
          </div>

          {logState === 'loading' ? (
            <div className="cil-empty">
              <Loader2 size={14} className="spin" /> {t('common.loading')}
            </div>
          ) : logState === 'waiting' ? (
            <p className="cil-empty">{t('ciLog.waiting')}</p>
          ) : logState === 'unavailable' || !log ? (
            <div className="cil-empty">
              {t('prPage.logUnavailable')}{' '}
              {browserUrl && (
                <button className="prp-link" onClick={() => void shellApi.openExternal(browserUrl)}>
                  {t('common.openInBrowser')} <ExternalLink size={11} />
                </button>
              )}
            </div>
          ) : log.raw.length === 0 ? (
            <p className="cil-empty">{t('ciLog.empty')}</p>
          ) : (
            <CiLogLinesView
              log={log}
              rows={rows}
              wrap={wrap}
              query={deferredQuery}
              current={matchIndex >= 0 ? (matches[matchIndex] ?? null) : null}
              stepStarts={stepStarts}
              jump={jump}
              live={running}
              follow={follow}
              onFollowChange={setFollow}
              onTopLine={onTopLine}
              formatNumber={(n) => fmt.format(n)}
            />
          )}

          <div className="cil-foot">
            {log && <span>{interp(t('ciLog.lineCount'), { lines: fmt.format(log.raw.length), size: sizeText })}</span>}
            {log && <span>{truncated ? interp(t('ciLog.truncatedNote'), { size: sizeText }) : t('ciLog.virtualNote')}</span>}
            <span className="ci-runs-spacer" />
            <span>{interp(t('ciLog.shortcuts'), { mod: isMac ? '⌘' : 'Ctrl' })}</span>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="ci-log-page" ref={rootRef} tabIndex={-1} onKeyDown={onKeyDown}>
      <div className="cil-inner">
        <header className="cil-head">
          <div className="cil-title-col">
            <button className="cil-back" onClick={openRuns}>
              {t('ciLog.back')}
            </button>
            <div className="cil-title">
              <span className={`cil-dot ${dot}`} aria-hidden="true" />
              <h1>{job?.name ?? page.job}</h1>
              {job && <JobStatePill job={job} />}
            </div>
            {run && (
              <span className="cil-meta">
                {headline && <span>{headline}</span>}
                {workflowLabel && <span className="cil-mono">{workflowLabel}</span>}
                {run.branch && <span className="cil-mono">{run.branch}</span>}
                {run.sha && (
                  <span>
                    <button className="ci-run-link mono" title={t('ciRuns.copySha')} onClick={copySha}>
                      {run.sha.slice(0, 7)}
                    </button>
                  </span>
                )}
                {run.pullRequest != null && (
                  <span>
                    <button
                      className="ci-run-link"
                      title={interp(t('ciRuns.openPullRequest'), { number: String(run.pullRequest) })}
                      onClick={openPullRequest}
                    >
                      {interp(t('ciRuns.pullRequest'), { number: String(run.pullRequest) })}
                    </button>
                  </span>
                )}
              </span>
            )}
          </div>
          <div className="cil-actions">
            {actions.rerunFailed && (
              <button className="cil-btn" onClick={() => void runAction('rerun-failed')}>
                <RefreshCw size={13} /> {t('ciLog.rerunFailed')}
              </button>
            )}
            {actions.cancel && (
              <button className="cil-btn" onClick={confirmCancel}>
                {t('ciRuns.cancel')}
              </button>
            )}
            <button className="cil-btn" onClick={() => void downloadLog()} disabled={!log}>
              <Download size={13} /> {t('ciLog.download')}
            </button>
            {browserUrl && (
              <button className="cil-btn" onClick={() => void shellApi.openExternal(browserUrl)}>
                <ExternalLink size={13} /> {t('common.openInBrowser')}
              </button>
            )}
          </div>
        </header>
        {body}
      </div>
    </div>
  )
}

/** One step on the rail: its state, its name, how long it took; a failed one stands out. */
function RailButton({
  name,
  step,
  line,
  current,
  onClick
}: {
  name: string
  step: CiRunJob['steps'][number] | null
  line: number | null
  current: boolean
  onClick: () => void
}): React.JSX.Element {
  const t = useT()
  const dot = step ? ciDot(step.phase, step.outcome) : 'neutral'
  const skipped = step?.outcome === 'skipped'
  const ms = step ? ciElapsedMs(step, Date.now()) : null
  const icon = !step ? '·' : dot === 'pass' ? '✓' : dot === 'fail' ? '✕' : dot === 'pending' ? '•' : '–'
  return (
    <button
      className={`cil-step ${dot}${current ? ' current' : ''}`}
      aria-current={current ? 'true' : undefined}
      disabled={line === null}
      title={line === null ? t('ciLog.stepNoLines') : step ? t(ciStateKey(step.phase, step.outcome)) : undefined}
      onClick={onClick}
    >
      <span className={`cil-step-icon ${dot}`} aria-hidden="true">
        {icon}
      </span>
      <span className="cil-step-name">{name}</span>
      <span className="cil-step-time">{skipped ? t('ciRuns.jobStateSkipped') : ms !== null ? sayDuration(ms) : ''}</span>
    </button>
  )
}

/** "Failed · 4 min 24 s", or a running job's step and time — the only part of the page that ticks. */
function JobStatePill({ job }: { job: CiRunJob }): React.JSX.Element {
  const t = useT()
  const [now, setNow] = useState(() => Date.now())
  const running = job.phase !== 'completed'
  useEffect(() => {
    if (!running) return
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(clock)
  }, [running])
  const dot = ciDot(job.phase, job.outcome)
  const elapsed = ciElapsedMs(job, now)
  const at = job.steps.findIndex((s) => s.phase === 'running')
  const state =
    job.phase === 'running' && at >= 0
      ? interp(t('ciRuns.runningStep'), { current: String(at + 1), total: String(job.steps.length) })
      : t(ciStateKey(job.phase, job.outcome))
  return <span className={`cil-pill ${dot}`}>{[state, elapsed !== null ? sayDuration(elapsed) : null].filter(Boolean).join(' · ')}</span>
}

/** "updated 4s ago", kept current on its own clock. */
function UpdatedAgo({ at }: { at: number }): React.JSX.Element {
  const t = useT()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(clock)
  }, [])
  const ago = timeAgo(at, now)
  return <span className="cil-updated">{ago ? interp(t('ciLog.updated'), { ago: interp(t(ago.key), { n: ago.n }) }) : null}</span>
}

