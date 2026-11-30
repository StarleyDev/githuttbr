import { useEffect, useRef } from 'react'
import { CalendarClock, GitBranch, GitPullRequest, Play, Tag, Upload, Zap } from 'lucide-react'
import type { CiRun, CiRunJob } from '../../../shared/types'
import { useUIStore } from '../stores/ui'
import { interp, useT } from '../i18n'
import { ciDot, ciStateKey, runHeadline } from '../lib/ciRuns'
import { getEventKind, getInitials, type EventKind } from '../lib/ciRunsOverview'
import { timeAgo } from '../lib/timeAgo'
import { CiDuration, CiStatusIcon } from './CiRunBits'

const EVENT_ICON: Record<EventKind, typeof Upload> = {
  push: Upload,
  'pull-request': GitPullRequest,
  manual: Play,
  schedule: CalendarClock,
  release: Tag,
  other: Zap
}

/** The icon for an event, as the run card and the run's header draw it. */
export function CiEventIcon({ event, size = 12 }: { event: string | null; size?: number }): React.JSX.Element {
  const Icon = EVENT_ICON[getEventKind(event)]
  return <Icon size={size} aria-hidden="true" />
}

/**
 * The left pane: the runs the filters leave, newest first, one card each. The
 * cards in view report themselves (`onVisible`) so the page can ask for their
 * jobs — the dots on a card — without asking for all fifty.
 */
export function CiRunList({
  runs,
  selected,
  jobsByRun,
  subjectOf,
  now,
  onSelect,
  onVisible
}: {
  runs: CiRun[]
  selected: string | null
  jobsByRun: Record<string, CiRunJob[]>
  subjectOf: (sha: string) => string | undefined
  now: number
  onSelect: (id: string) => void
  onVisible: (ids: string[]) => void
}): React.JSX.Element {
  const listRef = useRef<HTMLUListElement>(null)
  const onVisibleRef = useRef(onVisible)
  onVisibleRef.current = onVisible

  const ids = runs.map((r) => r.id).join(',')
  useEffect(() => {
    const root = listRef.current
    if (!root) return
    const seen = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.runId
          if (!id) continue
          if (e.isIntersecting) seen.add(id)
          else seen.delete(id)
        }
        onVisibleRef.current([...seen])
      },
      { root: root.parentElement, rootMargin: '120px 0px' }
    )
    root.querySelectorAll<HTMLElement>('[data-run-id]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [ids])

  // Up and down walk the list, as in the graph.
  const onKeyDown = (e: React.KeyboardEvent<HTMLUListElement>): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const at = runs.findIndex((r) => r.id === selected)
    const next = runs[Math.min(runs.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)))]
    if (!next) return
    onSelect(next.id)
    listRef.current?.querySelector<HTMLElement>(`[data-run-id="${CSS.escape(next.id)}"]`)?.focus()
  }

  return (
    <ul ref={listRef} className="cis-list" role="listbox" onKeyDown={onKeyDown}>
      {runs.map((run) => (
        <RunCard
          key={run.id}
          run={run}
          headline={runHeadline(run, subjectOf)}
          jobs={jobsByRun[run.id]}
          selected={run.id === selected}
          now={now}
          onSelect={() => onSelect(run.id)}
        />
      ))}
    </ul>
  )
}

function RunCard({
  run,
  headline,
  jobs,
  selected,
  now,
  onSelect
}: {
  run: CiRun
  headline: string
  jobs: CiRunJob[] | undefined
  selected: boolean
  now: number
  onSelect: () => void
}): React.JSX.Element {
  const t = useT()
  const ago = timeAgo(run.createdAt, now)
  const workflow = run.name || t('ciRuns.unnamedWorkflow')

  const copySha = (e: React.MouseEvent): void => {
    e.stopPropagation()
    void navigator.clipboard.writeText(run.sha).then(() => useUIStore.getState().toast('success', t('ciRuns.shaCopied')))
  }

  return (
    <li
      className={`cis-card ${ciDot(run.phase, run.outcome)}${selected ? ' selected' : ''}`}
      data-run-id={run.id}
      role="option"
      aria-selected={selected}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
    >
      <span className="cis-card-top">
        <CiStatusIcon phase={run.phase} outcome={run.outcome} size={14} />
        <b className="cis-card-wf">{workflow}</b>
        {run.number != null && <span className="cis-num">#{run.number}</span>}
        <span className="ci-runs-spacer" />
        <CiDuration item={run} className="cis-card-time" />
      </span>
      <span className="cis-card-title" title={headline}>
        {headline}
      </span>
      <span className="cis-card-mid">
        {run.branch && (
          <span className="cis-branch" title={run.branch}>
            <GitBranch size={11} aria-hidden="true" />
            <span>{run.branch}</span>
          </span>
        )}
        {run.sha && (
          <button className="cis-sha" title={t('ciRuns.copySha')} onClick={copySha} tabIndex={-1}>
            {run.sha.slice(0, 7)}
          </button>
        )}
        <span className="ci-runs-spacer" />
        {jobs && jobs.length > 0 && (
          <span className="cis-dots">
            {jobs.map((j) => (
              <span
                key={j.id}
                className={`cis-dot ${ciDot(j.phase, j.outcome)}${j.phase === 'running' ? ' pulse' : ''}`}
                title={interp(t('ciRuns.jobDotTitle'), { job: j.name, state: t(ciStateKey(j.phase, j.outcome)) })}
              />
            ))}
          </span>
        )}
      </span>
      <span className="cis-card-foot">
        {run.actor && (
          <span className="cis-actor">
            <span className="cis-avatar" aria-hidden="true">
              {getInitials(run.actor)}
            </span>
            <span className="cis-actor-name">{run.actor}</span>
          </span>
        )}
        {run.event && (
          <span className="cis-event">
            <CiEventIcon event={run.event} />
            {run.event}
            {run.pullRequest != null && <span className="cis-pr">#{run.pullRequest}</span>}
          </span>
        )}
        <span className="ci-runs-spacer" />
        {ago && <span className="cis-ago">{interp(t(ago.key), { n: ago.n })}</span>}
      </span>
    </li>
  )
}
