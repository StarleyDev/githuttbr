---
title: Writing comments
category: Sync & many repos
order: 57.5
summary: The Markdown editor behind every comment box — Write / Preview, a formatting toolbar with GitHub's shortcuts, lists that continue on Enter, and @mention / #reference completion.
keywords: attach attachment upload image screenshot paste drop file paperclip markdown editor comment box toolbar bold italic code link quote heading bulleted numbered task list checklist preview write shortcut mention at sign reference hash issue number autocomplete reply pull request description issue body
---

# Writing comments

A comment sent to GitHub is Markdown, and a bare text box leaves you to type
every `**` and `- [ ]` by hand, then find out in the browser whether the table
rendered. Every box in the app that writes to a host is now the same editor,
with the tools GitHub's own comment box has:

- a pull request's comment box, its thread replies and its line comments
  ([Pull requests page](pull-requests.md));
- an issue's comment box;
- the description of a new pull request and the body of a new issue
  ([Hosting](hosting.md)).

![The comment box on a pull request, with the formatting toolbar and the list of people to mention open on "@al"](../screenshots/comment-editor.webp)

## Write and Preview

**Preview** shows the text as it will render, drawn by the same Markdown
renderer as the rest of the app. It is read-only; **Write** brings back the
field with the text and the caret where you left them, so ⌘/Ctrl+Z still
undoes what you typed before looking.

The tabs are a tab list: with one focused, ← and → switch between them.

## The toolbar

| Tool | Shortcut | What it does |
|---|---|---|
| **Heading** | — | A menu of H1, H2 and H3 for the lines selected; picking the level a line already has removes it |
| **Bold** | ⌘/Ctrl+B | `**text**` |
| **Italic** | ⌘/Ctrl+I | `_text_` |
| **Code** | ⌘/Ctrl+E | `` `code` `` within a line; a fenced ```` ``` ```` block when the selection spans lines |
| **Link** | ⌘/Ctrl+K | `[text](url)` — a selected URL becomes the address, other text the label |
| **Quote** | — | `> ` on every selected line |
| **Bulleted list** | ⌘/Ctrl+Shift+8 | `- ` on every selected line |
| **Numbered list** | ⌘/Ctrl+Shift+7 | `1. `, `2. `… on every selected line |
| **Task list** | — | `- [ ] ` on every selected line |

Every tool is a toggle: applied to text that already has it, it takes it off.
With nothing selected, bold, italic, code and link insert a placeholder and
select it, ready to type over. A list tool replaces a list of another kind
rather than stacking on it.

The edits go through the text field's own editing, so **⌘/Ctrl+Z undoes a
tool** exactly like a typed word, and redo brings it back.

The toolbar is one stop for Tab; ← → move between its buttons, and ↓ opens the
heading menu. Inside a comment box ⌘/Ctrl+K makes a link instead of opening the
command palette. On a Mac the shortcuts use ⌘ only, so Ctrl+B, Ctrl+E and
Ctrl+K keep doing what macOS text fields do with them. On a keyboard layout
whose letters are not Latin, the shortcuts follow the physical B, I, E and K keys.

## Lists

**Enter** at the end of a list item starts the next one — the same bullet, the
next number, an empty `- [ ]` for a task — at the same indentation. Enter on an
item with nothing after its marker ends the list and removes the marker.
Shift+Enter is a plain new line.

## Mentions and references

Typing **@** opens a short list of people, narrowed as you type; **#** lists
pull requests and issues by number and title (`#42`, or `#search` for a word
of the title). ↑ ↓ choose, Enter or Tab inserts, Esc closes the list — only
the list, not the box or the dialog around it.

The list is drawn from what the app already holds, without asking the host
again:

| Box | @ offers | # offers |
|---|---|---|
| Pull request | Its author, reviewers, assignees and everyone who commented | The repository's open pull requests and issues, as loaded in the sidebar |
| Issue | Its author, assignees and commenters | The same |
| New pull request | The people its reviewer and assignee pickers read, and the authors of the loaded pull requests | The same |
| New issue | The authors of the loaded pull requests and issues | The same |

An **@** or **#** inside a word (an email address), a heading's `#`, and
anything inside code are left alone.

## Sending

⌘/Ctrl+Enter sends from every box: a pull request or issue comment, a thread
reply, a line comment, and the description of a new issue. It works from the
tabs, the toolbar and the preview too, not only the field. Esc cancels a line
comment, from the same places. A **thread reply** is a one-line field, so a
long conversation does not grow a toolbar under every thread: Enter sends,
Shift+Enter adds a line (the field grows with it, and with a pasted block), and
Esc drops what was typed, asking first. It has no tabs or toolbar, but the
formatting shortcuts and **@** / **#** completion work in it, and a **Reply**
button appears once there is something to send.

## The cheat sheet

The **?** at the end of every box's bar, after the formatting tools (on its own
there while Preview is showing), opens a cheat sheet in place: each format, what
to type for it, and its shortcut. Esc or a click elsewhere closes
it. Nothing you are writing moves.

At its foot, **Open the full guide** opens this page. The handbook is a tab of
its own, so going there leaves the page the box is on, and the text not sent
from it would be lost: when there is any — in this box or in any other on the
pull request page — the app asks first. Inside the new pull request and new
issue dialogs the sheet has no such link, since the handbook would open behind
the dialog.

## Images and files

A screenshot says what a paragraph cannot. On a pull request hosted on
**GitLab**, **Azure DevOps** or **Forgejo**, paste an image into any comment
box, drop files on it, or pick them with the paperclip on the toolbar. Each
file goes to the host at once: an *Uploading…* placeholder holds its place in
the text and becomes its link when the host answers — an image shown inline,
any other file as a link. Sending waits until every upload has finished, so a
comment never goes out with a placeholder in it.

| Host | Where the file lives |
|---|---|
| GitLab | The project's uploads, as on the website |
| Azure DevOps | The pull request's attachments |
| Forgejo / Gitea | The pull request's attachments — so it also shows in the pull request's attachment list |

A file is uploaded when it is pasted or dropped, not when the comment is sent:
deleting its link afterwards leaves the file on the host. The host's own limits
apply — its maximum size and, on Forgejo, the file types its administrator
allowed — and a refusal comes back in its words. The app refuses an empty file
and one over 25 MB before reading it, and asks before uploading one that looks
like it holds credentials (`.env`, a private key, `credentials.json`): a drop is
easy to aim wrong, and on the host the file is readable by everyone who can
read the pull request. You can move to another file, tab or pull request while
a file uploads: the link is in the text when you come back.

## Limits

- **No attachments on GitHub or Bitbucket, and none outside pull requests.**
  GitHub has no public API for comment attachments, and Bitbucket none its
  comments show, so there the paperclip is not offered and a pasted image is
  not uploaded: upload it on the website and paste the link. Issue comments and
  new pull request or issue descriptions do not take files on any host yet.
- **Only who and what is already loaded.** @ does not search the host's users,
  and # does not search all issues — a person who has not taken part in the
  conversation, or a closed issue the sidebar did not read, is not offered. You
  can still type the name or number in full.
- **No suggested changes, saved replies or emoji picker.**
- **Preview is the app's renderer.** It shows Markdown as the app draws it; the
  host's own rendering may differ in details (GitHub-specific extensions,
  mentions turned into links).
- **Preview is the app's drawing, not the host's.** On the pull request and
  issue pages, Preview draws the text as the posted comment will be shown in
  the app ([how comments are shown](pull-requests.md#how-comments-are-shown)):
  the same strict profile, line breaks kept, and an image from another site
  waiting for a click. On GitHub the posted comment is then drawn by GitHub,
  so an extension the app does not know may look different. The new pull
  request and new issue dialogs use the app's ordinary Markdown preview.
- The shortcuts are fixed: they are not in the shortcuts settings, and do not
  follow a rebinding there.
