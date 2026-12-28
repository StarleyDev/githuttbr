import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { SubscriptionCli } from '../shared/types'
import { parseClaudeLimits, parseCodexLimits, type PlanLimit, type PlanLimitsReading } from '../shared/aiPlanLimits'
import { CODEX_SUBSCRIPTION, subscriptionEnv } from './aiCli'
import { shellPathReady } from './fix-path'
import { isShotMode } from './shotMode'

/**
 * What is left of the user's own plan, asked of the CLI they signed in to. The
 * CLI does the asking: no credential is read here, and neither question reaches
 * a model, so reading the limits does not use them up.
 */

const READ_TIMEOUT_MS = 30_000
const KILL_GRACE_MS = 2_000
/** The vendors limit how often this may be asked; a click in a row gets the last answer. */
const FRESH_MS = 60_000

const readings = new Map<string, { at: number; reading: Promise<PlanLimitsReading> }>()

/**
 * Runs a CLI, feeding `onLine` each line it prints until that returns true, the
 * process ends or time is up. It never waits for the process to go: one that
 * ignores the signal, or left a child holding its output, would hold the plan's
 * reading with it.
 */
function runCliByLine(
  file: string,
  args: string[],
  cwd: string,
  start: (send: (text: string) => void) => void,
  onLine: (line: string, send: (text: string) => void) => boolean
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { cwd, env: subscriptionEnv(), windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
    let settled = false
    const settle = (error?: Error): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.stdin.destroy()
      child.stdout.destroy()
      if (child.exitCode === null && child.signalCode === null) {
        child.kill()
        const force = setTimeout(() => child.kill('SIGKILL'), KILL_GRACE_MS)
        force.unref()
        child.once('exit', () => clearTimeout(force))
      }
      if (error) reject(error)
      else resolve()
    }
    const timer = setTimeout(() => settle(), READ_TIMEOUT_MS)
    const send = (text: string): void => void child.stdin.write(text)
    let rest = ''
    // A CLI that exits without reading stdin turns the write into EPIPE.
    child.stdin.on('error', () => undefined)
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      const lines = (rest + chunk).split('\n')
      rest = lines.pop() ?? ''
      if (lines.some((line) => onLine(line, send))) settle()
    })
    child.on('error', settle)
    child.on('close', () => {
      if (rest && !settled) onLine(rest, () => undefined)
      settle()
    })
    start(send)
    if (args[0] === '-p') child.stdin.end()
  })
}

/** `/usage` as a prompt: Claude Code answers it itself. No settings or MCP servers of the user's are started for it. */
async function readClaudeLimits(file: string, cwd: string): Promise<PlanLimit[] | null> {
  let limits: PlanLimit[] | null = null
  const args = [
    '-p', '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
    '--strict-mcp-config', '--setting-sources', '', '--tools', ''
  ]
  await runCliByLine(file, args, cwd, (send) => send('/usage'), (line) => {
    limits ??= parseClaudeLimits(line)
    return limits !== null
  })
  return limits
}

async function readCodexLimits(file: string, cwd: string): Promise<PlanLimit[] | null> {
  let limits: PlanLimit[] | null = null
  const message = (value: object): string => `${JSON.stringify(value)}\n`
  await runCliByLine(
    file,
    [...CODEX_SUBSCRIPTION, 'app-server'],
    cwd,
    (send) =>
      send(
        message({
          method: 'initialize',
          id: 0,
          params: { clientInfo: { name: 'githuttbr', title: 'GitHuttBr', version: '1' } }
        })
      ),
    (line, send) => {
      let reply: { id?: unknown; result?: unknown }
      try {
        reply = JSON.parse(line) as typeof reply
      } catch {
        return false
      }
      if (reply?.id === 0) {
        send(message({ method: 'initialized', params: {} }) + message({ method: 'account/rateLimits/read', id: 1 }))
        return false
      }
      if (reply?.id !== 1) return false
      limits = parseCodexLimits(reply.result)
      return true
    }
  )
  return limits
}

async function readLimits(binary: SubscriptionCli, file: string): Promise<PlanLimitsReading> {
  await shellPathReady()
  // An empty folder: nothing of a repository is in reach of the CLI.
  const cwd = await mkdtemp(join(tmpdir(), 'githuttbr-limits-'))
  try {
    const limits = await (binary === 'claude' ? readClaudeLimits(file, cwd) : readCodexLimits(file, cwd))
    return limits ? { status: 'ok', limits, readAt: Date.now() } : { status: 'unavailable', readAt: Date.now() }
  } catch {
    return { status: 'unavailable', readAt: Date.now() }
  } finally {
    await rm(cwd, { recursive: true, force: true, maxRetries: 3, retryDelay: 500 }).catch(() => undefined)
  }
}

export function readPlanLimits(binary: unknown, path: unknown): Promise<PlanLimitsReading> {
  // A screenshot must never carry the plan of whoever takes it.
  if ((binary !== 'claude' && binary !== 'codex') || typeof path !== 'string' || isShotMode()) {
    return Promise.resolve({ status: 'unavailable', readAt: Date.now() })
  }
  const file = path.trim() || binary
  const key = `${binary}:${file}`
  const last = readings.get(key)
  if (last && Date.now() - last.at < FRESH_MS) return last.reading
  const reading = readLimits(binary, file)
  readings.set(key, { at: Date.now(), reading })
  // A failure is not kept: signing in and asking again has to work at once.
  void reading.then((r) => {
    if (r.status !== 'ok' && readings.get(key)?.reading === reading) readings.delete(key)
  })
  return reading
}
