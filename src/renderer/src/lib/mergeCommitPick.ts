/**
 * Git refusing to cherry-pick or revert a merge commit without being told which
 * parent it is a change against: "commit <sha> is a merge but no -m option was
 * given". The app then asks, and retries with the first parent (`-m 1`).
 */
export function isMergeWithoutMainline(message: string): boolean {
  return /is a merge but no -m option was given/i.test(message)
}
