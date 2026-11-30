import { useEffect, useState } from 'react'
import { Ban, CheckCircle2, Clock, Loader2, MinusCircle, XCircle } from 'lucide-react'
import type { CiRunOutcome, CiRunPhase } from '../../../shared/types'
import { interp, t as translateNow, useT } from '../i18n'
import { ciDot, ciElapsedMs, ciStateKey } from '../lib/ciRuns'
import { getDurationPhrase } from '../lib/ciRunsOverview'

// Small pieces the CI runs page draws in many places: a state's icon, and a
// duration that keeps ticking for something still running — on its own clock,
// so a running job's "2 min 14 s" never re-renders the list or the log.

/** A duration as the page writes it: "4 min 24 s". */
export function sayDuration(ms: number): string {
  const p = getDurationPhrase(ms)
  return interp(translateNow(p.key), p.vars)
}

/** A run's, job's or step's state as an icon; titled with the state's name. */
export function CiStatusIcon({
  phase,
  outcome,
  size = 14
}: {
  phase: CiRunPhase
  outcome: CiRunOutcome | null
  size?: number
}): React.JSX.Element {
  const t = useT()
  const title = t(ciStateKey(phase, outcome))
  const dot = ciDot(phase, outcome)
  const cls = `ci-icon ${dot}`
  const props = { size, className: cls, 'aria-label': title, role: 'img' as const }
  if (phase === 'queued') return <Clock {...props} />
  if (phase === 'running') return <Loader2 {...props} className={`${cls} spin`} />
  if (outcome === 'success') return <CheckCircle2 {...props} />
  if (outcome === 'failure') return <XCircle {...props} />
  if (outcome === 'cancelled') return <Ban {...props} />
  return <MinusCircle {...props} />
}

/**
 * How long something took, or has been going. A running item ticks every
 * second here and only here; a finished one never re-renders.
 */
export function CiDuration({
  item,
  className
}: {
  item: { phase: CiRunPhase; startedAt?: number; finishedAt?: number; createdAt?: number }
  className?: string
}): React.JSX.Element | null {
  const running = item.phase !== 'completed'
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!running) return
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(clock)
  }, [running])
  const ms = ciElapsedMs(item, now)
  if (ms === null) return null
  return <span className={className}>{sayDuration(ms)}</span>
}
