import type { AIAccount, AICliBinary, AIConfig, AIProvider } from '../../../shared/types'
import { AI_PROVIDERS } from '../../../shared/types'
import { accountEndpoint, accountFor, accountNeedsKey, newAccount } from '../../../shared/aiAccounts'
import type { TranslationKey } from '../i18n'
import { commitDraft } from './aiAccountDraft'

/**
 * The first AI screen's logic: three ways of having an AI, told apart by what
 * the reader already has rather than by provider, transport or endpoint.
 */
export type AIWay = 'plan' | 'key' | 'local'

export type PlanCli = Extract<AICliBinary, 'claude' | 'codex' | 'gemini'>

/** What the chosen way asks for; the rest keeps the provider's own defaults. */
export type AIStartChoice =
  | { way: 'plan'; cli: PlanCli; label: string; cliPath: string; model: string }
  | { way: 'key'; provider: AIProvider; apiKey: string; endpoint: string; model: string }
  | { way: 'local'; endpoint: string; model: string }

/** The providers reached with a key of the user's. */
export const KEY_PROVIDERS = AI_PROVIDERS.filter((p) => p.needsKey)

const isOnThisComputer = (account: AIAccount): boolean =>
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(accountEndpoint(account))

/** What answers now, in words: a claim about money or place only where the account shows it. */
export function getInUseKey(account: AIAccount): TranslationKey {
  if (account.provider === 'cli') return account.subscription ? 'aiStart.usingPlan' : 'aiStart.usingOther'
  if (isOnThisComputer(account)) return 'aiStart.usingLocal'
  return (account.apiKey ?? '').trim() ? 'aiStart.usingKey' : 'aiStart.usingOther'
}

/** The account that answers, or null while nothing has been set up. */
export function getWorkingAccount(ai: AIConfig): AIAccount | null {
  const account = accountFor(ai)
  if (!account || accountNeedsKey(account)) return null
  // A custom server nobody gave an address answers nothing.
  return account.provider === 'cli' || accountEndpoint(account) ? account : null
}

export function buildStartAccount(existing: AIAccount[], choice: AIStartChoice): AIAccount {
  const model = choice.model.trim()
  if (choice.way === 'plan') {
    return {
      ...newAccount(existing, 'cli'),
      cli: choice.cli,
      label: choice.label,
      cliPath: choice.cliPath.trim() || undefined,
      model,
      // Only these two can be asked whether the subscription is the one paying.
      ...(choice.cli === 'gemini' ? {} : { subscription: true })
    }
  }
  const account = newAccount(existing, choice.way === 'local' ? 'ollama' : choice.provider)
  return {
    ...account,
    endpoint: choice.endpoint.trim() || account.endpoint,
    model: model || account.model,
    ...(choice.way === 'key' ? { apiKey: choice.apiKey.trim() } : {})
  }
}

/** The model to save: the one asked for when the provider has it, else the first it does have. */
export function pickInstalledModel(model: string, installed: readonly string[] | undefined): string {
  if (!installed?.length) return model
  // Ollama lists `llama3.2:latest` for what is asked for as `llama3.2`.
  return installed.includes(model) || installed.includes(`${model}:latest`) ? model : installed[0]
}

function isSameConnection(a: AIAccount, b: AIAccount): boolean {
  return (
    a.provider === b.provider &&
    accountEndpoint(a) === accountEndpoint(b) &&
    (a.apiKey ?? '').trim() === (b.apiKey ?? '').trim() &&
    (a.cli ?? '') === (b.cli ?? '') &&
    (a.cliPath ?? '') === (b.cliPath ?? '') &&
    !!a.subscription === !!b.subscription
  )
}

/**
 * Puts a tested account to work: AI on, and this one answering. Choosing again
 * what is already there reuses it, and every other account stays. The blank
 * starter too: with the keychain unreadable, an account of the user's with the
 * default address and model looks just like it.
 */
export function applyStartAccount(ai: AIConfig, account: AIAccount): AIConfig {
  const accounts = ai.accounts ?? []
  const same = accounts.find((a) => isSameConnection(a, account))
  if (same) {
    const { ai: next } = commitDraft(ai, { original: same, account: { ...same, model: account.model } })
    return { ...next, enabled: true, defaultAccountId: same.id }
  }
  const { ai: next, accountId } = commitDraft(ai, { original: null, account })
  return { ...next, enabled: true, defaultAccountId: accountId }
}
