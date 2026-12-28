/**
 * How much of a subscription is used, as the vendor's own CLI reports it: the
 * `usage_report` Claude Code attaches to `/usage`, and Codex's
 * `account/rateLimits/read`. Pure, so the reading is tested on real shapes.
 */

/** One window of a plan: the 5-hour one, the weekly one, or one model's share of it. */
export interface PlanLimit {
  /** Length of the window, or null when the vendor sent a kind this version does not know. */
  windowMins: number | null
  /** What the limit is for, when it is not the whole plan (a model's name). */
  scope?: string
  /** Share used, 0-100. */
  percent: number
  /** When the window starts over, epoch ms. */
  resetsAt: number | null
  /** The vendor's own reading of it: close to the limit, or past it. */
  severity: 'normal' | 'warning' | 'critical'
}

export type PlanLimitsReading =
  | { status: 'ok'; limits: PlanLimit[]; readAt: number }
  /** Not signed in, too old a CLI, or the vendor did not answer. */
  | { status: 'unavailable'; readAt: number }

export const SESSION_WINDOW_MINS = 300
export const WEEK_WINDOW_MINS = 10_080

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)

const readPercent = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null

function parseJsonLines(stdout: string): Fields[] {
  return stdout.split('\n').flatMap((line) => {
    try {
      const value: unknown = JSON.parse(line)
      return isFields(value) ? [value] : []
    } catch {
      return []
    }
  })
}

/** The rows of `claude -p "/usage" --output-format stream-json`, in the server's order. Null: none reported. */
export function parseClaudeLimits(stdout: string): PlanLimit[] | null {
  const report = parseJsonLines(stdout).map((m) => m.usage_report).find(isFields)
  const rates = report?.rate_limits
  if (!isFields(rates) || !Array.isArray(rates.limits)) return null
  return rates.limits.filter(isFields).flatMap((row): PlanLimit[] => {
    const percent = readPercent(row.percent)
    if (percent === null) return []
    const model = isFields(row.scope) ? (row.scope.model ?? row.scope.surface) : null
    const scope = isFields(model) && typeof model.display_name === 'string' ? model.display_name : undefined
    const resetsAt = typeof row.resets_at === 'string' ? Date.parse(row.resets_at) : NaN
    return [
      {
        windowMins: row.group === 'session' ? SESSION_WINDOW_MINS : row.group === 'weekly' ? WEEK_WINDOW_MINS : null,
        ...(scope ? { scope } : {}),
        percent,
        resetsAt: Number.isNaN(resetsAt) ? null : resetsAt,
        severity: row.severity === 'critical' || row.severity === 'warning' ? row.severity : 'normal'
      }
    ]
  })
}

/** The result of Codex's `account/rateLimits/read`. Null: none reported. */
export function parseCodexLimits(result: unknown): PlanLimit[] | null {
  if (!isFields(result)) return null
  const byId = isFields(result.rateLimitsByLimitId) ? Object.values(result.rateLimitsByLimitId) : []
  const buckets = byId.length > 0 ? byId : [result.rateLimits]
  const limits = buckets.filter(isFields).flatMap((bucket) =>
    [bucket.primary, bucket.secondary].filter(isFields).flatMap((row): PlanLimit[] => {
      const percent = readPercent(row.usedPercent)
      if (percent === null) return []
      return [
        {
          windowMins: typeof row.windowDurationMins === 'number' && row.windowDurationMins > 0 ? row.windowDurationMins : null,
          ...(typeof bucket.limitName === 'string' && bucket.limitName ? { scope: bucket.limitName } : {}),
          percent,
          resetsAt: typeof row.resetsAt === 'number' ? row.resetsAt * 1000 : null,
          severity: percent >= 100 ? 'critical' : percent >= 90 ? 'warning' : 'normal'
        }
      ]
    })
  )
  return limits.length > 0 ? limits : null
}

/** How much of the window has gone by, 0-100, or null when that is not known. Past it, the plan runs out early. */
export function getElapsedPercent(limit: PlanLimit, now: number): number | null {
  if (limit.windowMins === null || limit.resetsAt === null || limit.resetsAt <= now) return null
  const left = (limit.resetsAt - now) / (limit.windowMins * 60_000)
  return Math.min(100, Math.max(0, (1 - left) * 100))
}
