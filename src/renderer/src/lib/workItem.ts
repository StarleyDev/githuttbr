/**
 * Azure Boards work items: the branch a work item suggests, and where `AB#123`
 * (or, in an Azure repo, `#123`) points.
 */

export interface WorkItem {
  id: number
  title: string
  type: string
  state?: string
}

/** Lower-case ASCII words joined by dashes — accents dropped, symbols gone. */
export function slugify(text: string, max = 50): string {
  const slug = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug.length <= max ? slug : slug.slice(0, max).replace(/-[^-]*$/, '') || slug.slice(0, max)
}

/** `bugfix/123-title` for a bug, `feature/123-title` for anything else. */
export function workItemBranchName(item: WorkItem): string {
  const prefix = /bug/i.test(item.type) ? 'bugfix' : 'feature'
  const slug = slugify(item.title)
  return slug ? `${prefix}/${item.id}-${slug}` : `${prefix}/${item.id}`
}

/** The Azure DevOps organization a repository web URL belongs to, or null. */
export function azureOrgOf(repoWebUrl: string | undefined): string | null {
  if (!repoWebUrl) return null
  const dev = /^https:\/\/dev\.azure\.com\/([^/]+)\//i.exec(repoWebUrl)
  if (dev) return decodeURIComponent(dev[1])
  const vs = /^https:\/\/([^./]+)\.visualstudio\.com\//i.exec(repoWebUrl)
  return vs ? vs[1] : null
}

/** A work item's page — org-level, so no project is needed. */
export function workItemUrl(org: string, id: number | string): string {
  return `https://dev.azure.com/${encodeURIComponent(org)}/_workitems/edit/${id}`
}

/**
 * A work item number as someone types or pastes it: `123`, `#123`, `AB#123`,
 * or the item's page (`…/_workitems/edit/123`). Null for anything else.
 */
export function parseWorkItemId(text: string): number | null {
  const s = text.trim()
  const m = /^(?:AB)?#?(\d+)$/i.exec(s) ?? /\/_workitems\/edit\/(\d+)(?:[/?#]|$)/i.exec(s)
  if (!m) return null
  const n = Number(m[1])
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/**
 * The work item a branch is named after, in the shape `workItemBranchName`
 * makes: `feature/123-title`, `bugfix/123`. A bare number under any other
 * prefix (`release/2026`) is a version, not a work item.
 */
export function getWorkItemIdOfBranch(branch: string): number | null {
  // The title must follow as a word: `release/2026-01` is a date.
  const m = /(?:^|\/)(\d+)-[a-z][^/]*$/i.exec(branch) ?? /^(?:feature|bugfix)\/(\d+)$/i.exec(branch)
  if (!m) return null
  const n = Number(m[1])
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/** Ids as `AB#123 Title`, for a toast. */
export function getWorkItemNames(items: readonly WorkItem[], ids: readonly number[]): string {
  return ids
    .map((id) => {
      const w = items.find((i) => i.id === id)
      return w?.title ? `AB#${id} ${w.title}` : `AB#${id}`
    })
    .join(', ')
}
