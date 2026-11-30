import type { PrDetail } from '../../../shared/types'

/** A write that moves a pull request to another state. */
export type PrStateChange = 'merged' | 'closed' | 'reopened' | 'draft' | 'ready'

/**
 * What a pull request looks like once `change` went through. A host can answer
 * the read right after the write with the old state — Azure DevOps completes a
 * merge in the background — and the page would offer Merge again. The page
 * shows this until the host agrees.
 */
export function applyPrStateChange(pr: PrDetail, change: PrStateChange): PrDetail {
  switch (change) {
    case 'merged':
      return { ...pr, state: 'closed', merged: true }
    case 'closed':
      return { ...pr, state: 'closed', merged: false }
    case 'reopened':
      return { ...pr, state: 'open', merged: false }
    case 'draft':
      return { ...pr, draft: true }
    case 'ready':
      return { ...pr, draft: false }
  }
}

/** Whether the host's answer already shows `change`. */
export function isPrStateChangeSettled(pr: PrDetail, change: PrStateChange): boolean {
  switch (change) {
    case 'merged':
      return pr.merged
    case 'closed':
      return pr.state === 'closed' && !pr.merged
    case 'reopened':
      return pr.state === 'open'
    case 'draft':
      return pr.draft
    case 'ready':
      return !pr.draft
  }
}

/** How long to wait before each re-read while the host catches up, in ms. */
export const PR_STATE_RECHECK_DELAYS = [1500, 3000, 5000]
