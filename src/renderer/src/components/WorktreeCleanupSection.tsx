import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Eraser, FolderGit2, FolderOpen, Loader2, Network, Trash2 } from 'lucide-react'
import { useT, interp } from '../i18n'
import { repoActions, showCommitInRepo } from '../stores/repo'
import { shellApi } from '../infrastructure/api'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { tabRepos, type WorktreeCleanupCandidate } from '../../../shared/types'
import {
  getDefaultWorktreeSelection,
  getWorktreeCleanupRequests,
  getWorktreeCleanupRows,
  getWorktreeConfirmSummary,
  getWorktreeFolderName,
  getWorktreeHoldKey,
  type WorktreeCleanupRow
} from '../lib/worktreeCleanup'

/**
 * The branch cleanup page's worktree section. A linked worktree holds its
 * branch out of the branch list, so a merged pull request checked out in a
 * worktree would never show up anywhere as done: here it does, worktree and
 * branch together. Missing folders get Forget. Nothing renders when there is
 * nothing to show.
 */
export function WorktreeCleanupSection({
  repoPath,
  worktrees,
  disabled,
  onChanged,
  grow = 1,
  activePath,
  onActivate
}: {
  repoPath: string
  worktrees: WorktreeCleanupCandidate[]
  disabled: boolean
  onChanged: () => void
  /** Its share of the list pane's height, beside the branch list's (`flex-grow`). */
  grow?: number
  /** The worktree the page's inspector shows, if any. */
  activePath: string | null
  onActivate: (path: string) => void
}): React.JSX.Element | null {
  const t = useT()
  const openModal = useUIStore((s) => s.openModal)
  const tabs = useSettingsStore((s) => s.settings.tabs)
  // Folders open in a tab, as one string so an unrelated settings write does
  // not rebuild the rows.
  const openKey = useMemo(() => tabs.flatMap((tab) => tabRepos(tab).map((r) => r.path)).join('\n'), [tabs])
  const { removable, missing } = useMemo(
    () => getWorktreeCleanupRows(worktrees, new Set(openKey.split('\n').filter(Boolean))),
    [worktrees, openKey]
  )
  const [selected, setSelected] = useState<Set<string>>(() => getDefaultWorktreeSelection(removable))
  // A new scan resets the ticks to the recommendation: a worktree that changed
  // since must not stay ticked on the strength of what it was.
  useEffect(() => setSelected(getDefaultWorktreeSelection(removable)), [removable])
  const [busy, setBusy] = useState(false)

  if (!removable.length && !missing.length) return null

  const requests = getWorktreeCleanupRequests(removable, selected)
  const toggle = (path: string): void =>
    setSelected((cur) => {
      const next = new Set(cur)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })

  const runRemove = async (): Promise<void> => {
    setBusy(true)
    try {
      await repoActions.removeCleanupWorktrees(repoPath, requests)
    } finally {
      setBusy(false)
      onChanged()
    }
  }

  const confirmRemove = (): void => {
    if (!requests.length || busy || disabled) return
    const summary = getWorktreeConfirmSummary(removable, selected)
    openModal({
      kind: 'confirm',
      danger: true,
      wide: true,
      icon: (
        <span className="bcp-confirm-icon" aria-hidden="true">
          <AlertTriangle size={15} />
        </span>
      ),
      title:
        summary.worktrees === 1
          ? t('worktreeCleanup.confirmTitleOne')
          : interp(t('worktreeCleanup.confirmTitle'), { count: summary.worktrees }),
      message: '',
      body: (
        <div className="wtc-confirm">
          <p className="wtc-confirm-warn">{t('worktreeCleanup.confirmIgnored')}</p>
          {summary.branches > 0 && <p>{interp(t('worktreeCleanup.confirmBranches'), { count: summary.branches })}</p>}
          {summary.keptBranches.length > 0 && (
            <p>{interp(t('worktreeCleanup.confirmKept'), { branches: summary.keptBranches.join(', ') })}</p>
          )}
          <p className="wtc-confirm-undo">{t('worktreeCleanup.confirmUndo')}</p>
        </div>
      ),
      confirmLabel: t('worktreeCleanup.confirmOk'),
      onConfirm: () => void runRemove()
    })
  }

  const forgetMissing = async (): Promise<void> => {
    setBusy(true)
    try {
      await repoActions.worktreePrune(repoPath, missing.length)
    } finally {
      setBusy(false)
      onChanged()
    }
  }

  const chips = (row: WorktreeCleanupRow): React.JSX.Element[] => {
    const w = row.worktree
    const out: React.JSX.Element[] = []
    if (w.gone) out.push(<span key="gone" className="badge bcp-chip cleanup-gone">{t('worktreeCleanup.chipGone')}</span>)
    if (w.merged) out.push(<span key="merged" className="badge bcp-chip cleanup-merged">{t('worktreeCleanup.chipMerged')}</span>)
    if (w.uniqueCommits > 0) {
      out.push(
        <span key="unique" className="badge bcp-chip cleanup-risky" title={t('worktreeCleanup.chipUniqueTitle')}>
          {interp(t('worktreeCleanup.chipUnique'), { count: `${w.uniqueCommits}${w.uniqueCapped ? '+' : ''}` })}
        </span>
      )
    }
    if (row.hold) {
      out.push(
        <span key="hold" className="badge bcp-chip cleanup-hold" title={w.lockReason ?? t(getWorktreeHoldKey(row.hold))}>
          {row.hold === 'changes'
            ? interp(t('worktreeCleanup.chipChanges'), { count: w.changes })
            : t(row.hold === 'locked' ? 'worktreeCleanup.chipLocked' : 'worktreeCleanup.chipOpen')}
        </span>
      )
    }
    return out
  }

  const off = busy || disabled
  return (
    <section className="wtc" aria-label={t('worktreeCleanup.title')} style={{ flexGrow: grow }}>
      <header className="wtc-head">
        <span className="wtc-title">
          <FolderGit2 size={13} aria-hidden="true" />
          <b>{t('worktreeCleanup.title')}</b>
        </span>
        <span className="wtc-hint">{t('worktreeCleanup.hint')}</span>
      </header>
      <div className="wtc-rows">
        {removable.map((row) => {
          const w = row.worktree
          return (
            <div
              key={w.path}
              className={`bcp-row wtc-row ${row.hold ? 'held' : ''} ${w.path === activePath ? 'active' : ''}`}
              data-worktree={getWorktreeFolderName(w.path)}
              title={row.hold ? t(getWorktreeHoldKey(row.hold)) : w.path}
              onClick={() => onActivate(w.path)}
            >
              <input
                type="checkbox"
                checked={row.hold === null && selected.has(w.path)}
                disabled={off || row.hold !== null}
                aria-label={interp(t('worktreeCleanup.toggle'), { worktree: getWorktreeFolderName(w.path) })}
                onClick={(e) => e.stopPropagation()}
                onChange={() => toggle(w.path)}
              />
              <span className={`bcp-dot ${row.hold ? 'bucket-stale' : row.deletesBranch ? 'bucket-safe' : 'bucket-risky'}`} aria-hidden="true" />
              <span className="bcp-row-text">
                {/* i18n-ignore git branch name or short sha */}
                <span className="bcp-row-name">{w.branch ?? w.head.slice(0, 7)}</span>
                <span className="bcp-row-tip">
                  <span className="bcp-mono">{getWorktreeFolderName(w.path)}</span>
                  {w.subject ? ` · ${w.subject}` : ''}
                </span>
              </span>
              <span className="bcp-chips">{chips(row)}</span>
              <span />
            </div>
          )
        })}
      </div>
      <footer className="wtc-foot">
        {missing.length > 0 && (
          <button
            className="btn ghost small"
            type="button"
            disabled={off}
            title={missing.map((m) => m.path).join('\n')}
            onClick={() => void forgetMissing()}
          >
            <Eraser size={12} />
            {interp(t('worktreeCleanup.forget'), { count: missing.length })}
          </button>
        )}
        <span className="bcp-grow" />
        {removable.length > 0 && (
          <button className="btn danger small wtc-remove" type="button" disabled={off || !requests.length} onClick={confirmRemove}>
            {busy ? <Loader2 size={12} className="spin" /> : <Trash2 size={12} />}
            {requests.length === 1
              ? t('worktreeCleanup.removeOne')
              : interp(t('worktreeCleanup.removeMany'), { count: requests.length })}
          </button>
        )}
      </footer>
    </section>
  )
}

/**
 * The page's inspector for one worktree: what it holds, what removing it does
 * to the folder and to the branch, and why it is held back when it is. Only
 * what the scan already read — no git call of its own.
 */
export function WorktreeInspector({
  repoPath,
  worktree: w,
  openPaths
}: {
  repoPath: string
  worktree: WorktreeCleanupCandidate
  openPaths: Set<string>
}): React.JSX.Element {
  const t = useT()
  const [row] = getWorktreeCleanupRows([w], openPaths).removable
  const sha7 = w.head.slice(0, 7)
  const verdict = !row
    ? { tone: 'stale', title: t('worktreeCleanup.verdictMissingTitle'), body: t('worktreeCleanup.verdictMissingBody') }
    : row.hold
      ? { tone: 'stale', title: t('worktreeCleanup.verdictHeldTitle'), body: t(getWorktreeHoldKey(row.hold)) }
      : row.deletesBranch
        ? { tone: 'safe', title: t('worktreeCleanup.verdictGoesTitle'), body: t('worktreeCleanup.verdictGoesBody') }
        : {
            tone: 'risky',
            title: t('worktreeCleanup.verdictKeepsTitle'),
            body: interp(t('worktreeCleanup.verdictKeepsBody'), { count: w.uniqueCommits })
          }
  const yesNo = (v: boolean): string => t(v ? 'common.yes' : 'common.no')
  return (
    <>
      <div className="bcp-insp-head">
        <div className="bcp-insp-title">
          {/* i18n-ignore git branch name or short sha */}
          <h2 className="bcp-mono" title={w.path}>{w.branch ?? sha7}</h2>
          {w.gone && <span className="badge bcp-chip cleanup-gone">{t('worktreeCleanup.chipGone')}</span>}
          {w.merged && <span className="badge bcp-chip cleanup-merged">{t('worktreeCleanup.chipMerged')}</span>}
          <span className="bcp-grow" />
          {!w.missing && (
            <button className="btn ghost bcp-btn" type="button" onClick={() => void shellApi.revealInFolder(w.path)}>
              <FolderOpen size={13} /> {t('worktreeCleanup.revealFolder')}
            </button>
          )}
          <button className="btn ghost bcp-btn" type="button" onClick={() => showCommitInRepo(repoPath, w.head)}>
            <Network size={13} /> {t('branchCleanup.showInGraph')}
          </button>
        </div>
      </div>
      <div className="bcp-insp-body">
        <div className={`bcp-verdict tone-${verdict.tone}`}>
          {verdict.tone === 'safe' ? null : <AlertTriangle size={16} aria-hidden="true" />}
          <div>
            <b>{verdict.title}</b>
            <span>{verdict.body}</span>
          </div>
        </div>
        <dl className="bcp-facts">
          <dt>{t('worktreeCleanup.factFolder')}</dt>
          <dd className="bcp-mono">{w.path}</dd>
          <dt>{t('branchCleanup.factTip')}</dt>
          <dd>
            <code className="bcp-mono">{sha7}</code> {w.subject}
          </dd>
          <dt>{t('worktreeCleanup.factMerged')}</dt>
          <dd>{w.mergedInto ? <span className="bcp-mono">{w.mergedInto}</span> : yesNo(false)}</dd>
          <dt>{t('worktreeCleanup.factGone')}</dt>
          <dd>{yesNo(w.gone)}</dd>
          <dt>{t('worktreeCleanup.factChanges')}</dt>
          <dd className={w.changes > 0 ? 'bcp-warn' : undefined}>{w.missing ? '—' : String(w.changes)}</dd>
          <dt>{t('worktreeCleanup.factUnique')}</dt>
          <dd className={w.uniqueCommits > 0 ? 'bcp-warn' : undefined}>
            {`${w.uniqueCommits}${w.uniqueCapped ? '+' : ''}`}
          </dd>
          <dt>{t('worktreeCleanup.factLock')}</dt>
          <dd>{w.locked ? (w.lockReason ?? yesNo(true)) : yesNo(false)}</dd>
          <dt>{t('worktreeCleanup.factGoes')}</dt>
          <dd>
            {w.missing
              ? t('worktreeCleanup.factGoesRecord')
              : t(row?.deletesBranch ? 'worktreeCleanup.factGoesBoth' : 'worktreeCleanup.factGoesFolder')}
          </dd>
          <dt>{t('branchCleanup.factUndo')}</dt>
          <dd>{t(w.missing ? 'worktreeCleanup.factUndoNone' : 'worktreeCleanup.factUndo')}</dd>
        </dl>
      </div>
    </>
  )
}
