import type { HostingProvider, IssueKeyword } from './types'

/**
 * Issues linked from a pull request's description, the way GitHub, GitLab and
 * Forgejo read them: one line per issue, a keyword then `#N`. Those hosts have
 * no other documented way for an app to link one (GitLab's own work item links
 * need 19.1 and a feature flag), so the description is the link: adding a line
 * links the issue, taking the line out unlinks it. Pure, so both sides share it.
 */

/** The hosts whose pull requests link issues this way. */
export function hasIssueLinks(provider: HostingProvider | null | undefined): boolean {
  return provider === 'github' || provider === 'gitlab' || provider === 'forgejo'
}

/** Closing keywords the three hosts share, plus GitLab's `implement…`. */
const CLOSING = 'close[sd]?|closing|fix(?:e[sd])?|fixing|resolve[sd]?|resolving|implement(?:s|ed|ing)?'
/** Words that only mention: `Refs`, and GitLab's `Related to`. */
const MENTION = 'refs?|references?|related\\s+to|relates\\s+to|see'
/** A whole line that links one issue — `Closes #12`, `- Refs: #12`. Prose that mentions one in passing is not. */
const LINE = new RegExp(`^\\s*(?:[-*]\\s+)?(${CLOSING}|${MENTION})\\s*:?\\s*#(\\d+)\\s*$`, 'i')
const CLOSING_WORD = new RegExp(`^(?:${CLOSING})$`, 'i')

export interface LinkedIssue {
  id: number
  keyword: IssueKeyword
}

/** The line that links issue `id`: `Closes #12`, or `Refs #12` (`Related to #12` on GitLab, its own word for it). */
export function getIssueLinkLine(provider: HostingProvider | null | undefined, keyword: IssueKeyword, id: number): string {
  if (keyword === 'closes') return `Closes #${id}`
  return provider === 'gitlab' ? `Related to #${id}` : `Refs #${id}`
}

function readLinkLine(line: string): LinkedIssue | null {
  const m = LINE.exec(line)
  if (!m) return null
  const id = Number(m[2])
  if (!Number.isSafeInteger(id) || id <= 0) return null
  return { id, keyword: CLOSING_WORD.test(m[1]) ? 'closes' : 'refs' }
}

/** The issues the description links, once each, in the order they appear. */
export function getLinkedIssues(body: string | null | undefined): LinkedIssue[] {
  const out: LinkedIssue[] = []
  for (const line of (body ?? '').split('\n')) {
    const link = readLinkLine(line)
    if (link && !out.some((l) => l.id === link.id)) out.push(link)
  }
  return out
}

/**
 * The description with these issues linked: one line each, at the end, under
 * the links already there or after a blank line. An issue the description
 * already links, under any keyword, is left as it is.
 */
export function addIssueLinks(
  body: string,
  ids: readonly number[],
  provider: HostingProvider | null | undefined,
  keyword: IssueKeyword
): string {
  const linked = getLinkedIssues(body).map((l) => l.id)
  const lines = [...new Set(ids)].filter((id) => !linked.includes(id)).map((id) => getIssueLinkLine(provider, keyword, id))
  if (!lines.length) return body
  const head = body.replace(/\s+$/, '')
  if (!head) return lines.join('\n')
  const last = head.split('\n').pop() ?? ''
  // Under a block of links, the new ones join it; after prose, a blank line first.
  return `${head}${readLinkLine(last) ? '\n' : '\n\n'}${lines.join('\n')}`
}

/** The description without the lines that link these issues. Everything else is kept as written. */
export function removeIssueLinks(body: string, ids: readonly number[]): string {
  if (!ids.length) return body
  const lines = body.split('\n')
  const kept = lines.filter((line) => {
    const link = readLinkLine(line)
    return !link || !ids.includes(link.id)
  })
  // Nothing to take out: the description goes back byte for byte.
  return kept.length === lines.length ? body : kept.join('\n').replace(/\s+$/, '')
}

/** Both at once — what an edit on an open pull request applies to the description it reads. */
export function applyIssueLinkChange(
  body: string,
  change: { add: readonly number[]; remove: readonly number[] },
  provider: HostingProvider | null | undefined,
  keyword: IssueKeyword
): string {
  return addIssueLinks(removeIssueLinks(body, change.remove), change.add, provider, keyword)
}
