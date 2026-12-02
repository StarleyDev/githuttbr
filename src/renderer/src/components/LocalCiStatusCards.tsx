import { useEffect, useState } from 'react'
import { Box, Cpu, Timer, Zap } from 'lucide-react'
import type { LocalCiStatus } from '../../../shared/localCi'
import type { LocalCiRun } from '../stores/localCi'
import { useT } from '../i18n'
import { sayDuration } from './CiRunBits'

/**
 * The strip under the Local CI bar: what runs the workflow (act, Docker), what
 * the workflow says it runs on, and how long the current run has taken. Only
 * what the machine and the file actually say — no guesses.
 */
export function LocalCiStatusCards({
  tools,
  triggers,
  run
}: {
  tools: LocalCiStatus | null
  /** null while the workflow file is being read. */
  triggers: string[] | null
  run: LocalCiRun | null
}): React.JSX.Element {
  const t = useT()
  return (
    <div className="lci-cards">
      <div className="lci-card">
        <span className="cis-caption">
          <Cpu size={12} aria-hidden="true" /> {t('localCi.cardRunner')}
        </span>
        <span className={`lci-card-value mono${tools && !tools.act ? ' bad' : ''}`} title={tools?.act ?? undefined}>
          {tools ? (tools.act ?? t('localCi.runnerMissing')) : '…'}
        </span>
      </div>
      <div className="lci-card">
        <span className="cis-caption">
          <Box size={12} aria-hidden="true" /> {t('localCi.cardDocker')}
        </span>
        <span className={`lci-card-value${tools ? (tools.docker ? ' good' : ' bad') : ''}`}>
          {tools ? t(tools.docker ? 'localCi.dockerUp' : 'localCi.dockerDown') : '…'}
        </span>
      </div>
      <div className="lci-card">
        <span className="cis-caption">
          <Zap size={12} aria-hidden="true" /> {t('localCi.cardTriggers')}
        </span>
        <span className="lci-card-value lci-triggers">
          {triggers === null
            ? '…'
            : triggers.length === 0
              ? t('localCi.noTriggers')
              : triggers.map((ev) => (
                  <code key={ev} className="lci-event">
                    {ev}
                  </code>
                ))}
        </span>
      </div>
      <div className="lci-card">
        <span className="cis-caption">
          <Timer size={12} aria-hidden="true" /> {t('localCi.cardElapsed')}
        </span>
        <span className="lci-card-value mono">
          {run && run.startedAt ? <Elapsed run={run} /> : t('localCi.notRun')}
        </span>
      </div>
    </div>
  )
}

/** A run's duration, ticking every second while it runs — on its own clock, so only this re-renders. */
export function Elapsed({ run }: { run: LocalCiRun }): React.JSX.Element {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!run.running) return
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(clock)
  }, [run.running])
  const end = run.running ? now : (run.finishedAt ?? now)
  return <>{sayDuration(Math.max(0, end - run.startedAt))}</>
}
