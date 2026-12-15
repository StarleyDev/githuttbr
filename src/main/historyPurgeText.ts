import { spawn } from 'child_process'
import { writeFile, unlink } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'

/** What a secret is replaced with in every rewritten file. */
export const PURGE_TEXT_MASK = '***REMOVED***'

/** Larger files are not searched: a secret lives in a config, not in a video. */
const MAX_BLOB_BYTES = 8 * 1024 * 1024

/** One git process fed `input` on stdin, its stdout returned as bytes. */
export function gitBytes(
  repoPath: string,
  args: string[],
  input?: Buffer | string,
  extraEnv?: NodeJS.ProcessEnv
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', ['-C', repoPath, ...args], {
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_NO_LAZY_FETCH: '1', FILTER_BRANCH_SQUELCH_WARNING: '1', ...extraEnv },
      stdio: ['pipe', 'pipe', 'pipe']
    })
    const out: Buffer[] = []
    const err: Buffer[] = []
    child.stdout.on('data', (c: Buffer) => out.push(c))
    child.stderr.on('data', (c: Buffer) => err.push(c))
    child.on('error', reject)
    child.on('close', (code) =>
      code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(Buffer.concat(err).toString().trim() || `git exited with ${code}`))
    )
    child.stdin.on('error', () => undefined) // git may exit without reading stdin
    child.stdin.end(input ?? '')
  })
}

/**
 * Every blob reachable from a branch or tag whose content holds `needle`,
 * with the content it would have once the text is masked. Read in two passes
 * of `cat-file --batch` — sizes, then the small enough ones — so a repository
 * is read once, never one process per file. The needle never reaches a
 * command line, where it would show in the process list.
 */
export async function findBlobsWithText(repoPath: string, needle: string): Promise<Map<string, Buffer>> {
  const hits = new Map<string, Buffer>()
  const text = Buffer.from(needle, 'utf8')
  if (!text.length) return hits
  const listed = (await gitBytes(repoPath, ['rev-list', '--objects', '--branches', '--tags'])).toString()
  const oids = [...new Set(listed.split('\n').map((l) => l.slice(0, 40)).filter((o) => /^[0-9a-f]{40}$/.test(o)))]
  if (!oids.length) return hits

  const checks = (await gitBytes(repoPath, ['cat-file', '--batch-check=%(objectname) %(objecttype) %(objectsize)'], oids.join('\n') + '\n')).toString()
  const blobs: string[] = []
  for (const line of checks.split('\n')) {
    const [oid, type, size] = line.split(' ')
    if (type === 'blob' && Number(size) <= MAX_BLOB_BYTES) blobs.push(oid)
  }
  if (!blobs.length) return hits

  // `--batch` output: "<oid> blob <size>\n<bytes>\n" per object.
  const raw = await gitBytes(repoPath, ['cat-file', '--batch'], blobs.join('\n') + '\n')
  let at = 0
  while (at < raw.length) {
    const nl = raw.indexOf(0x0a, at)
    if (nl < 0) break
    const [oid, , size] = raw.subarray(at, nl).toString().split(' ')
    const start = nl + 1
    const end = start + Number(size)
    const body = raw.subarray(start, end)
    if (body.includes(text)) hits.set(oid, replaceAll(body, text, Buffer.from(PURGE_TEXT_MASK)))
    at = end + 1
  }
  return hits
}

function replaceAll(body: Buffer, needle: Buffer, mask: Buffer): Buffer {
  const parts: Buffer[] = []
  let from = 0
  for (let i = body.indexOf(needle); i >= 0; i = body.indexOf(needle, from)) {
    parts.push(body.subarray(from, i), mask)
    from = i + needle.length
  }
  parts.push(body.subarray(from))
  return Buffer.concat(parts)
}

/** Commits on a branch or tag that add or change one of `oids`. */
export async function commitsTouchingBlobs(repoPath: string, oids: Set<string>): Promise<string[]> {
  if (!oids.size) return []
  const out = (
    await gitBytes(repoPath, ['log', '--branches', '--tags', '--no-renames', '--raw', '--no-abbrev', '--format=%x1e%H', '--diff-merges=first-parent'])
  ).toString()
  const commits: string[] = []
  for (const record of out.split('\x1e')) {
    const [sha, ...lines] = record.split('\n')
    if (!sha) continue
    // ":100644 100644 <old> <new> M\tpath" — the new side is the one this commit brought.
    if (lines.some((l) => l.startsWith(':') && oids.has(l.split(' ')[3] ?? ''))) commits.push(sha.trim())
  }
  return commits
}

/**
 * Rewrite every branch and tag so the blobs in `rewritten` are replaced by
 * their masked copies. The new blobs are written first; then filter-branch's
 * `--index-filter` swaps the object ids in each commit's index through a sed
 * script — no checkout per commit, and the secret is in neither the script nor
 * any argument. The caller has already taken the backup refs.
 */
export async function rewriteBlobs(repoPath: string, rewritten: Map<string, Buffer>): Promise<void> {
  const swaps: string[] = []
  for (const [oid, body] of rewritten) {
    const fresh = (await gitBytes(repoPath, ['hash-object', '-w', '--stdin'], body)).toString().trim()
    if (/^[0-9a-f]{40}$/.test(fresh)) swaps.push(`s/ ${oid} / ${fresh} /`)
  }
  if (!swaps.length) return
  const script = join(tmpdir(), `githuttbr-purge-${process.pid}-${Date.now()}.sed`)
  await writeFile(script, swaps.join('\n') + '\n', { mode: 0o600 })
  const quoted = `'${script.replace(/'/g, "'\\''")}'`
  try {
    await gitBytes(repoPath, [
      'filter-branch',
      '--force',
      '--index-filter',
      // ls-files -s: "<mode> <oid> <stage>\t<path>" — the oid sits between spaces.
      `git ls-files -s | sed -f ${quoted} | git update-index --index-info`,
      '--tag-name-filter',
      'cat',
      '--',
      '--branches',
      '--tags'
    ])
  } finally {
    await unlink(script).catch(() => undefined)
  }
}
