import type { PageContent } from '../../../shared/types'

/** The repository tools that used to be dialogs and are now pages of the repository. */
export const TOOL_PAGE_TYPES = ['bisect', 'todos', 'objects', 'code-search', 'snapshots', 'teammate-radar'] as const

export type ToolPageType = (typeof TOOL_PAGE_TYPES)[number]
export type ToolPage = Extract<PageContent, { type: ToolPageType }>

const TOOL_TYPES: ReadonlySet<string> = new Set(TOOL_PAGE_TYPES)

export function isToolPage(page: PageContent): page is ToolPage {
  return TOOL_TYPES.has(page.type)
}

/**
 * The page names something to show (a todo, a revision, a query): opening it
 * again moves the open page there. Without one, the open page is left as it was.
 */
export function hasToolTarget(page: ToolPage): boolean {
  switch (page.type) {
    case 'todos':
      return !!page.focusId
    case 'objects':
      return !!page.rev
    case 'code-search':
      return !!page.query
    default:
      return false
  }
}
