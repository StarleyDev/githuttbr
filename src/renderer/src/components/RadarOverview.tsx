import { useState } from 'react'
import { Cloud, Filter, Laptop, Trash2, X } from 'lucide-react'
import type { MergePreviewEntry, MergeRiskKind } from '../../../shared/types'
import { useT, interp } from '../i18n'
import { truncateMiddle, type ContestedFile, type RadarView } from '../lib/conflictRadar'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { RadarBranchList } from './RadarBranchList'

/**
 * Every branch in the scope merged into one target, one verdict each: the
 * branch list on the left, and on the right one status line — the verdicts,
 * the monorepo projects conflicts land in — over the files most branches would
 * fight over; a file narrows the list to the branches that conflict on it.
 */
export function RadarOverview({
  target,
  hasResult,
  loading,
  view,
  onView,
  scopes,
  scoped,
  listed,
  counts,
  contested,
  localRefs,
  onPick,
  onCompare,
  onCleanup,
  onResetFilters
}: {
  target: string
  hasResult: boolean
  loading: boolean
  view: RadarView
  onView: (patch: Partial<RadarView>) => void
  scopes: string[]
  scoped: MergePreviewEntry[]
  listed: MergePreviewEntry[]
  counts: Record<MergeRiskKind, number>
  contested: ContestedFile[]
  localRefs: Set<string>
  onPick: (ref: string, file?: string) => void
  onCompare: (ref: string) => void
  onCleanup: () => void
  onResetFilters: () => void
}): React.JSX.Element {
  const t = useT()
  const listWidth = useSidePaneWidth('conflictRadar')
  const [expanded, setExpanded] = useState<string | null>(null)
  const total = Math.max(1, scoped.length)
  const refChip = (ref: string, file: string): React.JSX.Element => (
    <button
      key={ref}
      type="button"
      className="crp-ref-chip mono"
      title={interp(t('radar.inspectOn'), { ref, file })}
      onClick={() => onPick(ref, file)}
    >
      {localRefs.has(ref) ? <Laptop size={10} /> : <Cloud size={10} />}
      {truncateMiddle(ref, 24)}
    </button>
  )

  return (
    <>
      <div className="crp-split">
        <aside className="crp-list" style={{ width: listWidth }}>
          <RadarBranchList
            target={target}
            scoped={scoped}
            listed={listed}
            counts={counts}
            view={view}
            onView={onView}
            loading={loading}
            hasResult={hasResult}
            localRefs={localRefs}
            onPick={(ref) => onPick(ref)}
            onCompare={onCompare}
            onResetFilters={onResetFilters}
          />
        </aside>
        <SidePaneHandle pane="conflictRadar" />

        <main className="crp-inspector crp-pair-col">
          {/* One line, the same height and place as a pair's: picking a branch moves nothing. */}
          <section className="crp-status" aria-label={t('radar.summaryLabel')}>
            <span className={`crp-badge ${counts.conflict ? 'conflict' : counts.error ? 'error' : 'clean'}`}>
              {counts.conflict
                ? interp(t(counts.conflict === 1 ? 'radar.statusConflictsOne' : 'radar.statusConflicts'), { n: counts.conflict })
                : counts.error
                  ? interp(t('radar.statusFailed'), { n: counts.error })
                  : t('radar.statusClear')}
            </span>
            <span className="crp-muted crp-status-summary" title={target}>
              {interp(t('radar.overviewSummary'), { n: scoped.length, merged: counts.merged, target })}
            </span>
            {scopes.length > 0 && (
              <>
                <span className="crp-status-sep" aria-hidden="true" />
                <span className="crp-scopes" role="group" aria-label={t('radar.monorepoScope')}>
                  <button
                    type="button"
                    className={`crp-chip mono ${view.scope === null ? 'active-scope' : ''}`}
                    aria-pressed={view.scope === null}
                    onClick={() => onView({ scope: null })}
                  >
                    {t('radar.allScopes')}
                  </button>
                  {scopes.map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      className={`crp-chip mono ${view.scope === sc ? 'active-scope' : ''}`}
                      aria-pressed={view.scope === sc}
                      onClick={() => onView({ scope: view.scope === sc ? null : sc })}
                    >
                      {sc}
                    </button>
                  ))}
                </span>
              </>
            )}
            <span className="crp-gap" />
            {counts.merged > 0 && (
              <button type="button" className="btn ghost tiny" onClick={onCleanup}>
                <Trash2 size={12} /> {t('radar.cleanupMerged')}
              </button>
            )}
            <span
              className="crp-dist"
              role="img"
              aria-label={interp(t('radar.distributionLabel'), {
                conflict: counts.conflict,
                error: counts.error,
                clean: counts.clean,
                merged: counts.merged
              })}
            >
              <span className="high" style={{ width: `${(counts.conflict / total) * 100}%` }} />
              <span className="medium" style={{ width: `${(counts.error / total) * 100}%` }} />
              <span className="safe" style={{ width: `${(counts.clean / total) * 100}%` }} />
              <span className="muted" style={{ width: `${(counts.merged / total) * 100}%` }} />
            </span>
          </section>
          <div className="crp-inspector-body">
            <div className="crp-card">
              <div className="crp-card-head">
                <span className="crp-card-title">
                  {interp(t('radar.contested'), { n: contested.length })}
                  {view.file && (
                    <span className="crp-file-filter mono" title={view.file}>
                      <Filter size={11} />
                      <span>{view.file}</span>
                      <button
                        type="button"
                        className="icon-btn"
                        title={t('radar.clearFileFilter')}
                        aria-label={t('radar.clearFileFilter')}
                        onClick={() => onView({ file: null })}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )}
                </span>
                <span className="crp-muted">{t('radar.contestedHint')}</span>
              </div>
              {contested.length === 0 ? (
                <div className="crp-empty">{t('radar.noHotspots')}</div>
              ) : (
                contested.map((h) => {
                  const open = expanded === h.path
                  const extra = h.refs.length - 2
                  return (
                    <div key={h.path} className={`crp-hotspot-wrap ${view.file === h.path ? 'active' : ''}`}>
                      <div
                        className="crp-hotspot"
                        role="button"
                        tabIndex={0}
                        aria-pressed={view.file === h.path}
                        onClick={() => onView({ file: view.file === h.path ? null : h.path })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            onView({ file: view.file === h.path ? null : h.path })
                          }
                        }}
                      >
                        <span className="crp-hotspot-count">{h.refs.length}</span>
                        <span className="crp-hotspot-path mono" title={h.path}>
                          {h.path}
                        </span>
                        <span className="crp-hotspot-refs" onClick={(e) => e.stopPropagation()}>
                          {h.refs.slice(0, 2).map((r) => refChip(r, h.path))}
                          {extra > 0 && (
                            <button
                              type="button"
                              className={`crp-chip crp-more ${open ? 'active-scope' : ''}`}
                              aria-expanded={open}
                              onClick={() => setExpanded(open ? null : h.path)}
                            >
                              {interp(t('radar.moreBranches'), { n: extra })}
                            </button>
                          )}
                        </span>
                      </div>
                      {open && (
                        <div className="crp-more-pop">
                          <div className="crp-more-head">
                            <span>{interp(t('radar.allContesting'), { file: h.path })}</span>
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={t('common.close')}
                              onClick={() => setExpanded(null)}
                            >
                              <X size={13} />
                            </button>
                          </div>
                          <div className="crp-more-refs">{h.refs.map((r) => refChip(r, h.path))}</div>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
            <p className="crp-note">{interp(t('radar.pickFooter'), { target })}</p>
          </div>
        </main>
      </div>
    </>
  )
}
