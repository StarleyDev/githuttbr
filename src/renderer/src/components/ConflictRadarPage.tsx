import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, ArrowRight, GitMerge, Layers, Loader2, Radar, RefreshCw, Search } from 'lucide-react'
import type { MergePreviewResult, PageContent, RadarPairResult } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'
import type { TranslationKey } from '../i18n'
import { timeAgo } from '../lib/timeAgo'
import { assessFile } from '../lib/conflictRadar'
import { RefPicker, type RefOption } from './RefPicker'
import { RadarOverview } from './RadarOverview'
import { RadarPairView } from './RadarPairView'
import { BoundedCache } from '../lib/boundedCache'

export type RadarPage = Extract<PageContent, { type: 'conflict-radar' }>
type Scope = NonNullable<RadarPage['scope']>

const SCOPES: { id: Scope; labelKey: TranslationKey }[] = [
  { id: 'local', labelKey: 'radar.scope.local' },
  { id: 'remote', labelKey: 'radar.scope.remote' },
  { id: 'all', labelKey: 'radar.scope.all' }
]

// The last scan of each pair, for the session: coming back to the page shows
// it at once while the rescan runs, instead of an empty list.
const pairCache = new BoundedCache<string, RadarPairResult>(8)
const pairKey = (repoPath: string, source: string, target: string): string => `${repoPath}\n${source}\n${target}`

/**
 * The Conflict radar, as a repository page. Without a source it scans every
 * branch against the target; with one it opens that pair file by file. The
 * pair and the scope live on the page object, so they survive switching tabs.
 */
export function ConflictRadarPage({ page }: { page: RadarPage }): React.JSX.Element {
  const t = useT()
  const { repoPath } = page
  const repo = useRepoStore((s) => s.repos[repoPath])
  const patchRepo = useRepoStore((s) => s.patch)
  const toast = useUIStore((s) => s.toast)
  const openModal = useUIStore((s) => s.openModal)

  const current = repo?.branches.current || 'HEAD'
  const target = page.target || current
  const source = page.source ?? ''
  const scope: Scope = page.scope ?? 'local'

  const setPage = useCallback(
    (next: Partial<RadarPage>): void => {
      useSettingsStore.getState().replaceOpenPage(page, { ...page, ...next })
    },
    [page]
  )

  const [sourceDraft, setSourceDraft] = useState(source)
  const [targetDraft, setTargetDraft] = useState(target)
  useEffect(() => setSourceDraft(source), [source])
  useEffect(() => setTargetDraft(target), [target])

  const refOptions = useMemo<RefOption[]>(() => {
    const out: RefOption[] = []
    for (const l of repo?.branches.locals ?? []) out.push({ value: l.name, kind: 'local' })
    for (const r of repo?.branches.remotes ?? []) out.push({ value: r.fullName, kind: 'remote' })
    for (const tg of repo?.branches.tags ?? []) out.push({ value: tg.name, kind: 'tag' })
    return out
  }, [repo?.branches])

  // ── All branches ──
  const [overview, setOverview] = useState<MergePreviewResult | null>(() =>
    repo?.mergeRisk && repo.mergeRisk.base === target ? repo.mergeRisk : null
  )
  // ── One pair ──
  const [pair, setPair] = useState<RadarPairResult | null>(() =>
    source ? (pairCache.get(pairKey(repoPath, source, target)) ?? null) : null
  )
  const [loading, setLoading] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const refsFor = useCallback(
    (base: string): string[] => {
      const locals = (repo?.branches.locals ?? []).map((b) => b.name)
      const remotes = (repo?.branches.remotes ?? []).map((b) => b.fullName)
      const picked = scope === 'local' ? locals : scope === 'remote' ? remotes : [...locals, ...remotes]
      return picked.filter((r) => r !== base)
    },
    [repo?.branches, scope]
  )

  const scan = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      if (source) {
        const r = await gitApi.scanConflictPair(repoPath, source, target)
        pairCache.set(pairKey(repoPath, source, target), r)
        setPair(r)
      } else {
        const refs = refsFor(target)
        const r = refs.length
          ? await gitApi.mergePreview(repoPath, target, refs)
          : { base: target, baseSha: '', entries: [], scannedAt: Date.now() }
        setOverview(r)
        // Kept on the repo so branch rows in the sidebar can show the same verdict.
        patchRepo(repoPath, { mergeRisk: r })
      }
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
      setNow(Date.now())
    }
    // `refsFor` follows the branch list; a fetch should not rescan by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, source, target, scope, patchRepo, toast])

  // Scan when the page opens and whenever the question changes; the scan runs
  // in the main process, so the page stays usable with the last answer shown.
  useEffect(() => {
    if (source) setPair(pairCache.get(pairKey(repoPath, source, target)) ?? null)
    void scan()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, source, target, scope])

  const scannedAt = source ? pair?.scannedAt : overview?.scannedAt
  const ago = timeAgo(scannedAt ?? null, now)

  const [query, setQuery] = useState('')
  useEffect(() => setQuery(''), [source])

  const pickSource = (v: string): void => {
    const ref = v.trim()
    if (ref && ref !== source) setPage({ source: ref })
  }
  const pickTarget = (v: string): void => {
    const ref = v.trim()
    if (ref && ref !== target) setPage({ target: ref })
  }

  return (
    <div className="crp-page">
      <header className="crp-head">
        <div className="crp-title">
          <Radar size={16} />
          <h1>{t('radar.title')}</h1>
        </div>
        <div className="crp-pair">
          <div className={`crp-source ${source ? '' : 'all'}`}>
            <button
              className={`crp-all ${source ? '' : 'active'}`}
              aria-pressed={!source}
              onClick={() => source && setPage({ source: undefined })}
              title={t('radar.allBranchesTitle')}
            >
              <Layers size={13} /> {t('radar.allBranches')}
            </button>
            {!source && (
              <span className="crp-seg" role="group" aria-label={t('radar.scopeLabel')}>
                {SCOPES.map((s) => (
                  <button
                    key={s.id}
                    className={`crp-seg-btn ${scope === s.id ? 'active' : ''}`}
                    aria-pressed={scope === s.id}
                    onClick={() => setPage({ scope: s.id })}
                  >
                    {t(s.labelKey)}
                  </button>
                ))}
              </span>
            )}
            <RefPicker
              className="crp-ref crp-ref-source"
              value={sourceDraft}
              placeholder={t('radar.pickBranch')}
              options={refOptions.filter((o) => o.kind !== 'tag')}
              onChange={setSourceDraft}
              onCommit={pickSource}
              showKind
            />
          </div>
          {/* Swap the pair: the same scan from the other side (what target would bring into source). */}
          <button
            className="btn small crp-swap"
            disabled={!source}
            title={t('radar.swap')}
            aria-label={t('radar.swap')}
            onClick={() => source && setPage({ source: target, target: source })}
          >
            <ArrowLeftRight size={13} />
          </button>
          <ArrowRight size={14} className="crp-arrow" aria-label={t('radar.into')} />
          <RefPicker
            className="crp-ref crp-ref-target"
            value={targetDraft}
            options={refOptions}
            onChange={setTargetDraft}
            onCommit={pickTarget}
            showKind
          />
        </div>
        <span className="crp-gap" />
        <label className="crp-search">
          <Search size={13} />
          <input
            type="search"
            value={query}
            placeholder={t(source ? 'radar.searchFiles' : 'radar.searchBranches')}
            aria-label={t(source ? 'radar.searchFiles' : 'radar.searchBranches')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button
          className="btn small"
          onClick={() => void scan()}
          disabled={loading}
          title={ago ? interp(t('radar.scannedAgo'), { when: interp(t(ago.key), { n: ago.n }) }) : undefined}
        >
          {loading ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
          {t(loading ? 'radar.scanning' : 'radar.scan')}
        </button>
        {source && (
          <button
            className="btn primary small"
            disabled={!pair || pair.status !== 'ok'}
            onClick={() => {
              // git's levels, before any review mark: the simulation is about git.
              const levels = (pair?.files ?? []).map((f) => assessFile(f).level)
              openModal({
                kind: 'radar-simulate',
                repoPath,
                source,
                target,
                high: levels.filter((l) => l === 'high').length,
                medium: levels.filter((l) => l === 'medium').length
              })
            }}
          >
            <GitMerge size={13} /> {t('radar.simulate')}
          </button>
        )}
      </header>

      {source ? (
        <RadarPairView
          repoPath={repoPath}
          source={source}
          target={target}
          result={pair}
          loading={loading}
          query={query}
        />
      ) : (
        <RadarOverview
          repoPath={repoPath}
          target={target}
          result={overview}
          loading={loading}
          query={query}
          onPick={(ref) => setPage({ source: ref })}
        />
      )}
    </div>
  )
}
