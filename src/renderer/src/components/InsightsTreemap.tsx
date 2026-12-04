import { useMemo, useState } from 'react'
import { ChevronRight, Folder, LayoutGrid } from 'lucide-react'
import type { FileHotspot } from '../../../shared/types'
import { interp, useT } from '../i18n'
import { getTreemapLevel, layoutTreemap } from '../lib/treemap'

/**
 * Where change concentrates, as boxes: each folder of the level sized by the
 * commits that touched it, hotter the more. A folder opens into its own
 * level; a file opens its history. The crumbs above walk back up.
 */
export function InsightsTreemap({
  files,
  onOpenFile
}: {
  files: FileHotspot[]
  onOpenFile: (path: string) => void
}): React.JSX.Element {
  const t = useT()
  const [prefix, setPrefix] = useState('')
  const level = useMemo(() => getTreemapLevel(files, prefix), [files, prefix])
  const boxes = useMemo(() => layoutTreemap(level), [level])
  const max = Math.max(1, ...level.map((i) => i.value))
  const crumbs = prefix ? prefix.split('/') : []

  return (
    <section className="insights-section">
      <h2 className="settings-section-title">
        <LayoutGrid size={13} style={{ marginRight: 6, verticalAlign: '-2px' }} />
        {t('insights.treemap')}
      </h2>
      <nav className="tmap-crumbs" aria-label={t('insights.treemapPath')}>
        <button type="button" className="link-btn" onClick={() => setPrefix('')} disabled={!prefix}>
          {t('insights.treemapRoot')}
        </button>
        {crumbs.map((c, i) => (
          <span key={i} className="tmap-crumb">
            <ChevronRight size={12} aria-hidden="true" />
            <button
              type="button"
              className="link-btn mono"
              disabled={i === crumbs.length - 1}
              onClick={() => setPrefix(crumbs.slice(0, i + 1).join('/'))}
            >
              {c}
            </button>
          </span>
        ))}
      </nav>
      {boxes.length === 0 ? (
        <p className="settings-hint">{t('insights.treemapEmpty')}</p>
      ) : (
        <div className="tmap" role="list">
          {boxes.map((b) => {
            // Hotter the more commits, against the busiest box on this level.
            const heat = Math.round(15 + (b.value / max) * 60)
            return (
              <button
                key={b.path}
                type="button"
                role="listitem"
                className={`tmap-box${b.isFolder ? ' folder' : ''}`}
                style={{
                  left: `${b.x}%`,
                  top: `${b.y}%`,
                  width: `${b.w}%`,
                  height: `${b.h}%`,
                  background: `color-mix(in srgb, var(--red) ${heat}%, var(--bg-2))`
                }}
                title={interp(t(b.isFolder ? 'insights.treemapFolderTitle' : 'insights.treemapFileTitle'), {
                  path: b.path,
                  n: b.value,
                  files: b.files
                })}
                onClick={() => (b.isFolder ? setPrefix(b.path) : onOpenFile(b.path))}
              >
                <span className="tmap-name">
                  {b.isFolder && <Folder size={11} aria-hidden="true" />}
                  {b.name}
                </span>
                <span className="tmap-value">{b.value}×</span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
