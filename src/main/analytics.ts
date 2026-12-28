import { app, ipcMain } from 'electron'
import { join } from 'path'
import { readFile, mkdir } from 'fs/promises'
import { writePrivateFile } from './privateFile'
import {
  emptyAnalytics,
  emptyAIUsageStat,
  type ActivityEvent,
  type AIBilling,
  type AIProvider,
  type Analytics,
  type AIUsageStat,
  type DayBucket
} from '../shared/types'
import { estimateAICost } from '../shared/aiPricing'

/** Token counts pulled from a single OpenAI-compatible API response. */
export interface TokenUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

const filePath = (): string => join(app.getPath('userData'), 'githuttbr-analytics.json')

let cache: Analytics | null = null

async function load(): Promise<Analytics> {
  if (cache) return cache
  try {
    const raw = await readFile(filePath(), 'utf-8')
    cache = { ...emptyAnalytics(), ...(JSON.parse(raw) as Analytics) }
  } catch {
    cache = emptyAnalytics()
  }
  prune(cache)
  return cache
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    if (!cache) return
    const snapshot = cache
    void mkdir(app.getPath('userData'), { recursive: true })
      .then(() => writePrivateFile(filePath(), JSON.stringify(snapshot, null, 2)))
      .catch(() => {})
  }, 400)
}

/** Local-time 'YYYY-MM-DD' for a given epoch-ms (defaults to now). */
function dayKey(ms = Date.now()): string {
  const d = new Date(ms)
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Drop buckets older than the retention window (0 = keep forever). */
function prune(a: Analytics): void {
  if (!a.retentionDays || a.retentionDays <= 0) return
  const cutoff = dayKey(Date.now() - a.retentionDays * 86_400_000)
  a.days = a.days.filter((b) => b.date >= cutoff)
}

function todayBucket(a: Analytics): DayBucket {
  const key = dayKey()
  let bucket = a.days.find((b) => b.date === key)
  if (!bucket) {
    bucket = { date: key, events: {}, ai: emptyAIUsageStat() }
    a.days.push(bucket)
    a.days.sort((x, y) => x.date.localeCompare(y.date))
  }
  return bucket
}

function addUsage(stat: AIUsageStat, u: TokenUsage, cost: number): void {
  stat.requests += 1
  stat.promptTokens += u.promptTokens
  stat.completionTokens += u.completionTokens
  stat.totalTokens += u.totalTokens
  stat.cost += cost
}

/** Record one user-driven activity event into today's bucket. */
export async function recordEvent(type: ActivityEvent): Promise<void> {
  const a = await load()
  if (!a.since) a.since = Date.now()
  const bucket = todayBucket(a)
  bucket.events[type] = (bucket.events[type] ?? 0) + 1
  scheduleSave()
}

/** The account a call went through, as the ledger remembers it. */
export interface UsageAccount {
  /** Tells accounts apart: the general AI and a profile's own may both hold one called `default`. */
  key: string
  label: string
  provider: AIProvider
  billing: AIBilling
}

const monthKey = (): string => dayKey().slice(0, 7)

/** What API accounts have spent since the first of this month, in estimated dollars. */
export async function getMonthlyApiSpend(): Promise<number> {
  const a = await load()
  return a.aiMonth?.month === monthKey() ? a.aiMonth.cost : 0
}

/**
 * Fold one reply's usage into the ledger: lifetime totals, and today's split by
 * account and feature. Only an account billed per token gets a cost — a plan's
 * calls are already paid for, and a local server charges nothing.
 *
 * Returns the month's API spending before and after, for the limit warning.
 */
export async function recordAIUsage(
  feature: string,
  model: string,
  u: TokenUsage,
  account: UsageAccount
): Promise<{ before: number; after: number }> {
  const a = await load()
  if (!a.since) a.since = Date.now()
  const metered = u.promptTokens > 0 || u.completionTokens > 0 || u.totalTokens > 0
  const price = account.billing === 'api' && metered ? estimateAICost(model, u, dayKey()) : 0
  const cost = price ?? 0
  addUsage(a.aiTotal, u, cost)
  addUsage((a.aiByFeature[feature] ??= emptyAIUsageStat()), u, cost)
  addUsage((a.aiByModel[model] ??= emptyAIUsageStat()), u, cost)
  const bucket = todayBucket(a)
  addUsage(bucket.ai, u, cost)
  addUsage(((bucket.aiFeatures ??= {})[feature] ??= emptyAIUsageStat()), u, cost)
  const { key, ...named } = account
  const accounts = (bucket.aiAccounts ??= {})
  const row = (accounts[key] = {
    ...(accounts[key] ?? { ...emptyAIUsageStat(), unpriced: 0, unmetered: 0 }),
    ...named
  })
  addUsage(row, u, cost)
  if (price === null) row.unpriced += 1
  if (!metered) row.unmetered += 1

  const month = monthKey()
  const before = a.aiMonth?.month === month ? a.aiMonth.cost : 0
  a.aiMonth = { month, cost: before + cost }
  scheduleSave()
  return { before, after: before + cost }
}

export function registerAnalyticsHandlers(): void {
  ipcMain.handle('analytics:get', () => load())
  ipcMain.handle('analytics:clear', async () => {
    const { retentionDays, aiMonth } = await load()
    // The month's spending stays: clearing statistics must not hand out a new allowance.
    cache = { ...emptyAnalytics(), retentionDays, ...(aiMonth ? { aiMonth } : {}) }
    scheduleSave()
    return cache
  })
  ipcMain.handle('analytics:setRetention', async (_e, days: number) => {
    const a = await load()
    a.retentionDays = Math.max(0, Math.floor(days) || 0)
    prune(a)
    scheduleSave()
    return a
  })
}
