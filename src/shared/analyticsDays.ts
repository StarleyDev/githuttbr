import type { DayBucket } from './types'

/** Local-time 'YYYY-MM-DD' for a given epoch-ms. */
export function getDayKey(ms: number): string {
  const d = new Date(ms)
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** The days still inside the history period; 0 keeps them all. */
export function getDaysInRetention(days: readonly DayBucket[], retentionDays: number, now: number): DayBucket[] {
  if (!(retentionDays > 0)) return [...days]
  const cutoff = getDayKey(now - retentionDays * 86_400_000)
  return days.filter((b) => b.date >= cutoff)
}

/** How many recorded days a history period would erase. */
export function countDaysPastRetention(days: readonly DayBucket[], retentionDays: number, now: number): number {
  return days.length - getDaysInRetention(days, retentionDays, now).length
}
