import { House } from 'lucide-react'
import type { PageContent } from '../../../shared/types'
import { useSettingsStore } from '../stores/settings'
import { requestClosePrPage } from '../stores/prView'
import { useT } from '../i18n'
import { pageBarLabel, pageTabLabel } from '../lib/tabLabel'
import { pagesForRepo } from '../lib/tabPages'
import { PageChipStrip, type PageChip } from './PageChipStrip'
import { pageTabIcon } from './TitleBar'

/**
 * The pages open on the active repository — CI runs, pull requests, one PR —
 * as a row of sub-tabs under the title bar. They used to ride inside the
 * repository's tab, where two or three of them cut its name short and squeezed
 * every other tab; here they get the window's width and their full names.
 * Always there while a tab is open, even empty, so opening the first page or
 * switching to a tab with none does not make the window jump.
 */
export function RepoPagesBar(): React.JSX.Element | null {
  const t = useT()
  const tab = useSettingsStore((s) => s.settings.tabs.find((x) => x.id === s.settings.activeTabId))
  const setRepoPage = useSettingsStore((s) => s.setRepoPage)
  const closeRepoPage = useSettingsStore((s) => s.closeRepoPage)
  const repoTab = tab && (tab.kind === 'repo' || tab.kind === 'group') ? tab : null
  const repoPath = repoTab?.kind === 'group' ? repoTab.activeRepoPath : repoTab?.repos[0]?.path
  // No tab at all (the welcome screen): nothing to switch between, so no bar.
  if (!tab) return null
  // Not a repository on screen (a page tab, the group home): the bar keeps its place, empty.
  if (!repoTab || !repoPath) return <div className="repo-pages-bar" aria-hidden="true" />
  const open = pagesForRepo(repoTab.pages, repoPath)
  const tabId = repoTab.id
  const activePage = repoTab.activePage ?? null
  const close = (page: PageContent, index: number): void => {
    if (page.type === 'pr') requestClosePrPage(page, () => closeRepoPage(tabId, index))
    else closeRepoPage(tabId, index)
  }
  const chips: PageChip[] = open.map(({ page, index }) => ({
    key: `${page.type}-${index}`,
    label: pageTabLabel(page, t),
    short: pageBarLabel(page, t),
    icon: pageTabIcon(page.type),
    pr: page.type === 'pr',
    active: activePage === index,
    // A click on the page already shown keeps it: going back is the Repository entry's job.
    onToggle: () => setRepoPage(tabId, index),
    onShow: () => setRepoPage(tabId, index),
    onClose: () => close(page, index)
  }))
  const onRepo = activePage == null || !open.some((p) => p.index === activePage)
  return (
    <nav className="repo-pages-bar" aria-label={t('pagesBar.label')}>
      <button
        type="button"
        className={`repo-pages-home ${onRepo ? 'active' : ''}`}
        aria-current={onRepo ? 'page' : undefined}
        title={t('titlebar.backToRepo')}
        onClick={() => setRepoPage(tabId, null)}
      >
        <House size={13} />
        <span>{t('pagesBar.repository')}</span>
      </button>
      {chips.length > 0 && (
        <>
          <span className="repo-pages-sep" aria-hidden="true" />
          <PageChipStrip chips={chips} />
        </>
      )}
    </nav>
  )
}
