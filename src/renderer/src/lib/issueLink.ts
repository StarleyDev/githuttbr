/** Issues a pull request links (GitHub, GitLab, Forgejo), minus React. */

/** An issue as the picker draws it. */
export interface IssueItem {
  id: number
  title: string
  state?: 'open' | 'closed' | 'merged'
}

/**
 * An issue number as someone types or pastes it: `12`, `#12`, or the issue's
 * page — `…/issues/12` (GitHub, Forgejo), `…/-/issues/12` or `…/-/work_items/12`
 * (GitLab). Null for anything else, a pull request's page included.
 */
export function parseIssueNumber(text: string): number | null {
  const s = text.trim()
  const m = /^#?(\d+)$/.exec(s) ?? /\/(?:-\/)?(?:issues|work_items)\/(\d+)(?:[/?#]|$)/i.exec(s)
  if (!m) return null
  const n = Number(m[1])
  return Number.isSafeInteger(n) && n > 0 ? n : null
}
