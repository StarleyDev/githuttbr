---
title: Cloning
category: Start here
order: 2
summary: Clone from a URL or straight from your host — and narrow what comes down when the repository is enormous.
keywords: clone background cancel abort multiple several batch many repositories select all shallow depth partial filter blob none single branch submodules recursive ls-remote branch picker unshallow monorepo
---

# Cloning

**New repository → Clone**, or `⌘K` → *Clone*. Paste a URL, or sign in to
GitHub, GitLab, Bitbucket or Azure DevOps and pick from your own repositories —
the token for the chosen [profile](profiles.md) is used for the clone and then
dropped, never written into `.git/config`.

The dialog's **profile picker** decides one account for the whole job: the
host tab lists repositories as that profile, the clone signs in as it, and the
new repository is then bound to it, so later fetches, pull requests and CI run
as the same account. Changing the picker reloads the list.

A dot on a host's tab means the chosen profile has that host set up — a token,
or a link to git's credential helper or the GitHub CLI — as in
**Settings → Connected accounts**. For Azure DevOps, which lists repositories
per organization, the profile's organization is filled in and listed at once;
when the account belongs to several, they come as a list to pick from. Azure
only says which organizations an account belongs to for a token valid across
all of them — one scoped to a single organization gets just the profile's.

A repository already on this machine — one GitHuttBr has opened or found in a
scanned folder — carries an **Already cloned** badge, its path on hover, and
picking it says so above **Clone**. It is a warning, not a refusal: a second
copy is sometimes the point — which is also why **Select all shown** leaves those
unticked; tick one yourself to clone it again. Matching is by the origin's address, whatever its
spelling (https or ssh, any of Azure's three); a clone made outside the app in a
folder it has never seen goes unnoticed.

The clone signs in with that profile's token for the host — for a self-hosted
server, the one it saved for that server — or, with no token, the login it
linked (the GitHub CLI's account, or one git's credential helper holds). A
profile with neither clones anonymously; it never falls back to the active
profile's credential, and git's helper is not left to pick an account: for that
host, the clone and the branch list switch git's credential helpers and askpass
off, so a private repository fails to clone instead of signing in as whichever
account the machine's credential manager holds. Clone → URL has no host tab, so
the provider is read from the address itself: github.com, gitlab.com,
bitbucket.org, Azure DevOps, or an address under a server some profile
configures (a GitHub Enterprise Server, a self-managed GitLab, Forgejo, a
Bitbucket Data Center — matched by its full base, port and path included) is
signed in as the picked profile, or cloned anonymously the same way when it has
nothing for that server. Only an address no profile could serve is cloned as git
itself would, credential helper included. Going anonymous works on any git;
signing in with a token needs git 2.31 or newer. One thing the switch cannot
reach: a `~/.netrc` entry for the host is still read by git's HTTP layer. With a
profile picked, an address whose host git reads as another server than the app
does — an internationalised name, a numeric shorthand such as `127.1`, an
encoded character — is refused with a message; write the host in its usual
form. A path holding `;` (or `%3B`) is placed on no server and gets no token.

The token is offered to its own server only — including to the submodules a
`--recurse-submodules` clone fetches — and to the whole of that server, so a
redirect from `/group/app` to `/group/app.git` keeps it and Git LFS gets it
for the repository's objects. A server is its address up to its base: the
whole host for a server at the root, and everything under the context path for
one such as a Data Center at `https://git.example.com/bitbucket`. A submodule
on another server of the same address is answered the way git would answer it,
not with the clone's token. The one exception is a server nested under another
(a GitLab at `https://git.example.com/` with that Data Center under it): while
the GitLab clone runs, the Data Center's paths are asked as nobody — neither
the GitLab token nor the machine's credential helper answers there, so a
private submodule on it fails to clone rather than going out as the wrong
account. That carve-out is decided on the path git asks about: a redirect the
GitLab itself issues into the Data Center's path is outside what it can see
(see [Security](security.md)).

Choose a parent folder and a name; the line under the fields shows exactly where
the repository will land. A folder that already exists is refused rather than
merged into.

## Several repositories at once

Setting up a new machine, or pulling down every service a team owns, used to
mean opening this dialog once per repository. In a host tab, tick the checkbox
on each repository you want, or **Select all shown** to take everything the
filter matches. Clicking anywhere on a row ticks or unticks that repository
and leaves the others as they are.

When the list holds more than one account or organization — your own
repositories and those of the organizations you belong to — a picker beside
the search narrows it to one of them, and **Select all shown**
then takes only that organization's repositories. On Azure DevOps the same
picker narrows to a project. The list reads up to a thousand repositories.

With more than one ticked, the dialog clones them all into the same parent
folder, each in a folder named after the repository. The paths are listed before
you start. If two have the same name (`org-a/app` and `org-b/app`), both get
the owner in their folder name (`org-a-app`, `org-b-app`) instead of racing for
one folder.

![The GitHub tab of the clone dialog with three repositories ticked, the folders they will land in listed under the parent folder, and a Clone 3 repositories button](../screenshots/clone-multi-select.webp)

The batch goes straight to the corner tray. Three clones run at a time and the
rest wait as *Queued*; each has its own cancel. Each repository opens in a tab
as it finishes.

Limits:
- **Branch to check out** is hidden for a batch: a branch name means nothing
  across different repositories, so each one gets its default branch. The other
  Advanced options (partial, shallow, single branch, submodules) apply to all.
- Multi-select works in the host tabs only. The URL tab takes one URL.
- One failure does not stop the others. A repository whose folder already
  exists fails with its own error and the rest carry on.

## Advanced — narrowing the clone

Everything under **Advanced** is off by default: leave it alone and you get an
ordinary, complete clone. It earns its place on repositories where "complete"
means twenty minutes and several gigabytes.

![The clone dialog with Advanced open: partial, shallow, single-branch, submodules and a branch picker](../screenshots/clone-advanced.webp)

| Option | What git does | What it costs |
|--------|---------------|---------------|
| **Partial clone** | `--filter=blob:none` | Full history, no file contents. Blobs arrive on demand, so opening an old file needs the network. |
| **Shallow clone** | `--depth=N` | Only the newest N commits exist. Blame, log, bisect and range-diff stop at the cut. |
| **Only one branch** | `--single-branch` | The other branches stay on the remote until you fetch them. |
| **Clone submodules** | `--recurse-submodules` | Every submodule is checked out too — more time now, no missing directories later. |
| **Branch to check out** | `--branch <name>` | Starts on that branch instead of the remote's default. |

**Partial before shallow.** A partial clone keeps every commit — history stays
searchable, and only file contents are fetched lazily. A shallow clone actually
discards history: `git log` ends at the cut and blame cannot see past it. If you
are cloning a monorepo to work in, partial is usually the one you want.

Shallow is undoable: `git fetch --unshallow` in the [terminal](terminal.md)
fills the history back in.

### Picking the branch

Type a branch name, or press **List branches** to ask the remote what it has
(`git ls-remote --heads`) and choose from a dropdown. That is one network round
trip, made only when you press the button — nothing is queried while you type.

If the listing fails — a private URL with no token yet, a typo, no network — the
field stays a plain text box and the clone itself reports the real error.

### Two notes on the flags

- **`--depth` implies `--single-branch`.** With a shallow clone, leaving *Only
  one branch* unchecked is what asks for the other branches back
  (`--no-single-branch`), which is why the hint under it changes.
- **Cloning a local folder** normally ignores `--depth` entirely, because git
  hardlinks the object store instead of fetching. GitHuttBr clones through a
  `file://` URL when you ask for a shallow copy of a local repository, so the
  depth you asked for is the depth you get.

## Progress, background and cancelling

The bar reports what git reports: counting, compressing, receiving, resolving,
checking out. A stage that cannot report a total shows an indeterminate bar
rather than a fake percentage.

A big clone takes minutes, and a stray click outside the dialog used to cost
you all of it. Now closing the dialog — **Run in background**, `Esc`, the ✕ or a
click outside — only hides it: the clone keeps going and moves to a small card
in the bottom corner with the same progress bar. You can start another clone
meanwhile; each gets its own card.

![The clone tray in the bottom corner: three clones receiving, resolving and counting, a fourth queued, each with its own cancel button](../screenshots/clone-tray.webp)

Picked the wrong repository? **Cancel clone** in the dialog, or the ✕ on its
card, stops git and deletes the half-written folder. Nothing else is touched —
the folder did not exist before the clone started, which is checked up front.
A cancelled clone cannot be resumed; starting it again starts from zero.

When it finishes, the new repository opens in a tab, pinned to the profile you
cloned with, whether or not the dialog is still open.

Clones run inside the app, so quitting GitHuttBr stops them. The quit does not
wait for the cleanup, so the half-written folder can be left behind — delete it
before cloning there again, since the dialog refuses a folder that exists.
