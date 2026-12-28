import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BarChart3, Loader2, Sparkles } from 'lucide-react'
import { SESSION_WINDOW_MINS, WEEK_WINDOW_MINS, getElapsedPercent, type PlanLimit } from '../../../shared/aiPlanLimits'
import type { SubscriptionCli } from '../../../shared/types'
import { describeReset, describeWindow, getPlanAccounts, getPlanTone, type PlanAccount, type PlanText } from '../lib/planLimits'
import { openSettings } from '../lib/openSettings'
import { PLAN_LIMITS_STALE_MS, usePlanLimitsStore } from '../stores/planLimits'
import { useSettingsStore } from '../stores/settings'
import { interp, useT } from '../i18n'
import { ClaudeLogo } from './ClaudeLogo'

/** The time, moving once a minute: a reset counts down while the panel is open. */
function useMinuteClock(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** One plan's windows: how much is used, against how much of the window has gone by. */
export function PlanLimitBars({
  plan,
  underResets = false
}: {
  plan: PlanAccount
  /** A "Resets" heading above already says what the wait is for. */
  underResets?: boolean
}): React.JSX.Element {
  const t = useT()
  const now = useMinuteClock()
  const reading = usePlanLimitsStore((s) => s.readings[plan.key])
  const loading = usePlanLimitsStore((s) => s.loading[plan.key] === true)
  const refreshPlanLimits = usePlanLimitsStore((s) => s.refreshPlanLimits)
  const formatPlanText = (text: PlanText): string => interp(t(text.key), text.vars)

  const { key, binary, path, label } = plan
  useEffect(() => {
    void refreshPlanLimits({ key, binary, path, label }, 60_000)
  }, [refreshPlanLimits, key, binary, path, label])

  // A window that started over while this was on screen is read again, each
  // minute until an answer from after the reset; a failing CLI waits longer.
  const failing = usePlanLimitsStore((s) => s.failing[plan.key] === true)
  const outdated =
    reading?.status === 'ok' &&
    reading.limits.some((l) => l.resetsAt !== null && l.resetsAt <= now && reading.readAt < l.resetsAt)
  useEffect(() => {
    if (outdated) void refreshPlanLimits({ key, binary, path, label }, failing ? PLAN_LIMITS_STALE_MS : 60_000)
  }, [outdated, now, failing, refreshPlanLimits, key, binary, path, label])

  if (!reading) {
    return (
      <p className="settings-hint">
        {loading && <Loader2 size={12} className="spin" />} {t('planLimits.reading')}
      </p>
    )
  }
  if (reading.status !== 'ok') {
    return (
      <p className="settings-hint">
        {t('planLimits.unavailable')}{' '}
        <button type="button" className="btn small" disabled={loading} onClick={() => void refreshPlanLimits(plan, 0)}>
          {loading && <Loader2 size={12} className="spin" />} {t('planLimits.tryAgain')}
        </button>
      </p>
    )
  }
  if (reading.limits.length === 0) return <p className="settings-hint">{t('planLimits.none')}</p>

  return (
    <ul className="plan-limits">
      {reading.limits.map((limit, i) => {
        const name = formatPlanText(describeWindow(limit.windowMins))
        const reset = describeReset(limit.resetsAt, now)
        const elapsed = getElapsedPercent(limit, now)
        const title = limit.scope ? interp(t('planLimits.scoped'), { window: name, scope: limit.scope }) : name
        return (
          <li key={i} className={`plan-limit ${getPlanTone(limit, now)}`}>
            <div className="plan-limit-head">
              <strong>{title}</strong>
              <span className="plan-limit-percent">{Math.round(limit.percent)}%</span>
              {elapsed !== null && (
                <span className="plan-limit-pace">
                  {t(limit.percent > elapsed ? 'planLimits.overPace' : 'planLimits.underPace')}
                </span>
              )}
              {reset && (
                <span className="plan-limit-reset">
                  {underResets || reset.key === 'planLimits.resetDone'
                    ? formatPlanText(reset)
                    : interp(t('planLimits.resetsWhen'), { when: formatPlanText(reset) })}
                </span>
              )}
            </div>
            <div
              className="plan-limit-track"
              role="meter"
              aria-label={title}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(limit.percent)}
              title={t('planLimits.paceHint')}
            >
              <span className="plan-limit-fill" style={{ width: `${limit.percent}%` }} />
              {elapsed !== null && <span className="plan-limit-mark" style={{ insetInlineStart: `${elapsed}%` }} />}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

const RINGS: { windowMins: number; r: number }[] = [
  { windowMins: SESSION_WINDOW_MINS, r: 10.5 },
  { windowMins: WEEK_WINDOW_MINS, r: 7.8 }
]

/** The two windows of the whole plan as rings: 5 hours outside, the week inside. */
function PlanRing({ limits }: { limits: readonly PlanLimit[] }): React.JSX.Element {
  const now = Date.now()
  return (
    <svg className="plan-ring" width={24} height={24} viewBox="0 0 24 24" aria-hidden="true">
      {RINGS.map(({ windowMins, r }) => {
        const limit = limits.find((l) => l.windowMins === windowMins && !l.scope)
        return (
          <g key={windowMins} className={limit ? getPlanTone(limit, now) : ''} transform="rotate(-90 12 12)">
            <circle cx={12} cy={12} r={r} className="plan-ring-track" />
            {limit && limit.percent > 0 && (
              <circle cx={12} cy={12} r={r} pathLength={100} strokeDasharray={`${limit.percent} 100`} className="plan-ring-fill" />
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** Whose plan it is. OpenAI has no freely licensed mark, so Codex gets the AI one. */
function PlanMark({ binary, size }: { binary: SubscriptionCli; size: number }): React.JSX.Element {
  return binary === 'claude' ? <ClaudeLogo size={size} className="plan-mark claude" /> : <Sparkles size={size} className="plan-mark" />
}

/** The title bar's view of the plans the active profile's AI pays with. Absent when it pays with none. */
export function PlanLimitsButton(): React.JSX.Element | null {
  const t = useT()
  const ai = useSettingsStore((s) => s.activeAI())
  const readings = usePlanLimitsStore((s) => s.readings)
  const refreshPlanLimits = usePlanLimitsStore((s) => s.refreshPlanLimits)
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const plans = getPlanAccounts(ai)

  // On start and on coming back to the window, never on a timer: each read starts a process.
  useEffect(() => {
    const refreshAllPlans = (): void => {
      for (const plan of getPlanAccounts(ai)) void refreshPlanLimits(plan, PLAN_LIMITS_STALE_MS)
    }
    refreshAllPlans()
    window.addEventListener('focus', refreshAllPlans)
    return () => window.removeEventListener('focus', refreshAllPlans)
  }, [ai, refreshPlanLimits])

  const open = position !== null
  useEffect(() => {
    if (!open) return
    panelRef.current?.querySelector<HTMLElement>('button')?.focus()
    const close = (): void => setPosition(null)
    // A click or the keyboard's focus landing anywhere else closes it.
    const onLeave = (event: Event): void => {
      const target = event.target as Node
      if (!triggerRef.current?.contains(target) && !panelRef.current?.contains(target)) close()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      close()
      triggerRef.current?.focus()
    }
    window.addEventListener('mousedown', onLeave)
    window.addEventListener('focusin', onLeave)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('mousedown', onLeave)
      window.removeEventListener('focusin', onLeave)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  // Nothing to show until a plan has answered once: a CLI that is signed out stays out of the title bar.
  const answered = plans.filter((p) => readings[p.key]?.status === 'ok')
  const hasAnswer = answered.length > 0
  useEffect(() => {
    // Otherwise the panel would come back on its own with the next profile that has a plan.
    if (!hasAnswer) setPosition(null)
  }, [hasAnswer])
  if (!hasAnswer) return null
  const first = readings[answered[0].key]
  const firstLimits = first?.status === 'ok' ? first.limits : []
  const buttonTitle = [
    interp(t('planLimits.titleOf'), { account: answered[0].label }),
    ...firstLimits.map((l) => {
      const { key, vars } = describeWindow(l.windowMins)
      const window = interp(t(key), vars)
      const name = l.scope ? interp(t('planLimits.scoped'), { window, scope: l.scope }) : window
      return interp(t('planLimits.share'), { window: name, percent: Math.round(l.percent) })
    })
  ].join('\n')

  const togglePanel = (): void => {
    const rect = triggerRef.current?.getBoundingClientRect()
    setPosition(open || !rect ? null : { top: rect.bottom + 6, right: Math.max(8, window.innerWidth - rect.right - 60) })
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="titlebar-action plan-limits-btn"
        title={buttonTitle}
        aria-label={buttonTitle}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={togglePanel}
      >
        <PlanRing limits={firstLimits} />
        <PlanMark binary={answered[0].binary} size={10} />
      </button>
      {position &&
        createPortal(
          <div
            ref={panelRef}
            className="plan-limits-panel"
            role="dialog"
            aria-label={t('planLimits.title')}
            style={{ top: position.top, right: position.right }}
          >
            <header>
              <span>{t('planLimits.title')}</span>
              <span>{t('planLimits.resets')}</span>
            </header>
            {answered.map((plan) => (
              <section key={plan.key}>
                <h5>
                  <PlanMark binary={plan.binary} size={13} /> {plan.label}
                </h5>
                <PlanLimitBars plan={plan} underResets />
              </section>
            ))}
            <button
              type="button"
              className="ai-chip-link"
              onClick={() => {
                setPosition(null)
                openSettings('usage')
              }}
            >
              <BarChart3 size={12} /> {t('settings.pageAiUsage')}
            </button>
          </div>,
          document.body
        )}
    </>
  )
}
