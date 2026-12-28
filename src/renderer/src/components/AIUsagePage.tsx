import { useEffect, useMemo, useState } from 'react'
import { BarChart3, Coins, CreditCard, Users } from 'lucide-react'
import { analyticsApi } from '../infrastructure/api'
import { useSettingsStore } from '../stores/settings'
import { NumberField } from './NumberField'
import { getUsageColor } from '../lib/usageColor'
import { PlanLimitBars } from './PlanLimits'
import { getPlanAccounts } from '../lib/planLimits'
import {
  USAGE_GROUP_KEYS,
  formatTokens,
  formatUsd,
  getPeriodStart,
  getUsageByAccount,
  getUsageByFeature,
  hasUnsplitUsage,
  type AccountUsageRow,
  type UsagePeriod
} from '../lib/aiUsage'
import { getBudgetLevel, getMonthlyLimit } from '../../../shared/aiBudget'
import { emptyAnalytics, type AIBilling, type Analytics } from '../../../shared/types'
import { useT, interp, type TranslationKey } from '../i18n'
import { SettingsCard } from './SettingsCard'

const PERIODS: { id: UsagePeriod; labelKey: TranslationKey }[] = [
  { id: 'today', labelKey: 'aiUsage.today' },
  { id: 'week', labelKey: 'aiUsage.week' },
  { id: 'month', labelKey: 'aiUsage.month' }
]

const BILLING_KEYS: Record<AIBilling, TranslationKey> = {
  api: 'aiUsage.billingApi',
  plan: 'aiUsage.billingPlan',
  local: 'aiUsage.billingLocal'
}

/** AI → Usage: what each account and each task consumed on this computer, and the monthly limit. */
export function AIUsagePage(): React.JSX.Element {
  const t = useT()
  const limit = getMonthlyLimit(useSettingsStore((s) => s.settings.aiMonthlyLimit))
  const pause = useSettingsStore((s) => s.settings.aiPauseAtLimit === true)
  const update = useSettingsStore((s) => s.update)
  const [data, setData] = useState<Analytics>(emptyAnalytics)
  const activeAI = useSettingsStore((s) => s.activeAI())
  const planAccounts = useMemo(() => getPlanAccounts(activeAI), [activeAI])
  const [period, setPeriod] = useState<UsagePeriod>('month')

  useEffect(() => {
    let alive = true
    const reload = (): void => {
      void analyticsApi
        .get()
        .then((a) => alive && setData(a))
        .catch(() => undefined)
    }
    reload()
    // A page tab stays open while the app is used elsewhere: read again on the way back.
    window.addEventListener('focus', reload)
    return () => {
      alive = false
      window.removeEventListener('focus', reload)
    }
  }, [])

  const { accounts, features, partial } = useMemo(() => {
    const start = getPeriodStart(period, new Date())
    return {
      accounts: getUsageByAccount(data.days, start),
      features: getUsageByFeature(data.days, start),
      partial: hasUnsplitUsage(data.days, start)
    }
  }, [data, period])

  const today = getPeriodStart('today', new Date())
  const spent = data.aiMonth && today.startsWith(data.aiMonth.month) ? data.aiMonth.cost : 0
  const level = getBudgetLevel(spent, limit)
  // Calls the limit cannot see: say so beside it, not only in the footnote.
  const missesCalls = useMemo(
    () => getUsageByAccount(data.days, `${today.slice(0, 7)}-01`).some((a) => a.billing === 'api' && a.unpriced > 0),
    [data, today]
  )
  const plans = accounts.filter((a) => a.billing === 'plan')
  const busiest = Math.max(1, ...features.map((f) => f.totalTokens))

  const describeCost = (row: AccountUsageRow): string => {
    if (row.billing === 'plan') return t('aiUsage.costInPlan')
    if (row.billing === 'local') return t('aiUsage.costFree')
    if (row.unpriced === 0) return formatUsd(row.cost)
    // Some calls have no known price: what is known is a floor, never the total.
    return row.cost > 0 ? interp(t('aiUsage.costAtLeast'), { cost: formatUsd(row.cost) }) : t('aiUsage.costUnknown')
  }

  return (
    <div className="settings-general ai-usage">
      {planAccounts.length > 0 && (
        <>
          <SettingsCard
            icon={<CreditCard size={14} />}
            title={t('planLimits.title')}
            description={t('planLimits.intro')}
          >
            {planAccounts.map((plan) => (
              <section key={plan.key} className="plan-limits-card">
                <h5>{plan.label}</h5>
                <PlanLimitBars plan={plan} />
              </section>
            ))}
          </SettingsCard>
        </>
      )}

      <SettingsCard icon={<Coins size={14} />} title={t('aiUsage.title')} description={t('aiUsage.intro')}>
        <div className="ai-usage-month">
          <div className="ai-usage-month-head">
            <span className="settings-hint">{t('aiUsage.monthSpend')}</span>
            <strong className="ai-usage-month-value">
              {limit > 0
                ? interp(t('aiUsage.spentOfLimit'), { spent: formatUsd(spent), limit: formatUsd(limit) })
                : formatUsd(spent)}
            </strong>
          </div>
          {limit > 0 && (
            <div
              className="ai-usage-meter"
              role="meter"
              aria-label={t('aiUsage.monthSpend')}
              aria-valuemin={0}
              aria-valuemax={limit}
              aria-valuenow={Math.min(spent, limit)}
              aria-valuetext={interp(t('aiUsage.spentOfLimit'), { spent: formatUsd(spent), limit: formatUsd(limit) })}
            >
              <span style={{ width: `${Math.min(100, (spent / limit) * 100)}%`, background: getUsageColor((spent / limit) * 100) }} />
            </div>
          )}
          {limit > 0 && missesCalls && <p className="ai-usage-warning">{t('aiUsage.limitMissesCalls')}</p>}
          {level === 'near' && <p className="ai-usage-warning">{t('aiUsage.near')}</p>}
          {level === 'reached' && <p className="ai-usage-warning">{t(pause ? 'aiUsage.reachedPaused' : 'aiUsage.reached')}</p>}
        </div>

        <div className="settings-grid two">
          <div className="settings-field">
            <span className="settings-field-label">{t('aiUsage.limit')}</span>
            <NumberField
              value={limit}
              min={0}
              max={100000}
              ariaLabel={t('aiUsage.limit')}
              onChange={(aiMonthlyLimit) => update((s) => ({ ...s, aiMonthlyLimit }))}
            />
            <span className="settings-hint">{t('aiUsage.limitHint')}</span>
          </div>
          <label className="settings-toggle-card">
            <input
              type="checkbox"
              checked={pause}
              disabled={limit === 0}
              onChange={(e) => {
                const aiPauseAtLimit = e.target.checked
                update((s) => ({ ...s, aiPauseAtLimit }))
              }}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t('aiUsage.pauseAtLimit')}</strong>
              <span className="settings-hint">{t('aiUsage.pauseAtLimitHint')}</span>
            </span>
          </label>
        </div>

        <div className="theme-mode-switch" role="group" aria-label={t('aiUsage.period')}>
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`theme-mode-btn ${period === p.id ? 'active' : ''}`}
              aria-pressed={period === p.id}
              onClick={() => setPeriod(p.id)}
            >
              {t(p.labelKey)}
            </button>
          ))}
        </div>
      </SettingsCard>

      <SettingsCard icon={<Users size={14} />} title={t('aiUsage.byAccount')}>
        {accounts.length === 0 ? (
          <p className="settings-hint">{t('aiUsage.empty')}</p>
        ) : (
          <table className="ai-usage-table">
            <thead>
              <tr>
                <th scope="col">{t('aiUsage.account')}</th>
                <th scope="col">{t('aiUsage.billing')}</th>
                <th scope="col" className="num">{t('analytics.requests')}</th>
                <th scope="col" className="num">{t('analytics.tokens')}</th>
                <th scope="col" className="num">{t('analytics.estCost')}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((row) => (
                <tr key={row.key}>
                  <td>{row.label}</td>
                  <td>
                    <span className={`ai-usage-billing ${row.billing}`}>{t(BILLING_KEYS[row.billing])}</span>
                  </td>
                  <td className="num">{row.requests}</td>
                  <td className="num">
                    {row.unmetered === row.requests ? t('aiUsage.tokensUnknown') : formatTokens(row.totalTokens)}
                  </td>
                  <td className="num">{describeCost(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {partial && <p className="settings-hint">{t('aiUsage.partial')}</p>}
        {plans.length > 0 && planAccounts.length === 0 && (
          <p className="settings-hint ai-usage-plan">
            <CreditCard size={12} aria-hidden="true" /> {t('aiUsage.planNote')}
          </p>
        )}
      </SettingsCard>

      <SettingsCard icon={<BarChart3 size={14} />} title={t('aiUsage.byTask')}>
        {features.length === 0 ? (
          <p className="settings-hint">{t('aiUsage.empty')}</p>
        ) : (
          <ul className="ai-usage-tasks">
            {features.map((f) => (
              <li key={f.id}>
                <span>{USAGE_GROUP_KEYS[f.id] ? t(USAGE_GROUP_KEYS[f.id]) : f.id}</span>
                <span className="ai-usage-bar" aria-hidden="true">
                  <span style={{ width: `${(f.totalTokens / busiest) * 100}%` }} />
                </span>
                <span className="num">{interp(t('aiUsage.taskTotal'), { tokens: formatTokens(f.totalTokens), n: f.requests })}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="settings-hint">{t('aiUsage.estimateNote')}</p>
      </SettingsCard>
    </div>
  )
}
