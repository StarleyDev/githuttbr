import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  Check,
  CircleHelp,
  ExternalLink,
  FolderGit2,
  GitBranch,
  GitMerge,
  GitPullRequestArrow,
  Loader2,
  BookOpen,
  Search,
  Trash2,
  X
} from 'lucide-react'
import type { CiState, PageContent, PrPreviewMode, PrRefProbe, PullRequest } from '../../../shared/types'
import { defaultPreviewBranch, parsePrNumber } from '../../../shared/prRefs'
import { gitApi } from '../infrastructure/api'
import { repoActions, useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { useT, interp, type TranslationKey } from '../i18n'
import { readableError } from '../lib/gitErrorHint'
import { filterPreviewablePrs, getActivePreviews, getPreviewCommands } from '../lib/prPreview'
import { leavePrPreviewPage, savePrPreviewTarget } from '../lib/prPreviewPage'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

type PrPreviewPageContent = Extract<PageContent, { type: 'pr-preview' }>
type Source = 'pr' | 'branch'

const CI_LABELS: Record<CiState, TranslationKey> = {
  success: 'prPreview.ciSuccess',
  failure: 'prPreview.ciFailure',
  pending: 'prPreview.ciPending',
  neutral: 'prPreview.ciNeutral'
}

const EMPTY_PRS: PullRequest[] = []

/**
 * "Preview locally" as a page of the repository (formerly the `pr-preview`
 * modal): fetch a pull request head, or any branch on a remote, and either
 * park it on a local branch or merge it into the current one without
 * committing. The side column lists the open pull requests the host reported
 * and the previews already on this machine; the right side is the chosen one,
 * how to apply it and the exact git commands that will run.
 *
 * The PR side works off the ref every forge publishes on the *target*
 * repository, so a fork's PR is previewable without adding the fork as a
 * remote and without an API token. The branch side is the escape hatch for
 * forges that publish no such refs.
 */
export function PrPreviewPage({ page }: { page: PrPreviewPageContent }): React.JSX.Element {
  const t = useT()
  const { repoPath } = page
  const sideWidth = useSidePaneWidth('prPreview')
  const repo = useRepoStore((s) => s.repos[repoPath])
  const prs = useRepoStore((s) => s.repos[repoPath]?.prs) ?? EMPTY_PRS
  const openModal = useUIStore((s) => s.openModal)

  const remotes = useMemo(() => repo?.remotes ?? [], [repo])
  const fallbackRemote = remotes.find((r) => r.name === 'origin')?.name ?? remotes[0]?.name ?? ''
  const [remote, setRemote] = useState(page.remote ?? fallbackRemote)
  const [source, setSource] = useState<Source>(page.branch && page.number == null ? 'branch' : 'pr')
  const [number, setNumber] = useState<number | null>(page.number ?? null)
  const [branch, setBranch] = useState(page.number == null ? page.branch ?? '' : '')
  const [query, setQuery] = useState('')
  const [branchQuery, setBranchQuery] = useState('')
  const [mode, setMode] = useState<PrPreviewMode>('checkout')
  const [localBranch, setLocalBranch] = useState(defaultPreviewBranch({ number: page.number, branch: page.branch }))
  const [touchedBranchName, setTouchedBranchName] = useState(false)
  const [probing, setProbing] = useState(false)
  const [probe, setProbe] = useState<PrRefProbe | null>(null)
  const [error, setError] = useState('')
  const [showGuide, setShowGuide] = useState(false)
  const probeSeq = useRef(0)

  // Opened again from elsewhere (the sidebar, a PR page) with another target:
  // the page moves there.
  useEffect(() => {
    if (page.remote) setRemote(page.remote)
    if (page.number != null) {
      setSource('pr')
      setNumber(page.number)
    } else if (page.branch) {
      setSource('branch')
      setBranch(page.branch)
    }
  }, [page.number, page.branch, page.remote])

  // The remote picked may have been removed since the page was saved.
  useEffect(() => {
    if (remotes.length > 0 && !remotes.some((r) => r.name === remote)) setRemote(fallbackRemote)
  }, [remotes, remote, fallbackRemote])

  useEffect(() => {
    savePrPreviewTarget({
      repoPath,
      remote: remote || undefined,
      ...(source === 'pr' ? { number: number ?? undefined } : { branch: branch.trim() || undefined })
    })
  }, [repoPath, remote, source, number, branch])

  // Keep the suggested branch name in step with the source until the user
  // types their own — after that it is theirs to control.
  useEffect(() => {
    if (touchedBranchName) return
    setLocalBranch(defaultPreviewBranch(source === 'pr' ? { number: number ?? undefined } : { branch }))
  }, [source, number, branch, touchedBranchName])

  // Resolve the pull request's ref as soon as one is chosen, so the user only
  // has to press the apply button. A later choice outdates an answer still on its way.
  useEffect(() => {
    setProbe(null)
    setError('')
    if (source !== 'pr' || number == null || !remote) return
    const seq = ++probeSeq.current
    setProbing(true)
    gitApi
      .resolvePrRef(repoPath, remote, number)
      .then((found) => {
        if (seq !== probeSeq.current) return
        if (found) setProbe(found)
        else setError(interp(t('prPreview.notFound'), { n: String(number), remote }))
      })
      .catch((err: unknown) => {
        if (seq === probeSeq.current) setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (seq === probeSeq.current) setProbing(false)
      })
    // `t` only words the error; a language switch must not probe again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, remote, source, number])

  const listed = useMemo(() => filterPreviewablePrs(prs, query), [prs, query])
  const typedNumber = parsePrNumber(query)
  const selectedPr = number != null ? prs.find((p) => p.id === number) : undefined
  const active = useMemo(() => getActivePreviews(repo?.branches.locals ?? [], prs), [repo, prs])
  const remoteBranches = useMemo(
    () => (repo?.branches.remotes ?? []).filter((b) => b.remote === remote).map((b) => b.name),
    [repo, remote]
  )
  // The search box filters the remote's branches; picking one does not narrow the list to it.
  // A name the list does not have can still be used as typed.
  const listedBranches = useMemo(() => {
    const q = branchQuery.trim().toLowerCase()
    return q ? remoteBranches.filter((b) => b.toLowerCase().includes(q)) : remoteBranches
  }, [remoteBranches, branchQuery])
  const typedBranch = branchQuery.trim()
  const nothingPicked = source === 'pr' ? number == null : !branch.trim()
  const localNames = useMemo(() => (repo?.branches.locals ?? []).map((b) => b.name), [repo])
  const status = repo?.status
  const dirty = status ? status.staged.length + status.unstaged.length + status.conflicted.length : 0
  const current = repo?.branches.current ?? ''

  const ref = source === 'pr' ? probe?.ref : branch.trim() ? `refs/heads/${branch.trim()}` : ''
  const needsName = mode === 'checkout'
  const ready = !!remote && !!ref && (!needsName || !!localBranch.trim()) && !probing
  const commands = ref
    ? getPreviewCommands({ remote, ref, mode, localBranch: needsName ? localBranch.trim() : undefined })
    : []

  const pickPr = (n: number): void => {
    setSource('pr')
    setNumber(n)
  }

  const apply = (): void => {
    if (!ready || !ref) return
    const name = needsName ? localBranch.trim() : undefined
    const label =
      source === 'pr'
        ? interp(mode === 'merge' ? t('act.previewedPrMerge') : t('act.previewedPr'), { n: String(number) })
        : interp(mode === 'merge' ? t('act.previewedRefMerge') : t('act.previewedRef'), { ref: branch.trim() })
    const go = (): void => {
      void repoActions.previewRef(repoPath, remote, ref, mode, name, label)
      // Back to the graph, where the preview is what there is to look at; the page stays in the bar.
      leavePrPreviewPage(repoPath)
    }
    // `checkout` resets the branch with `-B`, so an existing branch of that
    // name loses whatever was on it — that is worth a confirmation.
    if (name && localNames.includes(name)) {
      openModal({
        kind: 'confirm',
        title: t('prPreview.overwriteTitle'),
        message: interp(t('prPreview.overwriteMessage'), { name }),
        highlight: [name],
        danger: true,
        confirmLabel: t('prPreview.overwriteConfirm'),
        onConfirm: go
      })
      return
    }
    go()
  }

  const deletePreview = (name: string, sha: string): void => {
    openModal({
      kind: 'confirm',
      title: t('prPreview.deleteTitle'),
      message: interp(t('prPreview.deleteMessage'), { name }),
      highlight: [name],
      danger: true,
      confirmLabel: t('prPreview.deleteConfirm'),
      onConfirm: () => void repoActions.deleteBranch(repoPath, name, sha)
    })
  }

  const openPrPage = (pr: PullRequest): void => {
    const url = remotes.find((r) => r.name === remote)?.url
    if (!url) return
    useSettingsStore.getState().openPageTab({ type: 'pr', repoPath, remoteUrl: url, number: pr.id, title: pr.title })
  }

  return (
    <div className="ci-runs-page prvw-page">
      <header className="cis-bar">
        <div className="cis-title">
          <span className="cis-repo" title={repoPath}>
            <FolderGit2 size={14} aria-hidden="true" />
            <span>{repoPath.replace(/[\\/]+$/, '').split(/[\\/]/).pop()}</span>
          </span>
          <span className="cis-slash" aria-hidden="true">
            /
          </span>
          <h1>{t('prPreview.title')}</h1>
        </div>
        <span className="ci-runs-spacer" />
        {!nothingPicked && (
          <button
            className={`cis-btn${showGuide ? ' active' : ''}`}
            aria-expanded={showGuide}
            onClick={() => setShowGuide((v) => !v)}
          >
            <CircleHelp size={13} aria-hidden="true" /> {t('prPreview.howTitle')}
          </button>
        )}
        <span className="cis-seg" role="tablist" aria-label={t('prPreview.title')}>
          <button
            role="tab"
            aria-selected={source === 'pr'}
            className={`cis-seg-btn${source === 'pr' ? ' active' : ''}`}
            onClick={() => setSource('pr')}
          >
            <GitPullRequestArrow size={12} aria-hidden="true" /> {t('prPreview.sourcePr')}
          </button>
          <button
            role="tab"
            aria-selected={source === 'branch'}
            className={`cis-seg-btn${source === 'branch' ? ' active' : ''}`}
            onClick={() => setSource('branch')}
          >
            <GitBranch size={12} aria-hidden="true" /> {t('prPreview.sourceBranch')}
          </button>
        </span>
        <label className="cis-select">
          <span>{t('prPreview.remoteLabel')}</span>
          <select value={remote} onChange={(e) => setRemote(e.target.value)}>
            {remotes.map((r) => (
              <option key={r.name} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      {remotes.length === 0 ? (
        <p className="ci-runs-empty cis-pad">{t('prPreview.noRemote')}</p>
      ) : (
        <div className="cis-split">
          <aside className="cis-list-pane prvw-side" style={{ width: sideWidth }} aria-label={t('prPreview.listTitle')}>
            {active.length > 0 && (
              <section className="prvw-active">
                <div className="cis-list-head">
                  <span className="cis-caption" title={t('prPreview.activeHint')}>
                    {t('prPreview.activeTitle')}
                  </span>
                </div>
                <p className="prvw-side-hint">{t('prPreview.activeHint')}</p>
                <ul className="cis-list">
                  {active.map((a) => (
                    <li key={a.name} className={`prvw-active-row${a.isCurrent ? ' current' : ''}`}>
                      <GitBranch size={12} aria-hidden="true" />
                      <span className="prvw-active-name" title={a.pr?.title ?? a.name}>
                        <code>{a.name}</code>
                        {a.pr && <em>{a.pr.title}</em>}
                      </span>
                      {a.isCurrent ? (
                        <span className="prvw-badge">{t('prPreview.activeCurrent')}</span>
                      ) : (
                        <button className="cis-link" onClick={() => void repoActions.checkout(repoPath, a.name)}>
                          {t('prPreview.activeSwitch')}
                        </button>
                      )}
                      {a.number != null && (
                        <button className="cis-link" onClick={() => pickPr(a.number as number)}>
                          {t('prPreview.activeRefresh')}
                        </button>
                      )}
                      <button
                        className="cil-icon-btn"
                        disabled={a.isCurrent}
                        title={a.isCurrent ? t('prPreview.deleteCurrent') : t('prPreview.deleteConfirm')}
                        aria-label={t('prPreview.deleteConfirm')}
                        onClick={() => deletePreview(a.name, a.sha)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {source === 'pr' ? (
              <>
                <div className="cis-list-head prvw-search-head">
                  <label className="cis-search prvw-search">
                    <Search size={13} aria-hidden="true" />
                    <input
                      type="text"
                      autoFocus
                      spellCheck={false}
                      placeholder={t('prPreview.searchPlaceholder')}
                      aria-label={t('prPreview.searchPlaceholder')}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && typedNumber != null) pickPr(typedNumber)
                      }}
                    />
                    {query && (
                      <button className="cij-clear" aria-label={t('prPreview.clearSearch')} onClick={() => setQuery('')}>
                        <X size={12} />
                      </button>
                    )}
                  </label>
                </div>
                <div className="cis-list-scroll">
                  {typedNumber != null && !listed.some((p) => p.id === typedNumber) && (
                    <button className="prvw-lookup" onClick={() => pickPr(typedNumber)}>
                      <Search size={12} aria-hidden="true" />
                      {interp(t('prPreview.lookUp'), { n: String(typedNumber), remote })}
                    </button>
                  )}
                  {listed.length === 0 ? (
                    typedNumber == null && (
                      <div className="cis-empty">
                        <p>{query ? t('prPreview.listNoMatch') : t('prPreview.listEmpty')}</p>
                        <p className="cis-empty-hint">{t('prPreview.listHint')}</p>
                      </div>
                    )
                  ) : (
                    <ul className="cis-list">
                      {listed.map((pr) => (
                        <li key={pr.id}>
                          <button
                            className={`prvw-row${number === pr.id ? ' active' : ''}`}
                            aria-current={number === pr.id ? 'true' : undefined}
                            onClick={() => pickPr(pr.id)}
                          >
                            <span className="prvw-row-top">
                              {pr.ci && <span className={`prvw-ci ${pr.ci}`} title={t(CI_LABELS[pr.ci])} />}
                              <span className="prvw-num">#{pr.id}</span>
                              <span className="prvw-row-title">{pr.title}</span>
                            </span>
                            <span className="prvw-row-meta">
                              <span>{pr.author}</span>
                              <code>{pr.sourceBranch}</code>
                              {pr.isDraft && <span className="prvw-badge">{t('prPreview.draft')}</span>}
                              {pr.headRepo && <span className="prvw-badge">{t('prPreview.forkBadge')}</span>}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="cis-list-head prvw-search-head">
                  <label className="cis-search prvw-search">
                    <GitBranch size={13} aria-hidden="true" />
                    <input
                      type="text"
                      autoFocus
                      spellCheck={false}
                      placeholder={t('prPreview.branchPlaceholder')}
                      aria-label={t('prPreview.branchLabel')}
                      value={branchQuery}
                      onChange={(e) => setBranchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && typedBranch) setBranch(typedBranch)
                      }}
                    />
                    {branchQuery && (
                      <button
                        className="cij-clear"
                        aria-label={t('prPreview.clearSearch')}
                        onClick={() => setBranchQuery('')}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </label>
                </div>
                <div className="cis-list-scroll">
                  {typedBranch && !remoteBranches.includes(typedBranch) && (
                    <button className="prvw-lookup" onClick={() => setBranch(typedBranch)}>
                      <GitBranch size={12} aria-hidden="true" />
                      {interp(t('prPreview.useBranch'), { name: typedBranch, remote })}
                    </button>
                  )}
                  {listedBranches.length === 0 ? (
                    !typedBranch && (
                      <div className="cis-empty">
                        <p>{interp(t('prPreview.branchesEmpty'), { remote })}</p>
                        <p className="cis-empty-hint">{t('prPreview.branchHint')}</p>
                      </div>
                    )
                  ) : (
                    <ul className="cis-list">
                      {listedBranches.map((b) => (
                        <li key={b}>
                          <button
                            className={`prvw-row prvw-branch-row${branch.trim() === b ? ' active' : ''}`}
                            aria-current={branch.trim() === b ? 'true' : undefined}
                            onClick={() => setBranch(b)}
                          >
                            <GitBranch size={12} aria-hidden="true" />
                            <code>{b}</code>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </aside>
          <SidePaneHandle pane="prPreview" />

          <main className="cis-detail prvw-detail">
            <div className="prvw-detail-scroll">
              {nothingPicked ? (
                <PrPreviewGuide source={source} />
              ) : (
                <>
                  {showGuide && <PrPreviewGuide source={source} />}
                  <section className="prvw-card">
                    {source === 'pr' ? (
                      <>
                        <div className="prvw-card-head">
                          <span className="prvw-num">#{number}</span>
                          <h2>{selectedPr?.title ?? interp(t('prPreview.unlisted'), { n: String(number) })}</h2>
                          {selectedPr && (
                            <button className="cis-link" onClick={() => openPrPage(selectedPr)}>
                              <ExternalLink size={12} aria-hidden="true" /> {t('prPreview.openPr')}
                            </button>
                          )}
                        </div>
                        {selectedPr && (
                          <div className="prvw-card-meta">
                            <span>{interp(t('prPreview.byAuthor'), { author: selectedPr.author })}</span>
                            <span className="prvw-refs">
                              <code>{selectedPr.sourceBranch}</code> → <code>{selectedPr.targetBranch}</code>
                            </span>
                            {selectedPr.isDraft && <span className="prvw-badge">{t('prPreview.draft')}</span>}
                            {selectedPr.headRepo && (
                              <span className="prvw-badge">
                                {interp(t('prPreview.fork'), { repo: selectedPr.headRepo })}
                              </span>
                            )}
                            {selectedPr.ci && (
                              <span className={`prvw-ci-label ${selectedPr.ci}`}>
                                <span className={`prvw-ci ${selectedPr.ci}`} /> {t(CI_LABELS[selectedPr.ci])}
                              </span>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="prvw-card-head">
                        <GitBranch size={14} aria-hidden="true" />
                        <h2>{branch.trim()}</h2>
                      </div>
                    )}
                    {probing && (
                      <p className="prvw-status">
                        <Loader2 size={13} className="spin" /> {interp(t('prPreview.resolving'), { remote })}
                      </p>
                    )}
                    {source === 'pr' && probe && (
                      <p className="prvw-status ok">
                        <Check size={13} /> {interp(t('prPreview.found'), { ref: probe.ref, sha: probe.sha.slice(0, 8) })}
                      </p>
                    )}
                    {error && (
                      <p className="prvw-status fail">
                        <AlertTriangle size={13} /> {readableError(error, t, interp)}
                      </p>
                    )}
                  </section>

                  <section className="prvw-section">
                    <span className="cis-caption">{t('prPreview.modeLabel')}</span>
                    <div className="prvw-modes">
                      <button
                        className={`prvw-mode${mode === 'checkout' ? ' active' : ''}`}
                        aria-pressed={mode === 'checkout'}
                        onClick={() => setMode('checkout')}
                      >
                        <GitBranch size={16} aria-hidden="true" />
                        <strong>{t('prPreview.modeCheckout')}</strong>
                        <em>{t('prPreview.modeCheckoutHint')}</em>
                      </button>
                      <button
                        className={`prvw-mode${mode === 'merge' ? ' active' : ''}`}
                        aria-pressed={mode === 'merge'}
                        onClick={() => setMode('merge')}
                      >
                        <GitMerge size={16} aria-hidden="true" />
                        <strong>{t('prPreview.modeMerge')}</strong>
                        <em>{t('prPreview.modeMergeHint')}</em>
                        {current && <code className="prvw-into">{interp(t('prPreview.mergeInto'), { branch: current })}</code>}
                      </button>
                    </div>
                    {needsName && (
                      <label className="settings-field prvw-name">
                        <span className="settings-field-label">{t('prPreview.localBranchLabel')}</span>
                        <input
                          className="modal-input"
                          spellCheck={false}
                          value={localBranch}
                          onChange={(e) => {
                            setLocalBranch(e.target.value)
                            setTouchedBranchName(true)
                          }}
                        />
                      </label>
                    )}
                  </section>

                  {dirty > 0 && (
                    <div className="lci-notice warn prvw-dirty">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>{interp(t('prPreview.dirty'), { n: dirty })}</span>
                      <button className="cis-btn warn" onClick={() => void repoActions.stash(repoPath)}>
                        <Archive size={13} aria-hidden="true" /> {t('prPreview.stash')}
                      </button>
                    </div>
                  )}

                  {commands.length > 0 && (
                    <section className="prvw-section">
                      <span className="cis-caption">{t('prPreview.commandLabel')}</span>
                      <pre className="prvw-commands">{commands.join('\n')}</pre>
                    </section>
                  )}
                </>
              )}
            </div>
            <div className="prvw-footer">
              <span className="prvw-footer-hint">{t('prPreview.undoHint')}</span>
              <button className="cis-btn primary" onClick={apply} disabled={!ready}>
                {mode === 'merge' ? <GitMerge size={14} /> : <GitBranch size={14} />} {t('prPreview.apply')}
              </button>
            </div>
          </main>
        </div>
      )}
    </div>
  )
}

const GUIDE_STEPS: { titleKey: TranslationKey; textKey: TranslationKey }[] = [
  { titleKey: 'prPreview.howStep1Title', textKey: 'prPreview.howStep1' },
  { titleKey: 'prPreview.howStep2Title', textKey: 'prPreview.howStep2' },
  { titleKey: 'prPreview.howStep3Title', textKey: 'prPreview.howStep3' },
  { titleKey: 'prPreview.howStep4Title', textKey: 'prPreview.howStep4' }
]

/** What the page is for and how to go through it — shown until something is picked, then on demand. */
function PrPreviewGuide({ source }: { source: Source }): React.JSX.Element {
  const t = useT()
  return (
    <section className="prvw-guide" aria-label={t('prPreview.howTitle')}>
      <div className="prvw-guide-head">
        <GitPullRequestArrow size={18} aria-hidden="true" />
        <div>
          <h2>{t('prPreview.howTitle')}</h2>
          <p>{t('prPreview.howLead')}</p>
        </div>
      </div>
      <ol className="prvw-steps">
        {GUIDE_STEPS.map((s, i) => (
          <li key={s.titleKey}>
            <span className="prvw-step-n" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <strong>{t(s.titleKey)}</strong>
              <p>{i === 0 && source === 'branch' ? t('prPreview.howStep1Branch') : t(s.textKey)}</p>
            </div>
          </li>
        ))}
      </ol>
      <button
        className="cis-link"
        onClick={() => useSettingsStore.getState().openPageTab({ type: 'help', page: 'pr-preview' })}
      >
        <BookOpen size={12} aria-hidden="true" /> {t('prPreview.howManual')}
      </button>
    </section>
  )
}
