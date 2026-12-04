import type { MenuItem } from '../stores/ui'

/**
 * A menu in alphabetical order for the reader's language: each block between
 * separators is sorted on its own, so the blocks keep their meaning, and every
 * submenu is sorted the same way. Rows without a label (swatches) stay put at
 * the end of their block.
 */
export function sortMenuByLabel(items: MenuItem[], locale: string): MenuItem[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true })
  const sortBlock = (block: MenuItem[]): MenuItem[] =>
    [...block]
      .map((item) => (item.submenu ? { ...item, submenu: sortMenuByLabel(item.submenu, locale) } : item))
      .sort((a, b) => {
        if (a.label === undefined || b.label === undefined) return a.label === undefined ? 1 : -1
        return collator.compare(a.label, b.label)
      })
  const out: MenuItem[] = []
  let block: MenuItem[] = []
  for (const item of items) {
    if (item.separator) {
      out.push(...sortBlock(block), item)
      block = []
    } else block.push(item)
  }
  return [...out, ...sortBlock(block)]
}
