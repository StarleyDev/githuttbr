import { create } from 'zustand'
import type { PlanLimitsReading } from '../../../shared/aiPlanLimits'
import { aiApi } from '../infrastructure/api'
import type { PlanAccount } from '../lib/planLimits'

/** Reads in the background are this far apart; opening a view asks again sooner. */
export const PLAN_LIMITS_STALE_MS = 10 * 60_000
/** How long numbers outlive reads that fail. After it they are history, not what is left. */
const KEEP_MS = 30 * 60_000

interface PlanLimitsState {
  readings: Record<string, PlanLimitsReading>
  /** Whether the last read failed, even while older numbers are still shown. */
  failing: Record<string, boolean>
  loading: Record<string, boolean>
  /** Reads a plan's limits unless it was asked less than `maxAgeMs` ago. */
  refreshPlanLimits(plan: PlanAccount, maxAgeMs: number): Promise<void>
}

/** When each plan was last asked, answered or not: a signed-out CLI waits as long as any other. */
const askedAt = new Map<string, number>()

/** One reading per plan, shared by the title bar and Settings. */
export const usePlanLimitsStore = create<PlanLimitsState>((set, get) => ({
  readings: {},
  failing: {},
  loading: {},
  refreshPlanLimits: async ({ key, binary, path }, maxAgeMs) => {
    if (get().loading[key] || Date.now() - (askedAt.get(key) ?? 0) < maxAgeMs) return
    askedAt.set(key, Date.now())
    set((s) => ({ loading: { ...s.loading, [key]: true } }))
    const next = await aiApi
      .readPlanLimits(binary, path)
      .catch((): PlanLimitsReading => ({ status: 'unavailable', readAt: Date.now() }))
    set((s) => {
      const last = s.readings[key]
      const keepLast = next.status !== 'ok' && last?.status === 'ok' && Date.now() - last.readAt < KEEP_MS
      return {
        loading: { ...s.loading, [key]: false },
        failing: { ...s.failing, [key]: next.status !== 'ok' },
        readings: keepLast ? s.readings : { ...s.readings, [key]: next }
      }
    })
  }
}))
