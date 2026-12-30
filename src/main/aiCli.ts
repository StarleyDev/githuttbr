import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AICliBinary, AIConfig, SubscriptionCli, SubscriptionTest } from '../shared/types'
import { shellPathReady } from './fix-path'
import type { TokenUsage } from './analytics'
import type { ChatMessage, ModelReply } from './aiTransport'

/**
 * Model calls served by an agent CLI the user already has installed and signed
 * in — `claude`, `gemini`, `codex`. It is the answer to "I pay for a
 * subscription, why do I also need an API key": the binary authenticates with
 * its own stored session and GitHuttBr never sees a credential.
 *
 * Three rules this module does not bend:
 *
 * - The binary is always launched with `execFile` and an argv array, never a
 *   shell. Prompts contain diffs, branch names and file contents — anything
 *   that reaches a shell reaches it as code.
 * - Only a binary the user explicitly configured as an account is ever run.
 *   Detection lists what is available; it never invokes anything.
 * - Nothing about this is more private than an API key. The prompt still leaves
 *   the machine to the same vendor, under the user's own account. The handbook
 *   says so plainly rather than letting "no API key" imply "no upload".
 */

/** How long a single CLI answer may take before it is killed. */
const CLI_TIMEOUT_MS = 180_000
/** The same for background work, where the agent reads around the repository first. */
const CLI_BACKGROUND_TIMEOUT_MS = 15 * 60_000

/** Cap on captured stdout, so a runaway CLI cannot exhaust memory. */
const CLI_MAX_BUFFER = 8 * 1024 * 1024

interface CliSpec {
  /** Default executable name, looked up on PATH. */
  bin: string
  label: string
  /** Argv for one non-interactive prompt. */
  args: (model: string) => string[]
  /** Whether the prompt goes on stdin (true) or as the final argument. */
  stdin: boolean
  /**
   * When set, the prompt is written to a temporary file and this argv is
   * appended instead of using stdin — for CLIs with no stdin prompt mode
   * (`devin -p --prompt-file`), which also sidesteps the ~32k argv limit.
   */
  promptFile?: (path: string) => string[]
  /** Added before the rest for background work, which nobody is watching. */
  backgroundArgs?: string[]
  /**
   * Its flags can hold it to reading, and keep it out of files with secrets, so
   * background work may run it in the repository. The others have no such
   * switch: they run in an empty folder and see only what the prompt carries.
   */
  canReadRepo?: boolean
  /** Models worth offering before the user types their own. */
  models: string[]
}

/** Files with secrets, as Claude Code's deny rules: the shapes `isSecretFile` knows. */
const SECRET_READS = [
  '.env', '.env.*', '.envrc', '*.pem', '*.key', '*.p12', '*.pfx', '*.keystore', '*.jks', 'id_rsa', 'id_dsa', 'id_ecdsa', 'id_ed25519',
  '.npmrc', '.pgpass', '*.mobileprovision', '*.provisionprofile', '*.p8', '.netrc', 'credentials', 'credentials.json',
  ...['secret', 'secrets'].flatMap((name) => ['yaml', 'yml', 'json', 'toml', 'ini'].map((ext) => `${name}.${ext}`))
].map((name) => `Read(//**/${name})`)

const CLIS: Record<AICliBinary, CliSpec> = {
  claude: {
    bin: 'claude',
    label: 'Claude Code',
    // `--output-format json` gives a parseable envelope with token usage.
    args: (model) => ['-p', '--output-format', 'json', ...(model ? ['--model', model] : [])],
    stdin: true,
    // Settings of the user only: a project's own may carry hooks, which run commands.
    // The two tool lists are variadic, so another flag has to close each.
    backgroundArgs: [
      '--tools', 'Read,Grep,Glob', '--disallowedTools', SECRET_READS.join(','), '--setting-sources', 'user', '--strict-mcp-config'
    ],
    canReadRepo: true,
    models: ['haiku', 'sonnet', 'opus']
  },
  gemini: {
    bin: 'gemini',
    label: 'Gemini CLI',
    args: (model) => [...(model ? ['-m', model] : [])],
    stdin: true,
    models: ['gemini-2.5-flash', 'gemini-2.5-pro']
  },
  codex: {
    bin: 'codex',
    label: 'Codex CLI',
    args: (model) => ['exec', ...(model ? ['--model', model] : []), '-'],
    stdin: true,
    // It stops writes, not reads or commands: hence no `canReadRepo`.
    backgroundArgs: ['--sandbox', 'read-only'],
    models: []
  },
  devin: {
    bin: 'devin',
    label: 'Devin CLI',
    args: (model) => [...(model ? ['--model', model] : [])],
    stdin: false,
    // `devin -p` cannot read a prompt from stdin; --prompt-file also avoids
    // the Windows argv length cap on large prompts.
    promptFile: (path) => ['-p', '--prompt-file', path],
    models: ['adaptive', 'swe-2-medium', 'swe-2-high', 'swe-2-max']
  }
}

export function cliSpec(binary: AICliBinary): CliSpec {
  return CLIS[binary] ?? CLIS.claude
}

/** Whether this account's CLI reads the repository by itself while it works in the background. */
export function canCliReadRepo(cfg: Pick<AIConfig, 'cli'>): boolean {
  return cliSpec(cfg.cli ?? 'claude').canReadRepo === true
}

export function cliModels(binary: AICliBinary): string[] {
  return cliSpec(binary).models
}

export const CLI_BINARIES = Object.keys(CLIS) as AICliBinary[]

/** Runs a command with an argv array — never a shell — and captures its output. */
function run(
  file: string,
  args: string[],
  input: string,
  timeout = CLI_TIMEOUT_MS,
  cwd?: string,
  env = process.env,
  signal?: AbortSignal
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      file,
      args,
      // The signal kills the child when the user cancels or switches account.
      { timeout, maxBuffer: CLI_MAX_BUFFER, windowsHide: true, cwd, env, ...(signal ? { signal } : {}) },
      (err, stdout, stderr) => {
        if (signal?.aborted) {
          reject(new Error(`\`${file}\` was cancelled.`))
          return
        }
        if (err && (err as NodeJS.ErrnoException).code === 'ENOENT') {
          reject(new Error(`\`${file}\` was not found. Install it, or set an explicit path on the account.`))
          return
        }
        if (err && (err as { killed?: boolean }).killed) {
          reject(new Error(`\`${file}\` did not answer within ${Math.round(timeout / 1000)}s.`))
          return
        }
        const code = (err as { code?: number } | null)?.code ?? 0
        resolve({ code: typeof code === 'number' ? code : 1, stdout, stderr })
      }
    )
    // A CLI that exits without reading stdin (`which`, a missing binary, an
    // early auth failure) turns this write into EPIPE. Unhandled, that is an
    // uncaught exception in the main process; the exit code already reports it.
    child.stdin?.on('error', () => undefined)
    child.stdin?.end(input)
  })
}

/**
 * Flattens a chat into one prompt.
 *
 * These CLIs take a single string, so roles become labelled sections. System
 * text goes first and is marked as instructions, which is the closest thing to
 * a system prompt that survives the round trip.
 */
export function flattenMessages(messages: ChatMessage[]): string {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content)
  const turns = messages.filter((m) => m.role !== 'system')
  const parts: string[] = []
  if (system.length > 0) parts.push(`Instructions:\n${system.join('\n\n')}`)
  for (const turn of turns) {
    parts.push(turn.role === 'assistant' ? `Your previous reply:\n${turn.content}` : turn.content)
  }
  return parts.join('\n\n')
}

/** The `claude -p --output-format json` envelope, when the CLI produced one. */
interface ClaudeEnvelope {
  result?: string
  is_error?: boolean
  usage?: {
    input_tokens?: number
    output_tokens?: number
    cache_read_input_tokens?: number
    cache_creation_input_tokens?: number
  }
}

function parseClaudeReply(stdout: string): ModelReply | null {
  try {
    const json = JSON.parse(stdout) as ClaudeEnvelope
    if (json?.is_error) throw new Error(json.result || 'Claude Code request failed')
    if (typeof json?.result !== 'string') return null
    // Claude Code caches its prompt, and `input_tokens` is only what missed the
    // cache — a few tokens of a request that read thousands.
    const prompt =
      (json.usage?.input_tokens ?? 0) +
      (json.usage?.cache_read_input_tokens ?? 0) +
      (json.usage?.cache_creation_input_tokens ?? 0)
    const completion = json.usage?.output_tokens ?? 0
    const usage: TokenUsage = { promptTokens: prompt, completionTokens: completion, totalTokens: prompt + completion }
    return { text: json.result, usage }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    // Older versions, or a CLI that ignored the flag, print plain text. Falling
    // back beats failing the whole feature over an output-format difference.
    return null
  }
}

/** Whether a provider's words mean the plan or its rate ran out: "hit your 5-hour limit", "usage limit reached", a 429. */
export function isPlanLimitMessage(text: string): boolean {
  return /quota|usage.limit|rate.?limit|hit your (?:[\w-]+ ){0,3}limit|too many requests|\b429\b/i.test(text)
}

/**
 * What a CLI that failed has to say. Claude Code explains itself inside the
 * same JSON envelope a reply comes in ("You've hit your 5-hour limit · resets
 * 2:30pm"), after hundreds of characters of counters: the words are taken out,
 * and the JSON itself is never shown.
 */
export function getCliFailure(bin: string, code: number, stdout: string, stderr: string): string {
  const exited = `\`${bin}\` exited with code ${code}`
  const out = stdout.trim()
  if (out.startsWith('{')) {
    try {
      const json = JSON.parse(out) as { result?: unknown; errors?: unknown; subtype?: unknown }
      const errors = Array.isArray(json.errors) ? json.errors.filter((e) => typeof e === 'string') : []
      const said = [typeof json.result === 'string' ? json.result : '', errors.join('; ')].find((x) => x.trim())
      if (said) return said.trim().slice(0, 300)
      // "success" is what it calls any run that got to its end.
      if (typeof json.subtype === 'string' && json.subtype !== 'success') return `${exited}: ${json.subtype}`
    } catch {
      // Cut short: nothing in it to read.
    }
  }
  const detail = stderr.trim() || (out.startsWith('{') ? '' : out)
  return `${exited}${detail ? `: ${detail.slice(0, 300)}` : ''}`
}

const NO_USAGE: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 }

/** One answer from a locally installed, already signed-in agent CLI. */
export async function runCliModel(
  cfg: AIConfig,
  messages: ChatMessage[],
  signal?: AbortSignal,
  background = false
): Promise<ModelReply> {
  const stamped = (cfg.cliCwd ?? '').trim()
  const cwd = stamped && existsSync(stamped) ? stamped : undefined
  if (background ? !cwd || !canCliReadRepo(cfg) : cfg.subscription && !cwd) {
    const directory = await mkdtemp(join(tmpdir(), 'githuttbr-model-'))
    try {
      return await invokeCli(cfg, messages, directory, true, signal, background)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  }
  return invokeCli(cfg, messages, cwd, false, signal, background)
}

async function invokeCli(
  cfg: AIConfig, messages: ChatMessage[], cwd?: string, emptyDirectory = false, signal?: AbortSignal,
  background = false
): Promise<ModelReply> {
  await shellPathReady()
  const binary = cfg.cli ?? 'claude'
  const spec = cliSpec(binary)
  const file = (cfg.cliPath ?? '').trim() || spec.bin
  const model = (cfg.model ?? '').trim()
  const prompt = flattenMessages(messages)
  const env = cfg.subscription ? subscriptionEnv() : process.env
  if (cfg.subscription) {
    if (binary !== 'codex' && binary !== 'claude') throw new Error('Unsupported subscription CLI')
    await requireSubscription(file, binary, env, cwd)
  }
  const timeout = background ? CLI_BACKGROUND_TIMEOUT_MS : undefined
  let code: number
  let stdout: string
  let stderr: string
  if (spec.promptFile) {
    const dir = await mkdtemp(join(tmpdir(), 'githuttbr-prompt-'))
    try {
      const promptPath = join(dir, 'prompt.txt')
      await writeFile(promptPath, prompt, 'utf8')
      ;({ code, stdout, stderr } = await run(file, [...spec.args(model), ...spec.promptFile(promptPath)], '', timeout, cwd, process.env, signal))
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => {})
    }
  } else {
    const args = spec.args(model)
    // Right after the subcommand (`-p`, `exec`), where both CLIs take options.
    if (background && spec.backgroundArgs) args.splice(1, 0, ...spec.backgroundArgs)
    if (emptyDirectory && binary === 'codex') args.splice(1, 0, '--skip-git-repo-check')
    if (cfg.subscription && binary === 'codex') args.unshift(...CODEX_SUBSCRIPTION)
    ;({ code, stdout, stderr } = await run(file, args, prompt, timeout, cwd, env, signal))
  }
  if (code !== 0) {
    throw new Error(getCliFailure(spec.bin, code, stdout, stderr))
  }

  if (binary === 'claude') {
    const parsed = parseClaudeReply(stdout.trim())
    if (parsed) return parsed
  }
  return { text: stdout.trim(), usage: NO_USAGE }
}

// Provider CLIs also accept API credentials from the launching shell. A subscription
// account must use the CLI's own login even when GitHuttBr inherited those variables.
export function subscriptionEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const key of [
    'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN',
    'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY',
    'OPENAI_API_KEY', 'CODEX_API_KEY', 'CODEX_ACCESS_TOKEN'
  ]) delete env[key]
  return env
}

export const CODEX_SUBSCRIPTION = ['-c', 'forced_login_method="chatgpt"', '-c', 'model_provider="openai"']

async function requireSubscription(
  file: string, binary: SubscriptionCli, env: NodeJS.ProcessEnv, cwd?: string
): Promise<void> {
  const args = binary === 'claude' ? ['auth', 'status', '--json'] : ['login', 'status']
  const { code, stdout, stderr } = await run(file, args, '', 15_000, cwd, env)
  if (code === 0) {
    if (binary === 'codex' && /logged in using ChatGPT/i.test(stdout + stderr)) return
    if (binary === 'claude') {
      const status: unknown = JSON.parse(stdout)
      if (status && typeof status === 'object' && 'loggedIn' in status && status.loggedIn === true &&
        'authMethod' in status && status.authMethod === 'claude.ai') return
    }
  }
  throw new Error(`Sign in with your subscription using ${binary === 'claude' ? 'claude auth login' : 'codex login'}.`)
}

/** The provider CLI opens its browser and owns the callback and credential storage. */
export async function signInSubscription(
  binary: SubscriptionCli, path: string, signal: AbortSignal
): Promise<SubscriptionTest> {
  if ((binary !== 'codex' && binary !== 'claude') || typeof path !== 'string') return 'failed'
  await shellPathReady()
  const directory = await mkdtemp(join(tmpdir(), 'githuttbr-sign-in-'))
  const file = path.trim() || binary
  const env = subscriptionEnv()
  try {
    // Reuse a valid subscription session. Starting login again can replace the
    // provider's saved session before a new browser flow has completed.
    try {
      await requireSubscription(file, binary, env, directory)
      return 'connected'
    } catch {
      if (signal.aborted) return 'failed'
    }
    const args = binary === 'codex'
      ? [...CODEX_SUBSCRIPTION, 'login']
      : ['auth', 'login']
    await new Promise<void>((resolve, reject) => {
      const child = execFile(file, args, {
        cwd: directory, env, signal, timeout: 180_000, maxBuffer: CLI_MAX_BUFFER, windowsHide: true
      }, (error) => error ? reject(error) : resolve())
      // Keep stdin open for the provider's browser callback. Output can contain
      // one-time authorization URLs and remains inside this process.
      child.stdin?.on('error', () => undefined)
    })
    if (signal.aborted) return 'failed'
    await requireSubscription(file, binary, env, directory)
    return 'connected'
  } catch (error) {
    if (signal.aborted) return 'failed'
    return (error as NodeJS.ErrnoException)?.code === 'ENOENT' ? 'missing' : 'login'
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

/** Probe from an empty directory. Only a status crosses IPC, never CLI credentials or diagnostics. */
export async function testSubscription(binary: SubscriptionCli, path: string): Promise<SubscriptionTest> {
  if (binary !== 'codex' && binary !== 'claude') return 'failed'
  if (typeof path !== 'string') return 'failed'
  const file = path.trim() || binary
  await shellPathReady()
  const directory = await mkdtemp(join(tmpdir(), 'githuttbr-connection-'))
  try {
    const env = subscriptionEnv()
    await requireSubscription(file, binary, env, directory)
    const args = binary === 'codex'
      ? ['exec', '--skip-git-repo-check', '--ephemeral', '--sandbox', 'read-only',
        ...CODEX_SUBSCRIPTION, '-']
      : ['-p', '--tools', '', '--no-session-persistence']
    const { code, stdout, stderr } = await run(file, args, 'Reply with exactly OK.', undefined, directory, env)
    if (code === 0 && stdout.trim().toUpperCase() === 'OK') return 'connected'
    if (isPlanLimitMessage(stdout + stderr)) return 'limit'
    if (/log.?in|sign.?in|unauthoriz|401|expired/i.test(stdout + stderr)) return 'login'
    return 'failed'
  } catch (error) {
    const message = String(error)
    if (message.includes('was not found')) return 'missing'
    return message.includes('Sign in with your subscription') ? 'login' : 'failed'
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

/** The version number in a CLI's `--version` line — "2.1.0 (Claude Code)", "codex-cli 0.46.0". */
export function parseCliVersion(output: string): string | undefined {
  return /\b(\d+\.\d+(?:\.\d+)?(?:[-+][\w.]+)?)\b/.exec(output)?.[1]
}

/**
 * Which agent CLIs are on PATH. Used to populate the account editor — it
 * resolves the executable's location and nothing more, so listing has no side
 * effect on the user's session or usage.
 *
 * `versions` also asks each found binary for `--version` — first-run setup
 * names what it found. Opt-in, so the status bar and the account editor, which
 * only need the path, do not spawn a process per CLI on every look.
 */
export async function detectCliBinaries(
  opts: { versions?: boolean } = {}
): Promise<{ binary: AICliBinary; label: string; path: string; version?: string }[]> {
  await shellPathReady()
  const lookup = process.platform === 'win32' ? 'where' : 'which'
  const found: { binary: AICliBinary; label: string; path: string; version?: string }[] = []
  for (const binary of CLI_BINARIES) {
    const spec = CLIS[binary]
    try {
      const { code, stdout } = await run(lookup, [spec.bin], '', 5_000)
      const path = stdout.split(/\r?\n/)[0]?.trim() ?? ''
      if (code === 0 && path) found.push({ binary, label: spec.label, path })
    } catch {
      // Not installed, or the lookup tool is missing: simply not offered.
    }
  }
  if (!opts.versions) return found
  return Promise.all(
    found.map(async (cli) => {
      try {
        const { code, stdout } = await run(cli.path, ['--version'], '', 5_000)
        const version = code === 0 ? parseCliVersion(stdout) : undefined
        return version ? { ...cli, version } : cli
      } catch {
        // A CLI that cannot say its version is still found.
        return cli
      }
    })
  )
}
