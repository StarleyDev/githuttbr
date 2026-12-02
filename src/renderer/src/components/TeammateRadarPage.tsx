import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Copy,
  Crosshair,
  DownloadCloud,
  ExternalLink,
  Flame,
  Folder,
  GitCompare,
  HelpCircle,
  Loader2,
  RefreshCw,
  Search,
  Users,
  X
} from 'lucide-react'
import type {
  PageContent,
  PullRequest,
  RadarCommit,
  RadarPairResult,
  TeammateRadarEntry,
  TeammateRadarResult
} from '../../../shared/types'
import { gitApi, shellApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import { openBranchCompare } from '../lib/branchCompare'
import { useRepoStore, repoActions } from '../stores/repo'
import { useT, interp } from '../i18n'
import type { TranslationKey } from '../i18n'
import { timeAgo } from '../lib/timeAgo'
import {
  FILE_LEVELS,
  NO_CHIPS,
  getBranchOfRef,
  getDefaultDestination,
  getEntryLevel,
  groupFilesByLevel,
  filterRadarEntries,
  groupEntriesByPerson,
  findHotFiles,
  getPersonColor,
  findPrForRef,
  type FileLevel,
  type RadarChips,
  type RadarWindow
} from '../lib/teammateRadar'
import { ToolPageShell } from './ToolPageShell'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { RefPicker, type RefOption } from './RefPicker'
import { DiffViewer } from './DiffViewer'
import { buildFileTree, collectTreeFiles, type FileTreeNode } from '../lib/fileTree'
import { FileTypeIcon } from './FileTypeIcon'
import { guessLanguage } from '../lib/highlight'
import { assessFile } from '../lib/conflictRadar'
import { BoundedCache } from '../lib/boundedCache'

type RadarPage = Extract<PageContent, { type: 'teammate-radar' }>
type DetailTab = 'files' | 'commits' | 'pr'

const WINDOWS: { id: RadarWindow; labelKey: TranslationKey }[] = [
  { id: '24h', labelKey: 'teamRadar.window24h' },
  { id: '7d', labelKey: 'teamRadar.window7d' },
  { id: '30d', labelKey: 'teamRadar.window30d' },
  { id: 'all', labelKey: 'teamRadar.windowAll' }
]

const CHIPS: { id: keyof RadarChips; labelKey: TranslationKey }[] = [
  { id: 'shared', labelKey: 'teamRadar.chipShared' },
  { id: 'conflict', labelKey: 'teamRadar.chipConflict' },
  { id: 'review', labelKey: 'teamRadar.chipReview' },
  { id: 'pr', labelKey: 'teamRadar.chipPr' }
]

// The last answer per question, for the session: coming back to the page shows
// it at once while the rescan runs.
const scanCache = new BoundedCache<string, TeammateRadarResult>(4)
const pairCache = new BoundedCache<string, RadarPairResult>(8)
interface BranchDetail {
  mergeBase: string
  commits: RadarCommit[]
  capped: boolean
}
const branchCache = new BoundedCache<string, BranchDetail>(8)

const LEVEL_KEYS: Record<FileLevel, TranslationKey> = {
  conflict: 'teamRadar.levelConflict',
  lines: 'teamRadar.levelLines',
  shared: 'teamRadar.levelShared',
  other: 'teamRadar.levelOther'
}
// A commit card lists this many files, then counts the rest.
const COMMIT_FILES_SHOWN = 8
// With more people than this, "by person" opens with every group folded.
const PEOPLE_OPEN_LIMIT = 5

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '')).toUpperCase() || '?'
}

/**
 * The teammate radar as a page of the repository: which branches would land on
 * top of a piece of work — yours by default, or any branch, such as a
 * teammate's pull request — and where. Origin, the branch to compare with and
 * the destination live on the page object, so they survive switching tabs.
 */
export function TeammateRadarPage({ page }: { page: RadarPage }): React.JSX.Element {
  const { repoPath } = page
  const t = useT()
  const sideWidth = useSidePaneWidth('teammateRadar')
  const filesWidth = useSidePaneWidth('teammateRadarFiles')
  const toast = useUIStore((s) => s.toast)
  const repo = useRepoStore((s) => s.repos[repoPath])

  const current = repo?.branches.current || 'HEAD'
  const locals = useMemo(() => (repo?.branches.locals ?? []).map((b) => b.name), [repo?.branches.locals])
  const remoteRefs = useMemo(() => (repo?.branches.remotes ?? []).map((b) => b.fullName), [repo?.branches.remotes])
  const remoteNames = useMemo(
    () => [...new Set((repo?.branches.remotes ?? []).map((b) => b.remote))],
    [repo?.branches.remotes]
  )
  const prs = useMemo(() => repo?.prs ?? [], [repo?.prs])

  const origin = page.origin ?? ''
  const originRef = origin || current
  const base = page.base ?? getDefaultDestination(locals, remoteRefs)
  const other = page.other ?? ''

  const setPage = useCallback(
    (next: Partial<RadarPage>): void => {
      useSettingsStore.getState().replaceOpenPage(page, { ...page, ...next })
    },
    [page]
  )

  const refOptions = useMemo<RefOption[]>(
    () => [
      ...locals.map((value) => ({ value, kind: 'local' as const })),
      ...remoteRefs.map((value) => ({ value, kind: 'remote' as const }))
    ],
    [locals, remoteRefs]
  )
  const [originDraft, setOriginDraft] = useState(originRef)
  const [otherDraft, setOtherDraft] = useState(other)
  const [baseDraft, setBaseDraft] = useState(base)
  useEffect(() => setOriginDraft(originRef), [originRef])
  useEffect(() => setOtherDraft(other), [other])
  useEffect(() => setBaseDraft(base), [base])

  // The current branch as the origin is stored as "no origin": it follows a checkout.
  const pickOrigin = (v: string): void => {
    const ref = v.trim()
    if (!ref) return
    setPage({ origin: ref === current ? undefined : ref, other: other === ref ? undefined : page.other })
  }
  const pickOther = (v: string): void => setPage({ other: v.trim() || undefined })
  const pickBase = (v: string): void => {
    const ref = v.trim()
    if (ref) setPage({ base: ref })
  }

  // ── The scan ──
  const scanKey = `${repoPath}\n${origin}\n${base}`
  const [result, setResult] = useState<TeammateRadarResult | null>(() => scanCache.get(scanKey) ?? null)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const scanRadar = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const r = await gitApi.teammateRadar(repoPath, { origin: origin || undefined, base: base || undefined })
      scanCache.set(scanKey, r)
      setResult(r)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
      setNow(Date.now())
    }
  }, [repoPath, origin, base, scanKey, toast])

  // Scan when the page opens and whenever the question changes: the data is
  // whatever the last fetch brought, so it is cheap and as fresh as the refs.
  useEffect(() => {
    setResult(scanCache.get(scanKey) ?? null)
    void scanRadar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanKey])

  const fetchAndScan = async (): Promise<void> => {
    setFetching(true)
    try {
      await repoActions.fetchAll(repoPath)
      await scanRadar()
    } finally {
      setFetching(false)
    }
  }

  // ── The list ──
  const [view, setView] = useState<'branch' | 'person'>('branch')
  const [query, setQuery] = useState('')
  const [windowId, setWindowId] = useState<RadarWindow>('all')
  const [chips, setChips] = useState<RadarChips>(NO_CHIPS)
  const [helpOpen, setHelpOpen] = useState(false)
  const [fileFilter, setFileFilter] = useState('')
  const [hotOpen, setHotOpen] = useState(false)
  const hotRef = useRef<HTMLDivElement>(null)
  // The hot-files panel closes on a click elsewhere or on Escape.
  useEffect(() => {
    if (!hotOpen) return
    const onDown = (ev: MouseEvent): void => {
      if (!hotRef.current?.contains(ev.target as Node)) setHotOpen(false)
    }
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') setHotOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [hotOpen])

  const prOf = useCallback((e: TeammateRadarEntry): PullRequest | null => findPrForRef(prs, e.ref, remoteNames), [prs, remoteNames])
  const entries = useMemo(() => result?.entries ?? [], [result])
  const nowSec = Math.floor(now / 1000)
  const pool = useMemo(() => (other ? entries.filter((e) => e.ref === other) : entries), [entries, other])
  const shown = useMemo(
    () => filterRadarEntries(pool, { query, file: fileFilter, window: windowId, chips, prOf, nowSec }),
    [pool, query, fileFilter, windowId, chips, prOf, nowSec]
  )
  const people = useMemo(() => (view === 'person' ? groupEntriesByPerson(shown) : []), [view, shown])
  const hot = useMemo(() => findHotFiles(entries), [entries])
  const chipCount = (id: keyof RadarChips): number =>
    filterRadarEntries(pool, { query: '', window: windowId, chips: { ...NO_CHIPS, [id]: true }, prOf, nowSec }).length

  const [selected, setSelected] = useState('')
  const selEntry = shown.find((e) => e.ref === (other || selected)) ?? shown[0] ?? null

  // ── The pair: the selected branch against the origin, file by file ──
  const [tab, setTab] = useState<DetailTab>('files')
  const pairKey = selEntry ? `${repoPath}\n${selEntry.ref}\n${originRef}` : ''
  const [pair, setPair] = useState<RadarPairResult | null>(null)
  const [pairLoading, setPairLoading] = useState(false)
  const pairSeq = useRef(0)
  useEffect(() => {
    if (!selEntry) return
    const seq = ++pairSeq.current
    setPair(pairCache.get(pairKey) ?? null)
    setPairLoading(true)
    gitApi
      .scanConflictPair(repoPath, selEntry.ref, originRef)
      .then((r) => {
        pairCache.set(pairKey, r)
        if (seq === pairSeq.current) setPair(r)
      })
      .catch((err) => toast('error', err instanceof Error ? err.message : String(err)))
      .finally(() => seq === pairSeq.current && setPairLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pairKey])
  // Lines both sides change, from the pair scan: they rank a file above "same file".
  const sameLines = useMemo(
    () => new Set((pair?.status === 'ok' ? pair.files : []).filter((f) => assessFile(f).level === 'high').map((f) => f.path)),
    [pair]
  )

  // ── The branch as its row measures it: what it brings into the destination ──
  const branchBase = base || originRef
  const branchKey = selEntry ? `${repoPath}\n${branchBase}\n${selEntry.ref}` : ''
  const [branchInfo, setBranchInfo] = useState<BranchDetail | null>(null)
  const branchSeq = useRef(0)
  useEffect(() => {
    if (!selEntry) return
    const seq = ++branchSeq.current
    setBranchInfo(branchCache.get(branchKey) ?? null)
    gitApi
      .getTeammateRadarBranch(repoPath, branchBase, selEntry.ref)
      .then((r) => {
        branchCache.set(branchKey, r)
        if (seq === branchSeq.current) setBranchInfo(r)
      })
      .catch((err) => toast('error', err instanceof Error ? err.message : String(err)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchKey])

  // ── Files: a navigable list or tree, and the picked file's diff beside it ──
  const [fileView, setFileView] = useState<'list' | 'tree'>('tree')
  const [fileQuery, setFileQuery] = useState('')
  const [openFile, setOpenFile] = useState('')
  const [closedFolders, setClosedFolders] = useState<Set<string>>(() => new Set())
  useEffect(() => setOpenFile(''), [selEntry?.ref])
  const sections = useMemo(() => (selEntry ? groupFilesByLevel(selEntry, sameLines) : null), [selEntry, sameLines])
  const fq = fileQuery.trim().toLowerCase()
  const visibleSections = useMemo(
    () =>
      FILE_LEVELS.map((level) => {
        const files = (sections?.[level] ?? []).filter((f) => !fq || f.toLowerCase().includes(fq))
        const tree = buildFileTree(files, (f) => f)
        return { level, files, tree, ordered: tree.flatMap((n) => collectTreeFiles(n)) }
      }).filter((sec) => sec.files.length > 0),
    [sections, fq]
  )
  // ↑ / ↓ follow what is drawn: the tree's order, or the list's.
  const flatFiles = visibleSections.flatMap((sec) => (fileView === 'tree' ? sec.ordered : sec.files))
  const pickedFile = openFile && flatFiles.includes(openFile) ? openFile : (flatFiles[0] ?? '')
  const pickedLevel = visibleSections.find((sec) => sec.files.includes(pickedFile))?.level ?? 'other'
  const diffKey = branchInfo && selEntry && pickedFile ? `${branchInfo.mergeBase}\n${selEntry.ref}\n${pickedFile}` : ''
  const [fileDiff, setFileDiff] = useState<{ key: string; text: string } | null>(null)
  useEffect(() => {
    if (!diffKey || !branchInfo || !selEntry) return
    let alive = true
    gitApi
      .timelineDiff(repoPath, branchInfo.mergeBase || branchBase, selEntry.ref, pickedFile)
      .then((text) => alive && setFileDiff({ key: diffKey, text }))
      .catch(() => alive && setFileDiff({ key: diffKey, text: '' }))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diffKey])
  const toggleFolder = (key: string): void =>
    setClosedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  // ↑ / ↓ walk the files in the order they are listed.
  const onFilesKey = (ev: React.KeyboardEvent): void => {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return
    ev.preventDefault()
    const i = flatFiles.indexOf(pickedFile)
    const next = flatFiles[Math.max(0, Math.min(flatFiles.length - 1, i + (ev.key === 'ArrowDown' ? 1 : -1)))]
    if (next) setOpenFile(next)
  }
  const renderFileRow = (f: string, level: FileLevel, withFolder: boolean, depth = 0): React.JSX.Element => {
    const slash = f.lastIndexOf('/')
    return (
      <button
        key={f}
        className={`teamradar-file${f === pickedFile ? ' active' : ''}`}
        style={withFolder ? undefined : { paddingInlineStart: 26 + depth * 14 }}
        aria-current={f === pickedFile ? 'true' : undefined}
        title={f}
        onClick={() => setOpenFile(f)}
      >
        <span className={`teamradar-dot small ${level}`} aria-hidden="true" />
        <FileTypeIcon path={f} />
        <span className="teamradar-file-text">
          <span className="mono teamradar-file-name">{slash < 0 ? f : f.slice(slash + 1)}</span>
          {withFolder && slash > 0 && <span className="mono teamradar-file-folder">{f.slice(0, slash)}</span>}
        </span>
      </button>
    )
  }

  const renderFolder = (node: FileTreeNode<string>, level: FileLevel, depth: number): React.JSX.Element => {
    if (node.file !== undefined) return renderFileRow(node.file, level, false, depth)
    const key = `${level}\n${node.path}`
    const closed = closedFolders.has(key)
    return (
      <div key={key}>
        <button
          className="teamradar-folder"
          style={{ paddingInlineStart: 8 + depth * 14 }}
          aria-expanded={!closed}
          onClick={() => toggleFolder(key)}
          title={node.path}
        >
          {closed ? <ChevronRight size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />}
          <Folder size={13} className="folder-icon tone-icon" aria-hidden="true" />
          <span className="mono teamradar-folder-name">{node.name}</span>
          <span className="teamradar-muted">{collectTreeFiles(node).length}</span>
        </button>
        {!closed && node.children.map((c) => renderFolder(c, level, depth + 1))}
      </div>
    )
  }

  // ── By person: folded groups, so twenty people still fit on a screen ──
  const [openPeople, setOpenPeople] = useState<Set<string> | null>(null)
  const peopleOpenByDefault = people.length <= PEOPLE_OPEN_LIMIT
  const isPersonOpen = (name: string): boolean => (openPeople ? openPeople.has(name) : peopleOpenByDefault)
  const togglePerson = (name: string): void =>
    setOpenPeople((prev) => {
      const next = new Set(prev ?? (peopleOpenByDefault ? people.map((g) => g.name) : []))
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  const allPeopleOpen = people.length > 0 && people.every((g) => isPersonOpen(g.name))

  // ── Shortcuts ──
  const teammatePr = useMemo(() => {
    const mine = getBranchOfRef(current, remoteNames)
    for (const p of prs) {
      if ((p.state ?? 'open') !== 'open' || p.sourceBranch === mine) continue
      const head = remoteRefs.find((r) => getBranchOfRef(r, remoteNames) === p.sourceBranch)
      if (!head) continue
      const target = remoteRefs.find((r) => getBranchOfRef(r, remoteNames) === p.targetBranch) ?? p.targetBranch
      return { head, target }
    }
    return null
  }, [prs, current, remoteNames, remoteRefs])

  const busy = loading || fetching
  const ago = timeAgo(result?.scannedAt ?? null, now)
  const peopleCount = new Set(entries.flatMap((e) => e.authors)).size
  const prCount = entries.filter((e) => prOf(e)).length
  const originHint = result?.includesWorktree
    ? interp(t('teamRadar.originWithWorktree'), { n: result.dirtyCount })
    : t('teamRadar.originCommitsOnly')

  const copySummary = (e: TeammateRadarEntry): void => {
    const lines = [
      interp(t('teamRadar.summaryHead'), { ref: e.ref }),
      interp(t('teamRadar.summaryCompare'), { origin: originRef, base: base || originRef }),
      interp(t('teamRadar.summaryCounts'), { people: e.authors.join(', '), ahead: e.ahead, behind: e.behind }),
      e.risk === 'conflict'
        ? interp(t('teamRadar.summaryConflict'), { files: e.conflictFiles.join(', ') })
        : t('teamRadar.summaryClean'),
      ...(e.shared.length ? [interp(t('teamRadar.summaryShared'), { files: e.shared.join(', ') })] : [])
    ]
    void navigator.clipboard
      .writeText(lines.join('\n'))
      .then(() => toast('success', t('teamRadar.summaryCopied')))
      .catch(() => toast('error', t('teamRadar.summaryCopyFailed')))
  }

  const renderEntryRow = (e: TeammateRadarEntry, withAuthors: boolean): React.JSX.Element => {
    const level = getEntryLevel(e)
    const pr = prOf(e)
    const when = timeAgo(e.time * 1000, now)
    const isSel = selEntry?.ref === e.ref
    return (
      <button
        key={e.ref}
        className={`teamradar-row ${level}${isSel ? ' active' : ''}`}
        aria-current={isSel ? 'true' : undefined}
        onClick={() => {
          setSelected(e.ref)
          if (other && other !== e.ref) setPage({ other: undefined })
        }}
      >
        <span className={`teamradar-dot ${level}`} aria-hidden="true" />
        <span className="teamradar-row-body">
          <span className="teamradar-row-ref mono" title={e.ref}>
            {e.ref}
          </span>
          {withAuthors && (
            <span className="teamradar-meta">
              <span className="teamradar-avas" aria-hidden="true">
                {e.authors.slice(0, 3).map((a) => (
                  <span key={a} className="teamradar-ava" style={{ background: getPersonColor(a) }} title={a}>
                    {getInitials(a)}
                  </span>
                ))}
              </span>
              <span className="teamradar-meta-text">
                {e.authors.join(', ')}
                {when && <> · {interp(t(when.key), { n: when.n })}</>}
              </span>
            </span>
          )}
          <span className="teamradar-badges">
            <span className="teamradar-badge mono">↑{e.ahead} ↓{e.behind}</span>
            {e.risk === 'conflict' && <span className="teamradar-badge conflict">{t('teamRadar.badgeConflict')}</span>}
            {e.shared.length > 0 && (
              <span className="teamradar-badge shared">
                {interp(t(e.shared.length === 1 ? 'teamRadar.badgeSharedOne' : 'teamRadar.badgeShared'), { n: e.shared.length })}
              </span>
            )}
            {pr && (
              <span className={`teamradar-badge pr ${pr.ci ?? ''}`}>
                #{pr.id}
                {pr.awaitingYou && <> · {t('teamRadar.badgeReview')}</>}
              </span>
            )}
          </span>
        </span>
      </button>
    )
  }

  const selPr = selEntry ? prOf(selEntry) : null

  return (
    <ToolPageShell
      repoPath={repoPath}
      icon={<Users size={15} aria-hidden="true" />}
      title={t('teamRadar.title')}
      className="teamradar-page"
      meta={
        <div className="teamradar-pickers" role="group" aria-label={t('teamRadar.compareLabel')}>
          <div className="teamradar-hfield origin">
            <span className="teamradar-hcap">{t('teamRadar.origin')}</span>
            <RefPicker className="teamradar-ref" value={originDraft} options={refOptions} onChange={setOriginDraft} onCommit={pickOrigin} showKind />
            {result?.includesWorktree && result.dirtyCount > 0 && (
              <span className="teamradar-wt" title={originHint}>
                +{result.dirtyCount}
              </span>
            )}
          </div>
          <button
            className="cis-btn teamradar-swap"
            disabled={!other}
            title={t('teamRadar.swap')}
            aria-label={t('teamRadar.swap')}
            onClick={() => other && setPage({ origin: other === current ? undefined : other, other: originRef })}
          >
            <ArrowLeftRight size={13} />
          </button>
          <div className="teamradar-hfield other">
            <span className="teamradar-hcap">{t('teamRadar.other')}</span>
            <span className="teamradar-ref-wrap">
              <RefPicker
                className="teamradar-ref"
                value={otherDraft}
                placeholder={t('teamRadar.otherAll')}
                options={refOptions.filter((o) => o.value !== originRef)}
                onChange={setOtherDraft}
                onCommit={pickOther}
                showKind
              />
              {other && (
                <button className="teamradar-clear" aria-label={t('teamRadar.otherClear')} title={t('teamRadar.otherClear')} onClick={() => pickOther('')}>
                  <X size={12} />
                </button>
              )}
            </span>
          </div>
          <ArrowRight size={14} className="teamradar-into" aria-hidden="true" />
          <div className="teamradar-hfield base" title={t('teamRadar.baseHint')}>
            <span className="teamradar-hcap">{t('teamRadar.base')}</span>
            <RefPicker className="teamradar-ref" value={baseDraft} placeholder={originRef} options={refOptions} onChange={setBaseDraft} onCommit={pickBase} showKind />
          </div>
        </div>
      }
      actions={
        <>
          <span className="cis-seg" role="group" aria-label={t('teamRadar.presetsLabel')}>
            <button className="cis-seg-btn" onClick={() => setPage({ origin: undefined, other: undefined, base: undefined })}>
              {t('teamRadar.presetMine')}
            </button>
            <button
              className="cis-seg-btn"
              disabled={!teammatePr}
              title={teammatePr ? undefined : t('teamRadar.presetPrNone')}
              onClick={() => teammatePr && setPage({ origin: undefined, other: teammatePr.head, base: teammatePr.target })}
            >
              {t('teamRadar.presetPr')}
            </button>
          </span>
          <button className="cis-btn" onClick={() => void fetchAndScan()} disabled={busy}>
            {fetching ? <Loader2 size={13} className="spin" /> : <DownloadCloud size={13} />}
            {t('teamRadar.fetchScan')}
          </button>
          <button
            className="cis-btn primary"
            onClick={() => void scanRadar()}
            disabled={busy}
            title={ago ? interp(t('teamRadar.scannedAgo'), { when: interp(t(ago.key), { n: ago.n }) }) : undefined}
          >
            {loading ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
            {t('teamRadar.scan')}
          </button>
          <span className="teamradar-help-wrap">
            <button
              className="cis-btn teamradar-help-btn"
              aria-expanded={helpOpen}
              aria-label={t('teamRadar.helpTitle')}
              title={t('teamRadar.helpTitle')}
              onClick={() => setHelpOpen((v) => !v)}
            >
              <HelpCircle size={14} />
            </button>
            {helpOpen && (
              <div className="teamradar-help" role="dialog" aria-label={t('teamRadar.helpTitle')}>
                <strong>{t('teamRadar.helpTitle')}</strong>
                <p>{t('teamRadar.helpIntro')}</p>
                <p><span className="teamradar-dot shared" /> {t('teamRadar.helpShared')}</p>
                <p><span className="teamradar-dot conflict" /> {t('teamRadar.helpConflict')}</p>
                <p>{t('teamRadar.helpLines')}</p>
                <p className="teamradar-muted">{t('teamRadar.helpWorktree')}</p>
                <button className="cis-btn" onClick={() => setHelpOpen(false)}>
                  {t('common.close')}
                </button>
              </div>
            )}
          </span>
        </>
      }
    >
      <div className="teamradar-status">
        <span>
          {interp(t('teamRadar.statusPeople'), { people: peopleCount, branches: entries.length, prs: prCount })}
        </span>
        {(result?.originBehind ?? 0) > 0 && (
          <span>
            ·{' '}
            {interp(t(result?.originBehind === 1 ? 'teamRadar.statusBehindOne' : 'teamRadar.statusBehind'), {
              n: result?.originBehind ?? 0,
              base: base || originRef,
              origin: originRef
            })}
          </span>
        )}
        {hot.length > 0 && (
          <div className="teamradar-hot-wrap" ref={hotRef}>
            <button className={`crp-pill teamradar-hot-btn${hotOpen ? ' active' : ''}`} aria-expanded={hotOpen} onClick={() => setHotOpen((v) => !v)}>
              <Flame size={13} aria-hidden="true" />
              {interp(t('teamRadar.hotButton'), { n: hot.length })}
            </button>
            {hotOpen && (
              <div className="teamradar-hot-panel" role="dialog" aria-label={t('teamRadar.hotTitle')}>
                <div className="teamradar-hot-head">
                  <strong>{t('teamRadar.hotTitle')}</strong>
                  <span className="teamradar-muted">{t('teamRadar.hotHint')}</span>
                </div>
                <div className="teamradar-hot-list">
                  {hot.map((h) => {
                    const slash = h.path.lastIndexOf('/')
                    return (
                      <button
                        key={h.path}
                        className={`teamradar-hot-row${fileFilter === h.path ? ' on' : ''}`}
                        title={h.path}
                        onClick={() => {
                          setFileFilter(h.path)
                          setHotOpen(false)
                        }}
                      >
                        <FileTypeIcon path={h.path} size={14} />
                        <span className="teamradar-hot-text">
                          <span className="mono teamradar-hot-name">{slash < 0 ? h.path : h.path.slice(slash + 1)}</span>
                          {slash > 0 && <span className="mono teamradar-hot-folder">{h.path.slice(0, slash)}</span>}
                        </span>
                        {h.origin && <span className="teamradar-badge shared">{t('teamRadar.hotOrigin')}</span>}
                        <span className="teamradar-avas" aria-hidden="true">
                          {h.people.slice(0, 4).map((p) => (
                            <span key={p} className="teamradar-ava" style={{ background: getPersonColor(p) }} title={p}>
                              {getInitials(p)}
                            </span>
                          ))}
                        </span>
                        <span className="teamradar-hot-count" title={h.people.join(', ')}>
                          {interp(t('teamRadar.hotPeople'), { n: h.people.length })}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <section className="teamradar-filters" aria-label={t('teamRadar.filtersLabel')}>
        <span className="cis-seg" role="group" aria-label={t('teamRadar.viewLabel')}>
          <button className={`cis-seg-btn${view === 'branch' ? ' active' : ''}`} aria-pressed={view === 'branch'} onClick={() => setView('branch')}>
            {t('teamRadar.viewBranch')}
          </button>
          <button className={`cis-seg-btn${view === 'person' ? ' active' : ''}`} aria-pressed={view === 'person'} onClick={() => setView('person')}>
            {t('teamRadar.viewPerson')}
          </button>
        </span>
        <label className="teamradar-search">
          <Search size={13} aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder={t('teamRadar.search')}
            aria-label={t('teamRadar.search')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <span className="cis-seg" role="group" aria-label={t('teamRadar.windowLabel')}>
          {WINDOWS.map((w) => (
            <button key={w.id} className={`cis-seg-btn${windowId === w.id ? ' active' : ''}`} aria-pressed={windowId === w.id} onClick={() => setWindowId(w.id)}>
              {t(w.labelKey)}
            </button>
          ))}
        </span>
        {CHIPS.map((c) => (
          <button
            key={c.id}
            className={`crp-pill${chips[c.id] ? ' active' : ''}`}
            aria-pressed={chips[c.id]}
            onClick={() => setChips((s) => ({ ...s, [c.id]: !s[c.id] }))}
          >
            {t(c.labelKey)} <span className="crp-pill-count">{chipCount(c.id)}</span>
          </button>
        ))}
        {fileFilter && (
          <span className="crp-pill active teamradar-file-filter" title={fileFilter}>
            <FileTypeIcon path={fileFilter} size={12} />
            {interp(t('teamRadar.fileFilter'), { name: fileFilter.slice(fileFilter.lastIndexOf('/') + 1) })}
            <button className="teamradar-clear-inline" aria-label={t('teamRadar.fileFilterClear')} title={t('teamRadar.fileFilterClear')} onClick={() => setFileFilter('')}>
              <X size={12} />
            </button>
          </span>
        )}
      </section>

      {busy && !result ? (
        <div className="radar-loading">
          <Loader2 size={20} className="spin" />
        </div>
      ) : entries.length === 0 ? (
        <div className="cis-empty">
          <p>{interp(t('teamRadar.empty'), { base: base || originRef })}</p>
        </div>
      ) : (
        <div className="cis-split">
          <aside className="cis-list-pane" style={{ width: sideWidth }} aria-label={t('teamRadar.title')}>
            <div className="cis-list-scroll">
              {shown.length === 0 ? (
                <div className="teamradar-none">
                  <p>{t('teamRadar.noMatch')}</p>
                  <button
                    className="cis-btn"
                    onClick={() => {
                      setQuery('')
                      setFileFilter('')
                      setWindowId('all')
                      setChips(NO_CHIPS)
                    }}
                  >
                    {t('teamRadar.clearFilters')}
                  </button>
                </div>
              ) : view === 'person' ? (
                <>
                  <div className="teamradar-people-bar">
                    <span className="teamradar-muted">{interp(t('teamRadar.peopleCount'), { n: people.length })}</span>
                    <button
                      className="teamradar-link"
                      onClick={() => setOpenPeople(allPeopleOpen ? new Set() : new Set(people.map((g) => g.name)))}
                    >
                      {t(allPeopleOpen ? 'teamRadar.collapseAll' : 'teamRadar.expandAll')}
                    </button>
                  </div>
                  {people.map((g) => {
                    const last = timeAgo(g.last * 1000, now)
                    const reviewer = g.entries.some((e) => prOf(e)?.awaitingYou)
                    const conflicts = g.entries.filter((e) => e.risk === 'conflict').length
                    const shared = g.entries.filter((e) => e.risk !== 'conflict' && getEntryLevel(e) === 'shared').length
                    const open = isPersonOpen(g.name)
                    return (
                      <div key={g.name} className="teamradar-person">
                        <button className="teamradar-person-head" aria-expanded={open} onClick={() => togglePerson(g.name)}>
                          {open ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
                          <span className="teamradar-ava big" style={{ background: getPersonColor(g.name) }} aria-hidden="true">
                            {getInitials(g.name)}
                          </span>
                          {/* Name, then when and how many, then the badges: stacked, so a narrow
                              column never breaks a name word by word. */}
                          <span className="teamradar-person-text">
                            <strong title={g.name}>{g.name}</strong>
                            <span className="teamradar-muted">
                              {interp(t('teamRadar.personMeta'), {
                                when: last ? interp(t(last.key), { n: last.n }) : '',
                                n: g.entries.length
                              })}
                            </span>
                            {(conflicts > 0 || shared > 0 || reviewer) && (
                              <span className="teamradar-badges">
                                {conflicts > 0 && <span className="teamradar-badge conflict">{interp(t('teamRadar.personConflicts'), { n: conflicts })}</span>}
                                {shared > 0 && <span className="teamradar-badge shared">{interp(t('teamRadar.personShared'), { n: shared })}</span>}
                                {reviewer && <span className="teamradar-badge pr">{t('teamRadar.badgeReview')}</span>}
                              </span>
                            )}
                          </span>
                        </button>
                        {open && g.entries.map((e) => renderEntryRow(e, false))}
                      </div>
                    )
                  })}
                </>
              ) : (
                shown.map((e) => renderEntryRow(e, true))
              )}
            </div>
          </aside>
          <SidePaneHandle pane="teammateRadar" />
          <main className="cis-detail teamradar-detail">
            {selEntry && (
              <>
                {/* One line: the branch, the verdict as a badge, where it lands and who — then the actions. */}
                <div className="teamradar-detail-head">
                  <span className={`teamradar-dot ${getEntryLevel(selEntry)}`} aria-hidden="true" />
                  <h2 className="mono" title={selEntry.ref}>
                    {selEntry.ref}
                  </h2>
                  <span className={`teamradar-verdict-badge ${selEntry.risk === 'conflict' ? 'conflict' : 'clean'}`}>
                    {selEntry.risk === 'conflict'
                      ? interp(t(selEntry.conflictFiles.length === 1 ? 'teamRadar.verdictConflictOne' : 'teamRadar.verdictConflict'), {
                          n: selEntry.conflictFiles.length
                        })
                      : t('teamRadar.verdictClean')}
                  </span>
                  <span className="teamradar-detail-meta" title={selEntry.authors.join(', ')}>
                    <span className="mono origin">{originRef}</span> → <span className="mono">{base || originRef}</span>
                    {' · '}
                    {interp(t('teamRadar.verdictMeta'), {
                      people: selEntry.authors.length > 2 ? `${selEntry.authors.slice(0, 2).join(', ')} +${selEntry.authors.length - 2}` : selEntry.authors.join(', '),
                      ahead: selEntry.ahead,
                      behind: selEntry.behind,
                      files: interp(t(selEntry.filesTouched === 1 ? 'teamRadar.filesOne' : 'teamRadar.files'), { n: selEntry.filesTouched })
                    })}
                  </span>
                  <span className="ci-runs-spacer" />
                  <span className="teamradar-detail-actions">
                    <button className="cis-btn small" onClick={() => setPage({ origin: selEntry.ref === current ? undefined : selEntry.ref, other: undefined })}>
                      <Crosshair size={12} aria-hidden="true" /> {t('teamRadar.useAsOrigin')}
                    </button>
                    <button className="cis-btn small" onClick={() => openBranchCompare({ repoPath, branchA: selEntry.ref, branchB: originRef })}>
                      <GitCompare size={12} aria-hidden="true" /> {t('radar.compare')}
                    </button>
                    <button className="cis-btn small" onClick={() => copySummary(selEntry)}>
                      <Copy size={12} aria-hidden="true" /> {t('teamRadar.copySummary')}
                    </button>
                  </span>
                </div>
                <div className="teamradar-tabs" role="tablist" aria-label={t('teamRadar.detailLabel')}>
                  {(
                    [
                      ['files', interp(t('teamRadar.tabFiles'), { n: selEntry.filesTouched })],
                      ['commits', interp(t('teamRadar.tabCommits'), { n: selEntry.ahead })],
                      ['pr', t('teamRadar.tabPr')]
                    ] as [DetailTab, string][]
                  ).map(([id, label]) => (
                    <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                      {label}
                    </button>
                  ))}
                </div>
                {tab === 'files' && (
                  <div className="teamradar-files">
                    <nav
                      className="teamradar-files-nav"
                      style={{ width: filesWidth }}
                      aria-label={t('teamRadar.filesNav')}
                      onKeyDown={onFilesKey}
                    >
                      <div className="teamradar-files-bar">
                        <span className="cis-seg" role="group" aria-label={t('teamRadar.filesViewLabel')}>
                          <button className={`cis-seg-btn${fileView === 'tree' ? ' active' : ''}`} aria-pressed={fileView === 'tree'} onClick={() => setFileView('tree')}>
                            {t('teamRadar.filesTree')}
                          </button>
                          <button className={`cis-seg-btn${fileView === 'list' ? ' active' : ''}`} aria-pressed={fileView === 'list'} onClick={() => setFileView('list')}>
                            {t('teamRadar.filesList')}
                          </button>
                        </span>
                        <label className="teamradar-search small">
                          <Search size={12} aria-hidden="true" />
                          <input
                            type="search"
                            value={fileQuery}
                            placeholder={t('teamRadar.filesSearch')}
                            aria-label={t('teamRadar.filesSearch')}
                            onChange={(ev) => setFileQuery(ev.target.value)}
                          />
                        </label>
                      </div>
                      {selEntry.filesTouched > selEntry.files.length && (
                        <p className="teamradar-files-note">
                          {interp(t('teamRadar.filesCapped'), { shown: selEntry.files.length, n: selEntry.filesTouched })}
                        </p>
                      )}
                      <div className="teamradar-files-scroll">
                        {pairLoading && !pair && <p className="teamradar-files-note">{t('teamRadar.linesLoading')}</p>}
                        {visibleSections.length === 0 && <p className="teamradar-files-note">{t('teamRadar.noFileMatch')}</p>}
                        {visibleSections.map((sec) => (
                          <section key={sec.level}>
                            <div className={`teamradar-files-cap ${sec.level}`}>
                              {t(LEVEL_KEYS[sec.level])} · {sec.files.length}
                            </div>
                            {fileView === 'list'
                              ? sec.files.map((f) => renderFileRow(f, sec.level, true))
                              : (
                                  <>{sec.tree.map((n) => renderFolder(n, sec.level, n.file !== undefined ? -1 : 0))}</>
                                )}
                          </section>
                        ))}
                      </div>
                    </nav>
                    <SidePaneHandle pane="teammateRadarFiles" />
                    <section className="teamradar-diff" aria-label={t('teamRadar.diffLabel')}>
                      {pickedFile ? (
                        <>
                          <div className="teamradar-diff-head">
                            <span className="mono teamradar-diff-path" title={pickedFile}>
                              {pickedFile}
                            </span>
                            <span className={`teamradar-badge ${pickedLevel}`}>{t(LEVEL_KEYS[pickedLevel])}</span>
                            <span className="ci-runs-spacer" />
                            <button
                              className="cis-btn"
                              onClick={() =>
                                useSettingsStore.getState().openPageTab({ type: 'conflict-radar', repoPath, source: selEntry.ref, target: originRef })
                              }
                            >
                              {t('teamRadar.openInConflictRadar')}
                            </button>
                          </div>
                          <div className="teamradar-diff-body">
                            {fileDiff?.key === diffKey ? (
                              fileDiff.text ? (
                                <DiffViewer diff={fileDiff.text} file={pickedFile} lang={guessLanguage(pickedFile)} repoPath={repoPath} />
                              ) : (
                                <p className="teamradar-files-note">{t('teamRadar.noDiff')}</p>
                              )
                            ) : (
                              <Loader2 size={18} className="spin" />
                            )}
                          </div>
                        </>
                      ) : (
                        <p className="teamradar-files-note">{t('teamRadar.pickFile')}</p>
                      )}
                    </section>
                  </div>
                )}
                {tab === 'commits' && (
                  <div className="tool-detail-scroll teamradar-commits">
                    {!branchInfo && <Loader2 size={18} className="spin" />}
                    {(branchInfo?.commits ?? []).map((c) => {
                      const when = timeAgo(c.at * 1000, now)
                      return (
                        <div key={c.sha} className="teamradar-commit">
                          <div className="teamradar-commit-top">
                            <span className="mono teamradar-sha">{c.sha.slice(0, 7)}</span>
                            <span className="teamradar-commit-subject" title={c.subject}>
                              {c.subject}
                            </span>
                            <span className="teamradar-muted">
                              {c.author}
                              {when && <> · {interp(t(when.key), { n: when.n })}</>}
                            </span>
                          </div>
                          <div className="teamradar-commit-files">
                            {c.files.slice(0, COMMIT_FILES_SHOWN).map((f) => (
                              <span key={f.path} className="mono teamradar-file-chip" title={f.path}>
                                {f.path} <span className="add">+{f.added}</span> <span className="del">−{f.removed}</span>
                              </span>
                            ))}
                            {c.files.length > COMMIT_FILES_SHOWN && (
                              <span className="teamradar-file-chip">{interp(t('teamRadar.moreFiles'), { n: c.files.length - COMMIT_FILES_SHOWN })}</span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                    {branchInfo?.capped && <p className="teamradar-muted">{t('teamRadar.commitsCapped')}</p>}
                  </div>
                )}
                {tab === 'pr' && (
                  <div className="tool-detail-scroll">
                    {selPr ? (
                      <div className="teamradar-pr">
                        <div className="teamradar-pr-title">
                          <strong>{selPr.title}</strong> <span className="teamradar-muted">#{selPr.id}</span>
                        </div>
                        <div className="teamradar-badges">
                          <span className="teamradar-badge mono">
                            {interp(t('teamRadar.prTarget'), { target: selPr.targetBranch })}
                          </span>
                          {selPr.isDraft && <span className="teamradar-badge">{t('teamRadar.prDraft')}</span>}
                          {selPr.ci && <span className={`teamradar-badge pr ${selPr.ci}`}>{t(`teamRadar.ci.${selPr.ci}` as TranslationKey)}</span>}
                          {selPr.awaitingYou && <span className="teamradar-badge pr">{t('teamRadar.badgeReview')}</span>}
                          {selPr.commentCount != null && (
                            <span className="teamradar-badge">{interp(t('teamRadar.prComments'), { n: selPr.commentCount })}</span>
                          )}
                        </div>
                        <div className="teamradar-pr-actions">
                          <button className="cis-btn primary" onClick={() => void shellApi.openExternal(selPr.url)}>
                            <ExternalLink size={13} aria-hidden="true" /> {t('teamRadar.prOpen')}
                          </button>
                          <button
                            className="cis-btn"
                            onClick={() =>
                              pickBase(remoteRefs.find((r) => getBranchOfRef(r, remoteNames) === selPr.targetBranch) ?? selPr.targetBranch)
                            }
                          >
                            {interp(t('teamRadar.prUseTarget'), { target: selPr.targetBranch })}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="teamradar-pr none">
                        <p>{t('teamRadar.prNone')}</p>
                        <p className="teamradar-muted">{t('teamRadar.prNoneHint')}</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      )}
    </ToolPageShell>
  )
}
