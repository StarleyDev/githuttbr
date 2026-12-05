---
title: Branch cleanup
category: Branching & surgery
order: 47
summary: Delete the local branches whose work already lives elsewhere — gone upstreams, merged branches — in one undoable step, with an inspector that says why each one is listed.
keywords: clean up cleanup prune delete remove local branches gone merged stale dead old pull request squash tidy branch list inspector unique commits publish
---

# Branch cleanup

Every pull request you check out leaves a local branch behind. The PR merges,
the server deletes its branch, and the local one stays — forever. After a few
hundred reviews the branch list is mostly dead branches, and finding the live
ones means scrolling past all of them.

Branch cleanup lists the local branches whose work is already safe somewhere
else, ticks the ones with nothing to lose, and deletes them in one step you can
undo. "Somewhere else" means the remote-tracking branches as of your last fetch,
and the default branch. For any branch it lists, it also tells you *why*, and
what deleting it would cost — before you decide.

![The cleanup page: the branches with work only here listed first, one of them selected, and the inspector explaining why deleting it loses commits](../screenshots/branch-cleanup.webp)

## How it works

1. Tools → **Clean up local branches…** (or <kbd>⌘K</kbd>). It opens as a page
   on the repository's tab; its icon there takes you back to it.
2. Press **Fetch & prune** first if the last fetch is old — the header says when
   it was. Until a pruning fetch runs, a branch the server deleted still looks
   alive here.
3. If your team squash-merges pull requests, press **Check squash merges (N)**
   (see below). It only appears when there are branches it could clear.
4. Click a row to read about it on the right. Check the ticks, then **Delete N
   branches**. One confirmation says how many go and names every one that holds
   commits found nowhere else.

The deletion is one operation with one undo entry: **Undo** recreates every
deleted branch at the exact commit it pointed at, with its upstream
(`branch.<name>.remote` and `.merge`) put back. If a branch of the same name
has appeared since at another commit — the same PR checked out again — undo
leaves it alone and brings the deleted one back beside it, as
`<name>-restored-<short sha>`, and says so.

The success message and the undo entry list each branch with the commit it
pointed at (`feature/x (was abc1234)`), as `git branch -D` prints it: undo
history lives only as long as the app is open, and that line is enough to
recreate a branch by hand.

The page stays open after a deletion and reads the branches again, so what is
left is in front of you. It also reads them again by itself whenever a branch
moves — an undo, a push, a fetch — and keeps your ticks on every branch that did
not move.

## Measuring against another branch

Not every team merges into `main`. **Reference**, in the page's bar, picks the
branch the cleanup measures against — `develop`, a release branch, anything
local or remote. Merged, squash-merged and "only here" are then counted against
both copies of that branch, as they are against the default one, and the branch
itself is never offered for deletion.

The choice is saved for the repository (it is also in **Repository settings**)
and travels with a settings export. **Back to default** returns to `main` /
`master`. If the saved branch is deleted later, the page measures against the
default branch again and says so in its header.

## The page

| Part | What it shows |
|---|---|
| **Header** | What "merged" is measured against (`origin/main`, and `main`), when you last fetched, the filter, **Fetch & prune** and **Check squash merges**. |
| **Summary strip** | How many are ticked out of how many are listed; how many are gone, merged, squash-merged, stale (with the month threshold) and hold work that exists only here (with a floor on the commits). The bar beside them splits the list into what can go safely, squash-merged, only stale, and work only here. |
| **Filter pills** | All, Safe, Gone, Merged, Squash, Stale, With work only here — each with its count. The filter field matches the branch name, the upstream, the tip's subject and its sha. |
| **List** | One row per branch: a tick, a coloured dot (green safe, blue squash, grey only stale, red work only here), the name, the tip's short sha and subject, why it is listed, and its age. Branches with work only here come first, so what is held back is the first thing you see. |
| **Inspector** | The selected branch: why it is listed, the commits only it has, and the files it changes. |
| **Footer** | How many are ticked, whether any of them holds work found nowhere else, **Close** and **Delete N branches**. |

Ages grow from days to weeks, months and years, so they read against the stale
threshold, which is in months.

Clicking a row selects it for the inspector without changing its tick; the tick
box does that. In the list, <kbd>↑</kbd> and <kbd>↓</kbd> move the selection and
<kbd>Space</kbd> ticks it.

## The inspector

The inspector reads its details only for the branch you select — never for
every row up front, because a repository can have hundreds.

- **Why it is listed** opens with one verdict, built from the facts below it:
  red when deleting the branch loses commits, amber when it is safe only in a
  weaker sense (squash-merged, only stale, or sitting on the default branch's
  tip), green when every commit is somewhere else. Then the facts: the upstream
  and whether the server still has it, the tip, the last commit, whether the
  default branch contains it (and if not, how far ahead and behind it is), what
  the squash check found, and what **Undo** would restore. When the branch has
  commits of its own, the first few are listed under it.
- **Commits only here (N)** lists them, newest first, with their size in lines
  added and removed. It stops at 500, like the count.
- **Changed files** lists the files the branch changes since its merge base
  with the default branch — what merging it would bring, not what the default
  branch gained since.

Three actions sit above the tabs:

| Action | Does |
|---|---|
| **Show in graph** | Goes to the repository's graph with the branch's tip selected. |
| **Compare with main** | Opens the [comparison](merging.md) of this branch against the default branch. |
| **Publish to origin** | Only for a branch with commits of its own, when the repository has a remote. Pushes it — never forced — and sets it to track the pushed branch, through the same checks as **Push branches…** in [Fetching, pulling & pushing](syncing.md): the secret guard and the push checklist. Once published, its commits are no longer only here and the list says so. |

## Why a branch is listed

| Chip | Means |
|---|---|
| **Gone** | The branch tracks an upstream the server has deleted — the usual trace of a merged pull request. |
| **Merged** | Every commit on it is already in the default branch. The tooltip names the copy that holds it — `main (local, not pushed)` when only your local one does. |
| **Squash-merged** | Found by **Check squash merges**: its content is in the default branch, its individual commits are not. |
| **Stale** | No commit for the number of months you choose (3 by default). Only listed when you tick **List stale for over N months**, above the list. |
| **N only here** | Commits that are on no remote-tracking branch and not in the default branch. Deleting the branch deletes them. |
| **No commits yet** | It points exactly at the default branch's tip — probably created and never used. |

"Merged" is measured against the remote's copy of the default branch
(`origin/main`), and against your local one as well — a local `main` nobody
pulled for a month cannot hide the merges since.

## Squash merges

A squash merge puts a pull request's changes on `main` as one new commit; the
branch's own commits never arrive. To git, such a branch looks like abandoned
work: **Gone**, with *N only here*.

When gone branches with commits of their own are listed, **Check squash
merges** asks a different question: would merging this branch into `main`
change anything? It runs one in-memory `git merge-tree` for all of them — no
checkout, no index — and a branch whose merge leaves `main`'s tree exactly as it
is gets the **Squash-merged** chip and is ticked like a merged one. The
confirmation counts them apart: their content is in `main`, their commits are
not.

The check runs again, under the lock, at the moment of deletion: a branch that
no longer passes it is refused, not deleted. Its verdict also lasts only until
the list is read again — after a delete, a fetch or any branch moving — and a
branch ticked only because of it loses that tick, so nothing with work of its
own stays ticked without a fresh decision. Check again after a fetch.

A gone branch the check looked at and could not clear keeps its *N only here*
chip, and its verdict in the inspector says the check found nothing — publish
it, or leave it.

## What is ticked, and what never is

Ticked when the page opens: branches that are **gone or merged** and have
**no commits of their own** — plus squash-merged ones once checked. **Select
recommended** puts that selection back.

Never ticked for you, and never reached by **All safe**: a branch with commits
that exist only here. Tick it row by row; the confirmation then lists it with
its commit count in a red box, and its button changes to **Delete, commits
included**. Stale-only branches and one sitting on the default branch's tip are
not ticked either. When the selection includes rows the list is not showing —
hidden by the filter or a pill, or past the first 400 — the confirmation says
how many.

![The confirmation: counts of merged, squash-merged and work-only-here branches, the branch whose commits go with it, and the equivalent git commands](../screenshots/branch-cleanup-confirm.webp)

The confirmation also shows the equivalent `git branch -D` commands, as
information — the app runs its own checks first, then deletes. Nothing changes
on the server.

The delete accepts, per branch, exactly the number of unique commits the
confirmation showed. If a branch has more by then — or, on **Redo**, has
gained some since the undo (say a prune removed the remote copy) — it is
refused and kept, and redo reports it instead of claiming success.

Never listed at all, and refused by the delete even if asked — the note under
the list names them:

- the current branch;
- a branch checked out in any worktree, or being rebased in one — the
  [Worktrees](#worktrees) section below handles those;
- the default branch;
- [protected branches](repo-settings.md), including `release/*` style patterns
  from the [repository config](repo-config.md).

Nothing changes on the remote. This deletes local branches only.

## Worktrees

A pull request you reviewed in a linked worktree leaves two things behind when
it merges: the folder, and the branch it holds. The branch never shows in the
list above — git will not delete a branch a worktree has checked out — so the
leftover the list exists for is the one it could not see. The **Worktrees**
section under the list shows those: linked worktrees whose branch is merged or
gone on the server, and worktrees whose folder is missing.

![The Worktrees section: two merged pull requests ticked with their branches, one keeping a branch with an unpushed commit, one held by uncommitted changes, one locked, and Forget for a missing folder](../screenshots/branch-cleanup-worktrees.webp)

| On the row | Means |
|---|---|
| Ticked | Clean, unlocked, not open in a tab, and its branch has no commits of its own: worktree **and branch** go |
| **N only here** | Its branch has commits nothing else has: the worktree can go, the branch stays — even ticked |
| **N changed**, greyed | Uncommitted work in the folder. Commit or discard it first |
| **Locked**, greyed | Unlock it in the sidebar's Worktrees section first |
| **Open in a tab**, greyed | Close the tab first — the tab would be left pointing at nothing |

Click a row for its inspector: the folder, the tip, where it was merged, its
uncommitted changes and commits of its own, the lock, and what removing it does
to the folder and to the branch. Drag the line between the branch list and the
section to share the height differently. When merged worktrees are waiting, the
sidebar's **Worktrees** section shows a broom with their count that opens this
page.

**Remove** asks first, and the confirm says what git cannot count: **the folder
goes with everything git ignores in it** — `.env`, `node_modules`, build
output. **Undo** puts each branch back at its commit and each worktree back in
its folder; the ignored files do not come back.

**Forget N missing** drops git's record of worktrees whose folder is gone, as
the eraser in the sidebar does (`git worktree prune`). A locked worktree is
never offered: one on an unplugged drive looks exactly like a deleted one.

Everything the section showed is checked again before anything is removed. A
worktree that moved, gained changes, got locked or whose branch is live again
is refused and kept, and `git worktree remove` runs without `--force`, so git
itself refuses uncommitted work as a second guard. A worktree on live work —
its branch neither merged nor gone — is not listed at all.

## Limits

- **Squash merges are invisible to git** until you check. Without **Check
  squash merges**, a squash-merged branch shows as **Gone** with *N only
  here*, and is not ticked.
- **The squash check can miss.** It answers "is this content already in
  `main`?". When `main` later changed the same lines again, or the squash was
  edited while merging, the merge would change something, and the branch stays
  unticked. It never says yes wrongly in a way that loses content: the content
  is in `main` by definition. Like the [conflict radar](conflict-radar.md), it
  writes loose tree objects that `git gc` cleans up.
- **An unfetched remote is out of date.** "Gone" comes from the last fetch.
  Without **Fetch & prune**, a branch deleted on the server an hour ago still
  looks alive, and a fresh merge is not yet in `origin/main`.
- **Stale is only a date.** Three quiet months says nothing about whether the
  work is safe, which is why stale rows are never ticked.
- **"Elsewhere" is the remote-tracking refs as of the last fetch**, not the
  server right now — and not tags. A commit only a tag holds is counted as
  unique, and a commit that sits on someone else's remote branch is not.
- The unique-commit count stops at 500 and shows *500+*, and so does the
  inspector's list. The totals — the summary strip's and the confirmation's —
  are a floor, *at least N*, because stacked branches share commits.
- The inspector lists at most 2,000 changed files.
- **Publish** pushes to the branch's own name on the remote. A branch checked
  out from a pull request under a different local name is published under that
  local name, and its upstream moves to the pushed branch.
- Undo restores the branch and its upstream, not its reflog or other
  `branch.<name>.*` settings.
- Leaving the page — to the graph or a comparison — keeps your ticks and the
  selected branch, but not the squash check's verdicts: the list is read again
  when you come back.
- The page shows the first 400 rows of a long list; the filter finds the rest.
  **Select recommended** applies to every row, shown or not.

**See also:** [Branches, remotes & the sidebar](branching.md) · [Fetching, pulling & pushing](syncing.md) · [Pull requests](pull-requests.md)
