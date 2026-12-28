import type { AIAccount, AIConfig, SubscriptionCli } from '../../../shared/types'
import { SESSION_WINDOW_MINS, WEEK_WINDOW_MINS, getElapsedPercent, type PlanLimit } from '../../../shared/aiPlanLimits'
import { accountFor, accountLabel } from '../../../shared/aiAccounts'
import type { TranslationKey } from '../i18n'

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

export type PlanTone = 'ok' | 'fast' | 'critical'

/** The bar's colour: the vendor's warning first, then whether it is being used faster than time passes. */
export function getPlanTone(limit: PlanLimit, now: number): PlanTone {
  // The window started over since: its old share warns of nothing.
  if (limit.resetsAt !== null && limit.resetsAt <= now) return 'ok'
  if (limit.severity === 'critical') return 'critical'
  const elapsed = getElapsedPercent(limit, now)
  return limit.severity === 'warning' || (elapsed !== null && limit.percent > elapsed) ? 'fast' : 'ok'
}
