import type { PrListItem } from './prList'

/** What a selected row is known by: the same PR number can exist on a fork and on its parent. */
export function getPrSelectionKey(item: PrListItem): string {
  return `${item.remoteUrl}#${item.pr.id}`
}

/** A selection without `gone`; the same one when it held none of them. */
export function withoutPrs(selected: ReadonlySet<string>, gone: readonly PrListItem[]): ReadonlySet<string> {
  const keys = new Set(gone.map(getPrSelectionKey))
  return [...selected].some((key) => keys.has(key)) ? new Set([...selected].filter((key) => !keys.has(key))) : selected
}

/** How a selection is written: a plain list, Markdown links, or a Markdown table. */
export type PrCopyFormat = 'list' | 'markdown' | 'table'

export const PR_COPY_FORMATS: readonly PrCopyFormat[] = ['list', 'markdown', 'table']

/** A title can carry what breaks Markdown: brackets end a link's text, pipes split a cell. */
function escapeMarkdown(text: string, inTable: boolean): string {
  const out = text.replace(/[[\]]/g, (c) => `\\${c}`)
  return inTable ? out.replace(/\|/g, '\\|') : out
}

/**
 * The picked pull requests to paste into a chat, a ticket or release notes —
 * number, title, author and link, in `items`' order:
 *
 *   list      - #128 feat: Add range-diff (ana) — https://github.com/o/r/pull/128
 *   markdown  - [#128 feat: Add range-diff](https://github.com/o/r/pull/128) (ana)
 *   table     | PR | Title | Author |  then one row each, the number a link
 *
 * No `@` before the author: pasted into Slack or Teams it would ping them. What
 * the host did not say (an author, a link) is left out rather than printed
 * empty. The table's header is the caller's, in the user's language — required
 * for a table, unused otherwise.
 */
export function formatPrCopyList(
  items: readonly PrListItem[],
  format: PrCopyFormat = 'list',
  headers?: { pr: string; title: string; author: string }
): string {
  if (format === 'table' && headers) {
    const rows = items.map(({ pr }) => {
      const num = pr.url ? `[#${pr.id}](${pr.url})` : `#${pr.id}`
      return `| ${num} | ${escapeMarkdown(pr.title.trim(), true)} | ${escapeMarkdown(pr.author ?? '', true)} |`
    })
    return [`| ${headers.pr} | ${headers.title} | ${headers.author} |`, '| --- | --- | --- |', ...rows].join('\n')
  }
  return items
    .map(({ pr }) => {
      const author = pr.author ? ` (${pr.author})` : ''
      const title = pr.title.trim()
      if (format === 'markdown') {
        const text = `#${pr.id} ${escapeMarkdown(title, false)}`
        return `- ${pr.url ? `[${text}](${pr.url})` : text}${author}`
      }
      const link = pr.url ? ` — ${pr.url}` : ''
      return `- #${pr.id} ${title}${author}${link}`
    })
    .join('\n')
}
