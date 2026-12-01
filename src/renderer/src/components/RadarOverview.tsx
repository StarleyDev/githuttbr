import { useMemo, useState } from 'react'
import { AlertTriangle, Check, ChevronRight, CircleSlash, GitBranch, Loader2 } from 'lucide-react'
import type { MergePreviewResult, MergeRiskKind } from '../../../shared/types'
import { useSettingsStore } from '../stores/settings'
import { useT, interp } from '../i18n'
import type { TranslationKey } from '../i18n'
import { openBranchCompare } from '../lib/branchCompare'
import { conflictHotspots, filterEntries, sortEntries, type VerdictFilter } from '../lib/conflictRadar'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

const FILTERS: { id: VerdictFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'radar.filter.allBranches' },
  { id: 'conflict', labelKey: 'radar.filter.conflict' },
  { id: 'clean', labelKey: 'radar.filter.clean' },
  { id: 'merged', labelKey: 'radar.filter.merged' },
  { id: 'error', labelKey: 'radar.filter.error' }
]

const VERDICT_KEY: Record<MergeRiskKind, TranslationKey> = {
  conflict: 'radar.status.conflict',
  clean: 'radar.status.clean',
  merged: 'radar.status.merged',
  error: 'radar.status.error'
}

function VerdictIcon({ status }: { status: MergeRiskKind }): React.JSX.Element {
  if (status === 'conflict') return <AlertTriangle size={13} />
  if (status === 'error') return <CircleSlash size={13} />
  return <Check size={13} />
}

/** Every branch in the scope merged into one target, one verdict each. */
export function RadarOverview({
  repoPath,
  target,
  result,
  loading,
  query,
  onPick
}: {
  repoPath: string
  target: string
  result: MergePreviewResult | null
  loading: boolean
  query: string
  onPick: (ref: string) => void
}): React.JSX.Element {
  const t = useT()
  const conflictRadarWidth = useSidePaneWidth('conflictRadar')
  const [filter, setFilter] = useState<VerdictFilter>('all')

  const entries = useMemo(() => sortEntries(result?.entries ?? []), [result])
  const shown = useMemo(() => filterEntries(entries, filter, query), [entries, filter, query])
  const hotspots = useMemo(() => conflictHotspots(entries), [entries])
  const counts = useMemo(() => {
    const c: Record<MergeRiskKind, number> = { conflict: 0, clean: 0, merged: 0, error: 0 }
    for (const e of entries) c[e.status]++
    return c
  }, [entries])
  const total = Math.max(1, entries.length)

  const compare = (ref: string): void => {
    useSettingsStore.getState().showRepoView(repoPath)
    openBranchCompare({ repoPath, branchA: ref, branchB: target })
  }

  return (
    <>
      <section className="crp-strip crp-strip-overview" aria-label={t('radar.summaryLabel')}>
        <div className={`crp-tile crp-tile-risk ${counts.conflict ? 'high' : counts.error ? 'medium' : 'safe'}`}>
          <span className="crp-tile-label">{t('radar.tile.conflict')}</span>
          <span className="crp-tile-value">{counts.conflict}</span>
          <span className="crp-tile-hint">{interp(t(entries.length === 1 ? 'radar.tile.ofBranchesOne' : 'radar.tile.ofBranches'), { n: entries.length })}</span>
        </div>
        <div className="crp-tile">
          <span className="crp-tile-label">{t('radar.tile.clean')}</span>
          <span className="crp-tile-value safe">{counts.clean}</span>
        </div>
        <div className="crp-tile">
          <span className="crp-tile-label">{t('radar.tile.merged')}</span>
          <span className="crp-tile-value muted">{counts.merged}</span>
        </div>
        <div className="crp-tile">
          <span className="crp-tile-label">{t('radar.tile.error')}</span>
          <span className="crp-tile-value medium">{counts.error}</span>
        </div>
        <div className="crp-tile crp-tile-dist">
          <span className="crp-tile-label">
            {t('radar.tile.distribution')}
            <span className="crp-muted">
              {interp(t(entries.length === 1 ? 'radar.branchesCountOne' : 'radar.branchesCount'), { n: entries.length })}
            </span>
          </span>
          <div className="crp-dist" role="img" aria-label={t('radar.tile.distribution')}>
            <span className="high" style={{ width: `${(counts.conflict / total) * 100}%` }} />
            <span className="medium" style={{ width: `${(counts.error / total) * 100}%` }} />
            <span className="safe" style={{ width: `${(counts.clean / total) * 100}%` }} />
            <span className="muted" style={{ width: `${(counts.merged / total) * 100}%` }} />
          </div>
          <span className="crp-dist-legend">
            <span className="high">{interp(t('radar.tile.nConflict'), { n: counts.conflict })}</span>
            <span className="medium">{interp(t('radar.tile.nError'), { n: counts.error })}</span>
            <span className="safe">{interp(t('radar.tile.nClean'), { n: counts.clean })}</span>
            <span className="muted">{interp(t('radar.tile.nMerged'), { n: counts.merged })}</span>
          </span>
        </div>
      </section>

      <div className="crp-split">
        <aside className="crp-list" style={{ width: conflictRadarWidth }}>
          <div className="crp-pills" role="group" aria-label={t('radar.filterLabel')}>
            {FILTERS.map((f) => (
              <button
                key={f.id}
                className={`crp-pill ${filter === f.id ? 'active' : ''}`}
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {t(f.labelKey)}
                <span className="crp-pill-count">{f.id === 'all' ? entries.length : counts[f.id]}</span>
              </button>
            ))}
          </div>
          <div className="crp-list-head">
            <span>{interp(t(shown.length === 1 ? 'radar.branchesCountOne' : 'radar.branchesCount'), { n: shown.length })}</span>
            <span>{interp(t('radar.intoTarget'), { target })}</span>
          </div>
          <div className="crp-rows">
            {loading && !result ? (
              <div className="crp-empty">
                <Loader2 size={18} className="spin" />
              </div>
            ) : shown.length === 0 ? (
              <div className="crp-empty">{t(entries.length ? 'radar.noMatch' : 'radar.empty')}</div>
            ) : (
              shown.map((e) => (
                <div
                  key={e.ref}
                  className={`crp-row crp-branch-row ${e.status}`}
                  role="button"
                  tabIndex={0}
                  title={t('radar.drillIn')}
                  onClick={() => onPick(e.ref)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault()
                      onPick(e.ref)
                    }
                  }}
                >
                  <div className="crp-row-top">
                    <GitBranch size={14} className={`crp-row-icon ${e.status}`} />
                    <span className="crp-row-path" title={e.ref}>
                      {e.ref}
                    </span>
                    <span className={`crp-badge ${e.status}`}>
                      <VerdictIcon status={e.status} />
                      {e.status === 'conflict'
                        ? interp(t(e.files.length === 1 ? 'radar.conflictFilesOne' : 'radar.conflictFiles'), { n: e.files.length })
                        : t(VERDICT_KEY[e.status])}
                    </span>
                  </div>
                  {e.files.length > 0 && (
                    <div className="crp-chips">
                      {e.files.slice(0, 4).map((f) => (
                        <span key={f} className="crp-chip mono" title={f}>
                          {f}
                        </span>
                      ))}
                      {e.files.length > 4 && <span className="crp-chip">+{e.files.length - 4}</span>}
                    </div>
                  )}
                  {e.message && <div className="crp-row-message">{e.message}</div>}
                  <div className="crp-row-foot">
                    <button
                      className="btn ghost small"
                      onClick={(ev) => {
                        ev.stopPropagation()
                        compare(e.ref)
                      }}
                    >
                      {t('radar.compare')}
                    </button>
                    {e.status !== 'error' && e.status !== 'merged' && (
                      <span className="crp-row-go">
                        {t('radar.inspectPair')} <ChevronRight size={12} />
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
        <SidePaneHandle pane="conflictRadar" />

        <main className="crp-inspector">
          <div className="crp-inspector-body">
            <div className="crp-card">
              <div className="crp-card-head">
                <span>{t('radar.hotspots')}</span>
                <span className="crp-muted">{t('radar.hotspotsHint')}</span>
              </div>
              {hotspots.length === 0 ? (
                <div className="crp-empty">{t('radar.noHotspots')}</div>
              ) : (
                hotspots.slice(0, 30).map((h) => (
                  <div key={h.path} className="crp-hotspot">
                    <span className="crp-hotspot-count">{h.refs.length}</span>
                    <span className="crp-hotspot-path mono" title={h.path}>
                      {h.path}
                    </span>
                    <span className="crp-hotspot-refs" title={h.refs.join(', ')}>
                      {h.refs.join(', ')}
                    </span>
                  </div>
                ))
              )}
            </div>
            <p className="crp-note">{t('radar.overviewNote')}</p>
          </div>
        </main>
      </div>
    </>
  )
}
