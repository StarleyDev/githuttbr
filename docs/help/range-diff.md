---
title: What changed since
category: Reading changes
order: 23
summary: Someone force-pushed the branch you reviewed. See what actually changed, and review it pair by pair.
keywords: range-diff force push rebase rewritten review interdiff reflog forced update reviewed previous positions
---

# What changed since

You reviewed a branch. Someone rebased it and force-pushed. A normal diff is now
worthless: every commit after a rebase is a new commit, so everything looks new.

`git range-diff` pairs the two versions commit by commit, and GitHuttBr reads the
old positions straight out of the **reflog**, so nothing had to be recorded in
advance for this to work. The comparison opens as a page on the repository's
tab, laid out for review: what moved, what to read, and how far you have got.

![The page with a rewritten pair selected on the Interdiff tab](../screenshots/range-diff.webp)

| Verdict | Meaning |
|---|---|
| **Rewritten** | Same commit, changed. The row says whether its **code**, its **message**, or **both** changed. |
| **New** | Added since you looked. |
| **Dropped** | Gone since you looked. It stays in the list where it used to be. |
| **Unchanged** | The same patch and message; only the SHA is new, because something before it was rewritten. |

## Getting there

- **A fetch that finds rewritten history tells you.** The toast names the branch
  and has a *See what changed* link, and its row under Remotes gains a **⟳**:
  both open the comparison at exactly the commit the branch used to point at.
- Right-click any branch → *What changed since…*
- <kbd>⌘K</kbd> → *What changed since*

## Before, After and Base

The header compares **Before** with **After**. After is the branch; Before is
any ref, SHA or reflog selector (`feature@{1}`). Leave **Base** empty and the
comparison starts at the two versions' common ancestor; name a base (`main`)
when the branch was rebased onto something newer and you only want its own
commits. A ref you type runs when you press Enter or pick it from the list, not
while you are still typing it; *Compare* runs it again. The **⇄** button
between Before and After swaps them and compares at once.

The page remembers the three refs of the last comparison: switch to another
page and come back, and it reopens on them rather than on the branch's previous
position.

## Previous positions

The track under the header is the branch's reflog, oldest on the left: the last
five places it has been, plus where it is now. Each dot is coloured by how the
branch got there (a forced update, a rebase or amend, a fetch or commit, a
reset) and labelled with its `@{n}`, its commit, what moved it and when. The
current Before is ringed. Click a dot, or tab to it and press Enter, and it
becomes the Before and the comparison runs again. When the track is narrow the
labels take turns rather than overlap; hover a dot for its full entry.

## Reviewing pair by pair

The summary counts each verdict, and the bar shows how many of the pairs that
changed you have marked reviewed. Only rewritten, new and dropped pairs count:
an unchanged commit is the one you already read.

The list on the left filters to *All*, *Needs review* (changed and not yet
ticked), *Rewritten*, *New* or *Dropped*. Tick a row's box, or use **Mark
reviewed and go to next** in the inspector, which also moves you to the next
pair still waiting. <kbd>↑</kbd> and <kbd>↓</kbd> walk the list.

The inspector on the right shows the selected pair: both SHAs with their dates,
what changed, and four views of it.

| Tab | What it shows |
|---|---|
| **Interdiff** | Only what changed in this commit's patch between the two versions, file by file. A `+` line entered the new patch and a `−` line left it, so `−+  if (x > 5)` above `++  if (x > MAX)` is one added line that changed, not two edits to the file. |
| **Side by side** | The old commit's patch beside the new one's, file by file. |
| **Message** | The old and new commit messages, with the lines that differ marked. |
| **Full diff before → after** | `git diff` between the two tips: the whole branch as a plain diff sees it, including whatever the rebase brought in. The changed files are listed beside it, as paths or as a folder tree — the same **Path / Tree** choice as the pull request page, and changing it here changes it there — and picking one scrolls to its diff. |

![The Full diff tab: the changed files as a folder tree beside the diffs](../screenshots/range-diff-files.webp)

**Copy summary** puts one line about the pair on the clipboard (kind, subject,
both SHAs, what changed and the interdiff's size) to paste into a review
comment. **Open new commit** shows it in the graph. Secret files are masked in
every view, as everywhere else in the app.

## Limits

- **Reviewed marks are local.** They live on this machine, for this repository,
  branch and exact Before/After pair. Nothing is sent to the host, and picking a
  different Before starts a fresh review.
- **The reflog is local too.** A fresh clone has no previous positions: the
  track stays empty until the branch has moved on this machine. You can still
  type any SHA or ref as the Before.
- **The pairing is a heuristic.** `git range-diff` matches commits by how similar
  their patches are, with a creation factor (GitHuttBr uses 85, a little more
  eager than git's 60). A commit rewritten beyond recognition shows as one
  dropped and one new; two unrelated commits that look alike can be paired. The
  interdiff is there to judge each pair by.

**See also:** [Conflict radar](conflict-radar.md) · [Recovery & reflog](recovery.md)
