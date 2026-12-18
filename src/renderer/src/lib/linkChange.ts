/** Edits to what an open pull request links — Azure work items, issues — as id lists. */

/** What a save sends: the ids added and the ids taken off, or null when nothing changed. */
export function getLinkChange(before: readonly number[], after: readonly number[]): { add: number[]; remove: number[] } | null {
  const add = after.filter((id) => !before.includes(id))
  const remove = before.filter((id) => !after.includes(id))
  return add.length || remove.length ? { add, remove } : null
}

/** The edit that takes `change` back, leaving out what the host refused (it never changed). Null when nothing was applied. */
export function getLinkUndo(
  change: { add: readonly number[]; remove: readonly number[] },
  failed: readonly number[]
): { add: number[]; remove: number[] } | null {
  const add = change.remove.filter((id) => !failed.includes(id))
  const remove = change.add.filter((id) => !failed.includes(id))
  return add.length || remove.length ? { add, remove } : null
}
