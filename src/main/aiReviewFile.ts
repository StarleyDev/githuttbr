import { execFile } from 'node:child_process'
import { appendFile, lstat, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { formatReviewDocument, type AIReview } from '../shared/aiReview'

/** The repository's own copy of a finished review, in `.reviews/`, kept out of commits. */

export const REVIEWS_FOLDER = '.reviews'

function runGit(repoPath: string, args: string[]): Promise<{ stdout: string }> {
  return new Promise((resolve) => {
    execFile('git', ['-C', repoPath, ...args], { timeout: 10_000, windowsHide: true }, (_err, stdout) =>
      resolve({ stdout: stdout.toString() })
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

/**
 * The project's `.gitignore` leaves the folder out for everyone who clones it. A rule that
 * lives only on this computer (`info/exclude`, a global file) is not enough; one the project
 * already has decides, also when it keeps the folder in git on purpose.
 */
async function addReviewsToGitignore(repoPath: string): Promise<void> {
  // The folder and a file in it: a rule may name either one. Git knows the first as a folder only once it is there.
  // `--no-index`: with a review already committed, git would not tell the rule that keeps the folder in.
  const { stdout } = await runGit(repoPath, ['check-ignore', '-v', '--no-index', REVIEWS_FOLDER, `${REVIEWS_FOLDER}/x.md`])
  if (/^(\.reviews\/)?\.gitignore:/m.test(stdout)) return
  const file = join(repoPath, '.gitignore')
  const found = await lstat(file).catch(() => null)
  // As with the folder: a link could lead the write out of the repository.
  if (found && !found.isFile()) throw new Error('.gitignore is not a file')
  const current = found ? await readFile(file, 'utf-8') : ''
  const eol = current.includes('\r\n') ? '\r\n' : '\n'
  await appendFile(file, `${current && !current.endsWith('\n') ? eol : ''}${REVIEWS_FOLDER}/${eol}`)
}

/** Writes the review and returns its repo-relative path. Never over a file that is there. */
export async function saveReviewToRepo(review: AIReview): Promise<string> {
  const { repoPath } = review.target
  const dir = join(repoPath, REVIEWS_FOLDER)
  const found = await lstat(dir).catch(() => null)
  // A cloned repository could ship `.reviews` as a link that points anywhere.
  if (found && !found.isDirectory()) throw new Error(`${REVIEWS_FOLDER} is not a folder`)
  if (!found) await mkdir(dir)
  // Before the copy, so it is never there for a commit to take.
  await addReviewsToGitignore(repoPath)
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
