---
title: Getting started
category: Start here
order: 1
summary: Open a repository, read the graph, make your first commit.
keywords: intro first steps open clone tabs graph commit
---

# Getting started

GitHuttBr opens a folder and shows you its history. Nothing is written to your
repository until you ask for it.

![A freshly opened repository with no commits yet](../screenshots/empty-repo.webp)

## Open a repository

![Open repository: open, clone or create, then the scanned and recent repositories](../screenshots/open-repository.webp)

- **Drag a folder** onto the window, or use **Open repository** — the welcome
  screen, the **+** at the end of the tab strip or ⌘T, all the same screen; a
  group's **+** shows the group's own page, the same card with its repositories. The picker takes several folders at once: ⌘-click or Shift-click to
  select them, and each opens in its own tab (or joins the group you opened it
  from). In a selection of several, a repository that is already open, or a
  folder that is not a Git repository, is skipped and named in a message, so
  the others still open. The macOS picker cannot grey out open repositories in
  advance: Electron does not expose the panel's per-folder hook, so the check
  happens after you click Open.
- **Scanned repositories**, under the three buttons, lists every repository
  in the folders you told GitHuttBr to scan — tick several and open them at once,
  or double-click one. It is also where you add or remove those folders. See
  [Repositories](repositories.md#scanned-repositories).
- **Clicked the wrong one?** Clone, Create, Create group and Scanned
  repositories, opened from Open repository, have a **Back** arrow beside their title that returns to it.
- **Clone** one from a URL or straight from your host — see [cloning](cloning.md)
  for the options that make a huge repository quick to clone.
- From a terminal, `githuttbr .` opens the current folder in the running app —
  see [the command line](cli.md).
- A single folder that is not a Git repository yet still opens, offering to
  initialise it.

## The three panes

| Pane | What it holds |
|---|---|
| Left | Branches, remotes, tags, stashes, worktrees — and the **Files** tab for the working tree |
| Middle | The commit graph, and whatever you select from it |
| Right | The commit composer, or the details of the selected commit |

Open sections in the left pane share its height. Drag the line between two of
them to give one more room — the rest keep their share, and the split is
remembered on this computer. Double-click the line to split the two evenly
again.

## Finding everything else

Two routes, and they lead to the same places:

- **`⌘K`** (`Ctrl+K`) — the command palette. Type what you want; it also jumps to
  branches, commits and files.
- **Tools** in the toolbar — the same repository-scoped set as a menu, with the
  long tail folded into groups so it stays readable.

![The Tools menu: the frequent tools first, the rest grouped](../screenshots/tools-menu.webp)

When the window gets narrow the action bar stops competing for space: the buttons that no longer fit fold into a **More** dropdown at its end, in bar order and with their own submenus intact. Widen the window and they come back out. With the Comfortable spacing, Redo, Pop and the repository's settings are always under **More**; Compact keeps them in the bar.

Anything reachable by one is reachable by the other, so there is nothing that
only power users can find.

## The status bar

The line along the bottom of the window. In a repository it starts with the
folder (click for *Open folder*, *Open with…*, *Copy path*), the zoom, the
dock's counters and the branch. On every screen — mission control, the
launcher, a page — it ends with the app's own part:

| Item | What it does |
|---|---|
| **☕ Coffee?** | Opens GitHub Sponsors, to support the author |
| **WebHuttBr** | The same author's browser extension, to intercept and change HTTP responses |
| The author's picture and credit | Opens the author's GitHub profile |
| **Help** · **Report issue** | This handbook, and a new issue on GitHub |
| The version | What's new — the changelog — and, beside it, an update waiting |

On a narrow window, or at a raised zoom, the credit folds to its picture and the
coffee to its cup; their tooltips still say what they are.

## Your first commit

1. Edit a file. It appears under **Unstaged**.
2. Stage it — the whole file, a hunk, or [single lines](staging.md).
3. Write a message and press **Commit**.

Everything else in GitHuttBr is optional.

