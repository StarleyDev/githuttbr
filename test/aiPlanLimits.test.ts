import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { getElapsedPercent, parseClaudeLimits, parseCodexLimits, type PlanLimit } from '../src/shared/aiPlanLimits'
import { describeReset, describeWindow, getPlanAccounts, getPlanColor, getPlanRings } from '../src/renderer/src/lib/planLimits'
import { getUsageColor } from '../src/renderer/src/lib/usageColor'
import type { AIAccount, AIConfig } from '../src/shared/types'

vi.mock('electron', () => ({ app: { isPackaged: true }, ipcMain: { handle: () => undefined } }))
const { readPlanLimits } = await import('../src/main/aiPlanLimits')

const NOW = Date.UTC(2026, 0, 5, 12)
const HOUR = 3_600_000
const reset = new Date(NOW + HOUR).toISOString()
const claudeLine = JSON.stringify({
  type: 'assistant',
  usage_report: {
    rate_limits: {
      limits: [
        { kind: 'session', group: 'session', percent: 13, resets_at: reset, scope: null, severity: 'normal' },
        { kind: 'weekly_scoped', group: 'weekly', percent: 91, resets_at: null, scope: { model: { display_name: 'Opus' } }, severity: 'warning' },
        { kind: 'broken', group: 'weekly' }
      ]
    }
  }
})
const codexResult = {
  rateLimits: {
    primary: { usedPercent: 25, windowDurationMins: 300, resetsAt: (NOW + HOUR) / 1000 },
    secondary: { usedPercent: 100, windowDurationMins: 10080, resetsAt: null }
  }
}
const limit = (over: Partial<PlanLimit> = {}): PlanLimit => ({
  windowMins: 300, percent: 13, resetsAt: NOW + HOUR, severity: 'normal', ...over
})

describe('reading a plan from what its CLI prints', () => {
  it('takes Claude rows in order and skips one without a share', () => {
    expect(parseClaudeLimits(`not json\n{"type":"system"}\n${claudeLine}\n`)).toEqual([
      limit(),
      { windowMins: 10080, scope: 'Opus', percent: 91, resetsAt: null, severity: 'warning' }
    ])
  })

  it('tells "no report" from "no limits"', () => {
    expect(parseClaudeLimits('{"type":"assistant"}')).toBeNull()
    expect(parseClaudeLimits('{"usage_report":{"rate_limits":null}}')).toBeNull()
    expect(parseClaudeLimits('{"usage_report":{"rate_limits":{"limits":[]}}}')).toEqual([])
  })

  it('takes both Codex windows, with seconds as milliseconds', () => {
    expect(parseCodexLimits(codexResult)).toEqual([
      limit({ percent: 25 }),
      { windowMins: 10080, percent: 100, resetsAt: null, severity: 'critical' }
    ])
    expect(parseCodexLimits({ ...codexResult, rateLimitsByLimitId: {} })).toHaveLength(2)
    expect(parseCodexLimits({ rateLimits: null })).toBeNull()
    expect(parseCodexLimits(undefined)).toBeNull()
  })
})

describe('the pace', () => {
  it('compares the share used with the share of the window gone by', () => {
    expect(getElapsedPercent(limit(), NOW)).toBe(80)
  })

  it('has none without a window, a reset, or once the reset has passed', () => {
    expect(getElapsedPercent(limit({ windowMins: null }), NOW)).toBeNull()
    expect(getElapsedPercent(limit({ resetsAt: null }), NOW)).toBeNull()
    expect(getElapsedPercent(limit({ resetsAt: NOW }), NOW)).toBeNull()
  })

  it('words the window and the wait', () => {
    expect(describeWindow(300).key).toBe('planLimits.fiveHours')
    expect(describeWindow(10080).key).toBe('planLimits.week')
    expect(describeWindow(1440)).toEqual({ key: 'planLimits.hours', vars: { n: 24 } })
    expect(describeReset(NOW + 217 * 60_000, NOW)).toEqual({ key: 'planLimits.inHoursMinutes', vars: { h: 3, m: 37 } })
    expect(describeReset(NOW + 17 * HOUR, NOW)).toEqual({ key: 'planLimits.inHours', vars: { h: 17 } })
    expect(describeReset(NOW + 52 * HOUR, NOW)).toEqual({ key: 'planLimits.inDays', vars: { d: 2, h: 4 } })
    expect(describeReset(NOW, NOW)?.key).toBe('planLimits.resetDone')
    expect(describeReset(null, NOW)).toBeNull()
  })
})

describe('the colour of a limit', () => {
  it('goes green, blue, yellow, orange and red as the share used grows', () => {
    const stops = [0, 40, 55, 80, 100].map(getUsageColor)
    expect(stops).toEqual(['#16a34a', '#3b82f6', '#e0a800', '#ea6a0c', '#dc2626'])
    expect(getUsageColor(140)).toBe(getUsageColor(100))
  })

  it('reddens with every step from yellow on', () => {
    const greens = [55, 65, 75, 85, 95, 100].map((p) => parseInt(getUsageColor(p).slice(3, 5), 16))
    expect([...greens].sort((a, b) => b - a)).toEqual(greens)
    expect(new Set(greens).size).toBe(greens.length)
  })

  it('heeds the vendor when it warns earlier, and nothing once the window started over', () => {
    expect(getPlanColor(limit(), NOW)).toBe(getUsageColor(13))
    expect(getPlanColor(limit({ severity: 'warning' }), NOW)).toBe(getUsageColor(80))
    expect(getPlanColor(limit({ percent: 93, severity: 'warning' }), NOW)).toBe(getUsageColor(93))
    expect(getPlanColor(limit({ severity: 'critical' }), NOW)).toBe(getUsageColor(100))
    expect(getPlanColor(limit({ severity: 'critical', resetsAt: NOW }), NOW)).toBe(getUsageColor(0))
  })

  it('gives the fullest model limit a ring of its own, and none to a plan without one', () => {
    const week = limit({ windowMins: 10080 })
    const fable = limit({ windowMins: 10080, scope: 'Fable', percent: 97 })
    expect(getPlanRings([limit(), week], NOW).map((r) => r.limit)).toEqual([limit(), week])
    expect(getPlanRings([limit(), week, limit({ scope: 'Opus' }), fable], NOW)[2].limit).toBe(fable)
    // A warned limit comes before a fuller one, and one that started over comes last.
    const warned = limit({ scope: 'Opus', percent: 60, severity: 'critical' })
    expect(getPlanRings([fable, warned], NOW)[2].limit).toBe(warned)
    expect(getPlanRings([{ ...fable, resetsAt: NOW }, limit({ scope: 'Opus' })], NOW)[2].limit?.scope).toBe('Opus')
  })
})

describe('which accounts have a plan', () => {
  const account = (over: Partial<AIAccount>): AIAccount =>
    ({ id: 'a', label: 'A', provider: 'cli', endpoint: '', apiKey: '', model: '', ...over }) as AIAccount
  const config = (accounts: AIAccount[], enabled = true): AIConfig => ({ enabled, accounts }) as AIConfig

  it('lists each signed-in CLI once, and nothing billed per use', () => {
    const accounts = [
      account({ id: 'a', cli: 'claude' }),
      account({ id: 'b', cli: 'claude' }),
      account({ id: 'c', cli: 'codex' }),
      account({ id: 'd', provider: 'openai' })
    ]
    expect(getPlanAccounts(config(accounts)).map((p) => p.binary)).toEqual(['claude', 'codex'])
    expect(getPlanAccounts(config(accounts, false))).toEqual([])
  })

  it('puts the plan in use first', () => {
    const accounts = [account({ id: 'a', cli: 'claude' }), account({ id: 'b', cli: 'codex' })]
    expect(getPlanAccounts({ ...config(accounts), defaultAccountId: 'b' }).map((p) => p.binary)).toEqual(['codex', 'claude'])
  })
})

// The stand-ins are shell scripts.
describe.skipIf(process.platform === 'win32')('asking the CLI', () => {
  const dir = mkdtempSync(join(tmpdir(), 'githuttbr-fake-cli-'))
  afterAll(() => rmSync(dir, { recursive: true, force: true }))
  const makeCli = (name: string, body: string): string => {
    const file = join(dir, name)
    writeFileSync(file, `#!/bin/sh\n${body}\n`)
    chmodSync(file, 0o755)
    return file
  }

  it('sends Claude Code /usage and nothing else', async () => {
    const file = makeCli('claude', `[ "$(cat)" = "/usage" ] || exit 1\ncat <<'END'\n${claudeLine}\nEND`)
    const reading = await readPlanLimits('claude', file)
    expect(reading.status === 'ok' && reading.limits.map((l) => l.percent)).toEqual([13, 91])
  })

  it('initializes Codex before asking, and stops it after the answer', async () => {
    const file = makeCli(
      'codex',
      `read a; case "$a" in *initialize*) ;; *) exit 1;; esac
echo '{"id":0,"result":{}}'
read b; case "$b" in *initialized*) ;; *) exit 1;; esac
read c; case "$c" in *account/rateLimits/read*) ;; *) exit 1;; esac
echo '${JSON.stringify({ id: 1, result: codexResult })}'
read never`
    )
    const reading = await readPlanLimits('codex', file)
    expect(reading.status === 'ok' && reading.limits.map((l) => l.percent)).toEqual([25, 100])
  })

  it('answers without waiting for a process that stays', async () => {
    // The shell leaves a child holding its output, so the process never "closes" in time.
    const file = makeCli('lingering', `cat <<'END'\n${claudeLine}\nEND\nsleep 6`)
    const started = Date.now()
    expect((await readPlanLimits('claude', file)).status).toBe('ok')
    expect(Date.now() - started).toBeLessThan(4_000)
  })

  it('asks again right after a failure, and not after an answer', async () => {
    const file = makeCli('late', 'cat >/dev/null; echo hello')
    expect((await readPlanLimits('claude', file)).status).toBe('unavailable')
    makeCli('late', `cat >/dev/null; cat <<'END'\n${claudeLine}\nEND`)
    const first = await readPlanLimits('claude', file)
    expect(first.status).toBe('ok')
    expect(await readPlanLimits('claude', file)).toBe(first)
  })

  it('says so when the CLI is missing, silent or not one that has a plan', async () => {
    expect((await readPlanLimits('claude', join(dir, 'absent'))).status).toBe('unavailable')
    expect((await readPlanLimits('claude', makeCli('old', 'cat >/dev/null; echo hello'))).status).toBe('unavailable')
    expect((await readPlanLimits('devin', '')).status).toBe('unavailable')
  })
})
