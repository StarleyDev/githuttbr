import type { GraphCommit } from '../../../shared/types'

/**
 * Where a selected commit went when a rewrite gave it a new hash — a rebase,
 * a squash or fixup, an amend, an edit, or any of them run from a terminal.
 * The rewrite keeps the author and the author date (`%at`), so the commit is
 * the one new to the log with both — and the same subject when that still
 * leaves more than one, since a reword changes only the subject.
 *
 * Null when the old commit is still in the log, when nothing new carries its
 * identity (a reset dropped it), or when the match is not unique: following a
 * guess would show the wrong commit, which is worse than showing none.
 */
export function findRewrittenCommit(
  selectedHash: string,
  previous: readonly GraphCommit[],
  next: readonly GraphCommit[]
): string | null {
  if (next.some((c) => c.hash === selectedHash)) return null
  const old = previous.find((c) => c.hash === selectedHash)
  if (!old) return null
  const before = new Set(previous.map((c) => c.hash))
  const sameAuthor = next.filter((c) => !before.has(c.hash) && c.email === old.email && c.date === old.date)
  if (sameAuthor.length === 1) return sameAuthor[0].hash
  const sameSubject = sameAuthor.filter((c) => c.subject === old.subject)
  return sameSubject.length === 1 ? sameSubject[0].hash : null
}

/**
 * The commits from `head` down its first parents to `oldest`, both included —
 * the run a squash folds into one. Empty when `oldest` is not on that line
 * within the loaded log, so nothing is followed on a partial view.
 */
export function getFirstParentRun(commits: readonly GraphCommit[], head: string, oldest: string): string[] {
  const byHash = new Map(commits.map((c) => [c.hash, c]))
  const run: string[] = []
  let at: string | undefined = head
  while (at) {
    const c = byHash.get(at)
    if (!c) return []
    run.push(c.hash)
    if (c.hash === oldest) return run
    at = c.parents[0]
  }
  return []
}
