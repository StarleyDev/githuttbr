---
title: Conflict radar
category: Branching & surgery
order: 44
summary: See which branches will conflict, and inside one branch which files, lines and functions collide, before you merge or rebase anything.
keywords: conflict radar merge preview predict clash risk branches merge-tree collision hunk overlap simulate dry run rebase simulation reviewed hotspots  monorepo scope apps libs contested files cross-filter clean up merged
---

# Conflict radar

Finding out that a branch conflicts by merging it is an expensive way to ask a
question. You are already mid-operation, the working tree is full of markers,
and the only way back is an abort. The radar asks git the same question first,
without touching anything.

GitHuttBr merges **inside the object database** (`git merge-tree --write-tree`):
no checkout, no index change, no working-tree change, nothing to clean up. Your
uncommitted work stays where it is while the radar runs.

It answers at two levels:

- **All branches** — every branch against one target, one verdict each.
- **One branch** — that branch against the target, file by file: which files
  git will stop on, which ones both sides touched, and where.

![One branch against main, file by file](../screenshots/conflict-radar.webp)

## Opening it

The radar is a page on the repository's tab.

| From | Opens |
|---|---|
| Toolbar → tools menu, or <kbd>⌘K</kbd> → *Conflict radar* | All branches against the checked-out branch |
| Right-click a branch → *Conflict radar* | That branch against the checked-out branch, file by file |
| Right-click the checked-out branch | All branches against it |
| `githuttbr conflicts` | All branches against the checked-out branch |

The pair you are looking at stays on the page: switch tabs and come back, and it
is still there. Each change of the pair rescans; *Scan* rescans by hand.

## All branches

Pick **All branches** and choose the scope — local, remote or both. Every
branch is merged into the target, and each gets a verdict:

| Verdict | Meaning |
|---|---|
| **Will conflict** | Merging it needs hands. The conflicting paths are listed. |
| **Merges clean** | It would apply without a fight. |
| **Already in** | The target already contains it — nothing to merge. |
| **Failed** | git refused: unrelated histories, a missing ref. The reason is shown. |

The verdicts above the list are also filters: pick **Will conflict** to keep
only those. The line over the files says how many will conflict and how many
are already in the target, with a **Clean up merged…** button that opens
[branch clean-up](branch-cleanup.md) — the branches the target already holds are
what it deletes. Every branch is listed, however old: its age is shown, never
used to hide it.

A row is one line: local or remote, the name, the verdict, who committed last
and when. The conflicting files are not repeated in every row — they live on
the right. Sort by **Most conflicts**, **Recent activity** or **Name**.

Beside the list, **Contested files** ranks paths by how many branches would
conflict on them. Two branches fighting over one file is a conversation to have
now; five is a design problem. Each row shows two of those branches and a
**+N branches** that opens the rest; a branch chip opens that pair straight on
that file. Click the file row itself and the list narrows to the branches that
conflict on it.

In a monorepo (`apps/…`, `libs/…`, `packages/…`), that same line lists the
projects conflicts land in. Pick one and the counts, the list and the contested
files keep only that project.

Click a branch to open it file by file — the list **stays on the left**, so the
next branch is one click away, without scanning every branch again. *Compare*
opens the [branch comparison](merging.md) instead.

![Every branch against main, with the files they fight over](../screenshots/conflict-radar-overview.webp)

After a scan, branch rows in the sidebar wear a dot: red will conflict, green is
clean, amber is a branch git refused. Branches already in the target get none.

## One branch, file by file

The list holds every file the source branch changed since it left the target
(its merge base), plus any other path git reports a conflict on. A file only the
target changed is not listed: merging the source brings nothing to it. Each file
gets a risk level:

| Level | When |
|---|---|
| **High** | `git merge-tree` reports a conflict on the file. |
| **Medium** | Both branches changed the file, and git still merges it clean. |
| **Safe** | Only one branch changed it. |

Every level comes from git. Each side's changes are read as hunks against the
merge base (`git diff -U0`), so both sides are measured in the same line
numbers — the merge base's. Within *medium*, the radar tells three cases apart:

| Medium case | What it means |
|---|---|
| Overlapping | Both sides rewrote some of the same base lines, and git still merged them. Read the result: a clean merge is not always a correct one. |
| Nearby | The two edits are at most three unchanged lines apart. |
| Apart | The edits are in separate places. |

One line above the files sums up the pair: the **collision risk** — the worst
level among the files, with no score and no formula behind it — the counts, the
level filters and a bar of how the files split. **Active conflicts**
counts the listed files that a stopped merge or rebase has left conflicted in
the working tree, and the `<<<<<<<` markers in them (read from disk, never
changed).

Filter by level or by *Active conflicts*, and search by path, function name or
author. The files are the app's usual list — a **tree** or **paths**, the same
switch as everywhere — each with a dot for its level and, when a stopped merge
left markers in it, their count. In the path view they sort worst first: level,
then live markers, then how close the edits sit.

**⇄** between the two branches swaps them: the same question from the other
side, what the target would bring into the source.

### The inspector

Pick a file to see why it has its level. The view you pick stays while you walk
the files.

- **Side-by-side preview** — the target's version against the source's, in the
  app's usual diff view, highlighting and secret masking included. The first
  view, and where the page opens.
- **Overlap & hunk map** — the reason in one sentence built from git's facts
  ("Both branches changed lines 7–11 of the merge base, and git reports a
  conflict here"), a bar per branch scaled to the file with the collision zone
  in red, and, for each pair of hunks that overlap or sit close, the two
  versions side by side, read from the object database.
- **Commit & author trail** — every commit on either side that touched the file
  since the merge base, with its lines added and removed.

The function names in the hunk map are the ones git prints in its hunk
headers (`@@ … @@ function addItem`). They are git's guess from the nearest line
above, not a parse of the code.

### Actions

| Action | What it does |
|---|---|
| **Open in 3-way resolver** | Opens the [conflict editor](conflicts.md) on the file. Only for a file a stopped merge or rebase has left conflicted; otherwise it is greyed out and says why. |
| **Mark reviewed** | A tick for you: the file counts as safe on this page. It changes nothing in git, it is kept per repository, source and target, and a new commit to the file on either side clears it. Click again to remove it. |
| **Copy summary** | Copies the pair, its counts and the file's reason as plain text. |

## Simulate merge / rebase

*Simulate merge / rebase* opens a dialog that runs either one in the object
database and shows what it would meet. It also repeats how many files the radar
rated high and medium for the pair. *Run simulation* is the dialog's main
button.

- **Merge** — one real `merge-tree` of the source into the target: the files it
  would stop on, or a clean merge. A merge rewrites no commit and never needs a
  force push.
- **Rebase** — the commits a rebase would replay (merge commits dropped, those
  the target already has skipped), each one replayed onto the target with
  `merge-tree`, its parent as the base. The simulation reports the **first
  commit that would stop**, and the files it would stop on. A rebase gives every
  commit a new SHA: a branch already pushed then needs
  `git push --force-with-lease`.

The dialog prints the equivalent git commands for reference. It never merges or
rebases on its own. Once a simulation has run, two secondary buttons hand over to
the app's own flows: *Merge…* opens [Merge with options](merge-options.md) (only
while the target is checked out, since a merge lands there), and *Rebase…* asks
first, then runs the app's usual rebase, with undo.

![The rebase simulation stopping on the commit that would conflict](../screenshots/conflict-radar-simulate.webp)

![From every branch to one branch, then the hunks that collide](../screenshots/clip-conflict-radar.webp)

## Limits


- **Line-based, not semantic.** Two edits far apart can still break each other —
  a renamed function and a new call to its old name merge clean and fail to
  build. *Safe* means git will not stop, not that the result works.
- **Renames are detected by similarity** (`-M`): a file renamed on one side and
  edited on the other is one row under its new name, marked *renamed from*. A
  file renamed *and* mostly rewritten is not recognised and shows as a delete
  plus an add.
- **Only the source's files are listed.** A file changed only on the target is
  left out; it cannot conflict with a merge of the source.
- **The rebase simulation stops at the first conflict.** What later commits meet
  depends on how you resolve that one, so they are not tried. It replays at most
  300 commits, and it does not run hooks or `--exec` steps. It needs git 2.40 or
  newer; with an older git the dialog shows git's refusal.
- **Reviewed is only a display mark.** It resolves nothing, and it is stored on
  this machine only.
- Binary files and files over 1 MB get a verdict but no snippets or preview.

> Scanning changes nothing. `git status` stays the same and HEAD does not move —
> even in the middle of a merge, whose markers the radar only reads.

**See also:** [Resolving conflicts](conflicts.md) · [Merge with options](merge-options.md) · [What changed since](range-diff.md) · [Merging & rebasing](merging.md)
