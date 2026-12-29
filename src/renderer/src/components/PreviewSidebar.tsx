import {
  Archive, Bookmark, Boxes, CheckSquare, CircleDot, Cloud, Folder, FolderGit2, GitBranch, GitPullRequest, Milestone,
  Rocket, Sparkles, Tag, type LucideIcon
} from 'lucide-react'
import { useT } from '../i18n'
import { getPreviewBranches } from '../lib/appearancePreview'
import { SIDEBAR_SECTIONS } from '../lib/sidebarSections'
import type { AppSettings } from '../../../shared/types'

/** Each section's icon and colour role, as the sidebar itself gives them. */
const SECTION_ICONS: Record<string, { icon: LucideIcon; tone: string }> = {
  local: { icon: GitBranch, tone: 'ref' },
  remotes: { icon: Cloud, tone: 'incoming' },
  prs: { icon: GitPullRequest, tone: 'ref' },
  'ai-reviews': { icon: Sparkles, tone: 'ref' },
  issues: { icon: CircleDot, tone: 'outgoing' },
  milestones: { icon: Milestone, tone: 'ref' },
  tags: { icon: Tag, tone: 'ref' },
  releases: { icon: Rocket, tone: 'outgoing' },
  stashes: { icon: Archive, tone: 'shelf' },
  todos: { icon: CheckSquare, tone: 'outgoing' },
  bookmarks: { icon: Bookmark, tone: 'shelf' },
  worktrees: { icon: FolderGit2, tone: 'incoming' },
  submodules: { icon: Boxes, tone: 'ref' }
}

/** The live preview's sidebar: the sections left visible, branches folded or not, done to-dos shown or not. */
export function PreviewSidebar({ settings }: { settings: AppSettings }): React.JSX.Element {
  const t = useT()
  const hidden = settings.sidebarHidden ?? []
  return (
    <div className="ap-sidebar">
      {SIDEBAR_SECTIONS.filter((section) => !hidden.includes(section.id)).map(({ id, labelKey }) => {
        const { icon: Icon, tone } = SECTION_ICONS[id]
        return (
          <div key={id} className="ap-section">
            <strong data-tone={tone}>
              <Icon size={10} /> {t(labelKey)}
            </strong>
            {id === 'local' && settings.uiDensity === 'comfortable' && <small>{t('sidebar.hintLocal')}</small>}
            {id === 'local' &&
              getPreviewBranches(settings.groupBranches).map((branch, i) => (
                <span key={branch.name} className={`${branch.kind} ${i === 0 ? 'current' : ''}`}>
                  {branch.kind === 'folder' && <Folder size={9} />} {branch.name}
                </span>
              ))}
            {id === 'todos' && (
              <>
                <span>{t('settings.previewTodoOpen')}</span>
                {!settings.todosHideDone && <span className="done">{t('settings.previewTodoDone')}</span>}
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
