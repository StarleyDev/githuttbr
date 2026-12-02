import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CircleSlash,
  GitCompare,
  DownloadCloud,
  Loader2,
  RefreshCw,
  Users
} from 'lucide-react'
import type {
  MergeRiskKind,
  PageContent,
  TeammateRadarEntry,
  TeammateRadarResult
} from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { openBranchCompare } from '../lib/branchCompare'
import { useRepoStore, repoActions } from '../stores/repo'
import { useT, t as tr, interp } from '../i18n'
import { ToolPageShell } from './ToolPageShell'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

function riskIcon(risk: MergeRiskKind): React.JSX.Element {
  if (risk === 'conflict') return <AlertTriangle size={13} />
  if (risk === 'error') return <CircleSlash size={13} />
  return <Check size={13} />
}

function timeLabel(sec: number): string {
  const diff = Date.now() - sec * 1000
  const m = Math.round(diff / 60000)
  if (m < 1) return tr('time.justNow')
  if (m < 60) return interp(tr('time.minutesAgo'), { n: m })
  const h = Math.round(m / 60)
  if (h < 24) return interp(tr('time.hoursAgo'), { n: h })
  return new Date(sec * 1000).toLocaleDateString()
}

/**
 * The teammate radar as a page of the repository (formerly the
 * `teammate-radar` dialog): the remote branches others moved on the left,
 * and for the one picked, the files it shares with your work and those that
 * would conflict, on the right. Looked at again after every fetch, so it
 * stays in the page bar.
 */
export function TeammateRadarPage({
  page
}: {
  page: Extract<PageContent, { type: 'teammate-radar' }>
}): React.JSX.Element {
  const { repoPath } = page
  const t = useT()
  const sideWidth = useSidePaneWidth('teammateRadar')
  const toast = useUIStore((s) => s.toast)
  const repo = useRepoStore((s) => s.repos[repoPath])
  const patch = useRepoStore((s) => s.patch)

  const [result, setResult] = useState<TeammateRadarResult | null>(repo?.teammateRadar ?? null)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [selected, setSelected] = useState('')

  const scan = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const r = await gitApi.teammateRadar(repoPath)
      setResult(r)
      // Kept on the repo so the post-fetch sweep can diff against this scan.
      patch(repoPath, { teammateRadar: r })
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [repoPath, patch, toast])

  // Scan on open: the data is whatever the last fetch brought, so it is cheap
  // and always as fresh as the refs themselves.
  useEffect(() => {
    void scan()
  }, [scan])

  const fetchAndScan = async (): Promise<void> => {
    setFetching(true)
    try {
      await repoActions.fetchAll(repoPath)
      await scan()
    } finally {
      setFetching(false)
    }
  }

  const compare = (e: TeammateRadarEntry): void => {
    const current = repo?.branches.current || 'HEAD'
    openBranchCompare({ repoPath, branchA: e.ref, branchB: current })
  }

  const entries = result?.entries ?? []
  const busy = loading || fetching

  // The branch picked, or the riskiest one when nothing is (the list comes sorted by risk).
  const current = entries.find((e) => e.ref === selected) ?? entries[0]

  return (
    <ToolPageShell
      repoPath={repoPath}
      icon={<Users size={15} aria-hidden="true" />}
      title={t('teamRadar.title')}
      className="teamradar-page"
      actions={
        <>
          <button className="cis-btn" onClick={() => void fetchAndScan()} disabled={busy}>
            {fetching ? <Loader2 size={13} className="spin" /> : <DownloadCloud size={13} />}
            {t('teamRadar.fetchScan')}
          </button>
          <button className="cis-btn primary" onClick={() => void scan()} disabled={busy}>
            {loading ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
            {t('teamRadar.scan')}
          </button>
        </>
      }
    >
      <div className="tool-subbar">
        <p className="tool-subbar-hint">
          {t('teamRadar.intro')}
          {result && result.dirtyCount === 0 && <> {t('teamRadar.cleanHint')}</>}
        </p>
      </div>
      {busy && !result ? (
        <div className="radar-loading">
          <Loader2 size={20} className="spin" />
        </div>
      ) : entries.length === 0 ? (
        <div className="cis-empty">
          <p>{t('teamRadar.empty')}</p>
        </div>
      ) : (
        <div className="cis-split">
          <aside className="cis-list-pane" style={{ width: sideWidth }} aria-label={t('teamRadar.title')}>
            <div className="cis-list-scroll">
              {entries.map((e) => (
                <button
                  key={e.ref}
                  className={`teamradar-row ${e.risk}${current?.ref === e.ref ? ' active' : ''}`}
                  aria-current={current?.ref === e.ref ? 'true' : undefined}
                  onClick={() => setSelected(e.ref)}
                >
                  <span className={`radar-dot ${e.risk}`}>{riskIcon(e.risk)}</span>
                  <span className="teamradar-row-body">
                    <span className="teamradar-row-ref" title={e.ref}>
                      {e.ref}
                    </span>
                    <span className="teamradar-meta">
                      {e.author} · {timeLabel(e.time)}
                    </span>
                  </span>
                  {e.overlap.length > 0 && (
                    <span className="teamradar-overlap">
                      {interp(t('teamRadar.overlap'), { n: e.overlap.length })}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </aside>
          <SidePaneHandle pane="teammateRadar" />
          <main className="cis-detail">
            {current && (
              <div className="tool-detail-scroll">
                <div className="teamradar-detail-head">
                  <span className={`radar-dot ${current.risk}`}>{riskIcon(current.risk)}</span>
                  <h2 title={current.ref}>{current.ref}</h2>
                  <span className={`radar-status ${current.risk}`}>
                    {current.risk === 'conflict'
                      ? interp(t('radar.conflictFiles'), {
                          n: String(current.conflictFiles.length)
                        })
                      : t(`radar.status.${current.risk}` as 'radar.status.clean')}
                  </span>
                  <span className="ci-runs-spacer" />
                  <button className="cis-btn" onClick={() => compare(current)}>
                    <GitCompare size={13} aria-hidden="true" /> {t('radar.compare')}
                  </button>
                </div>
                <p className="teamradar-detail-meta">
                  {current.author} · {timeLabel(current.time)} ·{' '}
                  {interp(t('teamRadar.ahead'), { n: current.ahead })} ·{' '}
                  {interp(t('teamRadar.touches'), { n: current.filesTouched })}
                </p>
                <section className="teamradar-section">
                  <div className="cis-caption">{t('teamRadar.overlapTitle')}</div>
                  {current.overlap.length === 0 ? (
                    <p className="settings-hint">{t('teamRadar.noOverlap')}</p>
                  ) : (
                    current.overlap.map((f) => (
                      <div key={f} className="radar-file teamradar-overlap-file" title={f}>
                        {f}
                      </div>
                    ))
                  )}
                </section>
                {current.conflictFiles.length > 0 && (
                  <section className="teamradar-section">
                    <div className="cis-caption">{t('teamRadar.conflictTitle')}</div>
                    {current.conflictFiles.map((f) => (
                      <div key={f} className="radar-file" title={f}>
                        {f}
                      </div>
                    ))}
                  </section>
                )}
              </div>
            )}
          </main>
        </div>
      )}
    </ToolPageShell>
  )
}
