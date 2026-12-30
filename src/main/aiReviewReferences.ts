import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { REFERENCE_RE, type ReviewFinding, type ReviewTarget } from '../shared/aiReview'
import { isSafeRepoPath } from './aiSchemas'

/**
 * The other places a finding names (`src/a.ts:42`) are the model's word, unlike
 * the finding's own line. Each is looked up: only one that exists becomes a
 * link, and a line past the end of its file loses its number.
 */

const TEXTS = ['problem', 'scenario', 'suggestion', 'confirm', 'elsewhere'] as const
const MAX_FILES = 40

function runGit(repoPath: string, args: string[], signal: AbortSignal): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(
      'git',
      ['-C', repoPath, ...args],
      { timeout: 10_000, maxBuffer: 16 * 1024 * 1024, windowsHide: true, signal },
      (err, stdout) => resolve(err ? null : stdout.toString())
    )
  })
}

/** The commit whose files the review talks about; null for the working folder. */
async function getReviewedCommit(target: ReviewTarget, signal: AbortSignal): Promise<string | null> {
  if (target.uncommitted) return null
  const wanted = target.pr ? target.pr.headSha : target.source
  const found = wanted ? await runGit(target.repoPath, ['rev-parse', '--verify', '--quiet', '--end-of-options', `${wanted}^{commit}`], signal) : null
  return found?.trim() || 'HEAD'
}

async function countLines(target: ReviewTarget, commit: string | null, path: string, signal: AbortSignal): Promise<number> {
  const text = commit
    ? await runGit(target.repoPath, ['show', `${commit}:${path}`], signal)
    : await readFile(join(target.repoPath, path), 'utf-8').catch(() => null)
  return text === null ? 0 : text.replace(/\n$/, '').split('\n').length
}

export async function checkReferences(findings: ReviewFinding[], target: ReviewTarget, signal: AbortSignal): Promise<ReviewFinding[]> {
  const paths = new Set<string>()
  for (const f of findings)
    for (const key of TEXTS) for (const m of (f[key] ?? '').matchAll(REFERENCE_RE)) if (isSafeRepoPath(m[1])) paths.add(m[1])
  if (!paths.size) return findings
  const commit = await getReviewedCommit(target, signal)
  const lines = new Map(
    await Promise.all([...paths].slice(0, MAX_FILES).map(async (p) => [p, await countLines(target, commit, p, signal)] as const))
  )
  return findings.map((f) => {
    const references = new Set<string>()
    const checkText = (text: string): string =>
      text.replace(REFERENCE_RE, (all, path: string, from: string, to?: string) => {
        const count = lines.get(path)
        if (!count) return all
        if (Number(from) < 1 || Number(to ?? from) > count) return `\`${path}\``
        references.add(all.slice(1, -1))
        return all
      })
    const checked = Object.fromEntries(TEXTS.flatMap((key) => (f[key] ? [[key, checkText(f[key])]] : [])))
    return { ...f, ...checked, ...(references.size ? { references: [...references] } : {}) }
  })
}

/** The commit uncommitted changes sit on, short. */
export async function readHeadCommit(repoPath: string): Promise<string | undefined> {
  return (await runGit(repoPath, ['rev-parse', '--short=8', 'HEAD'], AbortSignal.timeout(10_000)))?.trim() || undefined
}
