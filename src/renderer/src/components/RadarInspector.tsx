import { useEffect, useMemo, useState } from 'react'
import { Check, CheckCheck, Copy, Info, Layers, Loader2 } from 'lucide-react'
import type { RadarFileContent, RadarHunk } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { useT, interp, t as tr } from '../i18n'
import type { TranslationKey } from '../i18n'
import {
  barSegments,
  barTotal,
  baseSpan,
  copySummary,
  levelKey,
  lineCount,
  riskReason,
  sideRange,
  sliceLines,
  NEAR_LINES,
  getSymbolName,
  type HunkPair,
  type RadarRow,
  type RadarSummary
} from '../lib/conflictRadar'
import { isSecretFile, maskSecretLine } from '../lib/secrets'
import { guessLanguage } from '../lib/highlight'
import { timeAgo } from '../lib/timeAgo'
import { DiffViewer } from './DiffViewer'
import { Avatar } from './Avatar'
import { RiskIcon } from './RadarPairView'
import { BoundedCache } from '../lib/boundedCache'

/** How the picked file is shown; kept by the page while the files are walked. */
export type InspectorTab = 'overlap' | 'preview' | 'commits'

// Side by side first: the two versions are what a reader came to compare.
const TABS: { id: InspectorTab; labelKey: TranslationKey }[] = [
  { id: 'preview', labelKey: 'radar.tab.preview' },
  { id: 'overlap', labelKey: 'radar.tab.overlap' },
  { id: 'commits', labelKey: 'radar.tab.commits' }
]

// File versions by blob triple, for the session: they never change for an id.
const contentCache = new BoundedCache<string, RadarFileContent>(40)

function useFileContent(repoPath: string, row: RadarRow): { content: RadarFileContent | null; error: string | null } {
  const { source, target } = row.a.file
  const blobs = {
    base: source?.baseBlob || target?.baseBlob || '',
    source: source ? source.blob : (target?.baseBlob ?? ''),
    target: target ? target.blob : (source?.baseBlob ?? '')
  }
  const key = `${repoPath}\n${blobs.base}\n${blobs.source}\n${blobs.target}`
  const [content, setContent] = useState<RadarFileContent | null>(() => contentCache.get(key) ?? null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const hit = contentCache.get(key)
    if (hit) {
      setContent(hit)
      return
    }
    let live = true
    gitApi
      .getConflictPairFile(repoPath, blobs)
      .then((c) => {
        contentCache.set(key, c)
        if (live) setContent(c)
      })
      .catch((err: unknown) => live && setError(err instanceof Error ? err.message : String(err)))
    return () => {
      live = false
    }
    // `blobs` is derived from `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, repoPath])
  return { content, error }
}

function rangeText(from: number, to: number): string {
  return interp(tr(from === to ? 'radar.lineOne' : 'radar.lineRange'), { from, to })
}

function hunkRange(h: RadarHunk): string {
  return h.count > 0 ? rangeText(h.start, h.start + h.count - 1) : interp(tr(h.baseCount === 1 ? 'radar.removedLinesOne' : 'radar.removedLines'), { n: h.baseCount })
}

/** The selected file: why it has its level, where each side wrote, and what to do. */
export function RadarInspector({
  repoPath,
  source,
  target,
  row,
  summary,
  tab,
  onTab,
  onReviewed
}: {
  repoPath: string
  source: string
  target: string
  row: RadarRow
  summary: RadarSummary
  tab: InspectorTab
  onTab: (tab: InspectorTab) => void
  onReviewed: (on: boolean) => void
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const setConflictView = useUIStore((s) => s.setConflictView)
  const maskSecrets = useSettingsStore((s) => s.settings.maskSecrets)
  const [copied, setCopied] = useState(false)
  const { a } = row
  const file = a.file
  const { content, error } = useFileContent(repoPath, row)
  const mask = maskSecrets && isSecretFile(file.path)
  const reason = riskReason(a, source, target)
  const sRange = sideRange(file.source?.hunks ?? [])
  const tRange = sideRange(file.target?.hunks ?? [])

  const copy = (): void => {
    const text = copySummary({ source, target, rows: [row], summary }, (m) => interp(tr(m.key), m.vars))
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      toast('success', t('radar.copied'))
      window.setTimeout(() => setCopied(false), 1800)
    })
  }

  const openResolver = (): void => {
    useSettingsStore.getState().showRepoView(repoPath)
    setConflictView({ repoPath, file: file.path })
  }

  return (
    <main className="crp-inspector">
      <div className="crp-inspector-head">
        <div className="crp-inspector-top">
          <div className="crp-inspector-id">
            <div className="crp-inspector-title">
              <h2 className="mono" title={file.path}>
                {file.path}
              </h2>
              {(file.source?.renamedFrom || file.target?.renamedFrom) && (
                <span className="crp-renamed mono" title={file.source?.renamedFrom ?? file.target?.renamedFrom}>
                  {interp(t('radar.renamedFrom'), { path: (file.source?.renamedFrom ?? file.target?.renamedFrom) as string })}
                </span>
              )}
              <span className={`crp-badge ${row.level}`}>
                <RiskIcon level={row.level} size={12} />
                {t(row.reviewed ? 'radar.reviewedSafe' : levelKey(row.level))}
              </span>
            </div>
            <div className="crp-inspector-ranges mono">
              <span>
                <span className="side-source">{source}</span>{' '}
                <strong>
                  {sRange ? rangeText(sRange.from, sRange.to) : t(file.source ? 'radar.deleted' : 'radar.untouched')}
                </strong>
              </span>
              <span className="crp-muted">·</span>
              <span>
                <span className="side-target">{target}</span>{' '}
                <strong>
                  {tRange ? rangeText(tRange.from, tRange.to) : t(file.target ? 'radar.deleted' : 'radar.untouched')}
                </strong>
              </span>
            </div>
          </div>
          <div className="crp-actions">
            <button
              className="btn primary small"
              disabled={!row.active}
              onClick={openResolver}
              title={t(row.active ? 'radar.resolverTitle' : 'radar.resolverOnlyActive')}
            >
              <Layers size={13} /> {t('radar.openResolver')}
            </button>
            <button
              className={`btn small ${row.reviewed ? 'crp-reviewed' : ''}`}
              aria-pressed={row.reviewed}
              onClick={() => onReviewed(!row.reviewed)}
              title={t('radar.reviewedTitle')}
            >
              <CheckCheck size={13} /> {t(row.reviewed ? 'radar.reviewed' : 'radar.markReviewed')}
            </button>
            <button className="btn small" onClick={copy}>
              {copied ? <Check size={13} /> : <Copy size={13} />} {t(copied ? 'radar.copiedShort' : 'radar.copySummary')}
            </button>
          </div>
        </div>
        <nav className="prp-tabs" role="tablist">
          {TABS.map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={tab === x.id}
              className={`prp-tab ${tab === x.id ? 'active' : ''}`}
              onClick={() => onTab(x.id)}
            >
              {t(x.labelKey)}
            </button>
          ))}
        </nav>
      </div>

      <div className="crp-inspector-body">
        {tab === 'overlap' && (
          <>
            <div className={`crp-reason ${row.level}`}>
              <Info size={15} />
              <div>
                <div className="crp-reason-title">
                  {interp(t('radar.why.title'), { level: t(levelKey(a.level)) })}
                </div>
                <p>{interp(t(reason.key), reason.vars)}</p>
                {row.reviewed && <p className="crp-muted">{t('radar.why.reviewedNote')}</p>}
                {row.active && <p>{interp(t(row.markers === 1 ? 'radar.why.activeOne' : 'radar.why.active'), { n: row.markers })}</p>}
              </div>
            </div>
            {error ? (
              <div className="crp-empty">{error}</div>
            ) : (
              <>
                <HunkMap row={row} source={source} target={target} baseLines={lineCount(content?.base ?? null)} />
                {content?.binary || content?.tooLarge ? (
                  <div className="crp-empty">{t(content.binary ? 'radar.binary' : 'radar.tooLarge')}</div>
                ) : a.pairs.length > 0 ? (
                  a.pairs.map((p, i) => (
                    <PairCard
                      key={`${p.source.baseStart}-${p.target.baseStart}-${i}`}
                      pair={p}
                      index={i}
                      source={source}
                      target={target}
                      content={content}
                      mask={mask}
                    />
                  ))
                ) : (
                  <div className="crp-note">{a.relation === 'one-side' ? t('radar.noPairsOneSide') : interp(t('radar.noPairs'), { n: NEAR_LINES })}</div>
                )}
              </>
            )}
          </>
        )}

        {tab === 'preview' &&
          (!content ? (
            <div className="crp-empty">{error ?? <Loader2 size={18} className="spin" />}</div>
          ) : content.diff ? (
            <div className="crp-card crp-preview">
              <div className="crp-card-head">
                <span>{interp(t('radar.previewTitle'), { source, target })}</span>
              </div>
              <DiffViewer
                diff={content.diff}
                file={file.path}
                lang={guessLanguage(file.path)}
                maskValues={mask}
                repoPath={repoPath}
                preferSplit
              />
            </div>
          ) : (
            <div className="crp-empty">
              {t(content.binary ? 'radar.binary' : content.tooLarge ? 'radar.tooLarge' : 'radar.noPreview')}
            </div>
          ))}

        {tab === 'commits' && <CommitTrail repoPath={repoPath} row={row} source={source} target={target} />}
      </div>
    </main>
  )
}

/** One bar per side, in merge-base lines, with the collision zone on both. */
function HunkMap({ row, source, target, baseLines }: { row: RadarRow; source: string; target: string; baseLines: number }): React.JSX.Element {
  const t = useT()
  const { a } = row
  const total = barTotal(a, baseLines)
  const zone = barSegments(a.pairs.map((p) => p.span), total)
  const sides: { key: 'source' | 'target'; name: string; hunks: RadarHunk[] }[] = [
    { key: 'source', name: source, hunks: a.file.source?.hunks ?? [] },
    { key: 'target', name: target, hunks: a.file.target?.hunks ?? [] }
  ]
  return (
    <div className="crp-card crp-map">
      <div className="crp-card-head">
        <span>{interp(t('radar.mapTitle'), { n: total })}</span>
        <span className="crp-legend">
          <span className="side-source">
            <i /> {source}
          </span>
          <span className="side-target">
            <i /> {target}
          </span>
          <span className="zone">
            <i /> {t('radar.collisionZone')}
          </span>
        </span>
      </div>
      {sides.map((s) => {
        const r = sideRange(s.hunks)
        return (
          <div key={s.key} className="crp-bar-row">
            <div className="crp-bar-label mono">
              <span className={`side-${s.key}`}>{s.name}</span>
              <span className="crp-muted">
                {s.hunks.length ? interp(t(s.hunks.length === 1 ? 'radar.hunkCountOne' : 'radar.hunkCount'), { n: s.hunks.length }) : t('radar.untouched')}
                {r ? ` · ${rangeText(r.from, r.to)}` : ''}
              </span>
            </div>
            <div className="crp-bar">
              {barSegments(s.hunks.map(baseSpan), total).map((g, i) => (
                <span key={i} className={`seg side-${s.key}`} style={{ left: `${g.left}%`, width: `${g.width}%` }} />
              ))}
              {zone.map((g, i) => (
                <span key={`z${i}`} className="seg zone" style={{ left: `${g.left}%`, width: `${g.width}%` }} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Snippet({ text, hunk, mask }: { text: string | null; hunk: RadarHunk; mask: boolean }): React.JSX.Element {
  const t = useT()
  if (hunk.count === 0) return <div className="crp-muted crp-snippet-note">{interp(t(hunk.baseCount === 1 ? 'radar.removedLinesOne' : 'radar.removedLines'), { n: hunk.baseCount })}</div>
  if (text === null) return <Loader2 size={14} className="spin" />
  const { lines, more } = sliceLines(text, hunk.start, hunk.count)
  return (
    <pre className="crp-snippet">
      {lines.map((l, i) => (
        <div key={i}>
          <span className="crp-ln">{hunk.start + i}</span>
          {mask ? maskSecretLine(l) : l}
        </div>
      ))}
      {more > 0 && <div className="crp-muted">{interp(t(more === 1 ? 'radar.moreLinesOne' : 'radar.moreLines'), { n: more })}</div>}
    </pre>
  )
}

function PairCard({
  pair,
  index,
  source,
  target,
  content,
  mask
}: {
  pair: HunkPair
  index: number
  source: string
  target: string
  content: RadarFileContent | null
  mask: boolean
}): React.JSX.Element {
  const t = useT()
  const label = pair.source.context || pair.target.context
  return (
    <div className="crp-card crp-pair-card">
      <div className="crp-card-head">
        <span className="mono" title={label || undefined}>
          {interp(t('radar.hunkN'), { n: index + 1 })}
          {label ? ` · ${getSymbolName(label)}` : ''}
        </span>
        <span className={`crp-badge ${pair.relation === 'overlap' ? 'high' : 'medium'}`}>
          {pair.relation === 'overlap' ? t('radar.rel.overlap') : interp(t(pair.gap === 1 ? 'radar.rel.nearOne' : 'radar.rel.near'), { n: pair.gap })}
        </span>
      </div>
      <div className="crp-pair-cols">
        <div className="crp-pair-col">
          <div className="crp-pair-col-head side-source">
            <span className="mono">{source}</span>
            <span className="mono">{hunkRange(pair.source)}</span>
          </div>
          <Snippet text={content?.source ?? null} hunk={pair.source} mask={mask} />
        </div>
        <div className="crp-pair-col">
          <div className="crp-pair-col-head side-target">
            <span className="mono">{target}</span>
            <span className="mono">{hunkRange(pair.target)}</span>
          </div>
          <Snippet text={content?.target ?? null} hunk={pair.target} mask={mask} />
        </div>
      </div>
    </div>
  )
}

function CommitTrail({
  repoPath,
  row,
  source,
  target
}: {
  repoPath: string
  row: RadarRow
  source: string
  target: string
}): React.JSX.Element {
  const t = useT()
  const now = Date.now()
  const path = row.a.file.path
  if (!row.commits.length) return <div className="crp-empty">{t('radar.noCommits')}</div>
  return (
    <div className="crp-card">
      <div className="crp-card-head">
        <span>{t('radar.trailTitle')}</span>
        <span className="crp-muted">{interp(t('radar.trailHint'), { source, target })}</span>
      </div>
      {row.commits.map((c) => {
        const stat = c.files.find((f) => f.path === path)
        const ago = timeAgo(c.at * 1000, now)
        return (
          <div key={`${c.side}-${c.sha}`} className="crp-commit">
            <span className={`crp-side-tag side-${c.side}`} title={c.side === 'source' ? source : target}>
              {c.side === 'source' ? source : target}
            </span>
            <span className="mono crp-sha">{c.sha.slice(0, 7)}</span>
            <span className="crp-commit-subject" title={c.subject}>
              {c.subject}
            </span>
            <span className="crp-gap" />
            {stat && (
              <span className="mono crp-delta">
                <span className="add">{interp(t('radar.added'), { n: stat.added })}</span>{' '}
                <span className="del">{interp(t('radar.removed'), { n: stat.removed })}</span>
              </span>
            )}
            <Avatar email={c.email} name={c.author} size={16} repo={repoPath} sha={c.sha} />
            <span className="crp-commit-author">{c.author}</span>
            {ago && (
              <span className="crp-muted" title={new Date(c.at * 1000).toLocaleString()}>
                {interp(t(ago.key), { n: ago.n })}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
