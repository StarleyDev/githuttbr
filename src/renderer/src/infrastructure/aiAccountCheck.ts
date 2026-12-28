import type { AIAccount, AIConfig, DetectedCli } from '../../../shared/types'
import { resolveAI } from '../../../shared/aiAccounts'
import {
  checkFromCatalog,
  checkFromDetection,
  checkFromError,
  checkFromSubscription,
  checkNeedsKey,
  checkPlanFor,
  type AccountCheck
} from '../lib/aiAccountDraft'
import { getAccountPlan } from '../lib/planLimits'
import { usePlanLimitsStore } from '../stores/planLimits'
import { aiApi } from './api'

export interface ConnectionCheck {
  /** Null when there is nothing that can be asked. */
  check: AccountCheck | null
  /** The CLIs found, when the check looked for them. */
  clis?: DetectedCli[]
}

/** Tests a connection without saving anything: lists models with the cache
 *  bypassed, asks the subscription, or looks for the CLI. */
export async function checkAccountConnection(ai: AIConfig, account: AIAccount): Promise<ConnectionCheck> {
  const plan = checkPlanFor(account)
  try {
    if (plan === 'needs-key') return { check: checkNeedsKey(account) }
    if (plan === 'subscription') {
      const binary = account.cli === 'codex' ? 'codex' : 'claude'
      const result = await aiApi.testSubscription(binary, account.cliPath ?? '')
      const limits = getAccountPlan(account)
      // Signing in may be what was missing for the limits too.
      if (result === 'connected' && limits) void usePlanLimitsStore.getState().refreshPlanLimits(limits, 0)
      return { check: checkFromSubscription(account, result) }
    }
    if (plan === 'detect') {
      // A typed path cannot be proven without running the CLI, which costs
      // the user a prompt; finding the command on PATH is all a plain CLI gets.
      if ((account.cliPath ?? '').trim()) return { check: null }
      const clis = await aiApi.detectCli()
      return { check: checkFromDetection(account, clis.some((c) => c.binary === (account.cli ?? 'claude'))), clis }
    }
    const others = (ai.accounts ?? []).filter((a) => a.id !== account.id)
    const cfg = resolveAI({ ...ai, accounts: [...others, account], defaultAccountId: account.id })
    return { check: checkFromCatalog(account, await aiApi.listModels(cfg, true)) }
  } catch (err) {
    return { check: checkFromError(account, err) }
  }
}
