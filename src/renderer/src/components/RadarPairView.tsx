import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCheck, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { FileChangeKind, RadarFile, RadarPairResult } from '../../../shared/types'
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
import { RadarInspector, type InspectorTab } from './RadarInspector'
import { FileListView } from './FileListView'
import { ViewToggle } from './CommitComposer'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

const FILTERS: { id: RadarFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'radar.filter.allFiles' },
  { id: 'high', labelKey: 'radar.filter.high' },
  { id: 'medium', labelKey: 'radar.filter.medium' },
  { id: 'safe', labelKey: 'radar.filter.safe' },
  { id: 'active', labelKey: 'radar.filter.active' }
]

/** The file's change on the source side, as the file list's status badge shows it. */
function changeKindOf(file: RadarFile): FileChangeKind {
  const st = file.source?.status ?? file.target?.status ?? 'M'
  return st === 'A' || st === 'D' ? st : 'M'
}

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
  query,
  initialFile
}: {
  repoPath: string
  source: string
  target: string
  result: RadarPairResult | null
  loading: boolean
  query: string
  /** Opened from a contested file: that file starts selected. */
  initialFile?: string
}): React.JSX.Element {
  const t = useT()
  const conflictRadarWidth = useSidePaneWidth('conflictRadar')
  const [filter, setFilter] = useState<RadarFilter>('all')
  const [selected, setSelected] = useState<string | null>(initialFile ?? null)
  // The view (side by side, hunk map, commits) belongs to the page, not to one file:
  // walking the files keeps it.
  const [tab, setTab] = useState<InspectorTab>('preview')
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

  // The files as the app's file list shows them everywhere (tree or path, the
  // shared toggle): the level and any conflict markers ride at the row's end.
  const entries = shown.map((r) => ({ path: r.a.file.path, status: changeKindOf(r.a.file) }))
  const rowByPath = new Map(shown.map((r) => [r.a.file.path, r]))
  const pct = (n: number): string => `${(n / total) * 100}%`

  return (
    <>
      <section className="crp-status" aria-label={t('radar.summaryLabel')}>
        <span className={`crp-badge ${summary.worst}`}>
          <RiskIcon level={summary.worst} size={12} /> {t(levelKey(summary.worst))}
        </span>
        <span className="crp-muted">
          {interp(t(summary.total === 1 ? 'radar.tile.totalOne' : 'radar.tile.total'), { n: summary.total })}
          {summary.activeFiles > 0 && (
            <> · {interp(t(summary.markers === 1 ? 'radar.tile.markersOne' : 'radar.tile.markers'), { n: summary.markers })}</>
          )}
        </span>
        <span className="crp-status-sep" aria-hidden="true" />
        <span className="crp-pills" role="group" aria-label={t('radar.filterLabel')}>
          {FILTERS.map((f) => (
            <button
              key={f.id}
              className={`crp-pill ${filter === f.id ? 'active' : ''}`}
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.id !== 'all' && <span className={`crp-level-dot ${f.id === 'active' ? 'high' : f.id}`} aria-hidden="true" />}
              {t(f.labelKey)}
              <span className="crp-pill-count">{counts[f.id]}</span>
            </button>
          ))}
        </span>
        <span className="crp-gap" />
        <span className="crp-dist" role="img" aria-label={t('radar.tile.distribution')}>
          <span className="high" style={{ width: pct(summary.high) }} />
          <span className="medium" style={{ width: pct(summary.medium) }} />
          <span className="safe" style={{ width: pct(summary.safe) }} />
        </span>
      </section>

      <div className="crp-split">
        <aside className="crp-list" style={{ width: conflictRadarWidth }}>
          <div className="crp-list-head">
            <span>{interp(t(shown.length === 1 ? 'radar.filesCountOne' : 'radar.filesCount'), { n: shown.length })}</span>
            <ViewToggle />
          </div>
          <div className="crp-rows" aria-label={t('radar.filesLabel')}>
            {loading && !rows.length ? (
              <div className="crp-empty">
                <Loader2 size={18} className="spin" />
              </div>
            ) : shown.length === 0 ? (
              <div className="crp-empty">{t(rows.length ? 'radar.noMatch' : 'radar.noFiles')}</div>
            ) : (
              <FileListView
                files={entries}
                current={row?.a.file.path ?? null}
                onFileClick={(f) => setSelected(f.path)}
                rowTitle={(f) => {
                  const r = rowByPath.get(f.path)
                  if (!r) return f.path
                  const from = r.a.file.source?.renamedFrom ?? r.a.file.target?.renamedFrom
                  const named = from ? `${f.path} (${interp(t('radar.renamedFrom'), { path: from })})` : f.path
                  return `${named} — ${t(r.reviewed ? 'radar.reviewedSafe' : levelKey(r.level))}`
                }}
                action={(f) => {
                  const r = rowByPath.get(f.path)
                  if (!r) return null
                  return (
                    <span className="crp-row-marks">
                      {r.reviewed && <CheckCheck size={12} className="crp-reviewed" aria-label={t('radar.reviewedSafe')} />}
                      {r.active && <span className="crp-marker-count" title={interp(t(r.markers === 1 ? 'radar.markersOne' : 'radar.markers'), { n: r.markers })}>{r.markers}</span>}
                      <span className={`crp-level-dot ${r.level}`} aria-label={t(levelKey(r.level))} />
                    </span>
                  )
                }}
              />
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
            tab={tab}
            onTab={setTab}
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
