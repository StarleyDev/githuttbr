---
title: Themes & appearance
category: Make it yours
order: 100
summary: Built-in themes, light and dark, plus custom and AI-generated ones, and colored icons.
keywords: create pull request window two columns compact system font installed fonts theme themes dark light appearance colors colours font size graph palette search settings find preference filter icon icons icon colors capivara capybara tint monochrome menu groups moved general where fonts font family typeface jetbrains mono fira code cascadia inter roboto geist saira anaheim kode mono ligatures
---

# Themes & appearance

Built-in themes — GitHuttBr, Capivara, Nord, Dracula, Solarized, GitHub, Monokai,
Midnight, Contrast, Daltonic, Tokyo Night (Night / Day), Catppuccin
(Mocha / Latte), Gruvbox and Atom One (One Dark / One Light) — each with a
light and a dark variant. The grid shows your own themes first,
then the first six built-ins, and **Show more** the rest; the theme in use
always shows.

A fresh install starts on **Capivara** — app, code and terminal alike —
the stone and orange that WebHuttBr wears too. An install you already had keeps
the theme it was on.

![Switching from light to dark](../screenshots/clip-themes.webp)

- **Light, dark, or follow the OS**, switched live.
- **Custom themes**, and **AI-generated** ones from a prompt.
- Adjustable **code font size**, and a choice of **fonts** for the interface and for code — see below.
- **Icon colors** for the toolbar and the sidebar sections — see below.
- The **graph's look** — lane palette, corner style, row density and line
  thickness, with a live mini-graph preview — has a page of its own,
  **Settings → Graph**: see [the commit graph](graph.md).

![Theme settings](../screenshots/settings-themes.webp)

## Icon colors

A row of grey icons makes Fetch, Push and Stash look alike until you read their
labels. **Icon colors**, under Appearance on the Themes page, colors each icon by
what it does, so the eye finds the action before the word:

| Role | Icons | Theme color it takes |
|---|---|---|
| Receiving | Fetch, Pull, Remotes, Worktrees | the theme's cyan slot |
| Sending, finishing | Push, Todos, Issues, Releases | green |
| Refs | Branch, Local, Tags, Pull requests, Milestones, Submodules | the accent |
| Set aside | Stash, Pop, Stashes, Bookmarks, Pinned | the theme's orange slot |

Undo, Redo, Tools and Settings stay grey: they are utilities, and leaving them
plain is what lets the colored ones stand out.

Lists that group many entries color a whole group at once, so a group reads as
one family:

- **Tools menu** — time travel (Reflog, Snapshots, Time machine, Bisect) in
  orange; the branch tools (Absorb, the radars, Local CI, comparisons) in the
  accent; and one color per group: Inspect cyan, Branches & history the accent,
  Files & patches green, Repository orange, Secrets & sharing red.
- **Settings areas** — AI in the accent; Profile & accounts green; Git & sync
  cyan; Appearance orange; Access & security red. System stays grey.

A row of icon buttons with no labels does the opposite — each button gets its
own color, so they can be told apart. On the [pull request page](pull-requests.md)
the header's buttons read refresh blue, preview locally
teal, go to source branch green and go to target branch orange (open in browser
stays grey), and your own comments' **Edit** takes the accent and **Delete**
red — there and on the issue page. Blue and teal are mixes of the theme's colors, so they follow it too.

The right-click menus of commits, branches and repositories — the graph's
commits, stashes and branch or tag badges, the sidebar's branches, tags and
stashes, the branch picker, the menu a drag-and-drop opens, and a repository's
menu on its tab, its group chip, the Repositories page and the launcher — give
every row an icon colored by what its action does, the same way in each of them:

| Color | Actions |
|---|---|
| Refs (the accent) | check out, create a branch or tag, merge, rebase, cherry-pick, revert, compare, rename, worktree, squash, fixup; a repository's alias, and moving it into a group, folder or workspace |
| Sending (green) | push, create a pull request, open on the host, go to the release, export a patch |
| Receiving (cyan) | pull, fast-forward |
| Set aside (orange) | apply or pop a stash, pin, star, copy, amend, edit the message |
| Security (red) | reset, delete, drop, undo the commit, move a branch, remove from the list, close |
| Preview (teal) | range-diff, conflict radar, local CI, show worktrees, open in the terminal, file manager or editor |

A destructive row is red throughout, icon included, as it always was.

| Option | What you see |
|---|---|
| **Monochrome** | Every icon grey, as before this option existed |
| **Soft tint** (default) | The color mixed into the grey; the whole color on hover |
| **Full color** | The color itself, on a small chip of the same hue |

The colors come from the theme — a theme that repaints its green or its accent
repaints the icons with it, custom and AI-generated themes included.

**Palette** picks which color each role takes. Each swatch shows its five colors
(receiving, sending, refs, set aside, security):

| Palette | Receiving · Sending · Refs · Set aside · Security |
|---|---|
| **From the theme** (default) | cyan slot · green · accent · orange slot · red — the table above |
| **Cool** | accent · teal · purple · lavender · wine |
| **Warm** | orange · yellow · magenta · olive · red |
| **Nature** | teal · green · lime · yellow · red |
| **Sunset** | purple · orange · magenta · yellow · red |
| **Ocean** | accent · teal · indigo · sea green · red |
| **Berry** | purple · plum · violet · coral · red |
| **Autumn** | amber · olive · brick · mauve · red |
| **Custom** | your own five colors |

Every palette but **Custom** is made of the theme's own colors and mixes of
them, so it changes with the theme and keeps its contrast in light and dark.

**Custom** shows a color picker per role, a **Default** button, and a field to
describe the colors you want ("ocean blues", "the company's brand") with
**Generate with AI**, which fills the five pickers — adjust any of them after.
Its colors are fixed: they stay the same in light and dark themes, so pick
tones that read on both. The AI call uses the account set for themes. The pull request page's
row of buttons follows the palette too, each button taking the role nearest to
it. Security stays red in most palettes because it is a warning; with
**Monochrome** the palette has nothing to color.

Limits: only the toolbar's main buttons, the sidebar section headers, the Tools
menu, the right-click menus of commits, branches and repositories, the Settings and repository settings pages, the buttons of the pull request and issue pages and the status bar's icons (the folder, Help, Report issue) are colored — the version number stays grey; other menus, the rows inside a section
and the commit graph are not. A hovered menu row keeps its usual look, icon
included. Color
is never the only clue — every icon keeps its label.

## Fonts

A font that only exists on one operating system makes the app look different on
every machine, and a code font is personal: some people want `=>` drawn as one
arrow, others want every character exactly as typed. **Settings → Fonts &
icons** sets both, live.

![Settings → Fonts & icons: the interface and code fonts, each drawn in itself](../screenshots/settings-fonts.webp)

| Setting | Options |
|---------|---------|
| **Interface** | Default (Nunito), System, Inter, Roboto, Lato, Noto Sans, Manrope, Figtree, Saira, Anaheim, JetBrains Mono, Kode Mono, SF Mono (macOS), or any installed font |
| **Code** — diffs, file views, the editors, the conflict resolver | Default (SF Mono or JetBrains Mono if you have them), System, JetBrains Mono, JetBrains Mono NL, Fira Code, Cascadia Code, Source Code Pro, Roboto Mono, Fira Mono, Victor Mono, Commit Mono, Kode Mono, SF Mono (macOS), or any installed font |

Each button is drawn in its own font, and the code sample `=> !=` shows at a
glance whether the font joins them into ligatures. **JetBrains Mono NL** is the
no-ligatures cut: every character stays as typed, which is what a diff wants.

**System** is the font your computer uses for its own windows, or its fixed-width
one for code. For anything else, **Or a font installed on this computer** lists
every family found here, one list for the interface and one for code. The list
never leaves the computer. A font installed while GitHuttBr is running shows up
after you restart it.

These two depend on the computer. If your settings travel to one without the
font, a similar one is drawn and the page says which font is missing. For code,
the page also warns when the font does not give every character the same width,
because columns would stop lining up. Installed fonts have no **Light** switch.

Every named font ships with the app, so it looks the same on Linux, macOS and
Windows, with no download — except **SF Mono**: Apple's licence allows using
it, not redistributing it, so it is offered only on macOS, which already has it. They are all free to bundle — SIL Open Font License
1.1 — and their licence texts are on the [open-source licenses](licenses.md) page.

Limits: only Latin, Cyrillic, Greek and Vietnamese are covered by the bundled
files; other scripts fall back to the system's fonts. The **terminal** keeps its
own font field, on the **Terminal** page — type any of these names there to
use it in the terminal as well.

## Release note colors

[Mission control](mission-control.md) says how many commits each repository has
made since its latest tag. **Release note colors** decides how that count looks,
so a release that is overdue stands out and a recent one stays quiet.

There are four ranges. The first three end at a number of commits you choose;
the last takes everything past them. Each range takes one of the theme's colors,
or a **custom color** from the swatch at the end of its row.

| Range | Out of the box |
|---|---|
| Up to 5 commits | Grey, as the rest of the row |
| Then up to 20 | Yellow |
| Then up to 50 | Red |
| More than that | Red |

A theme color follows the theme, in light and dark. A custom color stays exactly
as picked in every theme, so pick one that reads on both backgrounds.

![Settings → Theme: the four release note ranges, each with its colors and a custom swatch](../screenshots/settings-release-colors.webp)

## The Create pull request window

Writing the description and [the comment for the linked item](hosting.md#comment-on-the-linked-item)
in one window takes room. **Create pull request window**, on the Theme page, says
how it is spent:

| Layout | How it behaves |
|---|---|
| **Compact** (the default) | One column, always the same width. The description starts at a few lines and grows with the text, up to a point; past it, drag its bottom edge |
| **Two columns** | The window widens when you tick the comment, which goes beside the description. Without a comment it looks like Compact |

A long description can still make Compact scroll; the buttons stay in place. Two
columns needs a window at least 900 pixels wide, and is one column under that.

![Settings → Theme: the live preview showing the Create pull request window in two columns](../screenshots/settings-create-pr-layout.webp)

## Live preview

Beside every Appearance page sits a sample workspace in miniature. It follows
every choice on these pages that changes how the app looks:

| Page | What the sample shows |
|---|---|
| **Theme** | The theme, the release note colors in a small Mission control, and [the Create pull request window](#the-create-pull-request-window) in each layout |
| **Layout** | The tabs, with a group and a worktree in it, the sidebar's sections, folded branches, to-dos and the panels' places |
| **Code** | An open file, with its change marks, minimap and font size |
| **Graph** | The graph and its palette, dates and author pictures |
| **Terminal** | The terminal's theme, font and place; on Windows, the prompt theme too |
| **Fonts & icons** | An open file, for the fonts, and the icon colors with their palette |

**Rest the pointer on any choice**, or reach it with the keyboard, and the preview
shows it before you pick it; move away and it goes back. A switch shows its other
state. Nothing is saved until you click. Lists that open, sliders and number fields
show in the preview as you change them. A few options only matter in some situation, so resting on
them sets it up: many tabs for **Tab sizing**, a commit being split for the option
that hides the side panel.

![Settings → Theme with the live preview beside the theme cards](../screenshots/settings-preview.webp)

It is a sample, not your repository, and its author pictures are drawings. It
needs room: when the Settings pane is narrow the preview steps aside for the
options themselves. The interface size applies to the whole app, so the app is its
preview. Options with nothing to see, such as how many commits to load or
which shell to open, leave it as it is.

How Settings itself is laid out, and how to search it: [Settings](settings.md).

## Layout

**Spacing** decides how much room the toolbar, the sidebar, the notifications and a
pull request take. *Compact*, the default, has dense rows, to show more at once.
*Comfortable* has larger text, taller rows and one line saying what each sidebar
section is for. Change it in **Settings → Layout**: the live preview beside it shows
the difference.

In *Comfortable* the toolbar leads with what you do every day, and **Push** says
what is waiting, as of the last fetch — *Push 2 commits*, *Publish branch*, *All
pushed*. Redo, Pop and the repository's settings are under **More**.

**The limit:** the graph and the other screens keep their own sizes. The graph's row
density is in **Settings → Graph**, and the zoom in the status bar scales everything.

Sidebar on the left or the right, resizable panels everywhere — the side
column of every page (the runs on CI runs, the pairs on What changed since, the
branches on Branch cleanup, a pull request's files and details…) starts narrow
and drags wider, remembers its width, and goes back to its default on a
double-click on the bar — a collapsible
sidebar for when the graph deserves the whole window, where the
[terminal](terminal.md) docks (under the graph by default) and whether it opens
with each repository, and the global **Sidebar sections** checklist — the default set of
panes every repository sidebar starts with (a repository can override it from
its own sections menu). The same page, **Settings → Layout**, also
holds the title bar and sidebar extras — **Animate the profile avatar**, **Hide
completed todos**, **Group refs by prefix**. The file viewer's change gutter and
minimap are on **Settings → Code**.

**See also:** [The commit graph](graph.md) · [Profiles](profiles.md)
