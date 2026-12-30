import { app } from 'electron'
import { mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { AIReview } from '../shared/aiReview'
import type { PreviousPoint } from './aiReviewPrompt'
import type { ReviewPartInput } from './aiReviewParts'
import { writePrivateFile } from './privateFile'

/**
 * AI reviews on disk, one private file each, so a finished review costs one
 * small write and a damaged file loses one review, not the history.
 */

/** What a review needs to go on. It holds the diff, so it is dropped when the review ends well. */
export interface ReviewWork {
  parts: ReviewPartInput[]
  languageName: string
  saveToRepo: boolean
  /** The user's own rules. Here and not in the review, so they leave the disk with the diff. */
  ownRules?: string
  /** Points of the round before, each with the part that checks it (-1: its file left the diff). */
  previous: (PreviousPoint & { part: number })[]
}

export interface StoredReview {
  review: AIReview
  work?: ReviewWork
}

const ID_RE = /^[a-z0-9]{4,20}-[a-f0-9]{8}$/
/** Finished and stopped reviews kept; the oldest beyond it are deleted. */
export const MAX_REVIEWS = 200

const reviewsDir = (): string => join(app.getPath('userData'), 'ai-reviews')

export function isReviewId(id: unknown): id is string {
  return typeof id === 'string' && ID_RE.test(id)
}

function getReviewPath(id: string): string {
  if (!isReviewId(id)) throw new Error('Invalid review id')
  return join(reviewsDir(), `${id}.json`)
}

export async function writeReview(stored: StoredReview): Promise<void> {
  await mkdir(reviewsDir(), { recursive: true, mode: 0o700 })
  await writePrivateFile(getReviewPath(stored.review.id), JSON.stringify(stored))
}

export async function removeReview(id: string): Promise<void> {
  await rm(getReviewPath(id), { force: true })
}

/** Every review on disk. A file that cannot be read is left alone and skipped. */
export async function readReviews(): Promise<StoredReview[]> {
  const names = await readdir(reviewsDir()).catch(() => [] as string[])
  const read = await Promise.all(
    names
      .filter((n) => n.endsWith('.json') && isReviewId(n.slice(0, -5)))
      .map(async (n): Promise<StoredReview | null> => {
        try {
          const stored = JSON.parse(await readFile(join(reviewsDir(), n), 'utf-8')) as StoredReview
          const r = stored.review
          return r?.id === n.slice(0, -5) && r.target && Array.isArray(r.findings) && Array.isArray(r.parts) ? stored : null
        } catch (err) {
          console.warn('[aiReviews] skipped a review that could not be read:', n, (err as Error).message)
          return null
        }
      })
  )
  return read.filter((s): s is StoredReview => s !== null)
}
