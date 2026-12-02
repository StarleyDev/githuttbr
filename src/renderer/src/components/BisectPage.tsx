import { useCallback, useEffect, useState } from 'react'
import {
  Bug,
  Check,
  X,
  SkipForward,
  Loader2,
  Crosshair,
  Play,
  Square,
  Terminal,
  GitCommitHorizontal,
  LocateFixed
} from 'lucide-react'
import type { BisectLogEntry, BisectStatus, PageContent } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useRepoStore } from '../stores/repo'
import { useT, interp, type TranslationKey } from '../i18n'
import { leaveToolPage } from '../lib/toolPages'
import { EMPTY_BISECT_RUN, useBisectRunStore } from '../stores/bisectRun'
import { ToolPageShell } from './ToolPageShell'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

const EMPTY: BisectStatus = {
  inProgress: false,
  needGood: false,
  needBad: false,
  currentSha: '',
  currentSubject: '',
  remainingSteps: -1,
  finished: false,
  firstBadSha: '',
  firstBadSubject: ''
}

const TERM_LABELS: Record<BisectLogEntry['term'], TranslationKey> = {
  good: 'bisect.termGood',
  bad: 'bisect.termBad',
  skip: 'bisect.termSkip'
}

/**
 * Bisect as a page of the repository (formerly the `bisect` dialog). A bisect
 * is a session, not a decision: between two verdicts you look at the graph,
 * run the app, read the terminal. As a page it stays in the page bar for as
 * long as the search lasts, with the verdicts so far on the left and the
 * commit to test now on the right.
 */
export function BisectPage({ page }: { page: Extract<PageContent, { type: 'bisect' }> }): React.JSX.Element {
  const { repoPath } = page
  const toast = useUIStore((s) => s.toast)
  const t = useT()
  const sideWidth = useSidePaneWidth('bisect')

  const [status, setStatus] = useState<BisectStatus>(EMPTY)
  const [log, setLog] = useState<BisectLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [goodRev, setGoodRev] = useState('')
  // `git bisect run`: one command, run at every step, judged by its exit code.
  const [command, setCommand] = useState('')
  const session = useBisectRunStore((s) => s.runs[repoPath]) ?? EMPTY_BISECT_RUN
  const { running, output } = session
  const [scripts, setScripts] = useState<string[]>([])

  const reloadLog = useCallback(async (): Promise<void> => {
    setLog(await gitApi.bisectLog(repoPath).catch(() => []))
  }, [repoPath])

  const refreshRepo = useCallback(async (): Promise<void> => {
    await Promise.all([useRepoStore.getState().refresh(repoPath), reloadLog()])
  }, [repoPath, reloadLog])

  // Wrap a bisect call: set busy, apply the new status, refresh the graph (HEAD moves).
  const run = useCallback(
    async (fn: () => Promise<BisectStatus>): Promise<void> => {
      setBusy(true)
      try {
        const next = await fn()
        setStatus(next)
        await refreshRepo()
      } catch (err) {
        toast('error', err instanceof Error ? err.message : String(err))
      } finally {
        setBusy(false)
      }
    },
    [refreshRepo, toast]
  )

  useEffect(() => {
    let cancelled = false
    void Promise.all([gitApi.bisectStatus(repoPath), gitApi.bisectLog(repoPath)])
      .then(([s, l]) => {
        if (cancelled) return
        setStatus(s)
        setLog(l)
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [repoPath])


  // Offer this project's own test commands rather than guessing at one.
  useEffect(() => {
    void gitApi
      .fileContent(repoPath, 'package.json')
      .then((raw) => {
        const parsed = JSON.parse(raw) as { scripts?: Record<string, string> }
        setScripts(Object.keys(parsed.scripts ?? {}).filter((name) => /test|check|lint|build/.test(name)))
      })
      .catch(() => setScripts([]))
  }, [repoPath])

  // The run streams into the session store, so leaving the page neither stops
  // it nor loses its output; a page opened while it runs shows it running.
  const runScript = async (): Promise<void> => {
    try {
      const next = await useBisectRunStore.getState().startBisectRun(repoPath, command)
      setStatus(next)
      await refreshRepo()
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    }
  }

  const start = (): Promise<void> => run(() => gitApi.bisectStart(repoPath))
  const mark = (term: 'good' | 'bad' | 'skip', rev?: string): Promise<void> =>
    run(() => gitApi.bisectMark(repoPath, term, rev))
  const reset = async (): Promise<void> => {
    setBusy(true)
    try {
      await gitApi.bisectReset(repoPath)
      await refreshRepo()
      setStatus(EMPTY)
      useBisectRunStore.getState().clearBisectRun(repoPath)
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }
  const showInGraph = (sha: string): void => {
    useUIStore.getState().requestScrollTo(sha)
    leaveToolPage('bisect', repoPath)
  }

  const seeding = status.inProgress && (status.needGood || status.needBad)
  const narrowing = status.inProgress && !seeding && !status.finished

  const meta = status.finished ? (
    <span className="tool-chip ok">{t('bisect.foundTitle')}</span>
  ) : narrowing && status.remainingSteps >= 0 ? (
    <span className="tool-chip">
      {interp(t(status.remainingSteps === 1 ? 'bisect.stepsLeftOne' : 'bisect.stepsLeftMany'), {
        n: status.remainingSteps
      })}
    </span>
  ) : null

  const actions = status.inProgress ? (
    <button className="cis-btn danger" onClick={reset} disabled={busy || running}>
      {status.finished ? t('bisect.finish') : t('bisect.abort')}
    </button>
  ) : null

  return (
    <ToolPageShell
      repoPath={repoPath}
      icon={<Bug size={15} aria-hidden="true" />}
      title={t('bisect.title')}
      meta={meta}
      actions={actions}
      className="bisect-page"
    >
      {loading ? (
        <div className="bisect-empty tool-pad">
          <Loader2 size={15} className="spin" /> {t('bisect.loading')}
        </div>
      ) : !status.inProgress ? (
        <div className="tool-intro">
          <Crosshair size={22} className="ci-runs-icon" aria-hidden="true" />
          <h2>{t('bisect.idleTitle')}</h2>
          <p>{t('bisect.intro')}</p>
          <ol className="tool-steps">
            <li>{t('bisect.how1')}</li>
            <li>{t('bisect.how2')}</li>
            <li>{t('bisect.how3')}</li>
          </ol>
          <button className="cis-btn primary" onClick={start} disabled={busy}>
            {busy ? <Loader2 size={13} className="spin" /> : <Crosshair size={14} />} {t('bisect.start')}
          </button>
        </div>
      ) : (
        <div className="cis-split">
          <aside className="cis-list-pane" style={{ width: sideWidth }} aria-label={t('bisect.stepsTitle')}>
            <div className="cis-list-head">
              <span className="cis-caption">{t('bisect.stepsTitle')}</span>
            </div>
            <div className="cis-list-scroll">
              {log.length === 0 && !narrowing ? (
                <div className="cis-empty">
                  <p>{t('bisect.noSteps')}</p>
                </div>
              ) : (
                <ol className="cis-list bisect-log">
                  {log.map((e, i) => (
                    <li key={`${e.sha}-${i}`} className="bisect-log-row">
                      <span className={`bisect-term ${e.term}`}>{t(TERM_LABELS[e.term])}</span>
                      <span className="bisect-log-subject" title={e.subject}>
                        {e.subject}
                      </span>
                      <button className="bisect-log-sha" title={t('bisect.showInGraph')} onClick={() => showInGraph(e.sha)}>
                        {e.sha.slice(0, 7)}
                      </button>
                    </li>
                  ))}
                  {narrowing && status.currentSha && (
                    <li className="bisect-log-row current">
                      <span className="bisect-term testing">{t('bisect.termTesting')}</span>
                      <span className="bisect-log-subject" title={status.currentSubject}>
                        {status.currentSubject}
                      </span>
                      <code className="bisect-log-sha">{status.currentSha.slice(0, 7)}</code>
                    </li>
                  )}
                </ol>
              )}
            </div>
          </aside>
          <SidePaneHandle pane="bisect" />
          <main className="cis-detail">
            <div className="tool-detail-scroll">
              {status.finished ? (
                <div className="bisect-stage">
                  <div className="bisect-result">
                    <Crosshair size={15} />
                    <div>
                      <strong>{t('bisect.foundTitle')}</strong>
                      <div className="bisect-result-sha">
                        <code>{status.firstBadSha.slice(0, 10)}</code> {status.firstBadSubject}
                      </div>
                    </div>
                  </div>
                  <div className="tool-row">
                    <button className="cis-btn" onClick={() => showInGraph(status.firstBadSha)}>
                      <LocateFixed size={13} aria-hidden="true" /> {t('bisect.showInGraph')}
                    </button>
                    <button className="cis-btn primary" onClick={reset} disabled={busy}>
                      {busy ? <Loader2 size={13} className="spin" /> : null} {t('bisect.finish')}
                    </button>
                  </div>
                </div>
              ) : seeding ? (
                <div className="bisect-stage">
                  <p className="bisect-step">{status.needBad ? t('bisect.step1') : t('bisect.step2')}</p>
                  {status.needBad && (
                    <button className="btn bad" onClick={() => mark('bad')} disabled={busy}>
                      <X size={14} /> {t('bisect.currentBad')}
                    </button>
                  )}
                  {status.needGood && (
                    <div className="bisect-goodseed">
                      <input
                        className="modal-input"
                        autoFocus
                        placeholder={t('bisect.goodPlaceholder')}
                        value={goodRev}
                        onChange={(e) => setGoodRev(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && goodRev.trim()) void mark('good', goodRev.trim())
                        }}
                      />
                      <button
                        className="btn good"
                        onClick={() => mark('good', goodRev.trim())}
                        disabled={busy || !goodRev.trim()}
                      >
                        <Check size={14} /> {t('bisect.markGood')}
                      </button>
                    </div>
                  )}
                </div>
              ) : narrowing ? (
                <div className="bisect-stage">
                  <div className="bisect-candidate">
                    <span className="bisect-testing">{t('bisect.testing')}</span>
                    <GitCommitHorizontal size={14} aria-hidden="true" />
                    <code>{status.currentSha.slice(0, 10)}</code>
                    <span className="bisect-cand-subject" title={status.currentSubject}>
                      {status.currentSubject}
                    </span>
                  </div>
                  <p className="bisect-step">{t('bisect.instruction')}</p>
                  <div className="bisect-verdict">
                    <button className="btn good" onClick={() => mark('good')} disabled={busy || running}>
                      <Check size={14} /> {t('bisect.good')}
                    </button>
                    <button className="btn bad" onClick={() => mark('bad')} disabled={busy || running}>
                      <X size={14} /> {t('bisect.bad')}
                    </button>
                    <button
                      className="btn ghost"
                      onClick={() => mark('skip')}
                      disabled={busy || running}
                      title={t('bisect.skipTitle')}
                    >
                      <SkipForward size={14} /> {t('bisect.skip')}
                    </button>
                  </div>
                  <div className="bisect-auto">
                    <div className="bisect-auto-head">
                      <Terminal size={13} /> {t('bisect.autoTitle')}
                    </div>
                    <p className="settings-hint">{t('bisect.autoHint')}</p>
                    {scripts.length > 0 && (
                      <div className="bisect-scripts">
                        {scripts.slice(0, 6).map((name) => {
                          const cmd = `npm run ${name}` // i18n-ignore a shell command, not copy
                          return (
                            <button key={name} className="btn ghost tiny" onClick={() => setCommand(cmd)}>
                              {cmd}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    <div className="bisect-auto-row">
                      <input
                        className="modal-input"
                        value={command}
                        spellCheck={false}
                        placeholder="npm test" // i18n-ignore an example shell command
                        onChange={(e) => setCommand(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && command.trim() && !running) void runScript()
                        }}
                      />
                      {running ? (
                        <button className="btn ghost" onClick={() => void gitApi.bisectCancel(repoPath)}>
                          <Square size={13} /> {t('bisect.stop')}
                        </button>
                      ) : (
                        <button className="btn primary" disabled={!command.trim() || busy} onClick={() => void runScript()}>
                          <Play size={13} /> {t('bisect.runIt')}
                        </button>
                      )}
                    </div>
                    {output && <pre className="bisect-output">{output}</pre>}
                  </div>
                </div>
              ) : null}
            </div>
          </main>
        </div>
      )}
    </ToolPageShell>
  )
}
