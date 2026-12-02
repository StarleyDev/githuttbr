import type { ToolPage } from '../lib/toolPageTypes'
import { BisectPage } from './BisectPage'
import { TodosPage } from './TodosPage'
import { ObjectExplorerPage } from './ObjectExplorer'
import { CodeSearchPage } from './CodeSearchPage'
import { SnapshotsPage } from './SnapshotsPage'
import { TeammateRadarPage } from './TeammateRadarPage'

/**
 * One of the repository's tool pages. Keyed by the repository alone: what the
 * page shows (a query, a revision, a todo) changes inside it without
 * remounting, so the page keeps its own state while it moves.
 */
export function ToolPageView({ page }: { page: ToolPage }): React.JSX.Element {
  switch (page.type) {
    case 'bisect':
      return <BisectPage key={page.repoPath} page={page} />
    case 'todos':
      return <TodosPage key={page.repoPath} page={page} />
    case 'objects':
      return <ObjectExplorerPage key={page.repoPath} page={page} />
    case 'code-search':
      return <CodeSearchPage key={page.repoPath} page={page} />
    case 'snapshots':
      return <SnapshotsPage key={page.repoPath} page={page} />
    case 'teammate-radar':
      return <TeammateRadarPage key={page.repoPath} page={page} />
  }
}
