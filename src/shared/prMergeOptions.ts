import type { PrMergeOptions } from './types'

/** Longer than any reason a person types; Azure stores it with the override. */
const MAX_REASON = 500

/**
 * The merge options as they cross IPC: anything but an explicit `true` is no
 * bypass, so a malformed value never sends a merge past the host's rules.
 */
export function readMergeOptions(raw: unknown): PrMergeOptions {
  if (!raw || typeof raw !== 'object') return {}
  const o = raw as Record<string, unknown>
  if (o.bypassRules !== true) return {}
  const reason = typeof o.bypassReason === 'string' ? o.bypassReason.trim().slice(0, MAX_REASON) : ''
  return { bypassRules: true, ...(reason ? { bypassReason: reason } : {}) }
}
