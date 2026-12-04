---
title: Time machine
category: Repository & history
order: 13
summary: Every state the repository has been in — commits, resets, amends, stashes and tags — on one track you can scrub, inspect and restore from.
keywords: time machine scrub history slider past timeline reflog reset amend stash tag restore recover lost commit rewind old version file history timelapse
---

# Time machine

"What did this look like before the reset?" is a hard question in git. The
answer is spread over four places: the log has the commits, the reflog has the
resets, amends and checkouts that no branch remembers, the stash list has the
work you put away, and the tags mark the releases. The Time machine puts all of
them on **one track, oldest to newest**, so you can walk back to any of those
states, see what it held, and take something back from it.

Open it from **Tools → Time machine…**, the command palette, or
`githuttbr time-machine` in a terminal. It opens as a page on the repository's
tab.

![The Time machine page: the track with its coloured points, the event list, and a side-by-side diff of the selected point against HEAD](../screenshots/time-machine.webp)

Everything shown is read from the object database (`git diff-tree`,
`git cat-file`, `git diff` between two commits). **Scrubbing never checks
anything out**: HEAD, the index and your uncommitted work stay as they are
until you press one of the actions at the bottom.

## The track

Each point is coloured by what it is:

| Colour | Point | Where it comes from |
|---|---|---|
| Green | Commit (a merge shows the merge icon) | `git log HEAD` |
| Amber | Reflog entry: a reset, an amend, a checkout, a rebase, or a commit no branch has any more | `git reflog HEAD` |
| Purple | Stash | `git stash list` |
| Cyan | Tag | `git for-each-ref refs/tags` |

A reflog entry that only records a commit being made is not drawn twice: its
`HEAD@{n}` is shown on the commit instead.

Drag the track, click a point's short SHA, or use the buttons above it.
**Play timelapse** steps forward one point every 1.5 seconds and stops at the
newest. With the track focused:

| Key | Action |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | One point |
| <kbd>⇧</kbd> + <kbd>←</kbd> <kbd>→</kbd> | Ten points |
| <kbd>Home</kbd> / <kbd>End</kbd> | Oldest / newest |

![Play timelapse: the handle walks the track and the stage follows it](../screenshots/clip-time-machine.webp)

With hundreds of points the track shows only the dots and SHAs that fit without
overlapping, keeping tags, stashes and reflog entries before plain commits.
Every point is still reachable by dragging or with the keys.

The readout above the track names the point: its ref, the exact date, how long
ago, and who made it.

## Finding a point

- **Filter** (top) narrows the list to points whose message, SHA, ref, author,
  git action or changed files match.
- The tabs over the list — **All events**, **Commits**, **Reflog / Undo**,
  **Stashes** — show one kind at a time.
- **Jump to date / SHA** takes a short SHA, a reflog ref such as `HEAD@{3}` or
  `stash@{0}`, a tag name, or a date (`2026-11-28`, `2026-11-28 14:00`). A date
  lands on the state the repository was in at that moment: the newest point at
  or before it.

## Two modes

**Repo snapshot** shows the files the selected point changed. **File history**
follows one file: pick it in the banner over the list, and the track holds only
the points that changed that file — its commits, and the reflog entries and
stashes that touched it.

![File history: one file followed through its points, shown as it stood at the selected one](../screenshots/time-machine-file.webp)

## Inspecting a point

The stage on the right reads the point under the handle:

| View | Shows |
|---|---|
| Side-by-side | The selected file, baseline on the left, the point on the right |
| Unified | The same diff in one column |
| Raw file at this point | The whole file as it stood, highlighted (first 2,000 lines) |
| Changed files | Always beside the diff: every file the point changed, with its added and removed lines, as a path list or a folder tree |

**Compare vs** picks the baseline: **HEAD** (where you are now), the point's
**parent commit** (what this point itself changed), or any **tag**. The diff is
the app's usual viewer, so secret-looking files are masked the same way as
everywhere else.

## Taking something back

The actions at the bottom are coloured by what they risk.

| Action | What it runs | Risk | Undo |
|---|---|---|---|
| **Copy file at this point** | Nothing: the file's content goes to the clipboard | None | — |
| **Create branch from here** | `git checkout -b <name> <sha>`, named `recovery/<sha>` unless you change it | Green: nothing is overwritten | Switches back and deletes the branch |
| **Restore file to working tree** | `git checkout <sha> -- <file>` | Amber: replaces that one file, in the index and on disk | Puts back HEAD's copy — offered only when the file had no local changes |
| **Hard reset HEAD here** | `git reset --hard <sha>` | Red: discards every uncommitted change | Resets back to the previous HEAD |

Each one that changes something asks first, shows the exact command, and says
what is lost. When the file you are restoring has uncommitted changes, the
confirm says so — those changes cannot be undone from here. A hard reset keeps
the commit you left in the reflog as `HEAD@{1}`, so it shows up on the track
right away.

The header's **Restore** button is a shortcut: in File history it restores the
file, in Repo snapshot it creates a branch from the point.

## The reflog, and checking a point out

The **Reflog** filter is what the old Reflog dialog showed, and **Reflog** in the
toolbar or the command palette opens the page on it. **Reflog of** reads a local
branch's reflog in place of HEAD's — where a reset or a rebase of a branch you
are not on left its trace.

**Check out here**, beside **Create branch from here** under the inspector,
stands on the point with a detached HEAD — no branch moves, and undo goes back.

## Limits

- **A window, not the whole past.** Each source is read up to 300 entries, the
  newest first. The foot of the list always says how many events are loaded;
  when a source held more, it says so and **Load 300 more** reads further back.
- **The reflog is local.** It lives only in this clone, is never pushed or
  fetched, and git expires old entries (90 days by default, 30 for unreachable
  ones). A fresh clone has almost none, and a reset done on another machine
  never appears here.
- **HEAD's history only.** Commits are those reachable from HEAD; other
  branches show up only where the reflog went through them.
- **File history follows renames** (`git log --follow`): commits from before a
  rename are listed, and each shows the file under the name it had then. git
  detects a rename by similarity, so a file renamed *and* mostly rewritten in
  the same commit starts its history there.
- **Large and binary files** are not previewed: over 2 MB, or binary to git,
  the raw view says so instead.

**See also:** [Recovery](recovery.md) · [Timelapse](timelapse.md) · [Blame & history](blame.md) · [Stashes](stashes.md)
