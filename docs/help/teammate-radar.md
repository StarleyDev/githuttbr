---
title: Teammate radar
category: Branching & surgery
order: 45
summary: Which branches would land on top of a piece of work — yours or a teammate's pull request — and where.
keywords: teammate radar remote activity upstream awareness overlap dirty files collision who touched conflict fetch origin destination compare pull request pair same lines hot files person
---

# Teammate radar

You are editing `api.ts`. So is someone else, on a branch you have not looked
at. The usual way to find out is a merge conflict next week; the radar's way is
a list, today.

It also answers the question the other way round: a teammate opened a pull
request, and you want to know whether it will fight with the branch you are on
before either of you merges.

Everything is computed from your **last fetch** — remote-tracking refs and
in-memory merges, nothing else. No server, no agent on your teammates'
machines, no network beyond the fetch you were doing anyway.

![Teammate radar](../screenshots/teammate-radar.webp)

## What it compares

Three fields in the page's bar say exactly what the list means:

| Field | What it is | Default |
|-------|------------|---------|
| **Origin** | The work of reference | Your current branch, with its uncommitted files |
| **Compare with** | The other side | Every active branch — pick one to look at a single pair |
| **Destination** | Where both land | The repository's `main` (or `master`) |

Any branch can be the origin — a teammate's pull request included. The ⇄
button swaps the origin and the branch you compare with, and **Use as origin**
on a branch does the same from the list.

Two shortcuts sit in the title bar: **Mine × all** (the radar as it opens) and
**Teammate's PR × mine** — the first open pull request from someone else whose
branch you have fetched, against your branch, landing in that pull request's
target.

When the origin is your current branch, a **+N** beside it counts the
uncommitted files it includes.

## Reading the list

Each row is a branch with commits the destination does not have:

| Shows | Meaning |
|-------|---------|
| Who & when | Everyone who committed on it since the destination, and how long ago |
| ↑ / ↓ | Commits it brings in / commits of the destination it lacks |
| **conflict** | Merging it with the origin would stop (the [conflict radar](conflict-radar.md)'s engine) |
| **files in common** | It changes files the origin changes too |
| **#123** | Its open pull request, when a hosting account is connected — with **your review** if it asks for it |

A thin line above the filters counts people, branches and pull requests, and
how far the destination moved since the origin left it.

**Hot files**, on the same line, opens a panel with the files two or more
**people** are changing at once — where teammates collide with each other, not
only with you. People are counted, not branches: an integration branch that
carries a teammate's commits adds nobody new. Each row shows the file, its
folder, who is changing it, and whether the origin changes it too. Pick one and
the list keeps only the branches that change it, under a **file:** chip you
clear with its ✕.

Filter by period, by person or branch name or file, and by the chips: same
files as the origin, would conflict, ask for my review, with a pull request.
**By person** lists each branch once, under its main author — whoever made most
of its commits — each person with a colour of their own. People are told apart
by e-mail, so one person who signed with two spellings of their name counts
once, under the name they used most. With more than five people the groups open
folded, with how many of their branches conflict or share files, so a team of
twenty still fits on one screen.

## One branch against the origin

Pick a row and the right side shows that branch against the origin:

- **Files** — every file the branch changes since the destination, as a **tree**
  (by folder) or a **list**, with a filter. They are sorted into *would
  conflict*, *same lines as the origin*, *same file as the origin* and *only
  this branch*. Pick one — or walk them with <kbd>↑</kbd> / <kbd>↓</kbd> — and
  its diff opens beside the list. **Open in Conflict radar** shows where each
  side wrote, hunk by hunk.
- **Commits** — the same commits the row counts, with the files of each.
- **Pull request** — target, checks, review state and comments, and a button
  that makes its target the destination.

**Copy summary** puts a short text on the clipboard — the branch, the people,
the conflict and the shared files — to paste in your team chat. **Compare**
opens the full [branch comparison](merging.md).

## When it speaks up

After every fetch — manual or automatic — the radar sweeps silently, with your
branch as the origin. It shows a toast only when upstream commits touch files
you have modified **and** that set actually changed since the last sweep. No
dirty files, no noise.

## Limits

- It sees what the last fetch saw. A teammate who has not pushed is invisible —
  this reads refs, not people. There is no presence, no "who is online".
- Uncommitted files count only when the origin is your current branch: no other
  branch has a working tree on your machine.
- The list's "files in common" is path-level. The line-level answer is in the
  pair view, and the conflict forecast compares committed states.
- Branches idle for more than ~45 days are skipped, and only the 30 most
  recently moved are scanned.

**See also:** [Conflict radar](conflict-radar.md) · [Syncing](syncing.md) · [What changed since](range-diff.md)
