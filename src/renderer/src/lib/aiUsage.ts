import type { AIAccountUsage, AIUsageStat, DayBucket } from '../../../shared/types'
import type { TranslationKey } from '../i18n'

/**
 * The AI usage ledger (main/analytics.ts), added up for one period. Pure: the
 * page asks for a period and draws what comes back.
 */

export type UsagePeriod = 'today' | 'week' | 'month'

const PERIOD_DAYS: Record<UsagePeriod, number> = { today: 1, week: 7, month: 30 }

/** The first local day of a period that ends today, as the ledger writes days ('YYYY-MM-DD'). */
export function getPeriodStart(period: UsagePeriod, now: Date): string {
  // Through the calendar, not 24-hour steps: a day is 23 or 25 hours at a clock change.
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (PERIOD_DAYS[period] - 1))
  const two = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

export interface AccountUsageRow extends AIAccountUsage {
  key: string
}

export interface FeatureUsageRow extends AIUsageStat {
  /** A key of USAGE_GROUP_KEYS, or the raw feature id when a newer version recorded it. */
  id: string
}

function addStat(into: AIUsageStat, stat: AIUsageStat): void {
  into.requests += stat.requests
  into.promptTokens += stat.promptTokens
  into.completionTokens += stat.completionTokens
  into.totalTokens += stat.totalTokens
  into.cost += stat.cost
}

const byWeight = (a: AIUsageStat, b: AIUsageStat): number => b.totalTokens - a.totalTokens || b.requests - a.requests

/** Each account's usage since `start`, the busiest first. The latest name an account had wins. */
export function getUsageByAccount(days: readonly DayBucket[], start: string): AccountUsageRow[] {
  const rows = new Map<string, AccountUsageRow>()
  for (const day of days) {
    if (day.date < start) continue
    for (const [key, stat] of Object.entries(day.aiAccounts ?? {})) {
      const row = rows.get(key)
      if (!row) {
        rows.set(key, { key, ...stat })
        continue
      }
      addStat(row, stat)
      row.unpriced += stat.unpriced
      row.unmetered += stat.unmetered
      row.label = stat.label
      row.billing = stat.billing
    }
  }
  return [...rows.values()].sort(byWeight)
}

/** The features the ledger records, under the name a reader knows each by. Several calls can be one task. */
const FEATURE_GROUP: Record<string, string> = {
  hoverExplain: 'explainCode',
  explainChange: 'explainCode',
  generateGraphPalette: 'generateAppTheme',
  generateIconPalette: 'generateAppTheme',
  generateCodeTheme: 'generateAppTheme',
  wikiPlan: 'wiki',
  wikiPage: 'wiki',
  wikiStack: 'wiki',
  repoChatAnswer: 'repoChat',
  repoChatFinalize: 'repoChat',
  planActions: 'repoChat'
}

export const USAGE_GROUP_KEYS: Record<string, TranslationKey> = {
  commitMessage: 'aiFeature.commitMessage',
  explainCode: 'aiFeature.explainCode',
  resolveConflict: 'aiFeature.resolveConflict',
  generateConfig: 'aiFeature.generateConfig',
  suggestArtifacts: 'aiFeature.suggestArtifacts',
  smartStage: 'aiFeature.smartStage',
  generateAppTheme: 'aiFeature.themes',
  generateBranchName: 'aiFeature.generateBranchName',
  reviewPR: 'aiFeature.reviewPR',
  prDescription: 'aiFeature.prDescription',
  composeCommits: 'aiFeature.composeCommits',
  editSelection: 'aiFeature.editSelection',
  wiki: 'aiFeature.wiki',
  repoChat: 'aiFeature.repoChat'
}

function groupFeatures(entries: Iterable<[string, AIUsageStat]>): FeatureUsageRow[] {
  const rows = new Map<string, FeatureUsageRow>()
  for (const [feature, stat] of entries) {
    const id = Object.hasOwn(FEATURE_GROUP, feature) ? FEATURE_GROUP[feature] : feature
    const row = rows.get(id)
    if (row) addStat(row, stat)
    else rows.set(id, { id, ...stat })
  }
  return [...rows.values()].sort(byWeight)
}

/** Each task's usage since `start`, the busiest first. */
export function getUsageByFeature(days: readonly DayBucket[], start: string): FeatureUsageRow[] {
  return groupFeatures(days.filter((d) => d.date >= start).flatMap((d) => Object.entries(d.aiFeatures ?? {})))
}

/** The same grouping over everything ever recorded (`Analytics.aiByFeature`). */
export function getLifetimeUsageByFeature(byFeature: Record<string, AIUsageStat>): FeatureUsageRow[] {
  return groupFeatures(Object.entries(byFeature))
}

/** True when a day in the period was recorded before usage was split by account. */
export function hasUnsplitUsage(days: readonly DayBucket[], start: string): boolean {
  return days.some((d) => d.date >= start && d.ai.requests > 0 && !d.aiAccounts)
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

/** Dollars as the providers bill them, whatever the interface language. */
export function formatUsd(n: number): string {
  return n > 0 && n < 0.01 ? '<$0.01' : `$${n.toFixed(2)}`
}
