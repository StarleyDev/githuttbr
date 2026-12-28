import { useEffect, useRef, useState } from 'react'
import { Check, Loader2, TriangleAlert } from 'lucide-react'
import { aiProviderPreset, type AIConfig, type AIProvider } from '../../../shared/types'
import { accountLabel, isBlankStarter } from '../../../shared/aiAccounts'
import { aiApi, shellApi } from '../infrastructure/api'
import { checkAccountConnection } from '../infrastructure/aiAccountCheck'
import { useSettingsStore } from '../stores/settings'
import { interp, useT, type TranslationKey } from '../i18n'
import {
  applyStartAccount,
  buildStartAccount,
  getInUseKey,
  getWorkingAccount,
  KEY_PROVIDERS,
  pickInstalledModel,
  type AIStartChoice,
  type AIWay,
  type PlanCli
} from '../lib/aiStart'
import type { AccountCheck } from '../lib/aiAccountDraft'
import { SUBSCRIPTION_PLANS } from './SubscriptionSetup'

const WAYS: { id: AIWay; title: TranslationKey; hint: TranslationKey; cost: TranslationKey; paid?: boolean }[] = [
  { id: 'plan', title: 'aiStart.plan', hint: 'aiStart.planHint', cost: 'aiStart.planCost' },
  { id: 'key', title: 'aiStart.key', hint: 'aiStart.keyHint', cost: 'aiStart.keyCost', paid: true },
  { id: 'local', title: 'aiStart.local', hint: 'aiStart.localHint', cost: 'aiStart.localCost' }
]

const PLANS: Record<PlanCli, { label: string; guide: string }> = {
  claude: { label: 'Claude', guide: SUBSCRIPTION_PLANS.claude.guide }, // i18n-ignore product name
  codex: { label: SUBSCRIPTION_PLANS.codex.label, guide: SUBSCRIPTION_PLANS.codex.guide },
  gemini: { label: 'Gemini', guide: 'https://github.com/google-gemini/gemini-cli' } // i18n-ignore product name
}

/**
 * The step-by-step setup behind the Start button of Settings → AI: one
 * question a beginner can answer, then only the fields that answer needs.
 * Whoever already has an AI working never has to go through it.
 */
export function AIStart({
  ai,
  onChange,
  onClose
}: {
  ai: AIConfig
  onChange: (next: AIConfig) => void
  /** Back to the providers. */
  onClose: () => void
}): React.JSX.Element {
  const t = useT()
  const unlocked = useSettingsStore((s) => s.unlocked)
  const [isDone, setIsDone] = useState(false)
  const working = getWorkingAccount(ai)
  // A saved account whose key cannot be read yet: not the same as having none.
  const accounts = ai.accounts ?? []
  const hasLockedKey = !working && !unlocked && accounts.length > 0 && !isBlankStarter(accounts)

  if (isDone && working)
    return (
      <div className="ai-start">
        <section className="ai-start-card ai-start-status" role="status">
          <span className="ai-start-ok">
            <Check size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>{interp(t(getInUseKey(working)), { name: accountLabel(working) })}</strong>
            <p>
              {working.model ? interp(t('aiStart.modelInUse'), { model: working.model }) : t('aiStart.modelDefault')}
            </p>
          </div>
          <button type="button" className="btn primary" onClick={onClose}>
            {t('aiStart.finish')}
          </button>
        </section>
        <AIHelps ai={ai} onChange={onChange} />
      </div>
    )

  return (
    <div className="ai-start">
      {hasLockedKey && (
        <p className="ai-start-failure" role="note">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>{t('aiStart.keysLocked')}</span>
        </p>
      )}
      <AIChooser
        ai={ai}
        onCancel={onClose}
        onConnected={(next) => {
          onChange(next)
          setIsDone(true)
        }}
      />
    </div>
  )
}

/** Where the AI shows up. Only what runs on its own, or sits on screen, has a switch. */
function AIHelps({ ai, onChange }: { ai: AIConfig; onChange: (next: AIConfig) => void }): React.JSX.Element {
  const t = useT()
  const switches: { key: 'enabled' | 'repoChat' | 'hoverExplain'; title: TranslationKey; hint: TranslationKey }[] = [
    { key: 'enabled', title: 'aiStart.helpButtons', hint: 'aiStart.helpButtonsHint' },
    { key: 'repoChat', title: 'aiStart.helpChat', hint: 'aiStart.helpChatHint' },
    { key: 'hoverExplain', title: 'aiStart.helpHover', hint: 'aiStart.helpHoverHint' }
  ]
  return (
    <section className="ai-start-helps">
      <h2>{t('aiStart.helpsTitle')}</h2>
      <div className="settings-toggle-list">
        {switches.map((s) => (
          <label key={s.key} className="settings-toggle-card">
            <input
              type="checkbox"
              checked={ai[s.key] !== false}
              onChange={(e) => onChange({ ...ai, [s.key]: e.target.checked })}
            />
            <span className="settings-toggle-control" aria-hidden="true">
              <span className="settings-toggle-thumb" />
            </span>
            <span className="settings-toggle-copy">
              <strong>{t(s.title)}</strong>
              <span className="settings-hint">{t(s.hint)}</span>
            </span>
          </label>
        ))}
      </div>
    </section>
  )
}

function AIChooser({
  ai,
  onConnected,
  onCancel
}: {
  ai: AIConfig
  onConnected: (next: AIConfig) => void
  onCancel: () => void
}): React.JSX.Element {
  const t = useT()
  const [way, setWay] = useState<AIWay>('plan')
  const [cli, setCli] = useState<PlanCli>('claude')
  const [provider, setProvider] = useState<AIProvider>('openai')
  const [apiKey, setApiKey] = useState('')
  const [address, setAddress] = useState('')
  const [model, setModel] = useState('')
  const [busy, setBusy] = useState(false)
  const [check, setCheck] = useState<AccountCheck | null>(null)
  const signIn = useRef<string | null>(null)
  const isMounted = useRef(true)
  // Read after the test: Settings may have changed the config meanwhile.
  const latestAI = useRef(ai)
  latestAI.current = ai

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
      if (signIn.current) void aiApi.cancelSubscriptionSignIn(signIn.current).catch(() => undefined)
    }
  }, [])

  /** Another option, another connection: what was typed for the last one does not apply. */
  const startOver = (): void => {
    setApiKey('')
    setAddress('')
    setModel('')
    setCheck(null)
  }

  const getChoice = (): AIStartChoice => {
    if (way === 'plan') return { way, cli, label: PLANS[cli].label, cliPath: address, model }
    if (way === 'key') return { way, provider, apiKey, endpoint: address, model }
    return { way, endpoint: address, model }
  }

  const testAndUse = async (): Promise<void> => {
    setBusy(true)
    setCheck(null)
    const account = buildStartAccount(latestAI.current.accounts ?? [], getChoice())
    const { check: result } = await checkAccountConnection(latestAI.current, account)
    // Left mid-test: nothing is saved behind the reader's back.
    if (!isMounted.current) return
    setBusy(false)
    if (result && !result.ok) return setCheck(result)
    const installed = way === 'local' && result?.ok ? result.catalog?.models : undefined
    onConnected(
      applyStartAccount(latestAI.current, { ...account, model: pickInstalledModel(account.model, installed) })
    )
  }

  const signInAndUse = async (): Promise<void> => {
    if (cli === 'gemini') return
    const id = crypto.randomUUID()
    signIn.current = id
    setBusy(true)
    const result = await aiApi.signInSubscription(cli, address.trim(), id).catch(() => 'failed' as const)
    if (signIn.current !== id || !isMounted.current) return
    signIn.current = null
    if (result === 'connected') return testAndUse()
    setBusy(false)
  }

  const cancelSignIn = (): void => {
    if (signIn.current) void aiApi.cancelSubscriptionSignIn(signIn.current).catch(() => undefined)
    signIn.current = null
    setBusy(false)
  }

  const preset = aiProviderPreset(way === 'local' ? 'ollama' : way === 'key' ? provider : 'cli')
  const failure = check && !check.ok ? check : null
  const needsLogin = way === 'plan' && failure?.reasonKey === 'settings.accountCheckLogin'
  const isMissing = way === 'plan' && failure?.reasonKey === 'settings.cliNotFound'
  const failureText = (): string => {
    if (isMissing) return interp(t('aiStart.cliMissing'), { name: PLANS[cli].label })
    if (needsLogin) return interp(t('aiStart.cliLogin'), { name: PLANS[cli].label })
    if (way === 'local') return t('aiStart.localFailed')
    return failure?.reasonKey ? t(failure.reasonKey) : (failure?.detail ?? '')
  }

  return (
    <>
      <h2 id="ai-start-how">{t('aiStart.howTitle')}</h2>
      <div className="ai-start-ways" role="group" aria-labelledby="ai-start-how">
        {WAYS.map((w) => (
          <button
            key={w.id}
            type="button"
            className={`ai-start-way ${way === w.id ? 'active' : ''}`}
            aria-pressed={way === w.id}
            disabled={busy}
            onClick={() => {
              if (w.id === way) return
              setWay(w.id)
              startOver()
            }}
          >
            <strong>{t(w.title)}</strong>
            <span>{t(w.hint)}</span>
            <em className={w.paid ? 'paid' : ''}>{t(w.cost)}</em>
          </button>
        ))}
      </div>

      <form
        className="ai-start-card"
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy) void testAndUse()
        }}
      >
        <strong>
          {t(way === 'plan' ? 'aiStart.planTitle' : way === 'key' ? 'aiStart.keyTitle' : 'aiStart.localTitle')}
        </strong>
        <p>{t(way === 'plan' ? 'aiStart.planBody' : way === 'key' ? 'aiStart.keyBody' : 'aiStart.localBody')}</p>

        <fieldset disabled={busy}>
          {way === 'plan' && (
            <div className="ai-start-picks" role="group" aria-label={t('settings.provider')}>
              {(Object.keys(PLANS) as PlanCli[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`ai-start-pick ${cli === id ? 'active' : ''}`}
                  aria-pressed={cli === id}
                  onClick={() => {
                    setCli(id)
                    startOver()
                  }}
                >
                  {PLANS[id].label}
                </button>
              ))}
            </div>
          )}
          {way === 'key' && (
            <div className="ai-start-fields">
              <label>
                {t('settings.provider')}
                <select
                  value={provider}
                  onChange={(e) => {
                    setProvider(e.target.value as AIProvider)
                    startOver()
                  }}
                >
                  {KEY_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('settings.apiKey')}
                <input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value)
                    setCheck(null)
                  }}
                />
              </label>
              {preset.keyUrl && (
                <button type="button" className="link-inline" onClick={() => void shellApi.openExternal(preset.keyUrl!)}>
                  {interp(t('aiStart.getKey'), { name: preset.label })}
                </button>
              )}
            </div>
          )}

          <details className="ai-start-more">
            <summary>{t('aiStart.moreOptions')}</summary>
            <div className="ai-start-fields">
              <label>
                {t('settings.model')}
                <input
                  value={model}
                  spellCheck={false}
                  list="ai-start-models"
                  placeholder={preset.defaultModel || t('aiStart.modelDefault')}
                  onChange={(e) => setModel(e.target.value)}
                />
                <datalist id="ai-start-models">
                  {preset.models.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </label>
              <label>
                {t(way === 'plan' ? 'settings.cliPath' : 'aiStart.address')}
                <input
                  value={address}
                  spellCheck={false}
                  placeholder={way === 'plan' ? cli : preset.endpoint}
                  onChange={(e) => {
                    setAddress(e.target.value)
                    setCheck(null)
                  }}
                />
              </label>
            </div>
          </details>
        </fieldset>

        {failure && (
          <div className="ai-start-failure" role="alert">
            <TriangleAlert size={16} aria-hidden="true" />
            <span>{failureText()}</span>
            {isMissing && (
              <button type="button" className="btn ghost" onClick={() => void shellApi.openExternal(PLANS[cli].guide)}>
                {t('aiStart.howToInstall')}
              </button>
            )}
            {way === 'local' && (
              <button type="button" className="btn ghost" onClick={() => void shellApi.openExternal('https://ollama.com/download')}>
                {t('aiStart.howToInstall')}
              </button>
            )}
            {needsLogin && !busy && (
              <button type="button" className="btn ghost" onClick={() => void signInAndUse()}>
                {t('aiStart.signIn')}
              </button>
            )}
          </div>
        )}

        <div className="ai-start-actions">
          <button type="submit" className="btn primary" disabled={busy || (way === 'key' && !apiKey.trim())}>
            {busy ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
            {t(busy ? 'aiStart.testing' : 'aiStart.testAndUse')}
          </button>
          {busy && signIn.current ? (
            <button type="button" className="btn-text" onClick={cancelSignIn}>
              {t('common.cancel')}
            </button>
          ) : (
            <button type="button" className="btn-text" disabled={busy} onClick={onCancel}>
              {t('common.cancel')}
            </button>
          )}
          <span className="settings-hint">
            {t(
              way === 'plan'
                ? cli === 'gemini'
                  ? address.trim()
                    ? 'aiStart.testNone'
                    : 'aiStart.testDetect'
                  : 'aiStart.testPrompt'
                : 'aiStart.testList'
            )}
          </span>
        </div>
      </form>
    </>
  )
}
