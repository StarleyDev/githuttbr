import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCheck, FileCode, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { RadarFile, RadarPairResult } from '../../../shared/types'
import { useT, interp } from '../i18n'
import type { TranslationKey } from '../i18n'
import {
  buildRows,
  filterRows,
  levelKey,
  sideRange,
  sortRows,
  summarizeRows,
  type RadarFilter,
  type RiskLevel
} from '../lib/conflictRadar'
import { getReviewedKey, isFileReviewed, parseReviewedMarks, setFileReviewed, type ReviewedMarks } from '../lib/radarReviewed'
import { timeAgo } from '../lib/timeAgo'
import { RadarInspector } from './RadarInspector'
import { Avatar } from './Avatar'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

const FILTERS: { id: RadarFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'radar.filter.allFiles' },
  { id: 'high', labelKey: 'radar.filter.high' },
  { id: 'medium', labelKey: 'radar.filter.medium' },
  { id: 'safe', labelKey: 'radar.filter.safe' },
  { id: 'active', labelKey: 'radar.filter.active' }
]

function readMarks(key: string): ReviewedMarks {
  try {
    return parseReviewedMarks(localStorage.getItem(key))
  } catch {
    return {}
  }
}

/** The reviewed ticks of one pair, kept in localStorage like the PR page's "viewed". */
function useReviewed(repoPath: string, source: string, target: string): {
  marks: ReviewedMarks
  setReviewed: (file: RadarFile, on: boolean) => void
} {
  const key = getReviewedKey(repoPath, source, target)
  const [marks, setMarks] = useState<ReviewedMarks>(() => readMarks(key))
  useEffect(() => setMarks(readMarks(key)), [key])
  const setReviewed = useCallback(
    (file: RadarFile, on: boolean) =>
      setMarks((cur) => {
        const next = setFileReviewed(cur, file, on)
        try {
          if (Object.keys(next).length) localStorage.setItem(key, JSON.stringify(next))
          else localStorage.removeItem(key)
        } catch {
          // Storage full or blocked: the tick still holds for this session.
        }
        return next
      }),
    [key]
  )
  return { marks, setReviewed }
}

export function RiskIcon({ level, size = 15 }: { level: RiskLevel; size?: number }): React.JSX.Element {
  return level === 'safe' ? <ShieldCheck size={size} /> : <ShieldAlert size={size} />
}

/** One source branch against one target, file by file. */
export function RadarPairView({
  repoPath,
  source,
  target,
  result,
  loading,
  query
}: {
  repoPath: string
  source: string
  target: string
  result: RadarPairResult | null
  loading: boolean
  query: string
}): React.JSX.Element {
  const t = useT()
  const conflictRadarWidth = useSidePaneWidth('conflictRadar')
  const [filter, setFilter] = useState<RadarFilter>('all')
  const [selected, setSelected] = useState<string | null>(null)
  const { marks, setReviewed } = useReviewed(repoPath, source, target)
  const now = Date.now()

  const rows = useMemo(
    () => (result ? sortRows(buildRows(result, (f) => isFileReviewed(marks, f))) : []),
    [result, marks]
  )
  const shown = useMemo(() => filterRows(rows, filter, query), [rows, filter, query])
  const summary = useMemo(() => summarizeRows(rows), [rows])
  const row = shown.find((r) => r.a.file.path === selected) ?? shown[0] ?? null

  const counts: Record<RadarFilter, number> = {
    all: summary.total,
    high: summary.high,
    medium: summary.medium,
    safe: summary.safe,
    active: summary.activeFiles
  }
  const total = Math.max(1, summary.total)

  if (!result) {
    return (
      <div className="crp-empty crp-fill">
        <Loader2 size={20} className="spin" />
      </div>
    )
  }
  if (result.status !== 'ok') {
    return (
      <div className="crp-empty crp-fill">
        <AlertCircle size={18} />
        <span>{result.status === 'unrelated' ? interp(t('radar.unrelated'), { source, target }) : result.message}</span>
      </div>
    )
  }

  return (
    <>
      <section className="crp-strip" aria-label={t('radar.summaryLabel')}>
        <div className={`crp-tile crp-tile-risk ${summary.worst}`}>
          <span className="crp-tile-label">{t('radar.tile.risk')}</span>
          <span className="crp-tile-value">
            <RiskIcon level={summary.worst} size={16} /> {t(levelKey(summary.worst))}
          </span>
          <span className="crp-tile-hint">{t('radar.tile.riskHint')}</span>
        </div>
        <div className="crp-tile">
          <span className="crp-tile-label">{t('radar.tile.active')}</span>
          <span className={`crp-tile-value ${summary.activeFiles ? 'high' : 'muted'}`}>
            {summary.activeFiles}
          </span>
          <span className="crp-tile-hint">{interp(t(summary.markers === 1 ? 'radar.tile.markersOne' : 'radar.tile.markers'), { n: summary.markers })}</span>
        </div>
        <div className="crp-tile">
          <span className="crp-tile-label">{t('radar.tile.high')}</span>
          <span className="crp-tile-value high">{summary.high}</span>
          <span className="crp-tile-hint">{t('radar.tile.highHint')}</span>
        </div>
        <div className="crp-tile">
          <span className="crp-tile-label">{t('radar.tile.medium')}</span>
          <span className="crp-tile-value medium">{summary.medium}</span>
          <span className="crp-tile-hint">{t('radar.tile.mediumHint')}</span>
        </div>
        <div className="crp-tile">
          <span className="crp-tile-label">{t('radar.tile.safe')}</span>
          <span className="crp-tile-value safe">{summary.safe}</span>
          <span className="crp-tile-hint">{t('radar.tile.safeHint')}</span>
        </div>
        <div className="crp-tile crp-tile-dist">
          <span className="crp-tile-label">
            {t('radar.tile.distribution')}
            <span className="crp-muted">{interp(t(summary.total === 1 ? 'radar.tile.totalOne' : 'radar.tile.total'), { n: summary.total })}</span>
          </span>
          <div className="crp-dist" role="img" aria-label={t('radar.tile.distribution')}>
            <span className="high" style={{ width: `${(summary.high / total) * 100}%` }} />
            <span className="medium" style={{ width: `${(summary.medium / total) * 100}%` }} />
            <span className="safe" style={{ width: `${(summary.safe / total) * 100}%` }} />
          </div>
          <span className="crp-dist-legend">
            <span className="high">{interp(t('radar.tile.nHigh'), { n: summary.high })}</span>
            <span className="medium">{interp(t('radar.tile.nMedium'), { n: summary.medium })}</span>
            <span className="safe">{interp(t('radar.tile.nSafe'), { n: summary.safe })}</span>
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
                <span className="crp-pill-count">{counts[f.id]}</span>
              </button>
            ))}
          </div>
          <div className="crp-list-head">
            <span>{interp(t(shown.length === 1 ? 'radar.filesCountOne' : 'radar.filesCount'), { n: shown.length })}</span>
            <span>{t('radar.worstFirst')}</span>
          </div>
          <div className="crp-rows" role="listbox" aria-label={t('radar.filesLabel')}>
            {loading && !rows.length ? (
              <div className="crp-empty">
                <Loader2 size={18} className="spin" />
              </div>
            ) : shown.length === 0 ? (
              <div className="crp-empty">{t(rows.length ? 'radar.noMatch' : 'radar.noFiles')}</div>
            ) : (
              shown.map((r) => {
                const file = r.a.file
                const sRange = sideRange(file.source?.hunks ?? [])
                const tRange = sideRange(file.target?.hunks ?? [])
                const last = r.commits[0]
                const ago = last ? timeAgo(last.at * 1000, now) : null
                const isSel = row?.a.file.path === file.path
                return (
                  <div
                    key={file.path}
                    role="option"
                    aria-selected={isSel}
                    tabIndex={0}
                    className={`crp-row ${r.level} ${isSel ? 'selected' : ''}`}
                    onClick={() => setSelected(file.path)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelected(file.path)
                      }
                    }}
                  >
                    <div className="crp-row-top">
                      <FileCode size={14} className={`crp-row-icon ${r.level}`} />
                      <span className="crp-row-path mono" title={file.path}>
                        {file.path}
                      </span>
                      <span className={`crp-badge ${r.level}`}>
                        {r.reviewed && <CheckCheck size={12} />}
                        {t(r.reviewed ? 'radar.reviewedSafe' : levelKey(r.level))}
                      </span>
                    </div>
                    <div className="crp-chips">
                      <span className="crp-chip side-source mono" title={source}>
                        {sRange
                          ? interp(t(sRange.from === sRange.to ? 'radar.rangeOnOne' : 'radar.rangeOn'), { branch: source, from: sRange.from, to: sRange.to })
                          : interp(t(file.source ? 'radar.removedOn' : 'radar.untouchedOn'), { branch: source })}
                      </span>
                      <span className="crp-chip side-target mono" title={target}>
                        {tRange
                          ? interp(t(tRange.from === tRange.to ? 'radar.rangeOnOne' : 'radar.rangeOn'), { branch: target, from: tRange.from, to: tRange.to })
                          : interp(t(file.target ? 'radar.removedOn' : 'radar.untouchedOn'), { branch: target })}
                      </span>
                      {r.active && (
                        <span className="crp-chip active">
                          <AlertCircle size={11} /> {interp(t(r.markers === 1 ? 'radar.markersOne' : 'radar.markers'), { n: r.markers })}
                        </span>
                      )}
                    </div>
                    {r.hotspots.length > 0 && (
                      <div className="crp-chips">
                        {r.hotspots.map((h) => (
                          <span key={h.name} className="crp-chip hotspot mono" title={h.context}>
                            {h.name}
                          </span>
                        ))}
                      </div>
                    )}
                    {last && (
                      <div className="crp-row-foot">
                        <Avatar email={last.email} name={last.author} size={16} repo={repoPath} sha={last.sha} />
                        <span className="crp-row-author">{last.author}</span>
                        <span className="mono crp-muted">{last.sha.slice(0, 7)}</span>
                        <span className="crp-gap" />
                        {ago && (
                          <span className="crp-muted" title={new Date(last.at * 1000).toLocaleString()}>
                            {interp(t(ago.key), { n: ago.n })}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </aside>
        <SidePaneHandle pane="conflictRadar" />

        {row ? (
          <RadarInspector
            key={`${source}\n${target}\n${row.a.file.path}`}
            repoPath={repoPath}
            source={source}
            target={target}
            row={row}
            summary={summary}
            onReviewed={(on) => setReviewed(row.a.file, on)}
          />
        ) : (
          <main className="crp-inspector">
            <div className="crp-empty crp-fill">{t('radar.pickFile')}</div>
          </main>
        )}
      </div>
    </>
  )
}
