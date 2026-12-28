import { execFile } from 'node:child_process'
import type { ReviewCommits } from '../shared/aiReview'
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
/** A stored value's key, where it is read, written or removed: who else touches it matters as much as who calls a function. */
const STORED_KEYS = /\b(?:get|set|remove|has|delete)(?:Item)?(?:<[^>()]*>)?\(\s*['"`]([A-Za-z_][\w.:-]{3,})['"`]/g
const NOT_NAMES = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'function', 'constructor', 'else', 'with'])

const MAX_NAMES = 12
/** Places kept for stored keys: a part declares more names than fit, and would leave them none. */
const MAX_KEYS = 4
const MAX_PLACES_PER_NAME = 6
const MAX_CHARS = 6_000
const GREP_TIMEOUT_MS = 15_000

/** The stored keys the changed lines touch, then the names they declare. Short ones match half a repository and say nothing. */
export function getChangedNames(part: ReviewPartInput): string[] {
  const names = new Set<string>()
  const keys = new Set<string>()
  for (const chunk of part.chunks)
    for (const line of chunk.lines) {
      if (line.kind === 'ctx') continue
      for (const re of DECLARATIONS)
        for (const m of line.text.matchAll(re)) if (m[1].length >= 4 && !NOT_NAMES.has(m[1])) names.add(m[1])
      for (const m of line.text.matchAll(STORED_KEYS)) keys.add(m[1])
    }
  const kept = [...keys].slice(0, Math.max(MAX_KEYS, MAX_NAMES - names.size))
  return [...new Set([...kept, ...names])].slice(0, MAX_NAMES)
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
/** Instructions of the folders a part touches: the nearest ones, and shorter, as they come on top of the root's. */
const MAX_FOLDER_RULES = 4
const MAX_FOLDER_RULE_CHARS = 4_000

/** The rule files in the folders above these paths, deepest first. The root's are read apart. */
async function listFolderRules(repoPath: string, paths: readonly string[], signal: AbortSignal): Promise<string[]> {
  const folders = new Set<string>()
  for (const path of paths) for (let at = path.lastIndexOf('/'); at > 0; at = path.lastIndexOf('/', at - 1)) folders.add(path.slice(0, at))
  if (!folders.size) return []
  const wanted = [...folders].flatMap((d) => RULE_FILES.map((f) => `${d}/${f}`))
  const out = await runGit(repoPath, ['--literal-pathspecs', 'ls-tree', '-z', '--full-tree', 'HEAD', '--', ...wanted], signal)
  const depth = (p: string): number => p.split('/').length
  return out
    .split('\0')
    // `<mode> blob <id>TAB<path>`. A symbolic link's text is only the name of another file.
    .filter((entry) => entry.startsWith('100'))
    .map((entry) => entry.slice(entry.indexOf('\t') + 1))
    .sort((a, b) => depth(b) - depth(a))
    .slice(0, MAX_FOLDER_RULES)
}

/**
 * The repository's instructions for contributors, read at HEAD: the commit you
 * have checked out, not the pull request's, which could rewrite its own rules.
 */
export async function readRepoRules(repoPath: string, signal: AbortSignal, paths: readonly string[] = []): Promise<string> {
  const files = [...RULE_FILES, ...(await listFolderRules(repoPath, paths, signal))]
  const read = await Promise.all(files.map((f) => runGit(repoPath, ['show', `HEAD:${f}`], signal)))
  return read
    .map((text, i) => ({ file: files[i], text: text.trim(), max: i < RULE_FILES.length ? MAX_RULE_CHARS : MAX_FOLDER_RULE_CHARS }))
    // Often one is a pointer to the other, or the same text twice.
    .filter((r, i, all) => r.text && all.findIndex((o) => o.text === r.text) === i)
    .map((r) => `${r.file}:\n${r.text.length > r.max ? `${r.text.slice(0, r.max)}\n(cut here: the file is longer)` : r.text}`)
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
    const out = await runGit(repoPath, ['grep', '-n', '-I', '-w', '-F', '--full-name', '--no-color', '--no-column', '-z', '-e', name, rev, '--'], signal)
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
    // A shorter one after it may still fit.
    if (used + block.length > MAX_CHARS) continue
    used += block.length
    blocks.push(block)
  }
  return blocks.join('\n\n')
}

/** A branch's commits against its base, by content: a cherry-picked one is in the base already. Undefined when git cannot tell. */
export async function readReviewCommits(repoPath: string, base: string, head: string): Promise<ReviewCommits | undefined> {
  if (!base || !head || base.startsWith('-') || head.startsWith('-')) return undefined
  const out = await runGit(repoPath, ['cherry', '-v', base, head], AbortSignal.timeout(GREP_TIMEOUT_MS))
  const lines = out.split('\n').filter(Boolean)
  if (!lines.length) return undefined
  const inBase = lines.filter((l) => l.startsWith('-'))
  return {
    own: lines.length - inBase.length,
    inBase: inBase.slice(0, 20).map((l) => l.replace(/^- \S+ /, '')),
    inBaseCount: inBase.length
  }
}
