import { execFile } from 'node:child_process'
import { appendFile, lstat, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join } from 'node:path'
import { formatReviewDocument, type AIReview } from '../shared/aiReview'

/** The repository's own copy of a finished review, in `.reviews/`, kept out of commits. */

export const REVIEWS_FOLDER = '.reviews'

function runGit(repoPath: string, args: string[]): Promise<{ ok: boolean; stdout: string }> {
  return new Promise((resolve) => {
    execFile('git', ['-C', repoPath, ...args], { timeout: 10_000, windowsHide: true }, (err, stdout) =>
      resolve({ ok: !err, stdout: stdout.toString() })
    )
  })
}

export function getReviewFileName(review: AIReview): string {
  const d = new Date(review.finishedAt ?? review.createdAt)
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  // A branch name can hold anything git allows; the file keeps what every system does.
  const branch =
    review.target.source
      .normalize('NFD')
      .replace(/[^\w.-]+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(0, 80) || 'review'
  return `${day}-review-${branch}${review.round > 1 ? `-r${review.round}` : ''}`
}

/** Ignored through `.git/info/exclude`: local to this clone, so the project's `.gitignore` stays as it is. */
async function excludeReviewsFolder(repoPath: string): Promise<void> {
  if ((await runGit(repoPath, ['check-ignore', '-q', `${REVIEWS_FOLDER}/x.md`])).ok) return
  const { ok, stdout } = await runGit(repoPath, ['rev-parse', '--git-path', 'info/exclude'])
  const rel = stdout.trim()
  if (!ok || !rel) return
  const file = isAbsolute(rel) ? rel : join(repoPath, rel)
  await mkdir(dirname(file), { recursive: true })
  const current = await readFile(file, 'utf-8').catch(() => '')
  await appendFile(file, `${current && !current.endsWith('\n') ? '\n' : ''}${REVIEWS_FOLDER}/\n`)
}

/** Writes the review and returns its repo-relative path. Never over a file that is there. */
export async function saveReviewToRepo(review: AIReview): Promise<string> {
  const { repoPath } = review.target
  const dir = join(repoPath, REVIEWS_FOLDER)
  const found = await lstat(dir).catch(() => null)
  // A cloned repository could ship `.reviews` as a link that points anywhere.
  if (found && !found.isDirectory()) throw new Error(`${REVIEWS_FOLDER} is not a folder`)
  if (!found) await mkdir(dir)
  await excludeReviewsFolder(repoPath)
  const base = getReviewFileName(review)
  for (let n = 1; n < 100; n++) {
    const name = `${base}${n > 1 ? `-${n}` : ''}.md`
    try {
      await writeFile(join(dir, name), formatReviewDocument(review), { encoding: 'utf-8', flag: 'wx' })
      return `${REVIEWS_FOLDER}/${name}`
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err
    }
  }
  throw new Error(`Too many files named ${base}`)
}
