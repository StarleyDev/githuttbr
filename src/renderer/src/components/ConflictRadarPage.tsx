import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, ArrowRight, GitMerge, Layers, Loader2, Radar, RefreshCw, Search } from 'lucide-react'
import type { MergePreviewResult, MergeRiskKind, PageContent, RadarPairResult } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'
import type { TranslationKey } from '../i18n'
import { timeAgo } from '../lib/timeAgo'
import { openBranchCompare } from '../lib/branchCompare'
import {
  assessFile,
  getContestedFiles,
  getListedEntries,
  getMonorepoScopes,
  getScopedEntries,
  type RadarView
} from '../lib/conflictRadar'
import { RefPicker, type RefOption } from './RefPicker'
import { RadarOverview } from './RadarOverview'
import { RadarPairView } from './RadarPairView'
import { RadarBranchList } from './RadarBranchList'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { BoundedCache } from '../lib/boundedCache'

export type RadarPage = Extract<PageContent, { type: 'conflict-radar' }>
type Scope = NonNullable<RadarPage['scope']>

const SCOPES: { id: Scope; labelKey: TranslationKey }[] = [
  { id: 'local', labelKey: 'radar.scope.local' },
  { id: 'remote', labelKey: 'radar.scope.remote' },
  { id: 'all', labelKey: 'radar.scope.all' }
]

const DEFAULT_VIEW: RadarView = {
  scope: null,
  verdict: 'all',
  file: null,
  query: '',
  sort: 'conflicts'
}

// The last scan of each pair and of each all-branches question, for the
// session: coming back shows it at once, and switching between a pair and the
// whole list never rescans every branch.
const pairCache = new BoundedCache<string, RadarPairResult>(8)
const overviewCache = new BoundedCache<string, MergePreviewResult>(4)
const pairKey = (repoPath: string, source: string, target: string): string => `${repoPath}\n${source}\n${target}`
const overviewKey = (repoPath: string, target: string, scope: Scope): string => `${repoPath}\n${target}\n${scope}`

/**
 * The Conflict radar, as a repository page. Without a source it scans every
 * branch against the target; with one it opens that pair file by file, the
 * branch list kept beside it. The pair and the scope live on the page object,
 * so they survive switching tabs.
 */
export function ConflictRadarPage({ page }: { page: RadarPage }): React.JSX.Element {
  const t = useT()
  const { repoPath } = page
  const repo = useRepoStore((s) => s.repos[repoPath])
  const patchRepo = useRepoStore((s) => s.patch)
  const toast = useUIStore((s) => s.toast)
  const openModal = useUIStore((s) => s.openModal)
  const branchListWidth = useSidePaneWidth('conflictRadarBranches')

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
  const localRefs = useMemo(() => new Set((repo?.branches.locals ?? []).map((b) => b.name)), [repo?.branches])

  // ── All branches ──
  const [overview, setOverview] = useState<MergePreviewResult | null>(
    () =>
      overviewCache.get(overviewKey(repoPath, target, scope)) ??
      (repo?.mergeRisk && repo.mergeRisk.base === target ? repo.mergeRisk : null)
  )
  const [overviewLoading, setOverviewLoading] = useState(false)
  // ── One pair ──
  const [pair, setPair] = useState<RadarPairResult | null>(() =>
    source ? (pairCache.get(pairKey(repoPath, source, target)) ?? null) : null
  )
  const [pairLoading, setPairLoading] = useState(false)
  // The contested file a branch was opened from, so the pair starts on it.
  const [pairFile, setPairFile] = useState<string | undefined>(undefined)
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

  const scanOverview = useCallback(async (): Promise<void> => {
    setOverviewLoading(true)
    try {
      const refs = refsFor(target)
      const r = refs.length
        ? await gitApi.mergePreview(repoPath, target, refs)
        : { base: target, baseSha: '', entries: [], scannedAt: Date.now() }
      overviewCache.set(overviewKey(repoPath, target, scope), r)
      setOverview(r)
      // Kept on the repo so branch rows in the sidebar can show the same verdict.
      patchRepo(repoPath, { mergeRisk: r })
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setOverviewLoading(false)
      setNow(Date.now())
    }
    // `refsFor` follows the branch list; a fetch should not rescan by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, target, scope, patchRepo, toast])

  const scanPair = useCallback(async (): Promise<void> => {
    if (!source) return
    setPairLoading(true)
    try {
      const r = await gitApi.scanConflictPair(repoPath, source, target)
      pairCache.set(pairKey(repoPath, source, target), r)
      setPair(r)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setPairLoading(false)
      setNow(Date.now())
    }
  }, [repoPath, source, target, toast])

  // The whole list scans once per target and scope; after that it comes from
  // the cache — opening a pair, or coming back from one, never rescans it.
  useEffect(() => {
    const cached = overviewCache.get(overviewKey(repoPath, target, scope))
    if (cached) setOverview(cached)
    else void scanOverview()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, target, scope])

  // A pair scans whenever it changes; the main process does the work.
  useEffect(() => {
    if (!source) return
    setPair(pairCache.get(pairKey(repoPath, source, target)) ?? null)
    void scanPair()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, source, target])

  const loading = source ? pairLoading : overviewLoading
  const scannedAt = source ? pair?.scannedAt : overview?.scannedAt
  const ago = timeAgo(scannedAt ?? null, now)

  const [query, setQuery] = useState('')
  useEffect(() => setQuery(''), [source])
  const [view, setViewState] = useState<RadarView>(DEFAULT_VIEW)
  const onView = (patch: Partial<RadarView>): void => setViewState((v) => ({ ...v, ...patch }))
  // The header's search narrows the list in the overview and the files in a pair.
  const listView = useMemo<RadarView>(() => ({ ...view, query: source ? '' : query }), [view, query, source])

  const entries = overview?.entries ?? []
  const scopes = useMemo(() => getMonorepoScopes(entries), [entries])
  const scoped = useMemo(() => getScopedEntries(entries, listView), [entries, listView])
  const listed = useMemo(() => getListedEntries(scoped, listView), [scoped, listView])
  const contested = useMemo(() => getContestedFiles(scoped, listView), [scoped, listView])
  const counts = useMemo(() => {
    const c: Record<MergeRiskKind, number> = { conflict: 0, clean: 0, merged: 0, error: 0 }
    for (const e of scoped) c[e.status]++
    return c
  }, [scoped])

  const pickSource = (v: string, file?: string): void => {
    const ref = v.trim()
    setPairFile(file)
    if (ref && ref !== source) setPage({ source: ref })
  }
  const pickTarget = (v: string): void => {
    const ref = v.trim()
    if (ref && ref !== target) setPage({ target: ref })
  }
  const compare = (ref: string): void => {
    useSettingsStore.getState().showRepoView(repoPath)
    openBranchCompare({ repoPath, branchA: ref, branchB: target })
  }
  const resetFilters = (): void => {
    setViewState((v) => ({ ...DEFAULT_VIEW, sort: v.sort }))
    setQuery('')
  }
  // Single without a branch yet: start on the one most likely to need a look.
  const firstPick = listed.find((e) => e.status === 'conflict') ?? listed[0]

  return (
    <div className="crp-page">
      <header className="crp-head">
        <div className="crp-title">
          <Radar size={16} />
          <h1>{t('radar.title')}</h1>
        </div>
        <div className="crp-pair">
          <span className="crp-seg" role="group" aria-label={t('radar.modeLabel')}>
            <button
              className={`crp-seg-btn ${source ? '' : 'active'}`}
              aria-pressed={!source}
              title={t('radar.allBranchesTitle')}
              onClick={() => source && setPage({ source: undefined })}
            >
              <Layers size={12} /> {t('radar.allBranches')}
            </button>
            <button
              className={`crp-seg-btn ${source ? 'active' : ''}`}
              aria-pressed={!!source}
              disabled={!source && !firstPick}
              onClick={() => !source && firstPick && pickSource(firstPick.ref)}
            >
              {t('radar.single')}
            </button>
          </span>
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
          <RefPicker
            className="crp-ref crp-ref-source"
            value={sourceDraft}
            placeholder={t('radar.allActiveRefs')}
            options={refOptions.filter((o) => o.kind !== 'tag')}
            onChange={setSourceDraft}
            onCommit={(v) => pickSource(v)}
            showKind
          />
          {/* Swap the pair: the same scan from the other side (what target would bring into source). */}
          <button
            className="crp-swap"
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
          onClick={() => void (source ? scanPair() : scanOverview())}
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
        <div className="crp-split">
          {/* The branch list stays beside the pair: another branch is one click, no rescan. */}
          <aside className="crp-list" style={{ width: branchListWidth }}>
            <RadarBranchList
              target={target}
              scoped={scoped}
              listed={listed}
              counts={counts}
              view={listView}
              onView={onView}
              loading={overviewLoading}
              hasResult={!!overview}
              selected={source}
              localRefs={localRefs}
              onPick={(ref) => pickSource(ref)}
              onCompare={compare}
              onResetFilters={resetFilters}
            />
          </aside>
          <SidePaneHandle pane="conflictRadarBranches" />
          <div className="crp-pair-col">
            <RadarPairView
              key={source}
              repoPath={repoPath}
              source={source}
              target={target}
              result={pair}
              loading={pairLoading}
              query={query}
              initialFile={pairFile}
            />
          </div>
        </div>
      ) : (
        <RadarOverview
          target={target}
          hasResult={!!overview}
          loading={overviewLoading}
          view={listView}
          onView={onView}
          scopes={scopes}
          scoped={scoped}
          listed={listed}
          counts={counts}
          contested={contested}
          localRefs={localRefs}
          onPick={(ref, file) => pickSource(ref, file)}
          onCompare={compare}
          onCleanup={() => useSettingsStore.getState().openPageTab({ type: 'branch-cleanup', repoPath })}
          onResetFilters={resetFilters}
        />
      )}
    </div>
  )
}
