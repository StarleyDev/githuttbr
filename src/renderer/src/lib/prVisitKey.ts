import { remoteWebUrl } from './autolink'

/** The key of one pull request in the maps of the settings file; the pure half of lib/prVisits. */
export function getPrVisitKey(remoteUrl: string, number: number): string {
  return `${(remoteWebUrl(remoteUrl) ?? remoteUrl).toLowerCase()}#${number}`
}

/** The last visit of `key` in a visits map; null when there is none or it is unreadable. */
export function getVisitFrom(visits: Record<string, number> | undefined, key: string): number | null {
  const at = visits?.[key]
  return typeof at === 'number' && Number.isFinite(at) && at > 0 ? at : null
}
