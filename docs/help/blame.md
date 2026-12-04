---
title: Blame & file history
category: Reading changes
order: 22
summary: Who wrote this line, when, and what it looked like before.
keywords: blame history file line author annotate reblame follow
---

# Blame & file history

Open any file and switch the view mode: **Preview · File · Diff · Blame ·
History**.

![Blame, with the commit behind each line in the gutter](../screenshots/blame.webp)

## Blame

Every line carries its commit, author and date, colour-coded by commit so blocks
of shared history are obvious at a glance.

- **Follow the line into the diff**: jump from a blame line straight to the
  change that produced it.
- **Reblame before this commit**: right-click a line to blame the file as it was
  *before* that commit — the way you walk a line's history backwards without
  leaving the view.

## History

Every commit that touched this file, newest first. Selecting one shows that
commit's version of the file, so you can page through how it grew.

![Every commit that touched one file, newest first](../screenshots/file-history.webp)

For the whole repository rather than one file, use the
[time machine](time-machine.md).

## History of a few lines

When the question is about one function rather than the whole file, select the
lines (or right-click a single one) and pick **History of these lines**. It
lists every commit that changed that block (`git log -L`), newest first, and
shows each one's diff **for those lines only**. git follows the block as it
moves around the file and across renames.

Limits: on a file with uncommitted edits the line numbers are read at HEAD, so
select lines your edits did not shift; the list stops at 100 commits.

## Hover to explain

With AI enabled, holding <kbd>⇧</kbd> (configurable, or no key at all) and
pointing at an identifier gives a one-line explanation of it, plus the lines it
drew on — click one to jump there. It reads only a numbered window around the
token, so when something is defined elsewhere it says so instead of inventing
it. See [AI features](ai.md).

**See also:** [The commit graph](graph.md) · [Diffs](diffs.md)
