import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { WorktreeCleanupSection, WorktreeInspector } from './WorktreeCleanupSection'
import { PaneSplitter, usePaneWeights } from './PaneSplitter'
import { getPaneWeight } from '../lib/paneSplit'
import {
  AlertTriangle,
  ArrowLeftRight,
  BrushCleaning,
  CloudDownload,
  CloudUpload,
  GitMerge,
  Loader2,
  Network,
  Search,
  Trash2
} from 'lucide-react'
import { tabRepos, type BranchCleanupDetail, type BranchCleanupScan, type PageContent } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useRepoStore, repoActions } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { NumberField } from './NumberField'
import { timeAgo } from '../lib/timeAgo'
import { openBranchCompare } from '../lib/branchCompare'
import { samePage } from '../lib/tabPages'
import {
  CLEANUP_PILLS,
  DEFAULT_STALE_MONTHS,
  filterCleanupRows,
  getBulkSelectableRows,
  getCleanupBucket,
  getCleanupConfirmSummary,
  getCleanupGitCommands,
  getCleanupPillCounts,
  getCleanupRows,
  getCleanupSummary,
  getCleanupVerdict,
  getDefaultCleanupSelection,
  getDeleteRequests,
  getNextCleanupSelection,
  getSquashCheckNames,
  matchesCleanupPill,
  orderCleanupRowsRiskyFirst,
  type CleanupBucket,
  type CleanupConfirmSummary,
  type CleanupMessage,
  type CleanupPill,
  type CleanupReason,
  type CleanupRow,
  listCleanupBaseOptions
} from '../lib/branchCleanup'
import { useT, useUiLanguage, interp, type TranslationKey } from '../i18n'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { RefPicker } from './RefPicker'
import { trimRepoPath } from '../../../shared/repoPathKey'

const REASON_KEY: Record<CleanupReason, TranslationKey> = {
  gone: 'branchCleanup.reasonGone',
  merged: 'branchCleanup.reasonMerged',
  squash: 'branchCleanup.reasonSquash',
  stale: 'branchCleanup.reasonStale'
}

const BUCKETS: { id: CleanupBucket; labelKey: TranslationKey }[] = [
  { id: 'safe', labelKey: 'branchCleanup.barSafe' },
  { id: 'squash', labelKey: 'branchCleanup.barSquash' },
  { id: 'stale', labelKey: 'branchCleanup.barStale' },
  { id: 'risky', labelKey: 'branchCleanup.barRisky' }
]

type InspectorTab = 'why' | 'commits' | 'files'

/** Past this many rows the list stops rendering: a filter finds the rest faster than a scrollbar. */
const ROW_LIMIT = 400
/** The confirm names at most this many branches with commits of their own. */
const CONFIRM_NAMES = 12
/** The "why" tab previews this many of the commits that would be lost. */
const LOST_PREVIEW = 3

/**
 * What the page was doing when it was last left, per repository. A page riding
 * on a repository's tab unmounts when "Show in graph" or "Compare" switches to
 * the repository's view; coming back should not lose the ticks, the filter or
 * the branch being inspected.
 */
interface CleanupMemo {
  rows: CleanupRow[]
  selected: Set<string>
  includeStale: boolean
  staleMonths: number
  query: string
  pill: CleanupPill
  active: string | null
  tab: InspectorTab
}
const memos = new Map<string, CleanupMemo>()

type DetailState = { sha: string; data: BranchCleanupDetail | null; error: string | null }

/** Close this page wherever it is shown: as a chip on a repository's tab, or as a tab of its own. */
function closeCleanupPage(repoPath: string): void {
  const store = useSettingsStore.getState()
  const page: PageContent = { type: 'branch-cleanup', repoPath }
  for (const tab of store.settings.tabs) {
    if (tab.kind === 'page' && samePage(tab.page, page)) return store.closeTab(tab.id)
    if (tab.kind === 'repo' || tab.kind === 'group') {
      const index = (tab.pages ?? []).findIndex((p) => samePage(p, page))
      if (index >= 0) return store.closeRepoPage(tab.id, index)
    }
  }
}

/**
 * "Clean up local branches": the branches whose work already lives somewhere
 * else — the server deleted their upstream after the PR merged, or the default
 * branch contains them — listed with why, ticked when nothing would be lost,
 * and deleted in one undoable operation. A repository page: the list on the
 * left, and on the right an inspector that says, for the selected branch, why
 * it is listed and what deleting it would cost.
 */
export function BranchCleanupPage({ repoPath }: { repoPath: string }): React.JSX.Element {
  const branchCleanupWidth = useSidePaneWidth('branchCleanup')
  const t = useT()
  const lang = useUiLanguage()
  const openModal = useUIStore((s) => s.openModal)
  // Selected as the store holds them (a selector must not build a value) and
  // derived below: the derived strings compare by value, so a refresh that
  // moved nothing does not read the list again.
  const repoRemotes = useRepoStore((s) => s.repos[repoPath]?.remotes)
  const branches = useRepoStore((s) => s.repos[repoPath]?.branches)
  const remoteNames = useMemo(() => (repoRemotes ?? []).map((r) => r.name).join('\n'), [repoRemotes])
  const remotes = useMemo(() => remoteNames.split('\n').filter(Boolean), [remoteNames])
  const hasRemote = remotes.length > 0
  // Branch tips, upstreams and remote refs as one string: when any of them
  // moves (an undo, a push, a fetch elsewhere) the list is read again.
  const refsKey = useMemo(
    () =>
      branches
        ? [
            ...branches.locals.map((l) => `${l.name} ${l.sha} ${l.upstream ?? ''} ${l.isCurrent ? '*' : ''}`),
            ...branches.remotes.map((r) => `${r.fullName} ${r.sha}`)
          ].join('\n')
        : '',
    [branches]
  )

  const memo = useRef(memos.get(repoPath)).current
  const [scan, setScan] = useState<BranchCleanupScan | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [includeStale, setIncludeStale] = useState(memo?.includeStale ?? false)
  const [staleMonths, setStaleMonths] = useState(memo?.staleMonths ?? DEFAULT_STALE_MONTHS)
  const [query, setQuery] = useState(memo?.query ?? '')
  const [pill, setPill] = useState<CleanupPill>(memo?.pill ?? 'all')
  const [selected, setSelected] = useState<Set<string>>(memo?.selected ?? new Set())
  const [active, setActive] = useState<string | null>(memo?.active ?? null)
  const [tab, setTab] = useState<InspectorTab>(memo?.tab ?? 'why')
  const [busy, setBusy] = useState<'fetch' | 'delete' | 'squash' | 'publish' | null>(null)
  // What the opt-in squash check found (name → ref), and how many it looked at.
  const [squashed, setSquashed] = useState<Map<string, string>>(new Map())
  const [squashChecked, setSquashChecked] = useState<{ found: number; count: number; names: string[] } | null>(null)
  const [details, setDetails] = useState<Map<string, DetailState>>(new Map())
  // The time a scan landed — "stale" and "last fetch" are measured from it, so
  // the list does not reshuffle while it is open.
  const [now, setNow] = useState(() => Date.now())
  // Every row of the last scan, stale ones and squash verdicts included: what
  // the ticks were given against, to carry them over the next scan.
  const lastRows = useRef<CleanupRow[] | null>(memo?.rows ?? null)
  const selectedRef = useRef(selected)
  selectedRef.current = selected

  const repo = useRepoStore((st) => st.repos[repoPath])
  // The repository's chosen reference branch (Repository settings, or the picker in the header).
  const cleanupBase = useSettingsStore((st) => st.settings.repoCleanupBase?.[trimRepoPath(repoPath)]) ?? ''
  const [baseDraft, setBaseDraft] = useState(cleanupBase)
  useEffect(() => setBaseDraft(cleanupBase), [cleanupBase])
  const baseOptions = useMemo(
    () => listCleanupBaseOptions((repo?.branches.locals ?? []).map((b) => b.name), repo?.branches.remotes ?? []),
    [repo?.branches.locals, repo?.branches.remotes]
  )
  const pickBase = (v: string): void => {
    const next = v.trim()
    if (next !== cleanupBase) useSettingsStore.getState().setRepoCleanupBase(repoPath, next || null)
  }

  const readScan = useCallback((): void => {
    setLoadError(null)
    gitApi.getBranchCleanupCandidates(repoPath, cleanupBase || undefined).then(
      (s) => {
        setNow(Date.now())
        // A new scan can move any branch: an old squash verdict is not evidence.
        setSquashed(new Map())
        setSquashChecked(null)
        setDetails(new Map())
        setScan(s)
      },
      (err: unknown) => setLoadError(err instanceof Error ? err.message : String(err))
    )
  }, [repoPath, cleanupBase])

  // Worktrees added, removed or pruned elsewhere (the sidebar) change what the
  // worktree section lists.
  const repoWorktrees = useRepoStore((s) => s.repos[repoPath]?.worktrees)
  const worktreesKey = useMemo(() => (repoWorktrees ?? []).map((w) => `${w.path}@${w.head}`).join('\n'), [repoWorktrees])
  useEffect(() => readScan(), [readScan, refsKey, worktreesKey])
  // The branch list and the worktree section share the pane's height; the
  // splitter between them moves it. A locked missing folder is never shown, so
  // a scan holding only those has no section to split with.
  const [splitWeights, setSplitWeights] = usePaneWeights('githuttbr.cleanupPaneWeights')
  const showWorktrees = !!scan?.worktrees?.some((w) => !(w.missing && w.locked))
  // A worktree picked in its section takes the inspector; picking a branch gives it back.
  const [activeWorktree, setActiveWorktree] = useState<string | null>(null)
  const activeWorktreeRow = scan?.worktrees?.find((w) => w.path === activeWorktree) ?? null
  const openTabs = useSettingsStore((st) => st.settings.tabs)
  const openPaths = useMemo(() => new Set(openTabs.flatMap((tab) => tabRepos(tab).map((r) => r.path))), [openTabs])
  const rowsWeight = getPaneWeight(splitWeights, 'branches')
  const worktreesWeight = getPaneWeight(splitWeights, 'worktrees')

  const rows = useMemo(
    () =>
      scan
        ? orderCleanupRowsRiskyFirst(getCleanupRows(scan.candidates, { now, staleMonths, includeStale, squashed }))
        : [],
    [scan, now, staleMonths, includeStale, squashed]
  )
  const allRows = useMemo(
    () => (scan ? getCleanupRows(scan.candidates, { now, staleMonths, includeStale: true, squashed }) : []),
    [scan, now, staleMonths, squashed]
  )
  // The ticks follow each new scan: a branch that did not move keeps its tick,
  // a new or moved one takes the recommendation. Runs before `lastRows` moves
  // on to the new scan, below.
  useEffect(() => {
    if (!scan) return
    setSelected(
      lastRows.current
        ? getNextCleanupSelection(lastRows.current, selectedRef.current, allRows)
        : getDefaultCleanupSelection(allRows)
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan])
  useEffect(() => {
    if (scan) lastRows.current = allRows
  }, [scan, allRows])

  const filtered = useMemo(() => filterCleanupRows(rows, query), [rows, query])
  const pillCounts = useMemo(() => getCleanupPillCounts(filtered), [filtered])
  const shown = useMemo(() => filtered.filter((r) => matchesCleanupPill(r, pill)), [filtered, pill])
  const rendered = shown.slice(0, ROW_LIMIT)
  const requests = getDeleteRequests(rows, selected)
  const summary = useMemo(() => getCleanupSummary(rows, selected), [rows, selected])
  // Select-all never reaches a risky row: those take a tick of their own.
  const bulkShown = getBulkSelectableRows(shown)
  const allShownSelected = bulkShown.length > 0 && bulkShown.every((r) => selected.has(r.branch.name))
  const mainRef = scan?.mainRef ?? ''
  const squashCandidates = getSquashCheckNames(rows)
  const activeRow = rows.find((r) => r.branch.name === active) ?? null

  // The inspector always has something to show: the first row, which is the
  // first risky one when there is one.
  useEffect(() => {
    if (!scan) return
    if (!active || !rows.some((r) => r.branch.name === active)) setActive(rendered[0]?.branch.name ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scan, rows, active])

  // Details load for the selected row only, once per tip.
  const activeSha = activeRow?.branch.sha
  useEffect(() => {
    if (!active || !activeSha) return
    const have = details.get(active)
    if (have && have.sha === activeSha) return
    setDetails((m) => new Map(m).set(active, { sha: activeSha, data: null, error: null }))
    gitApi.getBranchCleanupDetail(repoPath, active, cleanupBase || undefined).then(
      (data) => setDetails((m) => new Map(m).set(active, { sha: activeSha, data, error: null })),
      (err: unknown) =>
        setDetails((m) =>
          new Map(m).set(active, { sha: activeSha, data: null, error: err instanceof Error ? err.message : String(err) })
        )
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, active, activeSha, cleanupBase])
  const detail = active ? details.get(active) : undefined

  // Remember where the page was, for when it is shown again.
  useEffect(() => {
    memos.set(repoPath, {
      rows: lastRows.current ?? [],
      selected,
      includeStale,
      staleMonths,
      query,
      pill,
      active,
      tab
    })
  }, [repoPath, selected, includeStale, staleMonths, query, pill, active, tab])

  const toggle = (name: string): void =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })

  const toggleShown = (): void =>
    setSelected((prev) => {
      const next = new Set(prev)
      for (const r of bulkShown) {
        if (allShownSelected) next.delete(r.branch.name)
        else next.add(r.branch.name)
      }
      return next
    })

  const fetchAndPrune = async (): Promise<void> => {
    setBusy('fetch')
    try {
      await repoActions.fetchAll(repoPath)
    } finally {
      setBusy(null)
      readScan()
    }
  }

  const checkSquashMerges = async (): Promise<void> => {
    const names = squashCandidates
    if (!names.length) return
    setBusy('squash')
    try {
      const res = await gitApi.getSquashMergedBranches(repoPath, names)
      const next = new Map(squashed)
      const found = res.filter((r) => r.squashedInto)
      for (const r of found) next.set(r.name, r.squashedInto as string)
      setSquashed(next)
      setSquashChecked({ found: found.length, count: names.length, names })
      // Squash-merged is as safe as merged: tick them as the page would have.
      setSelected((prev) => new Set([...prev, ...found.map((r) => r.name)]))
    } catch (err) {
      useUIStore.getState().toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  const runDelete = async (): Promise<void> => {
    setBusy('delete')
    try {
      await repoActions.deleteLocalBranches(repoPath, requests)
    } finally {
      setBusy(null)
      // The page stays: what is left is still worth a look, and Undo brings
      // the deleted ones back into the list through the refs it moves.
      readScan()
    }
  }

  const confirmDelete = (): void => {
    if (!requests.length || busy) return
    const confirm = getCleanupConfirmSummary(rows, selected, new Set(rendered.map((r) => r.branch.name)))
    const commands = getCleanupGitCommands(rows, selected)
    openModal({
      kind: 'confirm',
      danger: true,
      wide: true,
      icon: (
        <span className="bcp-confirm-icon" aria-hidden="true">
          {confirm.risky.length ? <AlertTriangle size={15} /> : <Trash2 size={15} />}
        </span>
      ),
      title:
        confirm.count === 1
          ? t('branchCleanup.confirmTitleOne')
          : interp(t('branchCleanup.confirmTitle'), { count: confirm.count }),
      message: '',
      body: <CleanupConfirmBody summary={confirm} commands={commands} mainRef={mainRef} />,
      confirmLabel: confirm.risky.length ? t('branchCleanup.confirmRiskyOk') : t('branchCleanup.confirmOk'),
      onConfirm: () => void runDelete()
    })
  }

  const remoteFor = (row: CleanupRow): string | null => {
    const fromUpstream = row.branch.upstream?.split('/')[0]
    if (fromUpstream && remotes.includes(fromUpstream)) return fromUpstream
    return remotes.includes('origin') ? 'origin' : (remotes[0] ?? null)
  }

  const publish = async (row: CleanupRow): Promise<void> => {
    const remote = remoteFor(row)
    if (!remote) return
    setBusy('publish')
    try {
      // Never forced: the push dialog's own path, with its secret guard and checklist.
      await repoActions.pushBranches(
        repoPath,
        remote,
        [row.branch.name],
        { setUpstream: true, atomic: false },
        () => void publish(row)
      )
    } finally {
      setBusy(null)
      readScan()
    }
  }

  const showInGraph = (row: CleanupRow): void => void repoActions.showCommitInRepo(repoPath, row.branch.sha)

  const compareWithMain = (row: CleanupRow): void => {
    if (!mainRef) return
    openBranchCompare({ repoPath, branchA: row.branch.name, branchB: mainRef })
    useSettingsStore.getState().showRepoView(repoPath)
  }

  const ago = (at: number | null): string => {
    const a = timeAgo(at, now, { coarse: true })
    return a ? interp(t(a.key), { n: a.n }) : ''
  }
  const say = (m: CleanupMessage): string => interp(t(m.key), m.vars)
  const uniqueLabel = (row: CleanupRow): string => {
    const b = row.branch
    return b.uniqueCapped
      ? interp(t('branchCleanup.uniqueCapped'), { count: b.uniqueCommits })
      : b.uniqueCommits === 1
        ? t('branchCleanup.uniqueOne')
        : interp(t('branchCleanup.uniqueMany'), { count: b.uniqueCommits })
  }
  const uniqueCount = (row: CleanupRow): string =>
    row.branch.uniqueCapped ? `${row.branch.uniqueCommits}+` : String(row.branch.uniqueCommits)

  const chips = (row: CleanupRow, short: boolean): React.JSX.Element[] => {
    const b = row.branch
    const out = row.reasons.map((reason) => {
      const title =
        reason === 'gone'
          ? interp(t('branchCleanup.reasonGoneTitle'), { upstream: b.upstream ?? '' })
          : reason === 'merged'
            ? // A merge only the local default branch holds is not on the server yet: say so.
              b.mergedInto && b.mergedInto !== mainRef
              ? interp(t('branchCleanup.reasonMergedLocalTitle'), { ref: b.mergedInto })
              : interp(t('branchCleanup.reasonMergedTitle'), { ref: b.mergedInto ?? mainRef })
            : reason === 'squash'
              ? interp(t('branchCleanup.reasonSquashTitle'), { ref: row.squashedInto ?? mainRef })
              : interp(t('branchCleanup.reasonStaleTitle'), { months: staleMonths })
      return (
        <span key={reason} className={`badge bcp-chip cleanup-${reason}`} title={title}>
          {t(REASON_KEY[reason])}
        </span>
      )
    })
    if (b.atMainTip && !b.gone) {
      out.push(
        <span key="tip" className="badge bcp-chip cleanup-tip" title={interp(t('branchCleanup.atMainTipTitle'), { ref: mainRef })}>
          {t('branchCleanup.atMainTip')}
        </span>
      )
    }
    if (row.risky && short) {
      out.push(
        <span key="unique" className="badge bcp-chip cleanup-unique" title={interp(t('branchCleanup.uniqueTitle'), { ref: mainRef })}>
          {interp(t('branchCleanup.uniqueShort'), { count: uniqueCount(row) })}
        </span>
      )
    }
    return out
  }

  // The list's keyboard: ↑/↓ move the inspector, space ticks.
  const onListKey = (e: React.KeyboardEvent): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== ' ') return
    const at = rendered.findIndex((r) => r.branch.name === active)
    if (e.key === ' ') {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (at >= 0 && !busy) toggle(rendered[at].branch.name)
    } else {
      const next = rendered[Math.max(0, Math.min(rendered.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]
      if (next) setActive(next.branch.name)
    }
    e.preventDefault()
  }
  useEffect(() => {
    if (active) document.querySelector(`.bcp-row[data-branch="${CSS.escape(active)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const list = (items: string[]): string => new Intl.ListFormat(lang, { type: 'conjunction' }).format(items)

  const excludedNote = (): string | null => {
    if (!scan?.excluded.length) return null
    const parts: string[] = []
    const current = scan.excluded.find((e) => e.reason === 'current')
    const def = scan.excluded.find((e) => e.reason === 'default')
    const count = (reason: string): number => scan.excluded.filter((e) => e.reason === reason).length
    if (current) parts.push(interp(t('branchCleanup.excludedCurrent'), { branch: current.name }))
    if (def) parts.push(interp(t('branchCleanup.excludedDefault'), { branch: def.name }))
    const prot = count('protected')
    if (prot) parts.push(prot === 1 ? t('branchCleanup.excludedProtectedOne') : interp(t('branchCleanup.excludedProtectedMany'), { count: prot }))
    const wt = count('worktree')
    if (wt) parts.push(wt === 1 ? t('branchCleanup.excludedWorktreeOne') : interp(t('branchCleanup.excludedWorktreeMany'), { count: wt }))
    const rebasing = count('rebasing')
    if (rebasing) parts.push(interp(t('branchCleanup.excludedRebasing'), { count: rebasing }))
    return interp(t('branchCleanup.excludedLead'), { list: list(parts) })
  }

  // The refs are code, as everywhere else on the page: the sentence is split
  // around {ref}, and the list between is the locale's own "a and b".
  const headerSub = (): React.ReactNode => {
    if (!scan) return null
    const refs = scan.mainRefs.map((r) => r.replace(/^refs\/(remotes|heads)\//, ''))
    let measured: React.ReactNode = t('branchCleanup.noMain')
    if (refs.length) {
      const [before, after] = t('branchCleanup.headerMeasured').split('{ref}')
      const parts = new Intl.ListFormat(lang, { type: 'conjunction' }).formatToParts(refs)
      measured = (
        <>
          {before}
          {parts.map((p, i) =>
            p.type === 'element' ? (
              <code key={i} className="bcp-mono bcp-ref">
                {p.value}
              </code>
            ) : (
              <span key={i}>{p.value}</span>
            )
          )}
          {after}
        </>
      )
    }
    if (scan.baseMissing) {
      measured = (
        <>
          {measured}
          {' · '}
          <span className="bcp-base-missing">{interp(t('branchCleanup.baseMissing'), { branch: scan.baseMissing })}</span>
        </>
      )
    }
    if (!hasRemote) return measured
    const fetched = scan.lastFetchAt
      ? interp(t('branchCleanup.headerFetch'), { when: ago(scan.lastFetchAt) })
      : t('branchCleanup.headerNeverFetched')
    return (
      <>
        {measured}
        {' · '}
        {fetched}
      </>
    )
  }

  // The stale toggle reads as one sentence with the month field inside it;
  // where the field sits is the translation's choice.
  const [staleBefore, staleAfter] = t('branchCleanup.staleToggle').split('{months}')

  const tiles: { id: string; label: string; value: number; hint: string; tone: string }[] = [
    {
      id: 'selected',
      label: t('branchCleanup.tileSelected'),
      value: summary.selected,
      hint: interp(t('branchCleanup.tileOf'), { count: summary.total }),
      tone: 'plain'
    },
    { id: 'gone', label: t('branchCleanup.pillGone'), value: summary.gone, hint: t('branchCleanup.tileGoneHint'), tone: 'gone' },
    {
      id: 'merged',
      label: t('branchCleanup.pillMerged'),
      value: summary.merged,
      hint: interp(t('branchCleanup.tileMergedHint'), { ref: mainRef }),
      tone: 'merged'
    },
    {
      id: 'squash',
      label: t('branchCleanup.pillSquash'),
      value: summary.squash,
      hint: squashChecked
        ? interp(t('branchCleanup.tileSquashHint'), { ref: mainRef })
        : t('branchCleanup.tileSquashUnchecked'),
      tone: 'squash'
    },
    {
      id: 'stale',
      label: t('branchCleanup.pillStale'),
      value: summary.stale,
      hint: interp(t('branchCleanup.tileStaleHint'), { months: staleMonths }),
      tone: 'stale'
    },
    {
      id: 'risky',
      label: t('branchCleanup.tileRisky'),
      value: summary.risky,
      hint: interp(t('branchCleanup.tileRiskyHint'), {
        count: summary.riskyCapped ? `${summary.riskyCommitsAtLeast}+` : summary.riskyCommitsAtLeast
      }),
      tone: 'risky'
    }
  ]

  const selectedRisky = rows.filter((r) => r.risky && selected.has(r.branch.name)).length

  return (
    <div className="bcp" data-repo={repoPath}>
      <header className="bcp-head">
        <span className="bcp-head-icon" aria-hidden="true">
          <BrushCleaning size={16} />
        </span>
        <span className="bcp-head-title">
          <h1>{t('branchCleanup.title')}</h1>
          <span className="bcp-head-sub">{headerSub()}</span>
        </span>
        <span className="bcp-base" title={t('branchCleanup.baseHint')}>
          <span className="bcp-base-label">{t('branchCleanup.base')}</span>
          <RefPicker
            className="bcp-base-picker"
            value={baseDraft}
            placeholder={scan?.mainBranch ?? 'main'}
            options={baseOptions}
            onChange={setBaseDraft}
            onCommit={pickBase}
            showKind
          />
          {cleanupBase && (
            <button className="btn ghost bcp-btn" type="button" onClick={() => useSettingsStore.getState().setRepoCleanupBase(repoPath, null)}>
              {t('branchCleanup.baseReset')}
            </button>
          )}
        </span>
        <span className="bcp-grow" />
        <label className="bcp-search">
          <Search size={13} aria-hidden="true" />
          <input
            value={query}
            placeholder={t('branchCleanup.filterPlaceholder')}
            aria-label={t('branchCleanup.filter')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {hasRemote && (
          <button
            className="btn ghost bcp-btn branch-cleanup-fetch-btn"
            type="button"
            title={t('branchCleanup.fetchHint')}
            disabled={!!busy}
            onClick={() => void fetchAndPrune()}
          >
            {busy === 'fetch' ? <Loader2 size={13} className="spin" /> : <CloudDownload size={13} />}
            {t('branchCleanup.fetchPrune')}
          </button>
        )}
        {squashCandidates.length > 0 && !squashChecked && (
          <button
            className="btn ghost bcp-btn branch-cleanup-squash-btn"
            type="button"
            title={interp(t('branchCleanup.squashHint'), { count: squashCandidates.length, ref: mainRef })}
            disabled={!!busy}
            onClick={() => void checkSquashMerges()}
          >
            {busy === 'squash' ? <Loader2 size={13} className="spin" /> : <GitMerge size={13} />}
            {interp(t('branchCleanup.squashCheckCount'), { count: squashCandidates.length })}
          </button>
        )}
        {squashChecked && <span className="bcp-head-note">{interp(t('branchCleanup.squashResult'), { found: squashChecked.found, count: squashChecked.count })}</span>}
      </header>

      <section className="bcp-strip" aria-label={t('branchCleanup.summaryLabel')}>
        {tiles.map((tile) => (
          // One line per figure: the number, its name, and the hint — in the
          // tooltip, and inline only where the window is wide enough for it.
          <div key={tile.id} className={`bcp-tile tone-${tile.tone}`} data-tile={tile.id} title={`${tile.label} · ${tile.hint}`}>
            <b>{tile.value}</b>
            <span className="bcp-tile-label">{tile.label}</span>
            <span className="bcp-tile-hint">{tile.hint}</span>
          </div>
        ))}
        <div className="bcp-tile bcp-dist">
          <span className="bcp-dist-head" title={t('branchCleanup.barTitle')}>
            {interp(t('branchCleanup.barTotal'), { count: summary.total })}
          </span>
          <span className="bcp-bar" aria-hidden="true">
            {BUCKETS.map((b) =>
              summary.buckets[b.id] ? (
                <span
                  key={b.id}
                  className={`bcp-bar-seg bucket-${b.id}`}
                  style={{ flexGrow: summary.buckets[b.id] }}
                />
              ) : null
            )}
          </span>
          <span className="bcp-legend">
            {BUCKETS.map((b) => (
              <span key={b.id} className={`bucket-${b.id}`}>
                {interp(t(b.labelKey), { count: summary.buckets[b.id] })}
              </span>
            ))}
          </span>
        </div>
      </section>

      <div className="bcp-body">
        <aside className="bcp-list-pane" style={{ width: branchCleanupWidth }} aria-label={t('branchCleanup.listLabel')}>
          <div className="bcp-pills" role="group" aria-label={t('branchCleanup.pillsLabel')}>
            {CLEANUP_PILLS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`bcp-pill ${pill === p.id ? 'active' : ''} ${p.id === 'risky' ? 'risky' : ''}`}
                aria-pressed={pill === p.id}
                onClick={() => setPill(p.id)}
              >
                {t(p.labelKey)} <span className="prl-chip-count">{pillCounts[p.id]}</span>
              </button>
            ))}
          </div>
          <div className="bcp-list-bar">
            <label className="bcp-check">
              <input
                type="checkbox"
                checked={allShownSelected}
                disabled={!bulkShown.length || !!busy}
                aria-label={t('branchCleanup.allSafeAria')}
                onChange={toggleShown}
              />
              {t('branchCleanup.allSafe')}
            </label>
            <button
              className="link-btn"
              type="button"
              disabled={!rows.length || !!busy}
              onClick={() => setSelected(getDefaultCleanupSelection(rows))}
            >
              {t('branchCleanup.selectRecommended')}
            </button>
            <span className="bcp-grow" />
            {/* One unit, so a narrow pane wraps it whole instead of leaving the months field alone on a line. */}
            <span className="bcp-stale-group">
              <label className="bcp-check bcp-stale">
                <input
                  type="checkbox"
                  className="branch-cleanup-include-stale"
                  checked={includeStale}
                  disabled={!!busy}
                  onChange={(e) => setIncludeStale(e.target.checked)}
                />
                <span title={t('branchCleanup.staleHint')}>{staleBefore}</span>
              </label>
              <NumberField
                value={staleMonths}
                onChange={setStaleMonths}
                min={1}
                max={120}
                className="bcp-months"
                ariaLabel={t('branchCleanup.staleMonths')}
                title={t('branchCleanup.staleMonths')}
              />
              {staleAfter && <span className="bcp-stale-after">{staleAfter}</span>}
            </span>
          </div>

          <div
            className="bcp-rows"
            tabIndex={0}
            onKeyDown={onListKey}
            aria-label={t('branchCleanup.listLabel')}
            style={showWorktrees ? { flexGrow: rowsWeight } : undefined}
          >
            {!scan && !loadError && (
              <div className="bcp-state">
                <Loader2 size={16} className="spin" /> {t('branchCleanup.loading')}
              </div>
            )}
            {loadError && <div className="bcp-state danger">{loadError}</div>}
            {scan && rows.length === 0 && <div className="bcp-state">{t('branchCleanup.empty')}</div>}
            {scan && rows.length > 0 && shown.length === 0 && <div className="bcp-state">{t('branchCleanup.pillEmpty')}</div>}
            {rendered.map((row) => {
              const b = row.branch
              const on = selected.has(b.name)
              return (
                <div
                  key={b.name}
                  className={`bcp-row branch-cleanup-row ${b.name === active ? 'active' : ''} ${row.risky ? 'risky' : ''}`}
                  data-branch={b.name}
                  data-reasons={row.reasons.join(' ')}
                  onClick={() => {
                    setActive(b.name)
                    setActiveWorktree(null)
                  }}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={!!busy}
                    aria-label={interp(t('branchCleanup.toggle'), { branch: b.name })}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggle(b.name)}
                  />
                  <span className={`bcp-dot bucket-${getCleanupBucket(row)}`} aria-hidden="true" />
                  <span className="bcp-row-text">
                    <span className="bcp-row-name" title={b.name}>
                      {b.name}
                    </span>
                    <span className="bcp-row-tip">
                      <span className="bcp-mono">{b.sha.slice(0, 7)}</span> · {b.subject}
                    </span>
                  </span>
                  <span className="bcp-chips">{chips(row, true)}</span>
                  <span
                    className="bcp-age"
                    title={interp(t('branchCleanup.lastCommitTitle'), { date: new Date(b.lastCommitAt).toLocaleString() })}
                  >
                    {ago(b.lastCommitAt)}
                  </span>
                </div>
              )
            })}
            {shown.length > ROW_LIMIT && (
              <p className="bcp-state">{interp(t('branchCleanup.truncated'), { shown: ROW_LIMIT, count: shown.length })}</p>
            )}
          </div>
          {scan?.worktrees && showWorktrees && (
            <>
              <PaneSplitter
                label={t('worktreeCleanup.resize')}
                weights={[rowsWeight, worktreesWeight]}
                onChange={([a, b]) => setSplitWeights({ branches: a, worktrees: b })}
              />
              <WorktreeCleanupSection
                repoPath={repoPath}
                worktrees={scan.worktrees}
                disabled={!!busy}
                onChanged={readScan}
                grow={worktreesWeight}
                activePath={activeWorktreeRow ? activeWorktree : null}
                onActivate={setActiveWorktree}
              />
            </>
          )}
          {excludedNote() && (
            <div className="bcp-excluded" title={scan?.excluded.map((e) => e.name).join('\n')}>
              {excludedNote()}
            </div>
          )}
        </aside>
        <SidePaneHandle pane="branchCleanup" />

        <main className="bcp-inspector" aria-label={t('branchCleanup.inspectorLabel')}>
          {activeWorktreeRow ? (
            <WorktreeInspector repoPath={repoPath} worktree={activeWorktreeRow} openPaths={openPaths} />
          ) : !activeRow ? (
            <div className="bcp-state">{scan && rows.length ? t('branchCleanup.inspectorEmpty') : null}</div>
          ) : (
            <Inspector
              row={activeRow}
              tab={tab}
              setTab={setTab}
              detail={detail}
              mainRef={mainRef}
              staleMonths={staleMonths}
              squashChecked={squashChecked?.names.includes(activeRow.branch.name) ?? false}
              publishRemote={activeRow.branch.uniqueCommits > 0 ? remoteFor(activeRow) : null}
              busy={!!busy}
              publishing={busy === 'publish'}
              chips={chips(activeRow, false)}
              uniqueLabel={uniqueLabel(activeRow)}
              uniqueCount={uniqueCount(activeRow)}
              ago={ago}
              say={say}
              onShowInGraph={() => showInGraph(activeRow)}
              onCompare={() => compareWithMain(activeRow)}
              onPublish={() => void publish(activeRow)}
            />
          )}
        </main>
      </div>

      <footer className="bcp-foot">
        <span className="bcp-foot-text">
          <span className={`bcp-dot ${selectedRisky ? 'bucket-risky' : 'bucket-safe'}`} aria-hidden="true" />
          <b className="branch-cleanup-count">{interp(t('clone.selectedCount'), { count: requests.length })}</b>
          <span>
            {' · '}
            {selectedRisky
              ? interp(t('branchCleanup.footerRisky'), { count: selectedRisky })
              : t('branchCleanup.footerNoRisky')}
            {' · '}
            {t('branchCleanup.footerUndo')}
          </span>
        </span>
        <span className="bcp-grow" />
        <button className="btn ghost" type="button" onClick={() => closeCleanupPage(repoPath)}>
          {t('common.close')}
        </button>
        <button
          className="btn danger branch-cleanup-submit"
          type="button"
          disabled={!requests.length || !!busy}
          onClick={confirmDelete}
        >
          {busy === 'delete' ? <Loader2 size={13} className="spin" /> : <Trash2 size={13} />}
          {requests.length === 1 ? t('branchCleanup.deleteOne') : interp(t('branchCleanup.deleteMany'), { count: requests.length })}
        </button>
      </footer>
    </div>
  )
}

function Inspector({
  row,
  tab,
  setTab,
  detail,
  mainRef,
  staleMonths,
  squashChecked,
  publishRemote,
  busy,
  publishing,
  chips,
  uniqueLabel,
  uniqueCount,
  ago,
  say,
  onShowInGraph,
  onCompare,
  onPublish
}: {
  row: CleanupRow
  tab: InspectorTab
  setTab: (tab: InspectorTab) => void
  detail: DetailState | undefined
  mainRef: string
  staleMonths: number
  /** The squash check looked at this branch. */
  squashChecked: boolean
  /** Where "Publish" would push, or null when it is not offered. */
  publishRemote: string | null
  busy: boolean
  publishing: boolean
  chips: React.JSX.Element[]
  uniqueLabel: string
  uniqueCount: string
  ago: (at: number | null) => string
  say: (m: CleanupMessage) => string
  onShowInGraph: () => void
  onCompare: () => void
  onPublish: () => void
}): React.JSX.Element {
  const t = useT()
  const b = row.branch
  const verdict = getCleanupVerdict(row, { mainRef, staleMonths, squashChecked })
  const data = detail?.data ?? null
  const loading = !detail || (!detail.data && !detail.error)
  const pending = (
    <span className="bcp-muted">
      <Loader2 size={12} className="spin" /> {t('common.loading')}
    </span>
  )

  const inMain = b.merged
    ? interp(t('branchCleanup.factInMainYes'), { ref: b.mergedInto ?? mainRef })
    : data
      ? data.ahead == null
        ? t('branchCleanup.noMain')
        : interp(t('branchCleanup.factInMainNo'), { ahead: data.ahead, behind: data.behind ?? 0 })
      : null
  const squashFact = b.merged
    ? t('branchCleanup.factSquashNotNeeded')
    : row.squashedInto
      ? interp(t('branchCleanup.factSquashYes'), { ref: row.squashedInto })
      : squashChecked
        ? t('branchCleanup.factSquashNo')
        : t('branchCleanup.factSquashNotChecked')
  const sha7 = b.sha.slice(0, 7)

  const commitRows = (list: BranchCleanupDetail['uniqueCommits']): React.JSX.Element[] =>
    list.map((c) => (
      <div key={c.sha} className="bcp-commit">
        <code className="bcp-mono">{c.sha.slice(0, 7)}</code>
        <span className="bcp-commit-subject" title={c.subject}>
          {c.subject}
        </span>
        <span className="bcp-commit-stat bcp-mono">
          <span className="add">+{c.added}</span> <span className="del">−{c.deleted}</span>
        </span>
        <span className="bcp-age">{ago(c.at)}</span>
      </div>
    ))

  // The PR page's tabs: a label, and the count as a badge beside it.
  const tabs: { id: InspectorTab; label: string; count: string | null }[] = [
    { id: 'why', label: t('branchCleanup.tabWhy'), count: null },
    { id: 'commits', label: t('branchCleanup.tabCommitsPlain'), count: uniqueCount },
    {
      id: 'files',
      label: t('branchCleanup.tabFilesPlain'),
      count: data ? (data.filesCapped ? `${data.files.length}+` : String(data.files.length)) : null
    }
  ]

  return (
    <>
      <div className="bcp-insp-head">
        <div className="bcp-insp-title">
          <h2 className="bcp-mono" title={b.name}>
            {b.name}
          </h2>
          {row.risky ? (
            <span className="badge bcp-chip cleanup-unique strong">
              <AlertTriangle size={11} aria-hidden="true" /> {uniqueLabel}
            </span>
          ) : null}
          {chips}
          <span className="bcp-grow" />
          <button className="btn ghost bcp-btn" type="button" onClick={onShowInGraph}>
            <Network size={13} /> {t('branchCleanup.showInGraph')}
          </button>
          {mainRef && (
            <button className="btn ghost bcp-btn" type="button" onClick={onCompare}>
              <ArrowLeftRight size={13} /> {interp(t('branchCleanup.compareWith'), { ref: mainRef })}
            </button>
          )}
          {publishRemote && (
            <button
              className="btn ghost bcp-btn bcp-publish"
              type="button"
              disabled={busy}
              title={interp(t('branchCleanup.publishTitle'), { branch: b.name, remote: publishRemote })}
              onClick={onPublish}
            >
              {publishing ? <Loader2 size={13} className="spin" /> : <CloudUpload size={13} />}
              {interp(t('branchCleanup.publishTo'), { remote: publishRemote })}
            </button>
          )}
        </div>
        <nav className="prp-tabs bcp-tabs" role="tablist" aria-label={t('branchCleanup.inspectorLabel')}>
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={tab === x.id}
              className={`prp-tab ${tab === x.id ? 'active' : ''}`}
              onClick={() => setTab(x.id)}
            >
              {x.label}
              {x.count !== null && <span className="prp-tab-count">{x.count}</span>}
            </button>
          ))}
        </nav>
      </div>

      <div className="bcp-insp-body" role="tabpanel">
        {detail?.error && <div className="bcp-state danger">{detail.error}</div>}

        {tab === 'why' && (
          <>
            <div className={`bcp-verdict tone-${verdict.tone}`}>
              {verdict.tone === 'safe' ? null : <AlertTriangle size={16} aria-hidden="true" />}
              <div>
                <b>{say(verdict.title)}</b>
                <span>{say(verdict.body)}</span>
              </div>
            </div>
            <dl className="bcp-facts">
              <dt>{t('branchCleanup.factUpstream')}</dt>
              <dd>
                {b.upstream ? (
                  <>
                    <span className="bcp-mono">{b.upstream}</span>{' '}
                    <span className={b.gone ? 'bcp-warn' : 'bcp-muted'}>
                      · {t(b.gone ? 'branchCleanup.factUpstreamGone' : 'branchCleanup.factUpstreamLive')}
                    </span>
                  </>
                ) : (
                  <span className="bcp-muted">{t('branchCleanup.factNoUpstream')}</span>
                )}
              </dd>
              <dt>{t('branchCleanup.factTip')}</dt>
              <dd>
                <code className="bcp-mono">{sha7}</code> {b.subject}
              </dd>
              <dt>{t('branchCleanup.factLastCommit')}</dt>
              <dd title={new Date(b.lastCommitAt).toLocaleString()}>{ago(b.lastCommitAt)}</dd>
              <dt>{interp(t('branchCleanup.factInMain'), { ref: mainRef })}</dt>
              <dd>{inMain ?? (detail?.error ? '—' : pending)}</dd>
              <dt>{t('branchCleanup.factSquash')}</dt>
              <dd>{squashFact}</dd>
              <dt>{t('branchCleanup.factUndo')}</dt>
              <dd>
                {interp(t(b.upstream ? 'branchCleanup.factUndoUpstream' : 'branchCleanup.factUndoPlain'), { sha: sha7 })}
              </dd>
            </dl>
            {row.branch.uniqueCommits > 0 && (
              <div className="bcp-lost">
                <div className="bcp-lost-head">
                  <b>{t(row.risky ? 'branchCleanup.lostTitle' : 'branchCleanup.lostTitleSquash')}</b>
                  <span>{interp(t('branchCleanup.lostHint'), { ref: mainRef })}</span>
                </div>
                {data ? commitRows(data.uniqueCommits.slice(0, LOST_PREVIEW)) : loading ? pending : null}
                {data && data.uniqueCommits.length > LOST_PREVIEW && (
                  <button className="link-btn" type="button" onClick={() => setTab('commits')}>
                    {interp(t('branchCleanup.lostShowAll'), { count: uniqueCount })}
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {tab === 'commits' &&
          (data ? (
            data.uniqueCommits.length ? (
              <div className="bcp-lost bcp-commit-list">
                {commitRows(data.uniqueCommits)}
                {data.uniqueCapped && (
                  <p className="bcp-muted">{interp(t('branchCleanup.commitsCapped'), { count: data.uniqueCommits.length })}</p>
                )}
              </div>
            ) : (
              <p className="bcp-muted">{interp(t('branchCleanup.commitsEmpty'), { ref: mainRef })}</p>
            )
          ) : loading ? (
            pending
          ) : null)}

        {tab === 'files' &&
          (data ? (
            !data.mainRef ? (
              <p className="bcp-muted">{t('branchCleanup.noMain')}</p>
            ) : data.files.length ? (
              <>
                <p className="bcp-muted">{interp(t('branchCleanup.filesHint'), { ref: data.mainRef })}</p>
                <ul className="bcp-files">
                  {data.files.map((f) => (
                    <li key={`${f.oldPath ?? ''}\n${f.path}`}>
                      <span className={`bcp-file-status st-${f.status[0]}`}>{f.status[0]}</span>
                      <span className="bcp-mono bcp-file-path" title={f.oldPath ? `${f.oldPath} → ${f.path}` : f.path}>
                        {f.oldPath ? `${f.oldPath} → ${f.path}` : f.path}
                      </span>
                    </li>
                  ))}
                </ul>
                {data.filesCapped && (
                  <p className="bcp-muted">{interp(t('branchCleanup.filesCapped'), { count: data.files.length })}</p>
                )}
              </>
            ) : (
              <p className="bcp-muted">{interp(t('branchCleanup.filesEmpty'), { ref: data.mainRef })}</p>
            )
          ) : loading ? (
            pending
          ) : null)}
      </div>
    </>
  )
}

/** The confirm's body: the counts, the work that goes with it, and the git it amounts to. */
function CleanupConfirmBody({
  summary,
  commands,
  mainRef
}: {
  summary: CleanupConfirmSummary
  commands: ReturnType<typeof getCleanupGitCommands>
  mainRef: string
}): React.JSX.Element {
  const t = useT()
  const commits = summary.riskyCapped ? `${summary.riskyCommitsAtLeast}+` : summary.riskyCommitsAtLeast
  return (
    <div className="bcp-confirm">
      <div className="bcp-confirm-tiles">
        <div className="bcp-confirm-tile bucket-safe">
          <b>{summary.safe}</b> <span>{t('branchCleanup.confirmTileSafe')}</span>
        </div>
        <div className="bcp-confirm-tile bucket-squash">
          <b>{summary.squashed}</b> <span>{interp(t('branchCleanup.confirmTileSquash'), { ref: mainRef })}</span>
        </div>
        <div className="bcp-confirm-tile bucket-risky">
          <b>{summary.risky.length}</b> <span>{t('branchCleanup.confirmTileRisky')}</span>
        </div>
      </div>
      {summary.risky.length > 0 && (
        <div className="bcp-confirm-risky">
          <b>{interp(t('branchCleanup.confirmRisky'), { commits })}</b>
          {summary.risky.slice(0, CONFIRM_NAMES).map((r) => (
            <div key={r.name} className="bcp-confirm-line">
              <span>{r.name}</span>
              <span className="bcp-confirm-count">
                {r.commits === 1 && !r.capped
                  ? t('branchCleanup.commitsOne')
                  : interp(t('branchCleanup.commitsMany'), { count: r.capped ? `${r.commits}+` : r.commits })}
              </span>
            </div>
          ))}
          {summary.risky.length > CONFIRM_NAMES && (
            <span className="bcp-muted">
              {interp(t('branchCleanup.confirmMore'), { count: summary.risky.length - CONFIRM_NAMES })}
            </span>
          )}
          <span className="bcp-confirm-caveat">{t('branchCleanup.confirmUndoCaveat')}</span>
        </div>
      )}
      <div className="bcp-confirm-git" aria-label={t('branchCleanup.confirmCommandsLabel')}>
        {commands.risky.map((r) => (
          <div key={r.name}>
            {/* i18n-ignore git command line, shown as information */}
            <span className="bcp-prompt">$</span> git branch -D {r.name} <span className="bcp-comment"># {r.sha}</span>
          </div>
        ))}
        {commands.safe.length > 0 && (
          <div>
            {/* i18n-ignore git command line, shown as information */}
            <span className="bcp-prompt">$</span> git branch -D {commands.safe.join(' ')}
            {commands.safeMore > 0 && (
              <span className="bcp-comment"> {interp(t('branchCleanup.confirmCommandsMore'), { count: commands.safeMore })}</span>
            )}
          </div>
        )}
      </div>
      <span className="bcp-muted">
        {t('branchCleanup.confirmNothingRemote')}
        {summary.hidden > 0 && ` ${interp(t('branchCleanup.confirmHidden'), { count: summary.hidden })}`}
      </span>
    </div>
  )
}
