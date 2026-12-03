import { useState } from 'react'
import { FolderSearch } from 'lucide-react'
import { gitApi, reposApi, shellApi } from '../infrastructure/api'
import { useRepoStore } from '../stores/repo'
import { useReposStore } from '../stores/repos'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { getMissingCloneTarget } from '../lib/missingRepository'
import { useT, interp } from '../i18n'

/**
 * A restored tab whose folder is gone — moved, deleted, or on a drive that is
 * not mounted. The tab is kept rather than dropped: the folder often comes
 * back (a USB disk, a network share), and closing it is one click anyway.
 */
export function MissingRepository({ path }: { path: string }): React.JSX.Element {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const locate = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      const name = path.split(/[\\/]/).pop() || path
      const chosen = await shellApi.selectDirectory(interp(t('repos.locateTitle'), { name }))
      if (!chosen) return
      // Refuse a folder that is not a repository before re-pointing anything.
      await gitApi.open(chosen)
      // The tab may predate the registry, so the new path is indexed either way.
      await useReposStore.getState().locate(path, chosen)
      if (!useReposStore.getState().entries.some((r) => r.path === chosen)) await reposApi.remember(chosen)
      useSettingsStore.getState().repathRepo(path, chosen)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  // A new machine restored from a backup has the tabs but not the folders:
  // clone it back into the same place, so the tab finds it without re-pointing.
  const clone = (): void => {
    const target = getMissingCloneTarget(path)
    useUIStore.getState().openModal({
      kind: 'clone',
      initialDir: target.dir,
      initialName: target.name,
      onClone: (repo) => void reconnect(repo.path)
    })
  }

  // After a clone: the same path just needs reading again; another one (the
  // destination was changed in the dialog) re-points the tab like Locate does.
  const reconnect = async (cloned: string): Promise<void> => {
    setError(null)
    try {
      if (cloned !== path) {
        await useReposStore.getState().locate(path, cloned)
        useSettingsStore.getState().repathRepo(path, cloned)
      }
      if (!useReposStore.getState().entries.some((r) => r.path === cloned)) await reposApi.remember(cloned)
      await useRepoStore.getState().refresh(cloned)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const retry = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await useRepoStore.getState().refresh(path)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="welcome missing-repository">
      <div className="welcome-card">
        <FolderSearch size={28} aria-hidden="true" />
        <h1>{t('repos.missingTitle')}</h1>
        <p>{t('repos.missingBody')}</p>
        <code className="missing-repository-path">{path}</code>
        {error && <p role="alert">{error}</p>}
        <div className="missing-repository-actions">
          <button className="btn primary" disabled={busy} onClick={clone}>
            {t('repos.cloneMissing')}
          </button>
          <button className="btn" disabled={busy} onClick={() => void locate()}>
            {t('repos.locate')}
          </button>
          <button className="btn" disabled={busy} onClick={() => void retry()}>
            {t('modal.retry')}
          </button>
        </div>
      </div>
    </div>
  )
}
