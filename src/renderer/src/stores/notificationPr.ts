import { tabRepos, type GitHubNotification } from '../../../shared/types'
import { gitApi, shellApi } from '../infrastructure/api'
import { interp, t } from '../i18n'
import { isPrNotification, isRemoteOfRepository } from '../lib/notificationPr'
import { useRepoStore } from './repo'
import { useSettingsStore } from './settings'
import { useUIStore } from './ui'

/** Repositories whose remotes are read at once, when the open ones are not the answer. */
const CONCURRENCY = 8

/** Every clone the app knows, the likeliest first: open, in this workspace's tabs, in the others', recent. */
function getKnownRepoPaths(): string[] {
  const { settings } = useSettingsStore.getState()
  const tabs = [...settings.tabs, ...settings.workspaces.flatMap((w) => w.tabs)]
  return [
    ...new Set([
      ...Object.keys(useRepoStore.getState().repos),
      ...tabs.flatMap((tab) => tabRepos(tab).map((r) => r.path)),
      ...settings.recentRepos.map((r) => r.path)
    ])
  ]
}

/**
 * The clone of the repository at `webUrl`, and the remote that points at it —
 * any remote: a fork's clone has the pull request's repository as `upstream`.
 * Null when no clone the app knows has one. Reads git config only, no network.
 */
export async function findCloneOfRepository(webUrl: string): Promise<{ repoPath: string; remoteUrl: string } | null> {
  const loaded = useRepoStore.getState().repos
  const unread: string[] = []
  for (const path of getKnownRepoPaths()) {
    const remotes = loaded[path]?.remotes ?? []
    // Not opened yet, or opened a moment ago: its remotes are still to be read.
    if (!remotes.length) unread.push(path)
    const remote = remotes.find((r) => isRemoteOfRepository(r.url, webUrl))
    if (remote) return { repoPath: path, remoteUrl: remote.url }
  }
  for (let i = 0; i < unread.length; i += CONCURRENCY) {
    const batch = unread.slice(i, i + CONCURRENCY)
    // A folder that is gone answers nothing, and the search goes on.
    const lists = await Promise.all(batch.map((path) => gitApi.remotes(path).catch(() => [])))
    for (const [at, remotes] of lists.entries()) {
      const remote = remotes.find((r) => isRemoteOfRepository(r.url, webUrl))
      if (remote) return { repoPath: batch[at], remoteUrl: remote.url }
    }
  }
  return null
}

/**
 * Open what a notification is about: a pull request in its own page here, when
 * one of the clones is of its repository; anything else on the host. A pull
 * request of a repository not cloned here says why it went to the browser.
 */
export async function openNotification(n: GitHubNotification): Promise<void> {
  if (isPrNotification(n)) {
    const clone = await findCloneOfRepository(n.repoUrl)
    if (clone) {
      window.focus()
      useSettingsStore.getState().openPageTab({ type: 'pr', ...clone, number: n.number, title: n.title })
      return
    }
    useUIStore.getState().toast('info', interp(t('notif.notCloned'), { repo: n.repoFullName }))
  }
  await shellApi.openExternal(n.url)
}
