import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlanLimitsReading } from '../src/shared/aiPlanLimits'
import type { PlanAccount } from '../src/renderer/src/lib/planLimits'

const readPlanLimits = vi.fn<() => Promise<PlanLimitsReading>>()
vi.mock('../src/renderer/src/infrastructure/api', () => ({ aiApi: { readPlanLimits: () => readPlanLimits() } }))
const { PLAN_LIMITS_STALE_MS, usePlanLimitsStore } = await import('../src/renderer/src/stores/planLimits')

const MINUTE = 60_000
let n = 0
let plan: PlanAccount
const refresh = (maxAgeMs = PLAN_LIMITS_STALE_MS): Promise<void> =>
  usePlanLimitsStore.getState().refreshPlanLimits(plan, maxAgeMs)
const answer = (): void => void readPlanLimits.mockResolvedValueOnce({ status: 'ok', limits: [], readAt: Date.now() })
const fail = (): void => void readPlanLimits.mockRejectedValueOnce(new Error('gone'))

describe('the plan limits store', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    readPlanLimits.mockReset()
    plan = { key: `plan-${n++}`, label: 'Claude', binary: 'claude', path: '' }
  })
  afterEach(() => vi.useRealTimers())

  it('waits after a failure as long as after an answer', async () => {
    fail()
    await refresh()
    vi.advanceTimersByTime(9 * MINUTE)
    await refresh()
    expect(readPlanLimits).toHaveBeenCalledTimes(1)
    answer()
    vi.advanceTimersByTime(MINUTE)
    await refresh()
    expect(readPlanLimits).toHaveBeenCalledTimes(2)
    expect(usePlanLimitsStore.getState().readings[plan.key].status).toBe('ok')
  })

  it('keeps recent numbers through a failure, marks it, and drops them once old', async () => {
    answer()
    await refresh()
    fail()
    vi.advanceTimersByTime(10 * MINUTE)
    await refresh()
    expect(usePlanLimitsStore.getState().readings[plan.key].status).toBe('ok')
    expect(usePlanLimitsStore.getState().failing[plan.key]).toBe(true)
    fail()
    vi.advanceTimersByTime(20 * MINUTE)
    await refresh()
    expect(usePlanLimitsStore.getState().readings[plan.key].status).toBe('unavailable')
  })
})
