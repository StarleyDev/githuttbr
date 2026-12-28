import { execFile } from 'node:child_process'
import { isSecretFile } from '../shared/secretFiles'
import { isGeneratedFile, type ReviewPartInput } from './aiReviewParts'

/**
 * Who uses what a part changed. A signed-in agent CLI looks this up itself;
 * a model behind an API key sees only what it is sent, so the app looks for it
 * and sends a few lines of each place.
 */

const DECLARATIONS: RegExp[] = [
  /\b(?:function|class|interface|type|enum|struct|trait|def|fn|func|module|record|object)\s+([A-Za-z_$][\w$]*)/g,
  /\b(?:const|let|var|val)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=/g,
  // A method: a name, its parameters, and a body or a return type after them.
  /^\s*(?:(?:public|private|protected|static|async|override|final|export|abstract)\s+)*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::\s*[^={]+)?\{/g
]
const NOT_NAMES = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'function', 'constructor', 'else', 'with'])

const MAX_NAMES = 12
const MAX_PLACES_PER_NAME = 6
const MAX_CHARS = 6_000
const GREP_TIMEOUT_MS = 15_000

/** Names declared on the changed lines. Short ones match half a repository and say nothing. */
export function getChangedNames(part: ReviewPartInput): string[] {
  const names = new Set<string>()
  for (const chunk of part.chunks)
    for (const line of chunk.lines) {
      if (line.kind === 'ctx') continue
      for (const re of DECLARATIONS)
        for (const m of line.text.matchAll(re)) if (m[1].length >= 4 && !NOT_NAMES.has(m[1])) names.add(m[1])
    }
  return [...names].slice(0, MAX_NAMES)
}

function runGit(repoPath: string, args: string[], signal: AbortSignal): Promise<string> {
  return new Promise((resolve) => {
    execFile(
      'git',
      ['-C', repoPath, ...args],
      { timeout: GREP_TIMEOUT_MS, maxBuffer: 16 * 1024 * 1024, windowsHide: true, signal },
      // "No match" and "no such commit" both read as nothing found: this is help, never a reason to fail the review.
      (err, stdout) => resolve(err ? '' : stdout.toString())
    )
  })
}

const RULE_FILES = ['CLAUDE.md', 'AGENTS.md']
const MAX_RULE_CHARS = 12_000

/**
 * The repository's instructions for contributors, read at HEAD: the commit you
 * have checked out, not the pull request's, which could rewrite its own rules.
 */
export async function readRepoRules(repoPath: string, signal: AbortSignal): Promise<string> {
  const read = await Promise.all(RULE_FILES.map((f) => runGit(repoPath, ['show', `HEAD:${f}`], signal)))
  return read
    .map((text, i) => ({ file: RULE_FILES[i], text: text.trim() }))
    // Often one is a pointer to the other, or the same text twice.
    .filter((r, i, all) => r.text && all.findIndex((o) => o.text === r.text) === i)
    .map((r) => `${r.file}:\n${r.text.length > MAX_RULE_CHARS ? `${r.text.slice(0, MAX_RULE_CHARS)}\n(cut here: the file is longer)` : r.text}`)
    .join('\n\n')
}

/** Lines elsewhere in the repository that name what changed, as prompt text; empty when there are none. */
export async function findUsages(
  repoPath: string,
  part: ReviewPartInput,
  headSha: string | undefined,
  signal: AbortSignal
): Promise<string> {
  const names = getChangedNames(part)
  if (!names.length) return ''
  // The pull request's own commit when this clone has it. Committed content only, never the working tree.
  const hasHead = !!headSha && /^[0-9a-f]{40,64}$/i.test(headSha) && (await runGit(repoPath, ['cat-file', '-t', headSha], signal)).trim() === 'commit'
  const rev = hasHead ? headSha : 'HEAD'
  const changed = new Set(part.chunks.map((c) => c.path))
  const blocks: string[] = []
  let used = 0
  for (const name of names) {
    const out = await runGit(repoPath, ['grep', '-n', '-I', '-w', '-F', '--full-name', '--no-color', '-z', '-e', name, rev, '--'], signal)
    const places: string[] = []
    for (const raw of out.split('\n')) {
      // `-z`: <rev>:<path> NUL <line> NUL <text>
      const [where, line, code] = raw.split('\0')
      const path = where?.slice(rev.length + 1)
      if (!path || !line || code === undefined || changed.has(path) || isSecretFile(path) || isGeneratedFile(path)) continue
      places.push(`${path}:${line} ${code.trim().slice(0, 200)}`)
      if (places.length >= MAX_PLACES_PER_NAME) break
    }
    if (!places.length) continue
    const block = `${name}:\n${places.join('\n')}`
    if (used + block.length > MAX_CHARS) break
    used += block.length
    blocks.push(block)
  }
  return blocks.join('\n\n')
}
