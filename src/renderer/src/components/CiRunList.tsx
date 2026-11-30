import { useEffect, useRef, useState } from 'react'
import { CalendarClock, Check, Copy, GitBranch, GitCommitHorizontal, GitPullRequest, Tag, Zap } from 'lucide-react'
import type { CiRun, CiRunJob } from '../../../shared/types'
import { useUIStore } from '../stores/ui'
import { interp, useT } from '../i18n'
import { ciStateKey, ciTone, runHeadline } from '../lib/ciRuns'
import { getEventKind, type EventKind } from '../lib/ciRunsOverview'
import { timeAgo } from '../lib/timeAgo'
import { CiDuration, CiStatusIcon } from './CiRunBits'
import { HostUserAvatar } from './HostUserAvatar'

const EVENT_ICON: Record<EventKind, typeof Zap> = {
  push: GitCommitHorizontal,
  'pull-request': GitPullRequest,
  manual: Zap,
  schedule: CalendarClock,
  release: Tag,
  other: GitCommitHorizontal
}

/** The icon for an event, as the run card and the run's header draw it: a pull request purple, a manual start amber. */
export function CiEventIcon({ event, size = 12 }: { event: string | null; size?: number }): React.JSX.Element {
  const kind = getEventKind(event)
  const Icon = EVENT_ICON[kind]
  return <Icon size={size} className={`cis-event-icon ${kind}`} aria-hidden="true" />
}

/**
 * A commit's SHA as a chip that copies the whole of it: the copy icon turns
 * into a tick for a moment, so the click visibly did something.
 */
export function CiShaChip({ sha, length, className = '' }: { sha: string; length: number; className?: string }): React.JSX.Element {
  const t = useT()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1500)
    return () => window.clearTimeout(timer)
  }, [copied])
  const copy = (e: React.MouseEvent): void => {
    e.stopPropagation()
    void navigator.clipboard.writeText(sha).then(() => {
      setCopied(true)
      useUIStore.getState().toast('success', t('ciRuns.shaCopied'))
    })
  }
  return (
    <button className={`cis-sha ${className}`} title={t('ciRuns.copySha')} onClick={copy}>
      {className.includes('wide') && <GitCommitHorizontal size={13} aria-hidden="true" className="cis-sha-commit" />}
      <span>{sha.slice(0, length)}</span>
      {copied ? <Check size={length > 7 ? 11 : 10} className="cis-sha-done" aria-hidden="true" /> : <Copy size={length > 7 ? 11 : 10} className="cis-sha-copy" aria-hidden="true" />}
    </button>
  )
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

  return (
    <li
      className={`cis-card ${ciTone(run.phase, run.outcome)}${selected ? ' selected' : ''}`}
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
            <GitBranch size={10} aria-hidden="true" />
            <span>{run.branch}</span>
          </span>
        )}
        {run.sha && <CiShaChip sha={run.sha} length={7} />}
        <span className="ci-runs-spacer" />
        {jobs && jobs.length > 0 && (
          <span className="cis-dots">
            {jobs.map((j) => (
              <span
                key={j.id}
                className={`cis-dot ${ciTone(j.phase, j.outcome)}`}
                title={interp(t('ciRuns.jobDotTitle'), { job: j.name, state: t(ciStateKey(j.phase, j.outcome)) })}
              />
            ))}
          </span>
        )}
      </span>
      <span className="cis-card-foot">
        {run.actor && (
          <span className="cis-actor">
            {/* The app's one way to draw a host user without a picture: the PR list and page do the same. */}
            <HostUserAvatar login={run.actor} size={16} />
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
