---
title: Settings
category: Make it yours
order: 99
summary: One page tab, six areas, a search across all of them.
keywords: settings preferences options configuration page tab area subpage search find setting where
---

# Settings

Settings opens as a **page tab**, like a pull request or the Wiki, with
<kbd>⌘,</kbd> / <kbd>Ctrl+,</kbd> or the gear. It stays open beside your
repositories, so you can change an option, look at the result, and come back to
the page you were on. There is one Settings tab: opening it again returns to it.

![Settings: the six areas on the left, the pages of the area as tabs](../screenshots/settings-page.webp)

## How it is organised

The side menu holds six areas, each with a line saying what is in it, and an
area's pages are the tabs on top of it:

| Area | Pages |
|---|---|
| **Profile & accounts** | Profile & identity · Commit signing · Connected accounts ([profiles](profiles.md)) |
| **AI** | Providers · Usage & limits · Model per task · Writing · Review ([AI reviews](ai-reviews.md)) · Repository chat ([AI](ai.md)) |
| **Access & security** | SSH keys · Tokens & Vault · Confirmations · Privacy ([security](security.md)) |
| **Appearance** | Theme · Layout · Code · Graph · Terminal · Fonts & icons, with a [live preview](themes.md#live-preview) |
| **Git & sync** | Sync · Merging · Pull request review · Tools |
| **System** | General · Workspaces · Shortcuts · Environment · Code analyzers · Data & backup · About |

Every change applies as you make it; there is no Save button except where a form
says so, such as an AI account. Most pages are about the whole app and say so.
Profile & identity and Connected accounts edit one profile, named in a bar at the
top. Commit signing edits the repository you last looked at.

A page's name is unique, so the rest of this handbook names it directly:
*Settings → Terminal* is the Terminal tab under Appearance.

Inside a page, each subject is a card with a title and what it is for. An option
is a row of that card: its name and explanation on the left, its control on the
right. What needs more room, such as a list of themes or a text box, goes under
its name. The card with a red border holds what cannot be undone.

## Finding a setting

Settings is spread over many pages, and the option you want is rarely where you would
guess: you know it exists, not which page holds it. The search field on
top of the side menu looks through every page at once.

![Searching Settings for “terminal”](../screenshots/settings-search.webp)

As you type, the right-hand side lists the matching settings grouped by page —
each with its name, its one-line description and the page it lives on. The
side menu dims the areas with no match and shows a count on the ones that have
some.

- It matches a setting's name, its description and the page's name — also the
  page it lived on before the menu was regrouped, so "general fetch" still
  finds auto-fetch on Git & sync, and "integrations" finds Connected accounts.
  Case and accents are ignored, and every word you type has to appear, so "terminal
  font" narrows to the terminal's font settings.
- It searches in the interface language and in English at the same time:
  someone using the app in Portuguese who types "token" or "font" still finds
  the setting.
- Click a result, or press **Enter** for the first one, to open its page,
  scroll to the setting and highlight it for a moment.
- **Esc** clears the search and brings back the page you were on.

It searches names and descriptions, not the values you have set. The per-host
server lists on Connected accounts (GitHub Enterprise Server, self-managed GitLab,
Bitbucket Data Center) open the Connected accounts page; you pick the host's tab
yourself. Individual keyboard shortcuts are not indexed — the search finds the
Shortcuts page, whose editor lists them.

## Limits

- Leaving the tab with a form half filled in does not save it. An AI account
  being edited keeps its draft while the app is open; other fields do not.
- Settings of one repository — remotes, hooks, protected branches — are not
  here but in its own [repository settings](repo-settings.md).
