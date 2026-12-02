import type { BisectLogEntry } from './types'

/**
 * Read the verdicts out of `git bisect log`. Each one is a comment line git
 * writes before the command it replays — `# bad: [<sha>] <subject>` — which
 * carries the subject the command line lacks. Status and "first bad commit"
 * comments are not verdicts and are left out.
 */
export function parseBisectLog(text: string): BisectLogEntry[] {
  const out: BisectLogEntry[] = []
  for (const line of text.split('\n')) {
    const m = /^# (good|bad|skip): \[([0-9a-f]{7,64})\] ?(.*)$/.exec(line.trim())
    if (m) out.push({ term: m[1] as BisectLogEntry['term'], sha: m[2], subject: m[3] })
  }
  return out
}
