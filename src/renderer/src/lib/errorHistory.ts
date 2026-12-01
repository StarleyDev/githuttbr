import { redactSecrets } from '../../../shared/redact'

/** One error a repository showed, kept so it can be read after its toast is gone. */
export interface ErrorEntry {
  id: string
  /** Unix ms when it was shown. */
  at: number
  /** The whole message, credentials masked. */
  message: string
}

/** How many errors a repository keeps: enough to look back, too few to become a log. */
export const ERRORS_KEPT = 5

/**
 * The list with `message` added on top, newest first and capped at `max`. The
 * same message shown again moves to the top instead of filling the list with
 * copies — a push retried three times is one problem. Credentials are masked
 * before anything is kept: a git error can quote a remote URL.
 */
export function addErrorEntry(
  list: readonly ErrorEntry[],
  message: string,
  at: number,
  id: string,
  max = ERRORS_KEPT
): ErrorEntry[] {
  const text = redactSecrets(message.trim())
  if (!text) return [...list]
  const rest = list.filter((e) => e.message !== text)
  return [{ id, at, message: text }, ...rest].slice(0, max)
}

/** The stored history, keeping only well-formed entries — the file is read back from disk. */
export function parseErrorHistory(raw: unknown): Record<string, ErrorEntry[]> {
  if (!raw || typeof raw !== 'object') return {}
  const out: Record<string, ErrorEntry[]> = {}
  for (const [path, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue
    const entries = list.filter(
      (e): e is ErrorEntry =>
        !!e && typeof e === 'object' && typeof e.id === 'string' && typeof e.at === 'number' && typeof e.message === 'string'
    )
    if (entries.length) out[path] = entries.slice(0, ERRORS_KEPT)
  }
  return out
}
