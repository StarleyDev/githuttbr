import { useState } from 'react'
import { AlertTriangle, GitMerge, GitPullRequestArrow, Loader2, Play, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { MergePreviewEntry, RadarRebaseResult } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { repoActions, useRepoStore } from '../stores/repo'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'

type Strategy = 'merge' | 'rebase'

/**
 * What a merge or a rebase of `source` onto `target` would meet, found in the
 * object database: the merge is one real merge-tree, the rebase replays each
 * commit with merge-tree and reports the first that would stop. Nothing here
 * merges or rebases — the buttons hand over to the app's own flows, which ask
 * first.
 */
export function RadarSimulateModal({
  repoPath,
  source,
  target,
  high,
  medium
}: {
  repoPath: string
  source: string
  target: string
  /** The radar's own counts for this pair, for the "files to watch" note. */
  high: number
  medium: number
}): React.JSX.Element {
  const t = useT()
  const closeModal = useUIStore((s) => s.closeModal)
  const openModal = useUIStore((s) => s.openModal)
  const toast = useUIStore((s) => s.toast)
  const repo = useRepoStore((s) => s.repos[repoPath])
  const current = repo?.branches.current ?? ''
  const sourceIsLocal = !!repo?.branches.locals.some((b) => b.name === source)

  const [strategy, setStrategy] = useState<Strategy>('merge')
  const [busy, setBusy] = useState(false)
  const [merge, setMerge] = useState<MergePreviewEntry | null>(null)
  const [rebase, setRebase] = useState<RadarRebaseResult | null>(null)

  const run = async (): Promise<void> => {
    setBusy(true)
    try {
      if (strategy === 'merge') {
        const r = await gitApi.mergePreview(repoPath, target, [source])
        setMerge(r.entries[0] ?? null)
      } else {
        setRebase(await gitApi.simulateRebase(repoPath, source, target))
      }
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const pick = (s: Strategy): void => setStrategy(s)

  // A merge lands on the checked-out branch, so it can start only from the target.
  const canMerge = current === target
  const startMerge = (): void => openModal({ kind: 'merge-options', repoPath, source })
  const startRebase = (): void =>
    openModal({
      kind: 'confirm',
      title: t('radar.sim.rebaseConfirmTitle'),
      message: interp(t(current === source ? 'radar.sim.rebaseConfirm' : 'radar.sim.rebaseConfirmSwitch'), { source, target }),
      confirmLabel: t('radar.sim.startRebase'),
      onConfirm: () => {
        if (current === source) void repoActions.rebase(repoPath, target, true)
        else void repoActions.rebaseOnto(repoPath, source, target, true)
      }
    })

  const commands =
    strategy === 'merge'
      ? [`git switch ${target}`, `git merge ${source}`] // i18n-ignore git commands
      : [`git switch ${source}`, `git rebase ${target}`, 'git push --force-with-lease'] // i18n-ignore git commands

  return (
    <div className="crp-sim">
      <h3>
        <GitMerge size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />
        {t('radar.sim.title')}
      </h3>
      <p className="settings-hint">{interp(t('radar.sim.intro'), { source, target })}</p>

      <div className="crp-sim-choices">
        <button className={`crp-sim-choice ${strategy === 'merge' ? 'active' : ''}`} aria-pressed={strategy === 'merge'} onClick={() => pick('merge')}>
          <span className="crp-sim-choice-head">
            <GitMerge size={14} />
            <span className="crp-sim-choice-title">{interp(t('radar.sim.merge'), { source, target })}</span>
            <span className="crp-badge safe">{t('radar.sim.nonDestructive')}</span>
          </span>
          <span className="crp-muted">{t('radar.sim.mergeHint')}</span>
        </button>
        <button className={`crp-sim-choice ${strategy === 'rebase' ? 'active' : ''}`} aria-pressed={strategy === 'rebase'} onClick={() => pick('rebase')}>
          <span className="crp-sim-choice-head">
            <GitPullRequestArrow size={14} />
            <span className="crp-sim-choice-title">{interp(t('radar.sim.rebase'), { source, target })}</span>
            <span className="crp-badge high">{t('radar.sim.rewrites')}</span>
          </span>
          <span className="crp-muted">{t('radar.sim.rebaseHint')}</span>
        </button>
      </div>

      {strategy === 'merge' ? (
        <div className="crp-reason safe">
          <ShieldCheck size={15} />
          <p>{t('radar.sim.mergeNote')}</p>
        </div>
      ) : (
        <div className="crp-reason high">
          <ShieldAlert size={15} />
          <p>{interp(t('radar.sim.rebaseNote'), { source })}</p>
        </div>
      )}

      <div className="crp-reason medium">
        <AlertTriangle size={15} />
        <div>
          <div className="crp-reason-title">{t('radar.sim.hotspotTitle')}</div>
          <p>{interp(t('radar.sim.hotspotNote'), { high, medium, source, target })}</p>
        </div>
      </div>

      {strategy === 'merge' && merge && (
        <div className="crp-sim-result">
          <div className="crp-card-head">
            <span>{t('radar.sim.resultTitle')}</span>
            <span className={`crp-badge ${merge.status === 'conflict' ? 'high' : merge.status === 'error' ? 'medium' : 'safe'}`}>
              {merge.status === 'conflict'
                ? interp(t(merge.files.length === 1 ? 'radar.conflictFilesOne' : 'radar.conflictFiles'), { n: merge.files.length })
                : t(`radar.status.${merge.status}` as 'radar.status.clean')}
            </span>
          </div>
          {merge.files.map((f) => (
            <div key={f} className="crp-sim-file mono">
              <AlertTriangle size={12} /> {f}
            </div>
          ))}
          {merge.message && <div className="crp-row-message">{merge.message}</div>}
        </div>
      )}

      {strategy === 'rebase' && rebase && (
        <div className="crp-sim-result">
          <div className="crp-card-head">
            <span>{t('radar.sim.resultTitle')}</span>
            <span className={`crp-badge ${rebase.status === 'error' ? 'medium' : rebase.stoppedAt ? 'high' : 'safe'}`}>
              {rebase.status === 'error'
                ? t('radar.sim.failed')
                : rebase.stoppedAt
                  ? interp(t('radar.sim.stops'), { n: rebase.applied + 1, total: rebase.total })
                  : interp(t(rebase.applied === 1 ? 'radar.sim.replaysOne' : 'radar.sim.replays'), { n: rebase.applied })}
            </span>
          </div>
          {rebase.status === 'error' ? (
            <div className="crp-row-message">{rebase.message}</div>
          ) : rebase.stoppedAt ? (
            <>
              <div className="crp-sim-stop">
                <span className="mono crp-sha">{rebase.stoppedAt.sha.slice(0, 7)}</span> {rebase.stoppedAt.subject}
              </div>
              {rebase.stoppedAt.files.map((f) => (
                <div key={f} className="crp-sim-file mono">
                  <AlertTriangle size={12} /> {f}
                </div>
              ))}
              <p className="crp-muted">{t('radar.sim.stopNote')}</p>
            </>
          ) : (
            <p className="crp-muted">{t(rebase.total ? 'radar.sim.cleanReplay' : 'radar.sim.nothingToReplay')}</p>
          )}
          {rebase.skipped > 0 && <p className="crp-muted">{interp(t(rebase.skipped === 1 ? 'radar.sim.skippedOne' : 'radar.sim.skipped'), { n: rebase.skipped })}</p>}
          {rebase.capped && <p className="crp-muted">{interp(t('radar.sim.capped'), { n: rebase.applied })}</p>}
        </div>
      )}

      <div className="crp-sim-commands">
        <span className="modal-label">{t('radar.sim.commands')}</span>
        <pre className="mergeopt-preview">{commands.join('\n')}</pre>
        <span className="modal-hint">{t('radar.sim.commandsHint')}</span>
      </div>

      <div className="modal-actions">
        <button className="btn ghost" type="button" onClick={closeModal}>
          {t('common.close')}
        </button>
        {/* The real operation is a secondary step, open only once this dialog
            has shown what it would meet; the flows it hands over to ask again. */}
        {strategy === 'merge' ? (
          <button
            className="btn"
            type="button"
            disabled={!merge || !canMerge}
            title={!merge ? t('radar.sim.runFirst') : canMerge ? undefined : interp(t('radar.sim.checkoutTarget'), { target })}
            onClick={startMerge}
          >
            <GitMerge size={13} /> {t('radar.sim.startMerge')}
          </button>
        ) : (
          <button
            className="btn"
            type="button"
            disabled={!rebase || !sourceIsLocal || !current}
            title={!rebase ? t('radar.sim.runFirst') : sourceIsLocal ? undefined : t('radar.sim.localOnly')}
            onClick={startRebase}
          >
            <GitPullRequestArrow size={13} /> {t('radar.sim.startRebase')}
          </button>
        )}
        <button className="btn primary" type="button" disabled={busy} onClick={() => void run()}>
          {busy ? <Loader2 size={13} className="spin" /> : <Play size={13} />} {t('radar.sim.run')}
        </button>
      </div>
    </div>
  )
}
