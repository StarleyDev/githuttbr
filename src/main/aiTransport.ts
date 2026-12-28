import type { AIConfig } from '../shared/types'
import { aiProviderPreset } from '../shared/types'
import type { TokenUsage } from './analytics'
import { runCliModel } from './aiCli'
import { accountLabel } from '../shared/aiAccounts'
import { AI_UNREACHABLE, trackAIRequest } from './aiRequests'

/**
 * The wire layer for every model call.
 *
 * GitHuttBr used to speak one protocol — OpenAI's `POST /chat/completions` — at
 * whatever endpoint the user configured. That quietly failed for Anthropic,
 * whose API is `POST /v1/messages` with the system prompt hoisted out of the
 * message list and `max_tokens` required. Providers now declare a transport in
 * their preset and this module owns the differences, so the feature code above
 * it never branches on provider.
 */

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }

export interface ModelReply {
  text: string
  usage: TokenUsage
}

export interface ModelCallOptions {
  /** Provider-specific fields such as OpenAI's response_format. */
  extra?: Record<string, unknown>
  /** Bounds generation so a malformed structured reply cannot consume an open-ended completion budget. */
  maxTokens?: number
  /** Structured tasks need the answer, not a model's visible reasoning prelude. */
  disableThinking?: boolean
  /** Aborts the request — set by the in-flight tracker (aiRequests.ts). */
  signal?: AbortSignal
  /**
   * Work that runs on its own while the user does something else (a review): no
   * "taking longer" prompt, a longer limit for a CLI, and an agent CLI held to
   * reading the repository, or kept out of it when it cannot be (`canCliReadRepo`).
   */
  background?: boolean
}

/** Token-usage block as returned by OpenAI-compatible and native Anthropic APIs. */
export interface ApiUsage {
  prompt_tokens?: number
  completion_tokens?: number
  total_tokens?: number
  input_tokens?: number
  output_tokens?: number
}

export function parseUsage(raw: ApiUsage | undefined): TokenUsage {
  const prompt = raw?.prompt_tokens ?? raw?.input_tokens ?? 0
  const answered = raw?.completion_tokens ?? raw?.output_tokens ?? 0
  // Grok and Gemini report the thinking apart: it is in the total, billed as
  // output, and missing from the completion count.
  const completion = Math.max(answered, (raw?.total_tokens ?? 0) - prompt)
  return { promptTokens: prompt, completionTokens: completion, totalTokens: raw?.total_tokens ?? prompt + completion }
}

/** The transport a config speaks, resolved from its provider when not stamped. */
export function transportOf(cfg: AIConfig): 'openai' | 'anthropic' | 'cli' {
  return cfg.transport ?? aiProviderPreset(cfg.provider ?? 'custom').transport
}

/**
 * Normalizes the configured endpoint to the provider's API root.
 *
 * Anthropic's root has no `/v1` because the paths carry it; installs that
 * predate this stored `https://api.anthropic.com/v1`, so it is trimmed rather
 * than producing `/v1/v1/messages`.
 */
export function baseUrl(cfg: AIConfig): string {
  const preset = aiProviderPreset(cfg.provider ?? 'custom')
  const raw = (cfg.endpoint || preset.endpoint || 'https://api.openai.com/v1')
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/, '')
  if (transportOf(cfg) === 'anthropic') return raw.replace(/\/v1$/, '')
  return raw
}

/** This machine: localhost (and `*.localhost`), the 127/8 loopback range, ::1, 0.0.0.0. */
export function isLocal(url: string): boolean {
  let host: string
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^\[|\]$/g, '')
  } catch {
    return false
  }
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    /^127(\.\d{1,3}){3}$/.test(host) ||
    host === '::1' ||
    host === '0.0.0.0'
  )
}

/**
 * Refuse to put an API key on a plaintext connection that leaves this machine.
 * A gateway set up as `http://ai.intranet/v1` would otherwise receive the key
 * readable by anything on the network path. Without a key — a LAN Ollama, say —
 * there is nothing to protect and the call goes ahead.
 */
export function assertKeyTransport(cfg: AIConfig, url: string): void {
  if (!(cfg.apiKey ?? '').trim()) return
  if (!/^http:\/\//i.test(url) || isLocal(url)) return
  let host = url
  try {
    host = new URL(url).host
  } catch {
    /* keep the raw value */
  }
  throw new Error(
    `Refusing to send the API key to ${host} over unencrypted http://. ` +
      'Use an https:// endpoint, or remove the key if this provider does not need one.'
  )
}

export function authHeaders(cfg: AIConfig): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const key = (cfg.apiKey ?? '').trim()
  if (!key) return headers
  if (transportOf(cfg) === 'anthropic') {
    headers['x-api-key'] = key
    headers['anthropic-version'] = ANTHROPIC_VERSION
    return headers
  }
  headers.Authorization = `Bearer ${key}`
  return headers
}

const ANTHROPIC_VERSION = '2023-06-01'

/** Anthropic requires an explicit cap; large enough for a generated wiki page. */
const ANTHROPIC_MAX_TOKENS = 8192

function positiveInteger(value: number | undefined, fallback: number, maximum = Number.MAX_SAFE_INTEGER): number {
  const finite = value !== undefined && Number.isFinite(value) ? Math.floor(value) : fallback
  return Math.min(maximum, Math.max(1, finite))
}

/**
 * OpenAI's reasoning families reject the legacy `max_tokens` field, and xAI has
 * deprecated it. Model ids may be provider-qualified (OpenRouter) or fine-tuned,
 * so compare the base id.
 */
export function usesMaxCompletionTokens(model: string): boolean {
  const normalized = model.trim().toLowerCase()
  const qualifiedBase = normalized.split('/').pop() ?? normalized
  const base = qualifiedBase.startsWith('ft:') ? qualifiedBase.slice(3).split(':')[0] : qualifiedBase
  return /^(?:o[1-9](?:[-.]|$)|gpt-[56](?:[-.]|$)|grok-)/.test(base)
}

/**
 * A failed fetch. Only a local server is tagged "unreachable" — that prompt
 * asks whether Ollama is still running. A cloud host keeps its own reason (a
 * proxy's self-signed certificate, DNS) instead of "is it still running?".
 */
function unreachableMessage(base: string, reason: string | null): string {
  const text = `Could not reach ${base}.${reason ? ` ${reason}` : ''}`
  return isLocal(base) ? `${AI_UNREACHABLE} ${text}` : text
}

export function fetchFailureReason(err: unknown): string | null {
  const cause = err instanceof Error && 'cause' in err ? (err.cause as { code?: string; message?: string } | undefined) : null
  if (cause?.code === 'SELF_SIGNED_CERT_IN_CHAIN') {
    return 'A proxy or network certificate is self-signed, so Electron rejected the TLS connection.'
  }
  if (cause?.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
    return 'Electron could not verify the provider certificate chain.'
  }
  if (cause?.code === 'ECONNREFUSED') return 'The endpoint refused the connection.'
  if (cause?.code === 'ENOTFOUND') return 'The endpoint host could not be resolved.'
  return cause?.message ?? (err instanceof Error ? err.message : null)
}

/** True when the account cannot authenticate and the provider demands it. */
export function missingCredential(cfg: AIConfig): boolean {
  if (transportOf(cfg) === 'cli') return false
  if ((cfg.apiKey ?? '').trim()) return false
  return !isLocal(baseUrl(cfg))
}

/** Long enough to keep a gateway's whole explanation, short enough for a toast and an issue URL. */
const ERROR_BODY_LIMIT = 1500

/**
 * The provider's own explanation when the body is the usual `{ error: { message } }`
 * JSON, else the raw body. Cutting the raw JSON at a fixed length used to drop the
 * part of the message that said what was wrong.
 */
export function aiErrorMessage(status: number, body: string): string {
  let detail = body.trim()
  try {
    const parsed = JSON.parse(detail) as { error?: { message?: unknown } | string; message?: unknown }
    const message =
      typeof parsed.error === 'string'
        ? parsed.error
        : typeof parsed.error?.message === 'string'
          ? parsed.error.message
          : typeof parsed.message === 'string'
            ? parsed.message
            : null
    if (message) detail = message.trim()
  } catch {
    // Not JSON: keep the body as it came.
  }
  if (detail.length > ERROR_BODY_LIMIT) detail = `${detail.slice(0, ERROR_BODY_LIMIT)}…`
  return `AI request failed (${status}): ${detail}`
}

async function readError(res: Response): Promise<string> {
  const body = await res.text().catch(() => '')
  return aiErrorMessage(res.status, body)
}

/**
 * Every system message folded into one, first. Some local chat templates
 * (Mistral-style, served by llama.cpp or LM Studio) accept a single system
 * message at the start and reject or silently drop any other — the request
 * then fails, or the model never sees its context.
 */
export function withOneSystemMessage(messages: ChatMessage[]): ChatMessage[] {
  const system = messages.filter((m) => m.role === 'system')
  if (system.length <= 1 && (system.length === 0 || messages[0].role === 'system')) return messages
  const content = system.map((m) => m.content).join('\n\n')
  return [{ role: 'system', content }, ...messages.filter((m) => m.role !== 'system')]
}

async function callOpenAI(
  cfg: AIConfig,
  messages: ChatMessage[],
  temperature: number,
  options?: ModelCallOptions
): Promise<ModelReply> {
  const base = baseUrl(cfg)
  const maxTokens = options?.maxTokens
  const tokenLimit = maxTokens !== undefined ? positiveInteger(maxTokens, 1) : undefined
  const tokenField = usesMaxCompletionTokens(cfg.model) ? 'max_completion_tokens' : 'max_tokens'
  const provider = cfg.provider ?? 'custom'
  const mayDisableThinking =
    options?.disableThinking === true && (provider === 'custom' || provider === 'ollama')
  const payload: Record<string, unknown> = {
    model: cfg.model,
    temperature,
    messages: withOneSystemMessage(messages),
    ...(tokenLimit !== undefined ? { [tokenField]: tokenLimit } : {}),
    ...(mayDisableThinking ? { chat_template_kwargs: { enable_thinking: false } } : {}),
    ...options?.extra
  }

  const post = async (body: Record<string, unknown>): Promise<Response> => {
    assertKeyTransport(cfg, base)
    try {
      return await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: authHeaders(cfg),
        body: JSON.stringify(body),
        ...(options?.signal ? { signal: options.signal } : {})
      })
    } catch (err) {
      if (options?.signal?.aborted) throw err
      const reason = fetchFailureReason(err)
      throw new Error(unreachableMessage(base, reason))
    }
  }

  let res = await post(payload)
  // Any status, not only 400/422: LiteLLM forwards the upstream SDK's rejection
  // of the unknown argument as a 500.
  if (!res.ok && mayDisableThinking) {
    const body = await res.text().catch(() => '')
    if (/chat_template_kwargs|enable_thinking/i.test(body)) {
      // Strict OpenAI-compatible gateways may reject this self-hosted-model
      // extension. Retry once without it instead of breaking that provider.
      const { chat_template_kwargs: _ignored, ...compatible } = payload
      res = await post(compatible)
    } else {
      throw new Error(aiErrorMessage(res.status, body))
    }
  }
  if (!res.ok) throw new Error(await readError(res))
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: ApiUsage }
  return { text: json.choices?.[0]?.message?.content ?? '', usage: parseUsage(json.usage) }
}

/**
 * Native Anthropic Messages API.
 *
 * System turns are concatenated into the top-level `system` field — Anthropic
 * rejects a `system` role inside `messages` — and `response_format` is dropped,
 * since structured output is negotiated differently there. Callers that need
 * JSON already fall back to prompt-only JSON with a validation retry, which is
 * the same path every non-OpenAI provider takes.
 */
async function callAnthropic(
  cfg: AIConfig,
  messages: ChatMessage[],
  temperature: number,
  options?: ModelCallOptions
): Promise<ModelReply> {
  const base = baseUrl(cfg)
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
  const turns = messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content }))
  // The API rejects an empty message list, and a system-only prompt is a real
  // shape for a few callers.
  if (turns.length === 0) turns.push({ role: 'user', content: 'Proceed.' })

  assertKeyTransport(cfg, base)
  let res: Response
  try {
    res = await fetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: authHeaders(cfg),
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: positiveInteger(options?.maxTokens, ANTHROPIC_MAX_TOKENS, ANTHROPIC_MAX_TOKENS),
        temperature,
        ...(system ? { system } : {}),
        messages: turns
      }),
      ...(options?.signal ? { signal: options.signal } : {})
    })
  } catch (err) {
    if (options?.signal?.aborted) throw err
    const reason = fetchFailureReason(err)
    throw new Error(unreachableMessage(base, reason))
  }
  if (!res.ok) throw new Error(await readError(res))
  const json = (await res.json()) as {
    content?: { type?: string; text?: string }[]
    usage?: ApiUsage
  }
  const text = (json.content ?? [])
    .filter((block) => block.type === 'text' || typeof block.text === 'string')
    .map((block) => block.text ?? '')
    .join('')
  return { text, usage: parseUsage(json.usage) }
}

/** One model call, whatever the provider speaks, watched while it runs (aiRequests.ts). */
export async function callModel(
  cfg: AIConfig,
  messages: ChatMessage[],
  temperature: number,
  options?: ModelCallOptions
): Promise<ModelReply> {
  const transport = transportOf(cfg)
  const base = transport === 'cli' ? '' : baseUrl(cfg)
  const account = (cfg.accounts ?? []).find((a) => a.id === cfg.accountId)
  const label = account ? accountLabel(account) : aiProviderPreset(cfg.provider ?? 'custom').label
  return trackAIRequest(
    {
      label,
      accountId: cfg.accountId ?? '',
      quiet: options?.background === true,
      // A CLI is its own child process — its exit already ends the call.
      ...(transport !== 'cli' && isLocal(base) ? { probeUrl: `${base}/models` } : {})
    },
    (signal) => {
      // A caller's own signal (the wiki's cancel) must end the call too, not
      // only the tracker's.
      const merged = options?.signal ? AbortSignal.any([options.signal, signal]) : signal
      const watched = { ...options, signal: merged }
      switch (transport) {
        case 'anthropic':
          return callAnthropic(cfg, messages, temperature, watched)
        case 'cli':
          return runCliModel(cfg, messages, merged, options?.background === true)
        default:
          return callOpenAI(cfg, messages, temperature, watched)
      }
    }
  )
}
