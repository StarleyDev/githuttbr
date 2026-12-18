import type { PrLinkChange } from './types'

/**
 * Numbers of things a pull request links — Azure Boards work items, issues —
 * as they cross the IPC boundary: positive integers only, once each, in the
 * order given. Pure, so both sides share it.
 */
export function readLinkedIds(list: unknown): number[] {
  if (!Array.isArray(list)) return []
  const ids = list.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0)
  return [...new Set(ids)]
}

/** An edit off the IPC boundary: clean id lists with something in them, or an error. */
export function readPrLinkChange(value: unknown): PrLinkChange {
  const c = value as { add?: unknown; remove?: unknown } | null
  const add = readLinkedIds(c?.add)
  const remove = readLinkedIds(c?.remove).filter((id) => !add.includes(id))
  if (!add.length && !remove.length) throw new Error('Nothing to change.')
  return { add, remove }
}
