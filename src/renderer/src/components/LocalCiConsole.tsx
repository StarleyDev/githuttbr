import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownToLine, ChevronDown, ChevronRight, Copy, Search, TerminalSquare, X } from 'lucide-react'
import type { CiRunOutcome, CiRunPhase } from '../../../shared/types'
import type { LocalCiRun } from '../stores/localCi'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'
import { getConsoleLines, stripAnsi, type LocalCiFocus, type LocalCiOutput } from '../lib/localCiOutput'
import { CiStatusIcon } from './CiRunBits'

/** The most lines drawn at once: the tail is what a run is watched for, and copy takes the whole log. */
const MAX_DRAWN_LINES = 4000

type Row =
  | { kind: 'job'; key: string; name: string }
  | { kind: 'step'; key: string; name: string; phase: CiRunPhase; outcome: CiRunOutcome | null; duration: string | null; open: boolean }
  | { kind: 'line'; index: number }

/**
 * The run's live output. Lines are grouped under their job and step — a
 * finished green step folds, a failed or running one stays open — and can be
 * narrowed to the step picked in the side column or to a search.
 */
export function LocalCiConsole({
  log,
  output,
  run,
  focus,
  onClearFocus
}: {
  log: string
  output: LocalCiOutput
  run: LocalCiRun | null
  focus: LocalCiFocus | null
  onClearFocus: () => void
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [follow, setFollow] = useState(true)
  // Steps opened or folded by hand, keyed `job\nstep`; the rest follow their state.
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  useEffect(() => setToggled({}), [run?.startedAt])
  const scrollRef = useRef<HTMLDivElement>(null)
  const live = !!run?.running

  const visible = useMemo(() => getConsoleLines(output, focus, deferredQuery), [output, focus, deferredQuery])

  const rows = useMemo((): { rows: Row[]; cut: number } => {
    const out: Row[] = []
    // A search shows every hit and a picked step shows itself; folding would hide them.
    const folding = !deferredQuery.trim() && focus?.step == null
    let lastJob: string | null = null
    let lastStep: string | null = null
    let stepOpen = true
    const start = Math.max(0, visible.length - MAX_DRAWN_LINES)
    for (let n = start; n < visible.length; n++) {
      const index = visible[n]
      const line = output.lines[index]
      if (line.job !== lastJob) {
        lastJob = line.job
        lastStep = null
        stepOpen = true
        const job = line.job !== null ? output.jobs.find((j) => j.key === line.job) : undefined
        if (job && !focus) out.push({ kind: 'job', key: job.key, name: job.name })
      }
      const stepKey = line.job !== null && line.step !== null ? `${line.job}\n${line.step}` : null
      if (stepKey !== lastStep) {
        lastStep = stepKey
        stepOpen = true
        if (stepKey && line.job !== null && line.step !== null) {
          const step = output.jobs.find((j) => j.key === line.job)?.steps[line.step]
          if (step) {
            const phase: CiRunPhase = step.state === 'running' && live ? 'running' : 'completed'
            const outcome: CiRunOutcome | null =
              step.state === 'running' ? (live ? null : 'cancelled') : step.state
            const open = toggled[stepKey] ?? step.state !== 'success'
            stepOpen = open || !folding
            out.push({ kind: 'step', key: stepKey, name: step.name, phase, outcome, duration: step.duration, open })
          }
        }
      }
      if (stepOpen) {
        out.push({ kind: 'line', index })
      }
    }
    return { rows: out, cut: start }
  }, [visible, output, focus, deferredQuery, toggled, live])

  // Follow the tail while the output grows, unless the reader turned it off.
  useEffect(() => {
    if (!follow) return
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [rows, follow])

  const copyLogs = (): void => {
    void navigator.clipboard.writeText(stripAnsi(log)).then(() => toast('success', t('localCi.copied')))
  }

  const focusName = focus
    ? (() => {
        const job = output.jobs.find((j) => j.key === focus.job)
        if (!job) return null
        return focus.step !== null ? `${job.name} › ${job.steps[focus.step]?.name ?? ''}` : job.name
      })()
    : null

  return (
    <div className="cij lci-console">
      <div className="cij-toolbar">
        <span className="cij-title">
          <TerminalSquare size={14} className="cij-term" aria-hidden="true" />
          <b>{run?.sha ? interp(t('localCi.testingCommit'), { sha: run.sha.slice(0, 7) }) : t('localCi.tabConsole')}</b>
        </span>
        {focusName && (
          <span className="lci-focus">
            <span title={focusName}>{interp(t('localCi.showingOnly'), { name: focusName })}</span>
            <button className="cij-clear" aria-label={t('localCi.showAll')} title={t('localCi.showAll')} onClick={onClearFocus}>
              <X size={12} />
            </button>
          </span>
        )}
        <span className="ci-runs-spacer" />
        <label className="cij-search">
          <Search size={13} aria-hidden="true" />
          <input
            type="text"
            value={query}
            placeholder={t('localCi.searchLog')}
            aria-label={t('localCi.searchLog')}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.stopPropagation()
                setQuery('')
              }
            }}
          />
          {query && (
            <button className="cij-clear" aria-label={t('localCi.clearSearch')} title={t('localCi.clearSearch')} onClick={() => setQuery('')}>
              <X size={12} />
            </button>
          )}
        </label>
        <button
          className={`cij-toggle live${follow ? ' on' : ''}`}
          aria-pressed={follow}
          title={t('localCi.autoScroll')}
          onClick={() => setFollow((v) => !v)}
        >
          <ArrowDownToLine size={12} aria-hidden="true" /> <span>{t('localCi.autoScroll')}</span>
        </button>
        <button
          className="cil-icon-btn"
          disabled={!log}
          title={t('localCi.copyLogs')}
          aria-label={t('localCi.copyLogs')}
          onClick={copyLogs}
        >
          <Copy size={13} />
        </button>
      </div>
      {rows.cut > 0 && <p className="cij-note">{interp(t('localCi.linesCut'), { n: MAX_DRAWN_LINES })}</p>}
      <div className="lci-log" ref={scrollRef}>
        {!log ? (
          <p className="cil-empty">{live || run ? t('localCi.waiting') : t('localCi.consoleEmpty')}</p>
        ) : visible.length === 0 ? (
          <p className="cil-empty">{t('localCi.noMatches')}</p>
        ) : (
          rows.rows.map((row) => {
            if (row.kind === 'job') {
              return (
                <div key={`j:${row.key}`} className="lci-log-job">
                  {row.name}
                </div>
              )
            }
            if (row.kind === 'step') {
              return (
                <button
                  key={`s:${row.key}`}
                  className={`lci-log-step${row.outcome === 'failure' ? ' fail' : ''}`}
                  aria-expanded={row.open}
                  onClick={() => setToggled((cur) => ({ ...cur, [row.key]: !row.open }))}
                >
                  {row.open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                  <CiStatusIcon phase={row.phase} outcome={row.outcome} size={12} />
                  <span className="lci-step-name">{row.name}</span>
                  {row.duration && <span className="lci-step-time">{row.duration}</span>}
                </button>
              )
            }
            const line = output.lines[row.index]
            return (
              <div key={row.index} className={`lci-line ${line.kind}`}>
                <span className="lci-line-num">{row.index + 1}</span>
                <span className="lci-line-text">{line.text}</span>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
