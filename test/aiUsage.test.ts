import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { estimateAICost, getModelPrice } from '../src/shared/aiPricing'
import { getBudgetCrossing, getBudgetLevel, getMonthlyLimit } from '../src/shared/aiBudget'
import {
  formatTokens,
  formatUsd,
  getPeriodStart,
  getUsageByAccount,
  getUsageByFeature,
  hasUnsplitUsage
} from '../src/renderer/src/lib/aiUsage'
import { getUsageScope } from '../src/shared/aiScope'
import { AI_PROVIDERS, emptyAIUsageStat, type AIAccountUsage, type Analytics, type DayBucket } from '../src/shared/types'

const dir = mkdtempSync(join(tmpdir(), 'ghb-usage-'))
const handlers = new Map<string, () => Promise<Analytics>>()
vi.mock('electron', () => ({
  app: { getPath: () => dir },
  ipcMain: { handle: (name: string, fn: () => Promise<Analytics>) => handlers.set(name, fn) }
}))
const { getMonthlyApiSpend, recordAIUsage, registerAnalyticsHandlers } = await import('../src/main/analytics')
const { parseUsage } = await import('../src/main/aiTransport')
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const DAY = '2026-12-27'

describe('model prices', () => {
  it('has a price for every model a hosted provider suggests', () => {
    // Without one, the monthly limit silently ignores a default setup.
    const hosted = AI_PROVIDERS.filter((p) => p.needsKey && p.transport === 'openai' && p.id !== 'custom')
    expect(hosted.length).toBeGreaterThan(4)
    const unpriced = hosted.flatMap((p) => [p.defaultModel, ...p.models]).filter((m) => m && !getModelPrice(m, 0, DAY))
    expect(unpriced).toEqual([])
  })

  it('knows a model by its dated, dotted and prefixed names', () => {
    const sonnet = getModelPrice('claude-sonnet-5-6', 0, DAY)
    expect(sonnet).not.toBeNull()
    expect(getModelPrice('claude-sonnet-5.6', 0, DAY)).toEqual(sonnet)
    expect(getModelPrice('anthropic/claude-sonnet-5.6:beta', 0, DAY)).toEqual(sonnet)
    expect(getModelPrice('claude-sonnet-5-6-20261101', 0, DAY)).toEqual(sonnet)
  })

  it('does not lend one model the price of another', () => {
    // `gpt-5.4-pro` costs far more than `gpt-5.4`; an unknown variant has no price at all.
    expect(getModelPrice('gpt-5.4-pro', 0, DAY)).not.toEqual(getModelPrice('gpt-5.4', 0, DAY))
    expect(getModelPrice('gpt-5.4-ultra', 0, DAY)).toBeNull()
    expect(getModelPrice('claude-opus-5-9', 0, DAY)).toBeNull()
    expect(getModelPrice('my-own-model', 0, DAY)).toBeNull()
  })

  it('applies a long-prompt tier and a dated change', () => {
    expect(getModelPrice('grok-4.7', 200_000, DAY)).toEqual({ input: 4, output: 12 })
    expect(getModelPrice('grok-4.7', 199_999, DAY)).toEqual({ input: 2, output: 6 })
    // Google's tier starts one token later.
    expect(getModelPrice('gemini-3.1-pro-preview', 200_000, DAY)).toEqual({ input: 2, output: 12 })
    expect(getModelPrice('gemini-3.1-pro-preview', 200_001, DAY)).toEqual({ input: 4, output: 18 })
    expect(getModelPrice('gemini-3.8-flash', 0, '2027-01-01')!.input).toBeGreaterThan(
      getModelPrice('gemini-3.8-flash', 0, '2026-12-31')!.input
    )
  })

  it('prices a call, and says when it cannot', () => {
    expect(estimateAICost('grok-4.7', { promptTokens: 100_000, completionTokens: 500_000 }, DAY)).toBeCloseTo(3.2)
    expect(estimateAICost('nope', { promptTokens: 10, completionTokens: 10 }, DAY)).toBeNull()
  })
})

describe('monthly limit', () => {
  it('reads anything that is not a positive number as no limit', () => {
    for (const v of [undefined, null, '10', -1, 0, NaN, Infinity]) expect(getMonthlyLimit(v)).toBe(0)
    expect(getMonthlyLimit(25)).toBe(25)
    expect(getBudgetLevel(1000, 0)).toBe('none')
  })

  it('announces each line once, when a call crosses it', () => {
    expect(getBudgetCrossing(7, 7.9, 10)).toBeNull()
    expect(getBudgetCrossing(7.9, 8, 10)).toBe('near')
    expect(getBudgetCrossing(8, 9, 10)).toBeNull()
    expect(getBudgetCrossing(9, 10, 10)).toBe('reached')
    expect(getBudgetCrossing(10, 11, 10)).toBeNull()
    // One expensive call can jump both lines: only the last one is worth saying.
    expect(getBudgetCrossing(1, 12, 10)).toBe('reached')
  })
})

describe('token counts', () => {
  it('counts reasoning tokens that only the total includes', () => {
    // xAI reports reasoning outside completion_tokens, but bills it as output.
    expect(parseUsage({ prompt_tokens: 10, completion_tokens: 5, total_tokens: 100 })).toEqual({
      promptTokens: 10,
      completionTokens: 90,
      totalTokens: 100
    })
    expect(parseUsage({ prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }).completionTokens).toBe(5)
  })
})

describe('the ledger', () => {
  const u = { promptTokens: 1_000_000, completionTokens: 0, totalTokens: 1_000_000 }

  it('counts toward the limit only what is billed per use', async () => {
    const api = { key: 'a', label: 'xAI', provider: 'xai', billing: 'api' } as const
    expect(await recordAIUsage('commitMessage', 'grok-4.7', u, api)).toEqual({ before: 0, after: 4 })
    await recordAIUsage('commitMessage', 'claude-opus-5-6', u, { key: 'b', label: 'Claude', provider: 'cli', billing: 'plan' })
    await recordAIUsage('commitMessage', 'qwen3', u, { key: 'c', label: 'Ollama', provider: 'ollama', billing: 'local' })
    expect(await getMonthlyApiSpend()).toBe(4)
  })

  it('keeps the spending of the month when the statistics are cleared', async () => {
    registerAnalyticsHandlers()
    const cleared = await handlers.get('analytics:clear')!()
    expect(cleared.days).toEqual([])
    expect(cleared.aiTotal.requests).toBe(0)
    expect(await getMonthlyApiSpend()).toBe(4)
  })

  it("tells a profile's own AI apart from the general one", () => {
    const profiles = [{ id: 'p1', name: 'Personal' }, { id: 'p2', name: 'Work', ownAI: true }]
    expect(getUsageScope({ activeProfileId: 'p1', profiles })).toEqual({ id: 'general' })
    expect(getUsageScope({ activeProfileId: 'p2', profiles })).toEqual({ id: 'profile:p2', name: 'Work' })
    expect(getUsageScope(null)).toEqual({ id: 'general' })
  })
})

describe('usage by period', () => {
  const stat = (tokens: number, cost = 0): ReturnType<typeof emptyAIUsageStat> => ({
    ...emptyAIUsageStat(),
    requests: 1,
    totalTokens: tokens,
    cost
  })
  const account = (tokens: number, label: string, unpriced = 0): AIAccountUsage => ({
    ...stat(tokens),
    label,
    provider: 'xai',
    billing: 'api',
    unpriced,
    unmetered: 0
  })
  const days: DayBucket[] = [
    { date: '2026-12-01', events: {}, ai: stat(5) },
    { date: '2026-12-26', events: {}, ai: stat(30), aiAccounts: { a: account(30, 'Old name', 1) }, aiFeatures: { hoverExplain: stat(30) } },
    {
      date: '2026-12-27',
      events: {},
      ai: stat(60),
      aiAccounts: { a: account(10, 'New name'), b: account(50, 'B') },
      aiFeatures: { explainCode: stat(10), reviewPR: stat(50), somethingNew: stat(1) }
    }
  ]

  it('starts today, 7 and 30 days ago, across a month', () => {
    const now = new Date(2026, 11, 3, 0, 30)
    expect(getPeriodStart('today', now)).toBe('2026-12-03')
    expect(getPeriodStart('week', now)).toBe('2026-11-27')
    expect(getPeriodStart('month', now)).toBe('2026-11-04')
  })

  it('adds an account up under its latest name, the busiest first', () => {
    expect(getUsageByAccount(days, '2026-12-21').map((r) => [r.key, r.label, r.totalTokens, r.unpriced])).toEqual([
      ['b', 'B', 50, 0],
      ['a', 'New name', 40, 1]
    ])
    expect(getUsageByAccount(days, '2026-12-27').find((r) => r.key === 'a')?.totalTokens).toBe(10)
    // Adding up never writes into the ledger it reads.
    expect(days[1].aiAccounts?.a.totalTokens).toBe(30)
  })

  it('groups the calls of one task, and keeps one it does not know', () => {
    expect(getUsageByFeature(days, '2026-12-21').map((r) => [r.id, r.totalTokens])).toEqual([
      ['reviewPR', 50],
      ['explainCode', 40],
      ['somethingNew', 1]
    ])
  })

  it('says when the period reaches days recorded without the split', () => {
    expect(hasUnsplitUsage(days, '2026-12-01')).toBe(true)
    expect(hasUnsplitUsage(days, '2026-12-21')).toBe(false)
  })

  it('formats tokens and dollars', () => {
    expect([formatTokens(999), formatTokens(1500), formatTokens(2_340_000)]).toEqual(['999', '1.5k', '2.34M'])
    expect([formatUsd(0), formatUsd(0.004), formatUsd(12.5)]).toEqual(['$0.00', '<$0.01', '$12.50'])
  })
})
