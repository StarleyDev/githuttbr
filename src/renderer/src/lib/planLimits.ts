import type { AIAccount, AIConfig, SubscriptionCli } from '../../../shared/types'
import { SESSION_WINDOW_MINS, WEEK_WINDOW_MINS, type PlanLimit } from '../../../shared/aiPlanLimits'
import { accountFor, accountLabel } from '../../../shared/aiAccounts'
import type { TranslationKey } from '../i18n'
import { getUsageColor } from './usageColor'

/** Words for a plan's limits. Pure: `{ key, vars }`, and the component renders them. */

export interface PlanText {
  key: TranslationKey
  vars: Record<string, string | number>
}

export interface PlanAccount {
  /** Two accounts on one CLI share one plan, so they share the reading too. */
  key: string
  label: string
  binary: SubscriptionCli
  path: string
}

/** The plan an account pays with, or null for an API key, a local server or a CLI that reports no limits. */
export function getAccountPlan(account: AIAccount): PlanAccount | null {
  const binary = account.cli ?? 'claude'
  if (account.provider !== 'cli' || (binary !== 'claude' && binary !== 'codex')) return null
  const path = (account.cliPath ?? '').trim()
  return { key: `${binary}:${path}`, label: accountLabel(account), binary, path }
}

/** The plans a config's accounts pay with, each once, the one in use first. */
export function getPlanAccounts(ai: AIConfig): PlanAccount[] {
  const plans = new Map<string, PlanAccount>()
  if (ai.enabled === false) return []
  const inUse = accountFor(ai)
  for (const account of [...(inUse ? [inUse] : []), ...(ai.accounts ?? [])]) {
    const plan = getAccountPlan(account)
    if (plan && !plans.has(plan.key)) plans.set(plan.key, plan)
  }
  return [...plans.values()]
}

export function describeWindow(windowMins: number | null): PlanText {
  if (windowMins === null) return { key: 'planLimits.otherWindow', vars: {} }
  if (windowMins === SESSION_WINDOW_MINS) return { key: 'planLimits.fiveHours', vars: {} }
  if (windowMins === WEEK_WINDOW_MINS) return { key: 'planLimits.week', vars: {} }
  if (windowMins % 60 === 0) return { key: 'planLimits.hours', vars: { n: windowMins / 60 } }
  return { key: 'planLimits.minutes', vars: { n: windowMins } }
}

/** "in 3 h 37 min", "in 17 h", "in 2 d 4 h": as precise as the wait makes useful. */
export function describeReset(resetsAt: number | null, now: number): PlanText | null {
  if (resetsAt === null) return null
  const mins = Math.ceil((resetsAt - now) / 60_000)
  if (mins <= 0) return { key: 'planLimits.resetDone', vars: {} }
  if (mins < 60) return { key: 'planLimits.inMinutes', vars: { m: mins } }
  const hours = Math.floor(mins / 60)
  if (hours < 10) return { key: 'planLimits.inHoursMinutes', vars: { h: hours, m: mins % 60 } }
  if (hours < 48) return { key: 'planLimits.inHours', vars: { h: hours } }
  return { key: 'planLimits.inDays', vars: { d: Math.floor(hours / 24), h: hours % 24 } }
}

/** How close a limit is to its end, 0-100: the share used, and at least as much as the vendor's own warning says. */
function getPlanUrgency(limit: PlanLimit, now: number): number {
  // The window started over since: its old share warns of nothing.
  if (limit.resetsAt !== null && limit.resetsAt <= now) return 0
  const floor = limit.severity === 'critical' ? 100 : limit.severity === 'warning' ? 80 : 0
  return Math.max(limit.percent, floor)
}

/** The colour of a limit. The pace has words of its own beside the bar. */
export function getPlanColor(limit: PlanLimit, now: number): string {
  return getUsageColor(getPlanUrgency(limit, now))
}

export interface PlanRingLine {
  limit: PlanLimit | undefined
  r: number
}

/**
 * The title bar's rings, outside in: the 5 hours, the week and, on a plan that
 * has them, the model limit closest to its end — the one that stops you first.
 */
export function getPlanRings(limits: readonly PlanLimit[], now: number): PlanRingLine[] {
  const find = (windowMins: number): PlanLimit | undefined => limits.find((l) => l.windowMins === windowMins && !l.scope)
  const scoped = limits.filter((l) => l.scope).sort((a, b) => getPlanUrgency(b, now) - getPlanUrgency(a, now))
  return [
    { limit: find(SESSION_WINDOW_MINS), r: 10.8 },
    { limit: find(WEEK_WINDOW_MINS), r: 8.2 },
    ...(scoped.length > 0 ? [{ limit: scoped[0], r: 5.6 }] : [])
  ]
}
