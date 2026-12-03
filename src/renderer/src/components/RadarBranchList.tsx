import { AlertTriangle, Check, ChevronDown, ChevronRight, CircleSlash, Cloud, GitMerge, Laptop, Loader2, SlidersHorizontal } from 'lucide-react'
import type { MergePreviewEntry, MergeRiskKind } from '../../../shared/types'
import { useT, interp } from '../i18n'
import { useUIStore } from '../stores/ui'
import type { TranslationKey } from '../i18n'
import { timeAgo } from '../lib/timeAgo'
import {
  RADAR_SORTS,
  getEntryFiles,
  truncateMiddle,
  type RadarSort,
  type RadarView,
  type VerdictFilter
} from '../lib/conflictRadar'

const FILTERS: { id: VerdictFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'radar.filter.allBranches' },
  { id: 'conflict', labelKey: 'radar.filter.conflict' },
  { id: 'clean', labelKey: 'radar.filter.clean' },
  { id: 'merged', labelKey: 'radar.filter.merged' },
  { id: 'error', labelKey: 'radar.filter.error' }
]

const SORT_KEY: Record<RadarSort, TranslationKey> = {
  conflicts: 'radar.sort.conflicts',
  recent: 'radar.sort.recent',
  name: 'radar.sort.name'
}

const VERDICT_KEY: Record<MergeRiskKind, TranslationKey> = {
  conflict: 'radar.status.conflict',
  clean: 'radar.status.clean',
  merged: 'radar.status.merged',
  error: 'radar.status.error'
}

function VerdictIcon({ status }: { status: MergeRiskKind }): React.JSX.Element {
  if (status === 'conflict') return <AlertTriangle size={11} />
  if (status === 'error') return <CircleSlash size={11} />
  if (status === 'merged') return <GitMerge size={11} />
  return <Check size={11} />
}

/**
 * The scanned branches, one compact row each: where it lives (local or a
 * remote), its name, the verdict, who last committed and when. The files are
 * on the right (contested files, or the pair), not repeated in every row.
 * Beside a pair it stays, so another branch is one click away — no rescan.
 */
export function RadarBranchList({
  target,
  scoped,
  listed,
  counts,
  view,
  onView,
  loading,
  hasResult,
  selected,
  localRefs,
  onPick,
  onCompare,
  onResetFilters
}: {
  target: string
  scoped: MergePreviewEntry[]
  listed: MergePreviewEntry[]
  counts: Record<MergeRiskKind, number>
  view: RadarView
  onView: (patch: Partial<RadarView>) => void
  loading: boolean
  hasResult: boolean
  /** The branch shown on the right, when one is. */
  selected?: string
  /** Local branch names: everything else in the list is a remote-tracking ref. */
  localRefs: Set<string>
  onPick: (ref: string) => void
  onCompare: (ref: string) => void
  onResetFilters: () => void
}): React.JSX.Element {
  const t = useT()
  const now = Date.now()

  return (
    <>
      <div className="crp-pills" role="group" aria-label={t('radar.filterLabel')}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className={`crp-pill ${view.verdict === f.id ? 'active' : ''}`}
            aria-pressed={view.verdict === f.id}
            onClick={() => onView({ verdict: f.id })}
          >
            {t(f.labelKey)}
            <span className="crp-pill-count">{f.id === 'all' ? scoped.length : counts[f.id]}</span>
          </button>
        ))}
      </div>
      <div className="crp-list-head">
        <span className="crp-list-vs" title={target}>
          {interp(t('radar.listVs'), { target, n: listed.length })}
        </span>
        {/* The app's own menu, not the OS list a native select opens. */}
        <button
          type="button"
          className="btn ghost tiny crp-sort"
          aria-haspopup="menu"
          title={t('radar.sort.label')}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            useUIStore.getState().openContextMenu(
              r.left,
              r.bottom + 4,
              RADAR_SORTS.map((s) => ({
                label: t(SORT_KEY[s]),
                checked: view.sort === s,
                onClick: () => onView({ sort: s })
              }))
            )
          }}
        >
          <SlidersHorizontal size={11} aria-hidden="true" />
          {t(SORT_KEY[view.sort])}
          <ChevronDown size={11} aria-hidden="true" />
        </button>
      </div>
      <div className="crp-rows">
        {loading && !hasResult ? (
          <div className="crp-empty">
            <Loader2 size={18} className="spin" />
          </div>
        ) : listed.length === 0 ? (
          <div className="crp-empty">
            {t(scoped.length || hasResult ? 'radar.noMatch' : 'radar.empty')}
            {scoped.length > 0 && (
              <button className="link-btn" type="button" onClick={onResetFilters}>
                {t('radar.resetFilters')}
              </button>
            )}
          </div>
        ) : (
          listed.map((e) => {
            const files = getEntryFiles(e, view)
            const ago = timeAgo(e.lastCommitAt ?? null, now)
            const local = localRefs.has(e.ref)
            const pick = (): void => onPick(e.ref)
            return (
              <div
                key={e.ref}
                className={`crp-row crp-branch-row compact ${e.status} ${selected === e.ref ? 'selected' : ''}`}
                role="button"
                tabIndex={0}
                aria-current={selected === e.ref ? 'true' : undefined}
                title={e.ref}
                onClick={pick}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault()
                    pick()
                  }
                }}
              >
                <div className="crp-row-top">
                  {local ? (
                    <Laptop size={13} className="crp-row-kind local" aria-label={t('radar.localRef')} />
                  ) : (
                    <Cloud size={13} className="crp-row-kind remote" aria-label={t('radar.remoteRef')} />
                  )}
                  <span className={`crp-row-path mono ${e.status}`}>{truncateMiddle(e.ref, 40)}</span>
                  <span className={`crp-badge ${e.status}`}>
                    <VerdictIcon status={e.status} />
                    {e.status === 'conflict'
                      ? interp(t(files.length === 1 ? 'radar.conflictsOne' : 'radar.conflicts'), { n: files.length })
                      : t(VERDICT_KEY[e.status])}
                  </span>
                </div>
                <div className="crp-row-meta">
                  <span className="crp-row-who">
                    {e.lastAuthor && <span className="crp-row-author">{e.lastAuthor}</span>}
                    {e.lastAuthor && ago && <span aria-hidden="true">·</span>}
                    {ago && <span className="mono">{interp(t(ago.key), { n: ago.n })}</span>}
                  </span>
                  <button
                    className="btn ghost tiny"
                    onClick={(ev) => {
                      ev.stopPropagation()
                      onCompare(e.ref)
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
                {e.message && <div className="crp-row-message">{e.message}</div>}
              </div>
            )
          })
        )}
      </div>
    </>
  )
}
