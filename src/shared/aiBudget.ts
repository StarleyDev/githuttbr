/** The monthly limit on what API accounts spend: one reading, for the screen and for the gate in main. */

export type AIBudgetLevel = 'none' | 'ok' | 'near' | 'reached'

/** From this share of the limit on, the app starts to warn. */
export const AI_BUDGET_WARN_SHARE = 0.8

/** A usable limit in dollars, or 0 for "no limit" — the setting comes from a file and may hold anything. */
export function getMonthlyLimit(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

export function getBudgetLevel(spent: number, limit: number): AIBudgetLevel {
  if (limit <= 0) return 'none'
  if (spent >= limit) return 'reached'
  return spent >= limit * AI_BUDGET_WARN_SHARE ? 'near' : 'ok'
}

/** The warning a call just caused, or null when it crossed no line. */
export function getBudgetCrossing(before: number, after: number, limit: number): 'near' | 'reached' | null {
  const level = getBudgetLevel(after, limit)
  if (level !== 'near' && level !== 'reached') return null
  return getBudgetLevel(before, limit) === level ? null : level
}
