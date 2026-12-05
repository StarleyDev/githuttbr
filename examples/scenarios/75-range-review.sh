# shellcheck shell=bash disable=SC2154
# 75. range-review — reviewing a branch that was rebased and then force-updated
#
# The "What changed since" page's own fixture: one branch whose reflog holds
# every kind of move the page colours (commits, a rebase, a reset, a forced
# update), and whose two versions differ in every way a pair can:
#
#   • "chore(sync): extract the storage adapter"        unchanged  (only the SHA)
#   • "feat(sync): persist the queue between launches"  unchanged  (only the SHA)
#   • "feat(sync): retry queue for offline writes"      rewritten  — code and message
#   • "test(sync): cover the conflict replay"           rewritten  — message only
#   • "fix(sync): back off after three failures"        new
#   • "wip: log every retry"                            dropped
#   • "docs(sync): describe the retry policy"           rewritten  — code, in a file
#                                                       with accents in its name
#
# The teammate's version is rebuilt by cherry-picking with a later committer
# date, so the unchanged commits get new SHAs while their patches stay
# byte-identical — the "only the SHA" case a rebase onto the same base gives.
#
# Verify:
#   • Right-click feature/offline-sync → What changed since… opens the page with
#     Before = feature/offline-sync@{1} (the reset) and After = the branch.
#   • The Previous positions track shows commit, rebase, reset and forced-update
#     dots; clicking one re-runs the comparison against it.
#   • The list reads 2 unchanged, 3 rewritten (code and message / message / code),
#     1 new and 1 dropped; the dropped one sits where it was.
#   • The rewritten docs commit's interdiff names docs/sincronização.md as it is
#     spelled, accents included.
R="$ROOT/range-review"
REMOTE="$ROOT/range-review-origin.git"
MATE="$ROOT/range-review-teammate"
B="feature/offline-sync"

NOW=$(date +%s)
# Every step at a fixed distance from now, so the reflog reads "4 days ago",
# "yesterday", "2 hours ago" whenever the playground is built.
at() { printf '@%s +0000' "$((NOW - $1))"; }
H=3600
D=86400
when() {
  export GIT_AUTHOR_DATE GIT_COMMITTER_DATE
  GIT_AUTHOR_DATE="$(at "$1")"
  GIT_COMMITTER_DATE="$(at "$1")"
}

rm -rf "$REMOTE" "$MATE"
git init -q --bare "$REMOTE"

new_repo "$R"
when $((6 * D))
mkdir -p "$R/src/sync" "$R/docs"
printf '# Offline sync\n\nWrites made offline wait in a queue.\n' > "$R/README.md"
git -C "$R" add -A && git -C "$R" commit -qm "init: offline sync"
git -C "$R" remote add origin "$REMOTE"
git -C "$R" push -q -u origin main

# ── The branch as first pushed: what the reviewer read ──
when $((5 * D))
git -C "$R" checkout -qb "$B"
cat > "$R/src/sync/storage.ts" <<'TS'
export interface Storage {
  read(key: string): string | null
  write(key: string, value: string): void
}
TS
git -C "$R" add -A && git -C "$R" commit -qm "chore(sync): extract the storage adapter"

when $((5 * D - 2 * H))
cat > "$R/src/sync/persist.ts" <<'TS'
import type { Storage } from './storage'

export function persistQueue(storage: Storage, queue: unknown[]): void {
  storage.write('queue', JSON.stringify(queue))
}
TS
git -C "$R" add -A && git -C "$R" commit -qm "feat(sync): persist the queue between launches"

when $((4 * D))
cat > "$R/src/sync/retryQueue.ts" <<'TS'
export interface Job {
  id: string
  attempts: number
}

export function scheduleRetry(queue: Job[], job: Job): void {
  if (job.attempts > 5) return
  queue.push({ ...job, attempts: job.attempts + 1 })
}
TS
git -C "$R" add -A && git -C "$R" commit -qm "feat(sync): retry queue for offline writes"

when $((4 * D - 3 * H))
cat > "$R/src/sync/retryQueue.test.ts" <<'TS'
import { scheduleRetry } from './retryQueue'

it('replays a conflicting write once', () => {
  const queue = []
  scheduleRetry(queue, { id: 'a', attempts: 0 })
  expect(queue).toHaveLength(1)
})
TS
git -C "$R" add -A && git -C "$R" commit -qm "test(sync): cover the conflict replay"

when $((4 * D - 4 * H))
cat > "$R/src/sync/debug.ts" <<'TS'
export function logRetry(id: string): void {
  console.log('[sync] retry', id)
}
TS
git -C "$R" add -A && git -C "$R" commit -qm "wip: log every retry"

when $((3 * D))
cat > "$R/docs/sincronização.md" <<'MD'
# Sincronização

Uma escrita que falha volta para a fila.
MD
git -C "$R" add -A && git -C "$R" commit -qm "docs(sync): describe the retry policy"

# main moves on, and the branch is rebased onto it.
when $((2 * D + 2 * H))
git -C "$R" checkout -q main
printf '# Offline sync\n\nWrites made offline wait in a queue until the network is back.\n' > "$R/README.md"
git -C "$R" add -A && git -C "$R" commit -qm "docs: say when the queue drains"
git -C "$R" push -q origin main
when $((2 * D))
git -C "$R" checkout -q "$B"
git -C "$R" rebase -q main

# A shorter timeout tried and thrown away: a commit, then a reset.
when $((D + 3 * H))
printf 'export const TIMEOUT_MS = 500\n' > "$R/src/sync/timeout.ts"
git -C "$R" add -A && git -C "$R" commit -qm "wip: try a shorter timeout"
when $((D))
git -C "$R" reset -q --hard HEAD~1
git -C "$R" push -q -u origin "$B"

# ── The teammate's rewrite, force-pushed ──
git clone -q "$REMOTE" "$MATE"
# The same identity as the original author: range-diff compares authors too,
# and a different one would mark every commit as rewritten.
git -C "$MATE" config user.email "playground@example.com"
git -C "$MATE" config user.name "Playground"
git -C "$MATE" checkout -q -b "$B" "origin/$B"
# A plain array, not `mapfile`: macOS ships bash 3.2, which has none. SHAs hold
# no whitespace, so the default word splitting is exactly one per line.
# shellcheck disable=SC2207
V1=($(git -C "$MATE" rev-list --reverse "origin/main..origin/$B"))
git -C "$MATE" reset -q --hard origin/main

when $((3 * H))
# Cherry-picks keep the author and the patch; the later committer date is what
# gives the two untouched commits new SHAs.
git -C "$MATE" cherry-pick "${V1[0]}" "${V1[1]}" >/dev/null

git -C "$MATE" cherry-pick "${V1[2]}" >/dev/null
cat > "$MATE/src/sync/retryQueue.ts" <<'TS'
export interface Job {
  id: string
  attempts: number
}

const MAX_ATTEMPTS = 3

export function scheduleRetry(queue: Job[], job: Job): void {
  if (job.attempts > MAX_ATTEMPTS) return
  queue.push({ ...job, attempts: job.attempts + 1 })
}
TS
git -C "$MATE" add -A
git -C "$MATE" commit -q --amend -m "feat(sync): retry queue for offline writes" \
  -m "Three tries, then the job waits for the next launch."

git -C "$MATE" cherry-pick "${V1[3]}" >/dev/null
git -C "$MATE" commit -q --amend -m "test(sync): cover the conflict replay" \
  -m "The replay runs against a queue that already holds the job."

cat > "$MATE/src/sync/backoff.ts" <<'TS'
export function backoff(attempts: number): number {
  return Math.min(30_000, 1000 * 2 ** attempts)
}
TS
git -C "$MATE" add -A && git -C "$MATE" commit -qm "fix(sync): back off after three failures"

# V1[4] ("wip: log every retry") is left out: dropped.
git -C "$MATE" cherry-pick "${V1[5]}" >/dev/null
cat > "$MATE/docs/sincronização.md" <<'MD'
# Sincronização

Uma escrita que falha volta para a fila.
Depois de três tentativas, ela espera o próximo início do app.
MD
git -C "$MATE" add -A && git -C "$MATE" commit -q --amend --no-edit
git -C "$MATE" push -q --force origin "$B"

# Your clone takes the rewrite into the branch itself, the way a pull with
# --force or a fetch into the ref does: its reflog records a forced update.
when $((2 * H))
git -C "$R" checkout -q main
git -C "$R" fetch -q origin "+$B:$B"
unset GIT_AUTHOR_DATE GIT_COMMITTER_DATE

summary "range-review" "A branch rebased, reset and force-updated: unchanged, rewritten (code, message, both), new and dropped commits, one in a file with accents, for the What changed since page."
