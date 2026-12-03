import { motion } from 'framer-motion'
import { useT } from '../i18n'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { LauncherPanel, type LauncherItem } from './Welcome'
import { confirmRemoveRecentRepo } from '../lib/repositoryMenuItems'
import { chooseRepositories } from '../openRepositories'
import githuttbrLaunch from '../assets/githuttbr-launch.png'

/**
 * Open repository as a screen (the "+" at the end of the tab strip, ⌘T): the
 * same card as a group's page — open, clone, create, a new group, recents —
 * so adding a repository looks and works the same inside a group and out.
 * Whatever it opens leaves it, as choosing any tab does.
 */
export function LauncherPage(): React.JSX.Element {
  const t = useT()
  const { settings, openRepoTab, createGroupTab } = useSettingsStore()
  const openModal = useUIStore((s) => s.openModal)
  const leave = (): void => useUIStore.getState().setLauncherOpen(false)
  const openTab = (repo: { path: string; name: string }): void => {
    leave()
    openRepoTab(repo)
  }

  const openRepo = async (): Promise<void> => {
    const repos = await chooseRepositories()
    for (const repo of repos) openTab(repo)
  }

  const items: LauncherItem[] = settings.recentRepos.map((r) => ({
    name: r.name,
    path: r.path,
    onSelect: () => openTab(r),
    onRemove: () => confirmRemoveRecentRepo(r.path)
  }))

  return (
    <div className="welcome">
      <motion.div
        className="welcome-card welcome-card-group"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      >
        <div className="welcome-logo">
          <img className="welcome-art" src={githuttbrLaunch} alt="" draggable={false} />
        </div>
        <h1>{t('welcome.openRepo')}</h1>
        <LauncherPanel
          onOpen={() => void openRepo()}
          onClone={() => openModal({ kind: 'clone', back: {}, onClone: openTab })}
          onCreate={() => openModal({ kind: 'create-repo', back: {}, onCreate: openTab })}
          onCreateGroup={() =>
            openModal({
              kind: 'new-group',
              back: {},
              onCreate: (name, color) => {
                leave()
                createGroupTab(name, color)
              }
            })
          }
          onScanned={() => openModal({ kind: 'scanned-repos', from: 'launcher' })}
          items={items}
          listTitle={settings.recentRepos.length ? t('launcher.listRecent') : undefined}
        />
      </motion.div>
    </div>
  )
}
