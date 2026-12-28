import { isBitbucketCloudRemote } from './hosting'
import { getPrSelectionKey } from './prCopyList'
import type { PrListItem } from './prList'

/** What a selection of pull requests can be changed to from a list. Approving is not here: it is read one by one. */
export type PrBulkChange = 'closed' | 'draft'

/** A picked pull request and the clone its host is asked through. */
export interface PrBulkTarget extends PrListItem {
  repoPath: string
}

/** The picks `change` applies to, once each: open ones, and for a draft those that are not one yet. */
export function getPrsToChange(picked: readonly PrBulkTarget[], change: PrBulkChange): PrBulkTarget[] {
  const seen = new Set<string>()
  return picked.filter((it) => {
    const key = getPrSelectionKey(it)
    if (seen.has(key) || (it.pr.state ?? 'open') !== 'open' || (change === 'draft' && it.pr.isDraft)) return false
    seen.add(key)
    return true
  })
}

/** A change under way: its pull requests in order, how many are finished, and which the host refused. */
export interface PrBulkRun {
  keys: readonly string[]
  done: number
  failed: readonly string[]
}

/** Where one pull request stands in the change under way; null when it is not part of it. */
export type PrBulkStep = 'waiting' | 'changing' | 'changed' | 'failed'

export function getPrBulkStep(run: PrBulkRun | null, item: PrListItem): PrBulkStep | null {
  if (!run) return null
  const key = getPrSelectionKey(item)
  const at = run.keys.indexOf(key)
  if (at < 0) return null
  if (at > run.done) return 'waiting'
  if (at === run.done) return 'changing'
  return run.failed.includes(key) ? 'failed' : 'changed'
}

/** Those `change` can be taken back on: bitbucket.org does not reopen what was declined. */
export function getUndoablePrs(targets: readonly PrBulkTarget[], change: PrBulkChange): PrBulkTarget[] {
  return targets.filter((it) => change === 'draft' || !isBitbucketCloudRemote(it.remoteUrl))
}

/** "#12", or "api #12" when the pull requests are of several repositories. */
export function getPrBulkName(target: PrBulkTarget, all: readonly PrBulkTarget[]): string {
  const isManyRepos = all.some((it) => it.repoPath !== target.repoPath)
  return `${isManyRepos ? `${target.repoPath.split(/[\\/]/).pop()} ` : ''}#${target.pr.id}`
}

/** What was refused, one entry per reason: "#12, #15: no permission". */
export function formatPrFailures(failed: readonly { name: string; error: string }[]): string {
  const byError = new Map<string, string[]>()
  for (const { name, error } of failed) byError.set(error, [...(byError.get(error) ?? []), name])
  return [...byError].map(([error, names]) => `${names.join(', ')}: ${error}`).join(' · ')
}

/**
 * Runs `write` on each target, one at a time: hosts limit how fast one account
 * writes. One that fails does not stop the rest.
 */
export async function runPrChanges(
  targets: readonly PrBulkTarget[],
  write: (target: PrBulkTarget) => Promise<void>,
  onProgress: (done: number, failed: readonly PrBulkTarget[]) => void
): Promise<{ changed: PrBulkTarget[]; failed: { target: PrBulkTarget; error: string }[] }> {
  const changed: PrBulkTarget[] = []
  const failed: { target: PrBulkTarget; error: string }[] = []
  const report = (done: number): void => onProgress(done, failed.map((it) => it.target))
  for (const [i, target] of targets.entries()) {
    report(i)
    try {
      await write(target)
      changed.push(target)
    } catch (err) {
      failed.push({ target, error: err instanceof Error ? err.message : String(err) })
    }
  }
  report(targets.length)
  return { changed, failed }
}
