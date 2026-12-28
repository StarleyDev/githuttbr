---
title: The commit graph
category: Repository & history
order: 10
summary: Reading history: lanes, refs, columns, filters and multi-select.
keywords: graph history commits lanes branches merges columns filter linear first-parent amend undo reset github stash stashes order ordering placement spur change summary chips
---

# The commit graph

Branches, merges and octopus merges drawn properly, in light or dark. Rendering
is windowed, so a repository with a hundred thousand commits scrolls like one
with a hundred.

| | |
|---|---|
| ![Commit graph, light](../screenshots/graph-light.webp) | ![Commit graph, dark](../screenshots/graph-dark.webp) |

## Moving around

- <kbd>↑</kbd> <kbd>↓</kbd> (or <kbd>j</kbd> <kbd>k</kbd>) walk the selection.
- <kbd>⌘</kbd>/<kbd>Ctrl</kbd>-click toggles a commit into a **multi-selection**;
  <kbd>⇧</kbd>-click takes a range. With several selected, right-click to
  cherry-pick them onto the current branch, squash a contiguous run, export one
  combined patch, or copy their SHAs.
- Commits that arrived in your **last fetch or pull** are flagged as new. Ones
  that have not joined the checked-out branch yet stay slightly translucent
  until a pull brings them in.
- Right-click a commit for **Amend**, **Undo**, **Reset to Commit…** and
  **View on GitHub**, plus checkout, cherry-pick, revert, branch, tag and
  copy. Unsafe actions stay visible and disable. Each row carries an icon
  colored by its kind of action — see [icon colors](themes.md).

![A commit's right-click menu, each action with its colored icon](../screenshots/commit-context-menu.webp)

- Right-click the **WIP** row, your uncommitted changes, to act on all of
  them without opening the commit panel: **stash** them (all, or the files you
  pick), **stage** or **unstage** everything, **create a branch** that takes
  them along, or **discard** them. Discard asks first and names what is lost;
  Undo brings it back. Stage all and discard leave conflicted files alone, as
  in the commit panel, and the stash items stay disabled while a conflict is
  open, since git refuses to stash then — resolve those first.

## Making it show what you want

- **Graph focus** decides how much history is drawn — Settings →
  **Graph**, or the gear menu in the graph header. *Everything* draws it all;
  *Linear history* (first-parent) leaves only the trunk; *Hide merged branches*
  keeps the trunk plus the branches that are still unmerged; *Solo* keeps your
  branch, your starred branches and the default branch.

  It filters only what the log has already loaded. *Hide merged branches* trusts
  git's own "already contained in the current branch" answer, so checking out a
  different branch changes what it hides — and it keeps every commit a tag or an
  unrecognised ref still points at, which is exactly what a deleted branch leaves
  behind. *Linear history* and *Solo* are blunter: a tag or a stash sitting on a
  commit they drop goes with it.

- **Filter by path**: right-click a file or folder → *Filter graph by this
  path*, and only the commits that touched it stay lit.

![Graph filtered down to one path](../screenshots/graph-path-filter.webp)

- **Columns**: show, hide, resize and reorder branch, message, author, date,
  SHA, signature and deployment columns.
- **Style**: Settings → **Graph** — lane palette (8 built-ins, custom,
  or AI-generated), corner style, row density and line thickness, with a live
  mini-graph preview.

![Graph style settings with live preview](../screenshots/settings-graph.webp)

- **How much history loads**: Settings → Graph → **Initial commits loaded**
  and **Commits per "load more"**, each from 50 to 5,000. A number outside that
  range is outlined in red with the range beneath it while you type, and snaps
  to the nearest bound when you leave the field or press Enter; Escape puts the
  saved value back.

![Settings → Graph with 20 typed into Initial commits loaded: the field is
outlined in red with "From 50 to 5,000" beneath it](../screenshots/number-field-range.webp)

- **What a row shows**: Settings → Graph → **Row content** — **Relative dates**
  ("3d ago" instead of the date), **Show avatars** and **Use GitHub profile
  pictures** (see [author avatars](avatars.md) for what each one asks the
  network). **Auto-load more on scroll** sits with the history counts above it.
  **Group refs by prefix** folds the sidebar's branch and tag lists, not the
  graph, so it is on Settings → Code.

All of the graph's settings live on that one page; until 4.60 they were split
between General and a Graph tab on Themes.

## Where stashes sit

A stash is drawn as its own row, hanging off the commit it was taken from on a
dashed spur so it never displaces the trunk. It is placed in the row **directly
above that parent commit**, not in the slot its own timestamp would earn it.

Its marker is an archive box in a dotted frame — the same archive symbol the
stash list, command palette and details header use, so the graph names a stash
the way the rest of the app does. The dotted frame is what separates it from a
commit: sitting one row above its parent, shape has to carry "this is not part
of the branch".

A stash is nearly always newer than the commit it sits on, so ordering by date
would float it up among unrelated commits and stretch its tether across half the
graph. The parent is the only row a stash actually relates to, so that is the one
it stays next to.

The limit: a stash whose parent commit is not in the loaded window — pruned, or
scrolled past the end of the log — has nothing to anchor to, and falls back to
date order until its parent loads. The *Linear history* and *Solo* focus modes
drop a stash whose parent they drop, as noted above.

## Commit details

Three buttons say what can be done with the commit, so you do not have to know
about the right-click menu: **Branch from here**, **Revert this commit** — which adds
a new commit with the opposite of this one, and erases nothing — and **More
actions**, the graph's whole menu. That last one needs the graph on screen: it is
off while a file or an editor covers it, or while the commit is older than the
history loaded.

Selecting a commit shows its changed files (tree or flat), author, SHA,
co-authors, and its signature. The header above the file list splits the
count by kind, coloured like the glyphs on the rows. Hover it for the plain
total. `#123` references and `@mentions` are autolinked
to your host.

The file list multi-selects with the usual gestures
(<kbd>⌘</kbd>/<kbd>Ctrl</kbd>-click, <kbd>⇧</kbd>-click,
<kbd>⇧</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>). Right-click the selection → *Restore
{n} files to working tree* takes those files exactly as this commit had them:
after one confirmation it overwrites the working copies, and touches neither
HEAD nor the index.

A **merge commit** lists what it brought into the branch it was made on: the
differences against its first parent, the same ones each file's diff shows. What
that branch already had is in its own commits, and a merge that changed nothing
there lists no files.

The commit's **description** — everything below its subject — shows under it, its hand-wrapped lines joined to fit the panel (list items and indented lines stay as written). It shows up to six lines and scrolls inside; drag the handle under it to make it taller, up to half the panel — the height is remembered, and a double-click brings back six lines. The trailers git keeps at the end, such as `Refs:`, become chips as written; co-authors already show as avatars in their own row above. A commit with no description shows only its subject.

The author, the message and the file search stay in place while you scroll the files.

**A rewritten commit stays selected.** Editing, rewording, splitting, amending,
rebasing or squashing gives a commit a new hash, and the old one leaves the
log. The details follow it to its new hash instead of reading *Commit not
found* — including a rebase run from a terminal. It is recognised by its author
and author date, which a rebase keeps, and by its subject when that still leaves
two; a squash, which commits anew, moves to the commit it produced. When no
single commit matches — the commit was dropped, or two are equally likely — the
panel says it is gone rather than showing a guess.

![A commit's description under its subject, with its trailers as chips](../screenshots/commit-body.webp)

![Walking through commit details](../screenshots/clip-commit-details.webp)

**See also:** [Blame & file history](blame.md) · [Search](search.md) · [Time machine](time-machine.md) · [Author avatars](avatars.md)
