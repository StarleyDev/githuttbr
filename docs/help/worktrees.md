---
title: Worktrees & submodules
category: Sync & many repos
order: 54
summary: Several checkouts of one repository; and repositories inside repositories.
keywords: worktree worktrees submodule submodules linked checkout init sync
---

# Worktrees & submodules

## Worktrees

A worktree is a second checkout of the same repository, in its own folder — so
you can look at `main` while `feature/x` stays exactly as you left it, with no
stashing.

- Create and remove worktrees from the sidebar. **Double-click** one to open it
  as its own tab; right-click for *Open worktree*, *Reveal in folder* and
  removal.
- The WORKTREES section's **+** opens the add-worktree dialog: pick the base
  branch, optionally name a new branch to create from it (leave empty to check
  out the base itself), choose or type the folder — suggested as a sibling
  `repo--branch` — and decide whether to open the worktree as a tab right away.
- Right-click any local branch → **Open in a worktree** to spin one up in a
  sibling folder and open it as a tab.
- If you tick **Index the worktree with codegraph** in the dialog (off by
  default), the repository is indexed with codegraph (a `.codegraph/` folder)
  and the CLI is on PATH, a new worktree is indexed in the background too — agent
  sessions opened inside it get the same code intelligence without a manual
  `codegraph init`.
- Tick **Copy gitignored files (.env) into the new worktree** (off by default)
  and each new worktree starts with the source repo's ignored files already in
  place — `.env`, local overrides, credentials files — enumerated through
  git's own ignore machinery so nested .gitignore and global excludes count.
  Generated directories (`node_modules`, `dist`, `.venv`, …) and files over
  64 MB are skipped: the point is configs, not build output.
- The worktree's `.git` file is written with a relative `gitdir:` path instead
  of the absolute drive-letter path git stamps by default, so the tree keeps
  working from shells that cannot parse `E:/…` — WSL terminals and the agents
  that run in them.
- A branch can live in only one worktree at a time, so checking out a branch
  another worktree already holds cannot work — git refuses with *already used by
  worktree at …*. GitHuttBr takes you there instead: the branch's menu reads *Go
  to `x` in its worktree*, and double-clicking the row opens that worktree's
  tab rather than failing.

### Looking after worktrees

A worktree you made last month is easy to forget, and the questions come when
you clean up: is there work in it? Is that folder still there? Each linked row
answers them before you have to ask.

| On the row | Means |
|---|---|
| **●3** | Three files with uncommitted changes in that worktree |
| **↑2 ↓1** | Its branch is two commits ahead of, one behind, its upstream |
| 🔒 | Locked — hover it for the reason given when it was locked |
| **missing**, name struck through | The folder is gone; git only has its record left |

![The Worktrees section: one worktree with uncommitted work and commits ahead,
one missing, one locked, and the eraser in the header](../screenshots/worktree-care.webp)

The counts are read when the section opens, when that worktree's commit moves
and when the window regains focus — not on every refresh, because each one is a
`git status` inside another folder.

Right-click a row for:

| Action | What it does |
|---|---|
| **Lock worktree** | Stops git (and any other client) from pruning, moving or removing it. Give a reason — *on the external drive* — and it shows on the lock. For worktrees on media that is not always plugged in. |
| **Unlock worktree** | The reverse. Undo puts the lock back with the same reason. |
| **Move worktree…** | Moves the folder and updates git's links both ways. Not offered while the worktree is locked or open in a tab — tabs and their layout are remembered by path, so the tab would be left pointing at nothing. Close it first. Undo moves it back. |
| **Remove worktree** | Asks git what would be lost first. A clean worktree gets a normal confirm, and undo recreates it on the same branch in the same folder. One with uncommitted changes gets a separate *Discard and remove* confirm that names the count, and no undo — the changes are gone. |
| **Reconnect moved folder…** | Only on a *missing* row: point it at where the folder went (you moved it in a file manager) and git re-links it with `git worktree repair`. |
| **Forget missing worktrees** | Also the eraser button in the section header, shown when any row is missing. Runs `git worktree prune`. |

What these do **not** do:

- **Removing a worktree deletes its ignored files too** — `.env`, `node_modules`,
  build output. Git does not count them as changes, so even the "clean" confirm
  says so, and undo cannot bring them back.
- **Forgetting only drops git's record.** There are no files to delete — the
  folder is already gone — and locked worktrees are skipped, because a locked
  worktree on an unplugged drive looks exactly like a deleted one.
- A lock is a promise between git clients, not file protection: it does not stop
  anything outside git from deleting the folder.
- The main worktree — the repository itself — cannot be locked, moved or
  removed.
- Removing a worktree never deletes its branch. Delete it from the branch list
  if you are done with it — or let [branch cleanup](branch-cleanup.md#worktrees)
  remove the worktrees of merged pull requests together with their branches.

### Grouping worktrees in the header

Worktree tabs open with `root · branch` labels, which gets wide fast.

**A project kept in a group takes its worktrees in.** When the repository — or
one of its worktrees — already sits in a group, a new worktree opens inside
that group, beside it, with nothing to tick: the add-worktree dialog just says
which group, and **Open in worktree** from a branch's menu does the same
without asking. A worktree opened later from Recents or a folder joins it too.
Drag the chip out of the group if you want it on its own.

For a repository in a tab of its own, tick **Offer to group worktrees that
share a root repository** in the add-worktree dialog (off by default,
remembered like the codegraph option): if the root is open as a
standalone tab a **Group name** field appears (prefilled with the root's
folder name) and both land in a new group; with no family member open it just
says the worktree opens as its own tab. Inside the group, chips collapse to
just the leaf (`main`, `feature/x`) because the group already says which
repository they belong to — a Settings → Layout & terminal toggle keeps the full
`root · branch` name if you prefer. The offer only ever joins worktrees that
share the same root — it never merges unrelated repositories.

**Telling a worktree tab apart.** A linked worktree is a second checkout of a
repository, and its tab would otherwise look exactly like the repository's own.
So a worktree tab shows a green **fork** instead of the folder icon — on an
image tab, a small fork on the picture's corner — and its tooltip says
*Worktree of …* with the folder it lives in. Right-click it for **Open …, the
main repository**, which focuses the tab that already has the main checkout, or
opens it — inside the worktree's group when the worktree sits in one. This works
however the worktree was opened: from its family, from **Open repository**, or
from the scanned list, and a submodule's worktrees point at the submodule.
Limits: the mark is about where the checkout lives, not about its branch; the
worktrees of a bare repository are not marked, since there is no main checkout
to open; and a main repository open through a symlinked folder is not recognised
as already open, so the menu opens it a second time under its real path.

![A worktree tab with the green fork icon beside the main repository's tab, its
menu open on Open submodules-worktrees, the main repository](../screenshots/worktree-tab.webp)

![The sidebar's worktree and submodule sections, both populated](../screenshots/worktrees.webp)

### Their uncommitted work, in the graph

Each other worktree with uncommitted changes shows in the commit graph as its
own WIP row — *Uncommitted work in the feature/search worktree · 3 files* —
right above the commit it sits on. Click it (or right-click → **Open the …
worktree**) to open that worktree in a tab. The counts are read when the graph
loads or the worktree list changes, not on a timer; a commit made there shows
on the next refresh.

## Submodules

Add, update (init & checkout), sync URLs and remove submodules, with live status
for each one:

| Status | Means |
|---|---|
| **In sync** | Checked out at the commit the parent records |
| **Modified** | Checked out somewhere else, or dirty |
| **Uninitialized** | Recorded, but never checked out |

![Submodules carrying their status, one row each](../screenshots/submodule-states.webp)

**See also:** [LFS & sparse-checkout](lfs-sparse.md) · [Fetching, pulling & pushing](syncing.md)
