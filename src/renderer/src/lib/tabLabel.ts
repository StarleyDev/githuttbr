import type { PageContent, PageTab } from '../../../shared/types'
import { interp } from '../i18n/interp'
import type { TranslationKey } from '../i18n'
import type { ToolPageType } from './toolPageTypes'

/** What each repository tool page is called, in the page bar and on its tab. */
const TOOL_TITLES: Record<ToolPageType, TranslationKey> = {
  bisect: 'bisect.title',
  todos: 'todos.title',
  objects: 'objects.title',
  'code-search': 'search.title',
  snapshots: 'snapshots.title',
  'teammate-radar': 'teamRadar.title'
}

/**
 * The label a page tab shows.
 *
 * Derived at render time rather than stored, so the tab strip follows the
 * language the user is reading *now*. Storing it would freeze whichever
 * language happened to be active when the tab was opened.
 *
 * Only the fixed part is translated — a repository name, an issue title or a
 * release tag is data, and data reads the same in every language.
 */
export function pageTabLabel(page: PageContent, t: (key: TranslationKey) => string): string {
  switch (page.type) {
    case 'logs':
      return t('tab.logs')
    case 'notifications':
      return t('tab.notifications')
    case 'insights':
      return t('tab.insights')
    case 'vault':
      return t('tab.vault')
    case 'settings':
      return t('settings.title')
    case 'repositories':
      return t('tab.repositories')
    case 'changelog':
      return t('tab.changelog')
    case 'licenses':
      return t('tab.licenses')
    case 'devtools':
      // Both halves are data: the tool's own name and the session's.
      return `${page.tool} · ${page.label}`
    case 'wiki':
      return interp(t('tab.wiki'), { repo: basename(page.repoPath) })
    case 'ci-runs':
      return interp(t('tab.ciRuns'), { repo: basename(page.repoPath) })
    case 'range-diff':
      return interp(t('tab.rangeDiff'), { ref: page.branch })
    case 'compare':
      return interp(t('tab.compare'), { a: page.branchA, b: page.branchB })
    case 'local-ci':
      return interp(t('tab.localCi'), { repo: basename(page.repoPath) })
    case 'pr-preview':
      return interp(t('tab.prPreview'), { repo: basename(page.repoPath) })
    case 'bisect':
    case 'todos':
    case 'objects':
    case 'code-search':
    case 'snapshots':
    case 'teammate-radar':
      return interp(t('tab.repoTool'), { tool: t(TOOL_TITLES[page.type]), repo: basename(page.repoPath) })
    case 'time-machine':
      return interp(t('tab.timeMachine'), { repo: basename(page.repoPath) })
    case 'pull-requests':
      return interp(t('tab.pullRequests'), { repo: basename(page.repoPath) })
    case 'ai-reviews':
      return interp(t('tab.aiReviews'), { repo: basename(page.repoPath) })
    case 'branch-cleanup':
      return interp(t('tab.branchCleanup'), { repo: basename(page.repoPath) })
    case 'conflict-radar':
      return interp(t('tab.conflictRadar'), { repo: basename(page.repoPath) })
    case 'issue':
      return `#${page.issue.number} ${page.issue.title}`
    case 'milestone':
      return `🏁 ${page.milestone.title}`
    case 'pr':
      return `#${page.number} ${page.title}`
    case 'release':
      return `${basename(page.repoPath)} - ${page.release.tag || page.release.name || `#${page.release.id}`}`
  }
}

/**
 * The few words a repository's page chip shows beside its icon, so a row of
 * chips reads without hovering each one. The full name stays in the tooltip
 * (`pageTabLabel`); long values are cut by CSS, never here.
 */
export function pageChipLabel(page: PageContent, t: (key: TranslationKey) => string): string {
  switch (page.type) {
    case 'pr':
      return `#${page.number}`
    case 'issue':
      return `#${page.issue.number}`
    case 'ci-runs':
      return t('chip.ciRuns')
    case 'compare':
      return t('chip.compare')
    case 'local-ci':
      return t('chip.localCi')
    case 'bisect':
    case 'todos':
    case 'objects':
    case 'snapshots':
    case 'teammate-radar':
      return t(TOOL_TITLES[page.type])
    case 'code-search':
      return page.query ? interp(t('chip.codeSearchQuery'), { query: page.query }) : t(TOOL_TITLES[page.type])
    case 'pr-preview':
      return page.number != null ? interp(t('chip.prPreviewNumber'), { n: String(page.number) }) : t('chip.prPreview')
    case 'range-diff':
      return t('chip.rangeDiff')
    case 'time-machine':
      return t('timeMachine.title')
    case 'pull-requests':
      return t('chip.pullRequests')
    case 'conflict-radar':
      return t('chip.conflictRadar')
    case 'wiki':
      return t('chip.wiki')
    case 'ai-reviews':
      return t('chip.aiReviews')
    case 'branch-cleanup':
      return t('chip.branchCleanup')
    case 'release':
      return page.release.tag || page.release.name || `#${page.release.id}`
    case 'milestone':
      return page.milestone.title
    case 'devtools':
      return page.tool
    default:
      return pageTabLabel(page, t)
  }
}

/** A tab's display name: what the user renamed it to, or the derived label. */
export function tabLabel(tab: PageTab, t: (key: TranslationKey) => string): string {
  return tab.renamed && tab.name ? tab.name : pageTabLabel(tab.page, t)
}

function basename(path: string): string {
  return path.split('/').pop() || path
}

/**
 * A page's name in the repository's page bar, where there is room for more
 * than a chip: a pull request or issue keeps its title beside its number. The
 * repository is not repeated — the bar belongs to it.
 */
export function pageBarLabel(page: PageContent, t: (key: TranslationKey) => string): string {
  if (page.type === 'pr') return page.title ? `#${page.number} ${page.title}` : `#${page.number}`
  if (page.type === 'compare') return interp(t('chip.compareRefs'), { a: page.branchA, b: page.branchB })
  return pageChipLabel(page, t)
}
