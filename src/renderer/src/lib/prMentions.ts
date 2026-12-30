import type { PrDetail } from '../../../shared/types'

/**
 * Azure DevOps and bitbucket.org tag a person by an id (`@<guid>`, `@{account}`),
 * not by name. The app reads and writes `@Name`; the id exists only on the host.
 */

type MentionSource = Pick<PrDetail, 'author' | 'authorMention' | 'mentionNames'>

/** The text as the host tags the pull request's author. The same text where `@name` already does. */
export function encodeAuthorMention(text: string, pr: Pick<PrDetail, 'author' | 'authorMention'>): string {
  if (!pr.authorMention || !pr.author) return text
  const name = pr.author.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const mention = pr.authorMention
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}_])@${name}(?![\\p{L}\\p{N}_])`, 'gu'), () => mention)
}

/** The text with each id turned into the name it stands for. One nobody here has stays as it came. */
export function showMentionNames(text: string, pr: MentionSource): string {
  const names = new Map(Object.entries(pr.mentionNames ?? {}).map(([mention, name]) => [mention.toLowerCase(), name]))
  if (pr.authorMention) names.set(pr.authorMention.toLowerCase(), pr.author)
  if (!names.size) return text
  return text.replace(/@<[\da-f-]{36}>|@\{[^{}\s]+\}/gi, (all) => (names.has(all.toLowerCase()) ? `@${names.get(all.toLowerCase())}` : all))
}
