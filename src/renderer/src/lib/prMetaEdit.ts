import { prMetaSupport } from '../../../shared/prMeta'
import type { HostingProvider, PrDetail, PrMetaChange, PrMetaField, PrMetaPicks, PrPickerOptions } from '../../../shared/types'
import { fieldItems, labelItem, personItem, type PickerItem } from './prPicker'

/** Editing the reviewers, assignees and labels of an open pull request, minus React. */

/**
 * Whether a field can be edited on this PR. Asking for a review only makes sense
 * while it is open; GitHub, GitLab and Forgejo take the other two after it
 * closed, Azure DevOps does not touch a finished pull request.
 */
export function canEditPrMeta(
  provider: HostingProvider | null | undefined,
  field: PrMetaField,
  pr: Pick<PrDetail, 'state' | 'merged'>
): boolean {
  if (!provider || !prMetaSupport(provider)[field]) return false
  const open = pr.state === 'open' && !pr.merged
  return open || (field !== 'reviewers' && provider !== 'azure')
}

/** What is on the PR now, as the picker draws it. */
export function currentItems(now: PrMetaPicks, field: PrMetaField): PickerItem[] {
  return field === 'labels' ? now.labels.map(labelItem) : now[field].map(personItem)
}

const isSameId = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/**
 * The rows to choose from: the host's list plus whatever is on the PR already —
 * a team, or someone who lost access, must still show by name and be removable.
 * The create dialog leaves the signed-in account out of the reviewers; here it
 * is the PR's author who cannot review, so on someone else's PR you can.
 */
export function editItems(options: PrPickerOptions | null, now: PrMetaPicks, field: PrMetaField): PickerItem[] {
  const listed = fieldItems(options, field)
  if (field === 'reviewers' && options?.viewer) listed.unshift(personItem(options.viewer))
  const current = currentItems(now, field)
  const offered =
    field === 'reviewers' && now.authorId ? listed.filter((i) => !isSameId(i.id, now.authorId as string)) : listed
  return [...current, ...offered.filter((i) => !current.some((c) => isSameId(c.id, i.id)))]
}

/** The difference between what was on the PR and what is picked now, or null when they match. */
export function getPrMetaChange(field: PrMetaField, before: string[], after: string[]): PrMetaChange | null {
  const add = after.filter((id) => !before.some((b) => isSameId(b, id)))
  const remove = before.filter((id) => !after.some((a) => isSameId(a, id)))
  return add.length || remove.length ? { field, add, remove } : null
}

/**
 * The edit that takes `change` back. What the host never applied is left out,
 * and someone who was there and the host dropped (GitLab Free keeps one person)
 * comes back with those taken off.
 */
export function getUndoChange(change: PrMetaChange, missing: string[]): PrMetaChange | null {
  const remove = change.add.filter((id) => !missing.some((m) => isSameId(m, id)))
  const dropped = missing.filter((m) => !change.add.some((id) => isSameId(m, id)))
  const add = [...change.remove, ...dropped]
  return add.length || remove.length ? { field: change.field, add, remove } : null
}

/** The reviewers this edit takes off whose verdict the host drops with them. */
export function getLostVerdicts(now: PrMetaPicks, change: PrMetaChange): string[] {
  if (change.field !== 'reviewers') return []
  return change.remove.filter((id) => now.answered?.some((a) => isSameId(a, id)))
}

/** Ids as the names a reader knows them by. */
export function getItemNames(items: PickerItem[], ids: string[]): string {
  return ids.map((id) => items.find((i) => isSameId(i.id, id))?.primary ?? id).join(', ')
}
