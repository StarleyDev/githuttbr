/**
 * How long an open repository's pull request list stays good before it is read
 * again on its own. One API call per repository: the same budget Mission
 * control spends (HOSTING_TTL_MS), so twenty repositories stay well inside
 * GitHub's hourly allowance.
 */
export const PR_AUTO_REFRESH_MS = 5 * 60_000

/**
 * The repositories whose pull requests are due for a read: never read by this
 * timer, or read longer ago than `ttlMs`. Pure, so the timer and the
 * window-focus check share one rule — a machine that slept through the
 * interval is caught up the moment the window is looked at again.
 */
export function getStalePrRepos(
  paths: readonly string[],
  lastReadAt: ReadonlyMap<string, number>,
  now: number,
  ttlMs: number = PR_AUTO_REFRESH_MS
): string[] {
  return paths.filter((p) => {
    const at = lastReadAt.get(p)
    return at === undefined || now - at >= ttlMs
  })
}
