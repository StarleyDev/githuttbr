import type { ReactNode } from 'react'
import { FolderGit2 } from 'lucide-react'

/**
 * The frame every repository tool page shares (bisect, todos, the object
 * explorer, code search, snapshots, the teammate radar): the bar with the
 * repository / the tool's name, a little state beside it and the page's own
 * actions on the right, then the page filling the rest.
 */
export function ToolPageShell({
  repoPath,
  icon,
  title,
  meta,
  actions,
  className,
  children
}: {
  repoPath: string
  icon: ReactNode
  title: string
  meta?: ReactNode
  actions?: ReactNode
  className?: string
  children: ReactNode
}): React.JSX.Element {
  return (
    <div className={`ci-runs-page tool-page${className ? ` ${className}` : ''}`}>
      <header className="cis-bar">
        <div className="cis-title">
          <span className="cis-repo" title={repoPath}>
            <FolderGit2 size={14} aria-hidden="true" />
            <span>{repoPath.replace(/[\\/]+$/, '').split(/[\\/]/).pop()}</span>
          </span>
          <span className="cis-slash" aria-hidden="true">
            /
          </span>
          <h1 className="tool-page-title">
            {icon}
            {title}
          </h1>
        </div>
        {meta}
        <span className="ci-runs-spacer" />
        {actions}
      </header>
      <div className="tool-page-body">{children}</div>
    </div>
  )
}
