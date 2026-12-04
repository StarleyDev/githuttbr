---
title: Command palette & search
category: Repository & history
order: 11
summary: Jump anywhere, and grep the tree or the history.
keywords: command palette search grep code search pickaxe find fuzzy jump
---

# Command palette & search

## The palette — <kbd>⌘K</kbd>

Fuzzy-jump to a **branch** (checks it out), a **commit** (scrolls the graph to
it), a **working-tree file**, or an **action** — fetch, pull, push, stash,
terminal, reflog, settings, and every feature in this handbook.

It learns: what you used recently comes first, and what you use often outranks
what you don't.

![The command palette](../screenshots/command-palette.webp)

### Tools and pages from the search box

The search box in the toolbar finds the app's tools and pages too. Type a few
words — `ci run`, `time machine`, `cleanup` — and a **Tools and pages** list
opens under it with what matches; <kbd>↓</kbd> and <kbd>Enter</kbd> (or a
click) open one. Typing still filters the graph: the list only offers, and
Enter without picking one leaves the graph search alone. Every word you type
has to start a word of the tool's name or keywords, so a commit search such as
`fix` rarely brings it up; the palette's looser matching is one <kbd>⌘K</kbd>
away.

## Code search — <kbd>⌘⇧F</kbd>

Two different questions, one page of the repository — the results on the left,
the lines around the one picked on the right, so looking at a hit does not throw
the search away (a double-click opens it). The query stays on the page:

| Mode | Question it answers |
|---|---|
| **Contents** | "Where is this string right now?" — `git grep` over tracked *and* untracked files, with case / whole-word / regex. |
| **History pickaxe** | "When did this string appear or disappear?" — `git log -S` / `-G`. |

Hits come back syntax-highlighted with the match marked, grouped by file and
expandable to the exact lines. Click one to open the file at that line, or the
commit that introduced it.

![Code search results](../screenshots/code-search.webp)

## Filtering the graph

The search box above the graph filters commits by message, author or SHA, and
takes fields to narrow it — all of them must match:

| Field | Matches |
|---|---|
| `author:ana` (`a:`) | The author's name holds it |
| `message:"fix login"` (`msg:`, `m:`) | The commit message holds it |
| `sha:abc12` | The hash starts with it |
| `path:src/app` (`file:`, `p:`) | The commit touched that path |
| `contents:addItem` (`code:`, `c:`) | The commit added or removed that text (`git log -S`) |

Plain words still match the message, the author or the start of the hash.
`path:` and `contents:` ask git, once you stop typing, and look at the last
1,000 matching commits on HEAD's history. Hovering the box shows the list.

**See also:** [The commit graph](graph.md) · [Keyboard & shortcuts](keyboard.md)
