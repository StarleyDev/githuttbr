---
title: Workspaces, tabs & groups
category: Start here
order: 3
summary: Many repositories without drowning: tabs, groups, folders and workspaces.
keywords: workspace tabs groups folders multiple repos organise switch layout
---

# Workspaces, tabs & groups

Three levels, from loosest to tightest.

## Tabs

One repository, one tab. Use <kbd>⌘T</kbd> / <kbd>Ctrl+T</kbd> to open the
new-tab picker and <kbd>⌘W</kbd> / <kbd>Ctrl+W</kbd> to close the active tab.
You can also drag to reorder, middle-click to close, or press <kbd>⌘⇧T</kbd>
to reopen the last one you closed. Right-click a repository tab (or a chip
inside a [group](#groups)) for the [repository context menu](repo-menu.md) —
alias, worktrees, GitHub, terminal, reveal, editor, and **Close this repo** and
**Close others** at the bottom (a chip in a group offers remove instead). Close the last
tab and <kbd>⌘W</kbd> closes the window instead. A dot on the tab means
uncommitted work; a different one means conflicts.

If a close warning appears, <kbd>Escape</kbd> always cancels. <kbd>Enter</kbd>
confirms only when the tab is clean — when there are uncommitted changes or
conflicts the warning deliberately makes you reach for the button, so a stray
keypress after <kbd>⌘W</kbd> cannot close work you were still holding.

### Tabs on the left

**Settings → Layout & terminal → Tab position → On the left** moves the strip
into a column beside the window, one tab per row and a group's repositories
indented under its chip. It is the same strip — drag to reorder, drop a tab on
a group, every right-click menu — with room for far more repositories than a
row across the top. Drag the column's edge to widen it; it starts at its
narrowest.

### Tab sizing

By default (**Settings → Layout & terminal → Tab sizing → Fit**) tabs behave like a
browser's: when the strip runs out of room they shrink equally toward a
minimum width, and only scroll once even that floor is reached. **Fixed**
restores the classic behaviour — every tab keeps its content width and the
strip scrolls as soon as they do not all fit.

### Going to a repository

With ten or more repositories open, finding one in the strip means scrolling,
<kbd>⌘1</kbd>–<kbd>⌘9</kbd> stop at the ninth tab, and the [command
palette](search.md) mixes open repositories in with every action. Press
<kbd>⌘J</kbd> / <kbd>Ctrl+J</kbd> (or **View → Go to repository…**) and type a
few letters of its name, folder or branch, then <kbd>Enter</kbd>.

![The repository switcher, most recently used first](../screenshots/repo-switcher.webp)

The list holds only open repositories, group members included, in the order
you last looked at them. The one you just left is first, so <kbd>⌘J</kbd>
<kbd>Enter</kbd> takes you back to it. Each row carries what its tab shows: the
branch, the uncommitted-work or conflict dot, the group it lives in, and its
<kbd>⌘1</kbd>–<kbd>⌘9</kbd> key when it has one. The repository on screen sits
dimmed at the bottom. Nothing dims behind the switcher; a click outside or
<kbd>Esc</kbd> closes it.

When nothing open matches, the last row, **Find in all repositories**, carries
your search to the [Repositories](repositories.md) page. The shortcut is
rebindable in **Settings → Shortcuts**.

*Limits:* the order is remembered for this session only, so after a relaunch it
starts from tab order. A repository open in two tabs is listed once, at its
first tab. Repositories in other [workspaces](#workspaces) are not listed —
switch workspace first, or use the Repositories page.

## Groups

Bundle related repositories into a named, colour-coded **group tab**. Inside a
group you get a second row with one chip per repository, and the group itself
can **Fetch all** or **Pull all** in one go.

To start one, right-click a repository tab → *New group…*: the tab becomes a
group holding that repository, where it stood. Once a group exists the same
menu reads *Add to group →*, listing the open groups. Dragging a repository tab
onto a group chip does the same.

*New group…* asks for a name and a colour together. The colour starts on one
no open group is wearing yet, picked at random, so groups do not all begin the
same.

![The New group dialog, with a name and a colour picked together](../screenshots/new-group-dialog.webp)

To recolour a group, right-click it: the ten colours sit in the menu as a row
of dots, with a ring around the current one, and one click applies it. *Custom
color…* below the row opens a picker for any other colour. Folders and the
sections on the Repositories page use the same row.

![A group's right-click menu: the colour row, Custom color…, Ungroup and Close group](../screenshots/group-color-menu.webp)

To dissolve a group, right-click it → **Ungroup**. Each repository becomes an
ordinary tab where the group stood, keeping any pages it had open. **Close
group** closes the group and every repository in it instead. Folders do not
survive an Ungroup: they only exist inside a group.

![A group tab with several repositories](../screenshots/repo-groups.webp)

Groups can hold **folders, nested to any depth**: right-click the group → *New
folder…*, then drag repositories onto a folder chip. Each folder takes a colour,
collapses to a counted chip, aggregates the status dots of everything inside it,
and can fetch or pull its whole subtree.

![Folders in the group's tab strip, each a counted chip — Internal nested inside Services](../screenshots/nested-folders.webp)

> Folders only organise. Deleting one lifts its repositories to the parent — it
> never closes a repository.

To add a repository the group does not hold yet, click the **+** beside the group's name. It shows the group's own page — open a folder, clone, create, or pick a recent repository — even while one of its repositories is open; clicking a chip takes you back to it.

### When a group holds many repositories

Open enough repositories in one group and their names stop fitting: the tabs
shrink until the names are cut (**Tab sizing: Fit**) or run past the edge of the
strip (**Fixed**). **Settings → Layout → Repositories in a group** picks how a
group copes — **Picker on hover** until you pick another:

| Option | What it does |
|---|---|
| **Every repository** | Every repository is a tab with its full name. |
| **Short names** | The words the group's repositories share are left out of each tab: `shop-api` and `shop-web` read `api` and `web`. The full name shows on hover. When tabs run past the edge, a **+N** at the end of the strip lists them, with a search, and the tab you switch to is scrolled into view. |
| **Picker on hover** | A group shows a few repositories — three by default, **Repositories shown per group** changes it — the one in use always among them — and counts the rest beside its name: **Platform (+7)**. Rest the pointer on the group's chip for a moment (under a second), or click it, and a picker opens with every repository of the group: its branch, how far it is ahead or behind, whether it has changes, and a search. A group with no more than that many repositories shows them all, with no picker. |

![Short names: the group Force reads push and push-teammate, and +N lists the tabs out of sight](../screenshots/group-tabs-short.webp)

![The picker a group opens with the pointer resting on it: three repositories shown, the rest counted beside the name](../screenshots/group-tabs-picker.webp)

Short names only drop whole words every repository of the group shares — up to a
`-`, `_`, `.` or space, or where a capital starts the next word (`ShopApi` → `Api`)
— and at least two letters of them: a group whose names have nothing in common keeps them
whole, and then only the **+N** helps. A name you gave a repository yourself
(*Rename…* on its tab) is always shown as you typed it. The **+N** appears only
when tabs are actually out of sight — with **Fit** sizing they shrink instead,
and short names are what makes them readable.

## Pages that belong to a repository

Some pages are not their own thing: a repository's [wiki](repo-wiki.md), its
[insights](insights.md), the [dev tools](devtools.md) a launch session
announced. They do not take a tab — they appear as small chips on the
repository itself: an icon and a word that says which page it is (*CI*, *PRs*,
*Wiki*, *#482* for a pull request, a release's tag). The full name is in the
tooltip, and a long tag or title is cut short with an ellipsis.

- **Click an icon** to show that page. **Click it again — or click the
  repository's name** — to come back to the repository. While a page is
  showing, the name grows a pointer cursor and a small pill on hover: it is the
  way back.
- **Hover an icon** and a ✕ opens beside it, the way a tab's own does; it
  closes just that page.
- While a repository has pages open, **its own ✕ is hidden**: next to the page
  icons it read as a page's close. Middle-click the tab, or use its right-click
  menu, to close the repository itself.
- Inside a **group**, the icons sit on the chip of the repository they belong
  to, and only while that repository is the selected one. Picking another repo
  in the group shows *that* repository, not its neighbour's tool.
- Re-opening the same page lights the icon it already has instead of adding a
  second one.
- **More pages than fit**: the chips sit in a strip of their own, capped so the
  repository stays a tab. Past the cap the strip scrolls sideways — the mouse
  wheel and a trackpad both move it — and its edges fade where chips are cut
  off. A **+N** after the strip counts the chips out of sight; click it for a
  list of every page open on the repository, the one on screen checked. Click a
  row to show that page; its ✕ (or Delete on the focused row) closes it. The
  page on screen always scrolls into view, and so does a chip you reach with
  Tab, so the keyboard reaches every page too.

![A repository's tab with eight pages open: the chips scrolled to the one on screen, and the +3 after them opened on the list of every page](../screenshots/tab-page-overflow.webp)

A repository that is not open anywhere has no icon to carry, so a page for it
opens as a tab of its own instead — opening something always opens something.

## Workspaces

A workspace is a **whole saved tab strip**. Switching swaps every tab at once:
`Work` and `Personal` stop stepping on each other.

The workspace name sits top-left, next to the GitHuttBr mark. Click it to switch,
create, rename, reorder or delete. Next to it is the gauge that opens
[Mission control](mission-control.md) for the workspace you are in.

**See also:** [Mission control](mission-control.md) · [The command line](cli.md)
