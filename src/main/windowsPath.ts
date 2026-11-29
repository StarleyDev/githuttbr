import { execFile } from 'child_process'
import { existsSync } from 'fs'
import { win32 } from 'path'

/**
 * A Windows process gets a copy of PATH when it starts and never sees a later
 * change. Installing Git for Windows while GitHuttBr is open therefore leaves
 * the app failing with `spawn git ENOENT` until a restart, though every new
 * terminal already finds git. The live PATH is in the registry, so it is read
 * again from there and merged in. The folders the Git installers use are tried
 * too: the "Git Bash only" install option never puts git on PATH at all.
 *
 * Only adds entries, never removes one, and only absolute ones: the cwd of
 * every git is a repository, and a relative entry would resolve inside it.
 */

const KEYS = [
  'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment',
  'HKCU\\Environment'
]

/** The `Path` value from `reg query <key> /v Path` output, or '' when absent. */
export function parseRegPath(output: string): string {
  const m = /^\s*Path\s+REG_(?:EXPAND_)?SZ\s+(.*)$/im.exec(output)
  return m ? m[1].trim() : ''
}

/** Expand `%VAR%` against `env`, case-insensitively; an unknown one is left as written. */
export function expandWinVars(value: string, env: NodeJS.ProcessEnv): string {
  const lower = new Map(Object.entries(env).map(([k, v]) => [k.toLowerCase(), v]))
  return value.replace(/%([^%;]+)%/g, (whole, name: string) => lower.get(name.toLowerCase()) ?? whole)
}

const isAbsoluteWin = (dir: string): boolean => /^[a-z]:\\/i.test(dir) || dir.startsWith('\\\\')

/**
 * `current` followed by the entries of `extra` it lacks, compared the way
 * Windows compares paths: case-insensitive, trailing backslash ignored.
 */
export function mergeWinPath(current: string, extra: string[]): string {
  const norm = (d: string): string => d.trim().replace(/\\+$/, '').toLowerCase()
  const parts = current.split(';').filter((d) => d.trim())
  const seen = new Set(parts.map(norm))
  for (const dir of extra) {
    const d = dir.trim()
    if (!d || !isAbsoluteWin(d) || seen.has(norm(d))) continue
    seen.add(norm(d))
    parts.push(d)
  }
  return parts.join(';')
}

/** Where Git for Windows (machine-wide, per-user) and Scoop put `git.exe`. */
export function knownGitDirs(env: NodeJS.ProcessEnv): string[] {
  const roots = [env['ProgramFiles'], env['ProgramW6432'], env['ProgramFiles(x86)']]
  const dirs = roots.filter((r): r is string => !!r).map((r) => win32.join(r, 'Git', 'cmd'))
  if (env['LOCALAPPDATA']) dirs.push(win32.join(env['LOCALAPPDATA'], 'Programs', 'Git', 'cmd'))
  if (env['USERPROFILE']) dirs.push(win32.join(env['USERPROFILE'], 'scoop', 'shims'))
  return dirs
}

function regPath(key: string): Promise<string> {
  return new Promise((resolve) => {
    execFile('reg', ['query', key, '/v', 'Path'], { timeout: 5000, windowsHide: true }, (err, stdout) =>
      resolve(err ? '' : parseRegPath(stdout))
    )
  })
}

/**
 * Merge the registry's PATH and any Git install folder into `process.env.PATH`.
 * True when something was added — the caller's signal that a git that was not
 * found a moment ago may be found now. A no-op off Windows.
 */
export async function refreshWindowsPath(): Promise<boolean> {
  if (process.platform !== 'win32') return false
  const fromRegistry = (await Promise.all(KEYS.map(regPath)))
    .flatMap((v) => expandWinVars(v, process.env).split(';'))
  const installs = knownGitDirs(process.env).filter((d) => existsSync(win32.join(d, 'git.exe')))
  // process.env is case-insensitive on Windows: PATH and Path are one variable.
  const current = process.env['PATH'] ?? ''
  const next = mergeWinPath(current, [...fromRegistry, ...installs])
  if (next === current) return false
  process.env['PATH'] = next
  return true
}

/** Node's error when the git executable itself could not be found. */
export function isGitMissingError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err)
  return /spawn git(?:\.exe)? ENOENT/i.test(message)
}
