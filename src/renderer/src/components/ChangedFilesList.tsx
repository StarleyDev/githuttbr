import { useMemo } from 'react'
import type { FileEntry } from '../../../shared/types'
import type { ChangedFile } from '../lib/diffFiles'
import { FileListView } from './FileListView'
import { useT, interp } from '../i18n'

/**
 * The files a comparison changed, as full paths or as a folder tree — the
 * app-wide `fileListView` setting the PR page and the commit panel follow, so
 * switching it in one place switches it everywhere. Each row carries its +/−.
 */
export function ChangedFilesList({
  files,
  current,
  onSelect
}: {
  files: ChangedFile[]
  current: string | null
  onSelect: (path: string) => void
}): React.JSX.Element {
  const t = useT()
  const entries = useMemo<FileEntry[]>(() => files.map((f) => ({ path: f.path, status: f.status })), [files])
  const byPath = useMemo(() => new Map(files.map((f) => [f.path, f])), [files])
  return (
    <FileListView
      files={entries}
      current={current}
      onFileClick={(f) => onSelect(f.path)}
      rowTitle={(f) => {
        const oldPath = byPath.get(f.path)?.oldPath
        return oldPath ? `${f.path}\n${interp(t('compare.renamedFrom'), { path: oldPath })}` : f.path
      }}
      action={(f) => {
        const c = byPath.get(f.path)
        if (!c || c.binary) return null
        return (
          <span className="changed-file-stat">
            <span className="add">+{c.additions}</span> <span className="del">−{c.deletions}</span>
          </span>
        )
      }}
    />
  )
}
