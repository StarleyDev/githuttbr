import { interp, t } from '../i18n'

function timeAgo(unixSeconds: number): string {
  const diff = Date.now() / 1000 - unixSeconds
  // The compact forms: this is a narrow column, where "5m ago" would not fit.
  if (diff < 60) return t('time.nowShort')
  if (diff < 3600) return interp(t('time.minutesShort'), { n: Math.floor(diff / 60) })
  if (diff < 86400) return interp(t('time.hoursShort'), { n: Math.floor(diff / 3600) })
  if (diff < 86400 * 30) return interp(t('time.daysShort'), { n: Math.floor(diff / 86400) })
  return new Date(unixSeconds * 1000).toLocaleDateString()
}

/** A commit's date as the graph's column shows it: how long ago, or the date and time. */
export function formatCommitDate(unixSeconds: number, relative: boolean): string {
  if (relative) return timeAgo(unixSeconds)
  return new Date(unixSeconds * 1000).toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}
