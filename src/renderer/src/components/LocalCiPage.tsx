import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import {
  Copy,
  ExternalLink,
  FileCode2,
  FlaskConical,
  FolderGit2,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  Square,
  TerminalSquare,
  TriangleAlert
} from 'lucide-react'
import type { PageContent } from '../../../shared/types'
import type { LocalCiStatus, LocalCiWorkflow } from '../../../shared/localCi'
import { localCiApi } from '../infrastructure/api'
import { useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { EMPTY_LOCAL_CI_SESSION, listenToLocalCiOutput, useLocalCiStore } from '../stores/localCi'
import { useT, interp, type TranslationKey } from '../i18n'
import { getFirstFailure, parseActOutput, parseWorkflowTriggers, type LocalCiFocus } from '../lib/localCiOutput'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { LocalCiSide } from './LocalCiSide'
import { LocalCiConsole } from './LocalCiConsole'
import { LocalCiWorkflowView } from './LocalCiWorkflowView'
import { LocalCiRange } from './LocalCiRange'
import { LocalCiStatusCards } from './LocalCiStatusCards'

type LocalCiPageContent = Extract<PageContent, { type: 'local-ci' }>
type DetailTab = 'console' | 'yaml' | 'range'

const DETAIL_TABS: { id: DetailTab; labelKey: TranslationKey; Icon: typeof TerminalSquare }[] = [
  { id: 'console', labelKey: 'localCi.tabConsole', Icon: TerminalSquare },
  { id: 'yaml', labelKey: 'localCi.tabYaml', Icon: FileCode2 },
  { id: 'range', labelKey: 'localCi.tabRange', Icon: Layers }
]

/**
 * Local CI as a page of the repository (formerly the `local-ci` modal): the
 * repository's GitHub Actions workflows run on this machine with act. The bar
 * picks a workflow and runs it; a strip of cards says what runs it; the side
 * column holds the current run's jobs and steps, or the verdicts recorded so
 * far; the right side shows the console, the workflow file, or a range run.
 */
export function LocalCiPage({ page }: { page: LocalCiPageContent }): React.JSX.Element {
  const t = useT()
  const { repoPath } = page
  const sideWidth = useSidePaneWidth('localCi')
  const enabled = useSettingsStore((s) => s.settings.localCiEnabled)
  const update = useSettingsStore((s) => s.update)
  const branch = useRepoStore((s) => s.repos[repoPath]?.branches.current) ?? ''
  const commits = useRepoStore((s) => s.repos[repoPath]?.commits)
  const status = useRepoStore((s) => s.repos[repoPath]?.status)
  const stored = useLocalCiStore((s) => s.sessions[repoPath])
  const session = stored ?? EMPTY_LOCAL_CI_SESSION
  const { setLocalCiSession, startLocalCiRun, stopLocalCiRun } = useLocalCiStore.getState()

  const [tools, setTools] = useState<LocalCiStatus | null>(null)
  const [workflows, setWorkflows] = useState<LocalCiWorkflow[] | null>(null)
  const [checking, setChecking] = useState(false)
  const [detail, setDetail] = useState<DetailTab>(page.rev ? 'range' : 'console')
  const [focus, setFocus] = useState<LocalCiFocus | null>(null)

  useEffect(() => listenToLocalCiOutput(), [])

  const checkTools = async (): Promise<void> => {
    setChecking(true)
    try {
      const [st, ws] = await Promise.all([localCiApi.status(), localCiApi.workflows(repoPath)])
      setTools(st)
      setWorkflows(ws)
      const current = useLocalCiStore.getState().sessions[repoPath]?.workflow
      if (!current || !ws.some((w) => w.file === current)) {
        setLocalCiSession(repoPath, { workflow: ws[0]?.file ?? '' })
      }
    } finally {
      setChecking(false)
    }
  }
  useEffect(() => {
    void checkTools()
    // Only the repository decides; checkTools reads the rest when it runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath])

  // The verdicts feed the History tab: read them now, not only when the graph did.
  useEffect(() => {
    void localCiApi
      .verdicts(repoPath)
      .then((v) => useRepoStore.getState().patch(repoPath, { localCiVerdicts: v }))
      .catch(() => undefined)
  }, [repoPath])

  // "Run local CI on this commit" from the graph: a fresh page naming a commit
  // is a fresh request — the range tab, filled in for that one commit.
  useEffect(() => {
    if (!page.rev) return
    if (useLocalCiStore.getState().sessions[repoPath]?.sweepBusy) return
    setLocalCiSession(repoPath, { spec: page.rev, budget: 1, rows: null })
    setDetail('range')
    // Asked once: the saved page drops the commit, so coming back or a restart
    // does not refill the range over whatever was typed since.
    useSettingsStore.getState().replaceOpenPage(page, { type: 'local-ci', repoPath })
  }, [page, repoPath, setLocalCiSession])

  const headSha = useMemo(
    () => commits?.find((c) => c.refs.some((r) => r.startsWith('HEAD')))?.hash ?? null,
    [commits]
  )
  const dirty = status ? status.staged.length + status.unstaged.length + status.conflicted.length : 0

  // The parse follows the log at its own pace: a fast stream must not block typing in the search.
  const log = useDeferredValue(session.log)
  const output = useMemo(() => parseActOutput(log), [log])
  const failure = useMemo(() => getFirstFailure(output), [output])

  const [yaml, setYaml] = useState<{ file: string; text: string; truncated: boolean } | null>(null)
  useEffect(() => {
    if (!session.workflow) return
    let live = true
    localCiApi
      .workflowText(repoPath, session.workflow)
      .then((r) => live && setYaml({ file: session.workflow, ...r }))
      .catch(() => live && setYaml(null))
    return () => {
      live = false
    }
  }, [repoPath, session.workflow])
  const triggers = useMemo(
    () => (yaml && yaml.file === session.workflow ? parseWorkflowTriggers(yaml.text) : null),
    [yaml, session.workflow]
  )

  const ready = Boolean(enabled && tools?.act && tools?.docker)
  const busy = !!session.run?.running || session.sweepBusy
  const run = session.run
  const failed = !!run && !run.running && run.exit !== null && run.exit !== 0

  const startRun = (): void => {
    setFocus(null)
    setDetail('console')
    void startLocalCiRun(repoPath)
  }

  return (
    <div className="ci-runs-page lci-page">
      <header className="cis-bar">
        <div className="cis-title">
          <span className="cis-repo" title={repoPath}>
            <FolderGit2 size={14} aria-hidden="true" />
            <span>{repoPath.replace(/[\\/]+$/, '').split(/[\\/]/).pop()}</span>
          </span>
          <span className="cis-slash" aria-hidden="true">
            /
          </span>
          <h1>{t('localCi.title')}</h1>
        </div>
        {branch && (
          <span className="cis-branch wide" title={headSha ?? undefined}>
            <GitBranch size={12} aria-hidden="true" />
            <span>{branch}</span>
            {headSha && <code className="lci-sha">{headSha.slice(0, 7)}</code>}
          </span>
        )}
        {dirty > 0 && (
          <span className="lci-dirty" title={t('localCi.uncommittedHint')}>
            {interp(t('localCi.uncommitted'), { n: dirty })}
          </span>
        )}
        <span className="ci-runs-spacer" />
        {enabled && workflows && workflows.length > 0 && (
          <>
            <label className="cis-select">
              <FileCode2 size={12} aria-hidden="true" />
              <select
                aria-label={t('localCi.workflow')}
                title={t('localCi.workflow')}
                value={session.workflow}
                disabled={busy}
                onChange={(e) => setLocalCiSession(repoPath, { workflow: e.target.value, rows: null })}
              >
                {workflows.map((w) => (
                  <option key={w.file} value={w.file}>
                    {w.name === w.file ? w.file : `${w.name} · ${w.file}`}
                  </option>
                ))}
              </select>
            </label>
            {busy ? (
              <button className="cis-btn danger" onClick={() => stopLocalCiRun(repoPath)}>
                <Square size={12} fill="currentColor" /> {t('localCi.stop')}
              </button>
            ) : (
              <button className="cis-btn primary" disabled={!ready || !session.workflow} onClick={startRun}>
                <Play size={12} fill="currentColor" /> {t('localCi.runLocally')}
              </button>
            )}
          </>
        )}
        <button
          className="cil-icon-btn"
          onClick={() => void checkTools()}
          disabled={checking}
          aria-label={t('localCi.refresh')}
          title={t('localCi.refresh')}
        >
          <RefreshCw size={13} className={checking ? 'spin' : undefined} />
        </button>
      </header>

      {!enabled ? (
        <div className="lci-setup">
          <FlaskConical size={22} className="ci-runs-icon" aria-hidden="true" />
          <p className="settings-hint">{t('localCi.intro')}</p>
          <label className="snapshots-guard">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => update((s) => ({ ...s, localCiEnabled: e.target.checked }))}
            />
            {t('localCi.enable')}
          </label>
        </div>
      ) : (
        <>
          {tools && !tools.act && (
            <div className="lci-notice warn">
              <TriangleAlert size={14} aria-hidden="true" />
              <span>
                <b>{t('localCi.actMissing')}</b> {t('localCi.actInstallHint')}
              </span>
              {/* i18n-ignore CLI command, identical in every language */}
              <code>brew install act</code>
              <button
                className="cil-icon-btn"
                title={t('info.copy')}
                aria-label={t('info.copy')}
                onClick={() => void navigator.clipboard.writeText('brew install act')}
              >
                <Copy size={12} />
              </button>
              <button
                className="cis-btn"
                onClick={() => void window.api.openExternal('https://nektosact.com/installation/')}
              >
                <ExternalLink size={12} /> {t('localCi.actDocs')}
              </button>
            </div>
          )}
          {tools?.act && !tools.docker && (
            <div className="lci-notice warn">
              <TriangleAlert size={14} aria-hidden="true" /> <span>{t('localCi.dockerMissing')}</span>
            </div>
          )}
          {workflows && workflows.length === 0 ? (
            <p className="ci-runs-empty cis-pad">{t('localCi.noWorkflows')}</p>
          ) : (
            <>
              <LocalCiStatusCards tools={tools} triggers={triggers} run={run} />
              {failed && run && (
                <div className="lci-notice fail" role="status">
                  <TriangleAlert size={14} aria-hidden="true" />
                  <span>
                    {failure?.step
                      ? interp(t('localCi.failedAtStep'), { job: failure.job.name, step: failure.step.name })
                      : failure
                        ? interp(t('localCi.failedJob'), { job: failure.job.name })
                        : interp(t('localCi.failed'), { code: run.exit ?? '' })}
                  </span>
                  {failure && (
                    <button
                      className="cis-link"
                      onClick={() => {
                        setFocus({ job: failure.job.key, step: failure.step ? failure.job.steps.indexOf(failure.step) : null })
                        setDetail('console')
                      }}
                    >
                      {t('localCi.showFailure')}
                    </button>
                  )}
                  <span className="ci-runs-spacer" />
                  {!run.sha && (
                    <button className="cis-btn danger" disabled={!ready || busy} onClick={startRun}>
                      <RefreshCw size={12} /> {t('localCi.rerun')}
                    </button>
                  )}
                </div>
              )}
              <div className="cis-split">
                <aside className="cis-list-pane lci-side" style={{ width: sideWidth }} aria-label={t('localCi.title')}>
                  <LocalCiSide
                    repoPath={repoPath}
                    output={output}
                    run={run}
                    workflows={workflows ?? []}
                    focus={focus}
                    onFocus={(f) => {
                      setFocus(f)
                      setDetail('console')
                    }}
                    onRunAgainAt={(sha, workflow) => {
                      if (busy) return
                      setLocalCiSession(repoPath, {
                        spec: sha,
                        budget: 1,
                        rows: null,
                        ...(workflows?.some((w) => w.file === workflow) ? { workflow } : {})
                      })
                      setDetail('range')
                    }}
                  />
                </aside>
                <SidePaneHandle pane="localCi" />
                <main className="cis-detail">
                  <div className="cij-toolbar lci-tabs" role="tablist" aria-label={t('localCi.title')}>
                    <span className="cis-seg">
                      {DETAIL_TABS.map(({ id, labelKey, Icon }) => (
                        <button
                          key={id}
                          role="tab"
                          aria-selected={detail === id}
                          className={`cis-seg-btn${detail === id ? ' active' : ''}`}
                          onClick={() => setDetail(id)}
                        >
                          <Icon size={12} aria-hidden="true" /> {t(labelKey)}
                        </button>
                      ))}
                    </span>
                  </div>
                  {detail === 'console' && (
                    <LocalCiConsole
                      log={session.log}
                      output={output}
                      run={run}
                      focus={focus}
                      onClearFocus={() => setFocus(null)}
                    />
                  )}
                  {detail === 'yaml' && (
                    <LocalCiWorkflowView
                      workflow={session.workflow}
                      yaml={yaml && yaml.file === session.workflow ? yaml : null}
                    />
                  )}
                  {detail === 'range' && (
                    <LocalCiRange
                      repoPath={repoPath}
                      ready={ready}
                      onShowLog={() => {
                        setFocus(null)
                        setDetail('console')
                      }}
                    />
                  )}
                </main>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
