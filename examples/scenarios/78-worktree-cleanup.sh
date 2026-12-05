# shellcheck shell=bash disable=SC2154
# 78. worktree-cleanup — "the PRs merged, and their worktrees are still lying around"
#
# A clone against a local bare remote, with linked worktrees in every state the
# branch cleanup page's Worktrees section tells apart:
#   • worktree-cleanup.wt-review     pr/1501-avatar-cache: merged + gone, clean   → ticked, branch goes too
#   • worktree-cleanup.wt-hotfix     pr/1498-null-guard: merged + gone, clean     → ticked, branch goes too
#   • worktree-cleanup.wt-tweak      pr/1490-copy-tweak: merged + gone, 1 commit
#                                    never pushed                                → offered unticked, branch kept
#   • worktree-cleanup.wt-wip        pr/1487-retry-copy: merged + gone, 2 files
#                                    changed in the folder                       → held: uncommitted changes
#   • worktree-cleanup.wt-drive      pr/1482-big-assets: merged, locked          → held: locked
#   • worktree-cleanup.wt-live       feature/search: live, pushed, not merged    → not listed
#   • (worktree-cleanup.wt-old)      spike/old: folder deleted by hand           → Forget 1 missing
#
# Verify:
#   • Tools → Clean up local branches… ⇒ the Worktrees section under the list
#     shows five rows; wt-review and wt-hotfix ticked; wt-tweak "1 only here";
#     wt-wip "2 changed" and wt-drive "Locked", both unticked and disabled.
#   • Forget 1 missing ⇒ wt-old's record goes (git worktree prune).
#   • Remove 2 worktrees ⇒ the confirm warns about ignored files; both folders
#     and both branches go. Undo brings each folder back on its branch.
R="$ROOT/worktree-cleanup"
REMOTE="$ROOT/worktree-cleanup-origin.git"

rm -rf "$REMOTE" "$R".wt-*
git init -q --bare -b main "$REMOTE"

new_repo "$R"
mkdir -p "$R/src"
printf '# Ticket desk\n' > "$R/README.md"
printf 'export const version = 1\n' > "$R/src/index.ts"
git -C "$R" add -A && git -C "$R" commit -qm "init: ticket desk"
# Relative, so no absolute path of the machine that built it ends up on screen.
git -C "$R" remote add origin ../worktree-cleanup-origin.git
git -C "$R" push -q -u origin main

# A pull request as the host leaves it: pushed, merged with a merge commit,
# its branch deleted on the server.
merged_pr() { # merged_pr <branch> <file> <message>
  git -C "$R" checkout -q -b "$1" main
  printf '%s\n' "$3" >> "$R/$2"
  git -C "$R" add -A && git -C "$R" commit -qm "$3"
  git -C "$R" push -q -u origin "$1"
  git -C "$R" checkout -q main
  git -C "$R" merge -q --no-ff -m "Merge pull request #${1#pr/} from $1" "$1"
  git -C "$R" push -q origin main
  git -C "$R" push -q origin --delete "$1"
}
merged_pr pr/1501-avatar-cache src/avatar.ts "perf: cache the avatar lookups"
merged_pr pr/1498-null-guard src/session.ts "fix: guard a null session"
merged_pr pr/1490-copy-tweak src/copy.ts "copy: friendlier empty state"
merged_pr pr/1487-retry-copy src/retry.ts "copy: retry banner wording"
merged_pr pr/1482-big-assets assets.txt "chore: move the big assets to LFS"
git -C "$R" checkout -q -b feature/search main
printf 'search\n' > "$R/src/search.ts"
git -C "$R" add -A && git -C "$R" commit -qm "search: fuzzy ticket titles"
git -C "$R" push -q -u origin feature/search
git -C "$R" checkout -q -b spike/old main
git -C "$R" checkout -q main
git -C "$R" fetch -q --prune origin

wt() { git -C "$R" worktree add -q "$R.wt-$1" "$2"; }
wt review pr/1501-avatar-cache
wt hotfix pr/1498-null-guard
wt tweak pr/1490-copy-tweak
wt wip pr/1487-retry-copy
wt drive pr/1482-big-assets
wt live feature/search
wt old spike/old

# A commit that never left the worktree: the branch has to stay.
printf 'one more line\n' >> "$R.wt-tweak/src/copy.ts"
git -C "$R.wt-tweak" commit -qam "copy: one more tweak, never pushed"
# Work in progress nobody committed.
printf 'draft\n' >> "$R.wt-wip/src/retry.ts"
printf 'notes\n' > "$R.wt-wip/NOTES.md"
git -C "$R" worktree lock --reason "on the external drive" "$R.wt-drive"
# A folder deleted by hand: git only has the record left.
rm -rf "$R.wt-old"

summary "worktree-cleanup" "linked worktrees of merged PRs: clean, with an unpushed commit, dirty, locked, live and missing — for the Worktrees section of Clean up local branches…"
