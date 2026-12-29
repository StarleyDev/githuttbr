<div align="center">

<img src="docs/githuttbr-mark.png" alt="GitHuttBr" width="112" />

# GitHuttBr

### The whole of git, in plain sight.

A free desktop Git client for macOS, Windows and Linux<br />
that shows you what git is about to do — and lets you take it back.

[![Release](https://img.shields.io/github/v/release/StarleyDev/githuttbr?style=flat-square&color=6366f1)](https://github.com/StarleyDev/githuttbr/releases)
[![License](https://img.shields.io/badge/license-Apache%202.0-6366f1?style=flat-square)](LICENSE)
![Platforms](https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux-6366f1?style=flat-square)

**[Download](https://github.com/StarleyDev/githuttbr/releases)** ·
**[Website](https://git.huttbr.com)** ·
**[Handbook](docs/help/getting-started.md)** ·
**[Changelog](CHANGELOG.md)** ·
**[Roadmap](ROADMAP.md)**

<br />

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/graph-light.webp" />
  <img src="docs/screenshots/graph-dark.webp" alt="GitHuttBr's commit graph: branches in coloured lanes, with the sidebar, the refs and each commit's author" width="900" />
</picture>

</div>

## Why it exists

Git already knows which branches will conflict, which commit introduced a line,
and where the work you lost an hour ago still lives. It just waits for you to ask
with the right flags, usually at the worst possible moment.

GitHuttBr asks for you, and draws the answer. Three ideas run through all of it:

- **Look before you leap.** Merges, rebases and history edits are previewed
  before a branch moves.
- **There is a way back.** Reversible actions get an undo. Destructive ones say what
  will be lost before they run, and by default uncommitted work is snapshotted first.
- **Nothing in between.** No account, no backend, no telemetry. The app talks to
  your Git host, to GitHub for its own updates, to Gravatar for
  [author pictures](docs/help/avatars.md) (which you can turn off) and, only if you
  set it up, to your AI provider.

## See it work

### Commit exactly what you mean

A debug line you still need, in a file you have to ship. Pick the lines, stage
them, commit. The debug line stays behind, uncommitted.

<div align="center">
<img src="docs/screenshots/clip-line-staging.webp" alt="Three changed lines are selected in a diff, staged and committed, while the debug line stays unstaged" width="900" />
</div>

[Staging by line](docs/help/staging.md) ·
[Absorb](docs/help/absorb.md) sends each review fix to the commit that introduced the line ·
[Edit any commit](docs/help/commit-edit.md), even one three weeks deep, with the cascade previewed

### Know about the conflict before the merge does

[Conflict radar](docs/help/conflict-radar.md) merges your branches in memory and
tells you which will clash, file by file. Nothing is checked out and nothing needs
cleaning up. When you do merge, the [resolver](docs/help/conflicts.md) names both
sides and settles one conflict at a time.

<div align="center">
<img src="docs/screenshots/clip-conflict-resolve.webp" alt="A conflict settled with one click on Use theirs, the file marked as resolved, and the next file opened" width="900" />
</div>

[Teammate radar](docs/help/teammate-radar.md) shows who is editing the same lines ·
[Lockfiles and Xcode projects](docs/help/conflicts.md) get their own strategy ·
[Drag a branch onto another](docs/help/merging.md#drag-one-ref-onto-another) to merge, rebase or open a pull request

### Get it back

Discarded the wrong file? Reset the wrong branch? [WIP snapshots](docs/help/recovery.md)
cover the whole working tree, untracked files included, and unless you turn it off
one is taken right before a discard, a clean or a hard reset. The [time machine](docs/help/time-machine.md) puts commits,
resets, amends and stashes on one track you can scrub through and restore from.

<div align="center">
<img src="docs/screenshots/clip-time-machine.webp" alt="The time machine playing through a repository's history, event by event" width="820" />
</div>

[Reflog, guided bisect and lock repair](docs/help/recovery.md) ·
[Remove a leaked file from every commit](docs/help/history-purge.md), backed up and undoable

### Review without opening a browser

The conversation, the diff, the checks and the merge button on one page. Hold your
line comments and send them with your verdict. See only what was pushed since your
last visit, and read the failed test straight from the CI log. Close several stale
pull requests, or move them to draft, [in one go](docs/help/pull-requests.md).

<div align="center">
<img src="docs/screenshots/pull-request-page.webp" alt="A pull request page: a line comment in its place in the diff, the reviewers' verdicts, and the merge controls" width="900" />
</div>

[Pull requests](docs/help/pull-requests.md) ·
[CI runs](docs/help/ci-runs.md) ·
[Run someone else's PR locally](docs/help/pr-preview.md) ·
[Stacked branches](docs/help/stacks.md) ·
[What a force push really changed](docs/help/range-diff.md)

### Keep twenty repositories in your head

[Mission control](docs/help/mission-control.md) puts the whole workspace on one screen
and sorts it by what needs you: blocked first, then to sync, then dirty, then quiet.

<div align="center">
<img src="docs/screenshots/mission-control.webp" alt="Mission control: nine repositories, the one in the middle of a merge at the top" width="900" />
</div>

[Workspaces and groups](docs/help/workspaces.md) ·
[A profile per repository](docs/help/profiles.md#per-repository-binding), so work and personal accounts never mix ·
[Clone many at once](docs/help/cloning.md#several-repositories-at-once)

### AI that shows its sources, or no AI at all

It is off until you set it up. Then it drafts commits and pull requests from the
actual diff, [reviews in the background](docs/help/ai-reviews.md) with findings tied to a real `path:line`, and answers questions
about the repository with links to the lines it read. Actions it proposes wait for
your approval by default.

Use an API key, a local model, or the Claude or ChatGPT subscription you already
pay for. [Usage by account and by task](docs/help/ai.md#usage-and-limits), a monthly
limit that can pause paid calls, and what is left of your plan are all in sight.

[AI features](docs/help/ai.md) ·
[AI reviews](docs/help/ai-reviews.md) ·
[Repository chat](docs/help/repo-chat.md) ·
[Repo wiki](docs/help/repo-wiki.md)

## Install

Get the latest build from **[Releases](https://github.com/StarleyDev/githuttbr/releases)**.
The app updates itself from there.

| | |
|---|---|
| **macOS** | 13 Ventura or later, Apple silicon and Intel. Signed and notarized by Apple |
| **Windows** | Installer, x64 |
| **Linux** | AppImage or deb |

On macOS and with the Linux deb, you can start from a terminal too. Press `⌘K` / `Ctrl+K`, run **Install 'githuttbr'
command in PATH**, and:

```sh
githuttbr .                       # open this repository
githuttbr blame src/api.ts -l 84  # open that file at that line
githuttbr doctor                  # check the repository, with an exit code for CI
```

More in [the command line](docs/help/cli.md). Coming from a version before 4.59? Read
[Upgrading](docs/help/upgrading.md) first.

## Works with your host

| | Create PRs | Review, approve, merge | Issues and releases | Status |
|---|:---:|:---:|:---:|---|
| **GitHub** | ✓ | ✓ | ✓ | The most used path |
| **GitLab** | ✓ | ✓ | — | [Self-managed](docs/help/hosting.md#self-managed-gitlab) servers are beta |
| **Azure DevOps** | ✓ | ✓ | — | [Work items](docs/help/hosting.md#work-items--azure-devops) can be linked, and [commented on](docs/help/hosting.md#comment-on-the-linked-item) |
| **Forgejo**, Gitea, Codeberg | ✓ | ✓ | ✓ | [Your own server](docs/help/hosting.md#forgejo) |
| **bitbucket.org** | ✓ | ✓ | — | [What its API leaves out](docs/help/pull-requests.md#on-bitbucketorg) |
| **Bitbucket Data Center** | ✓ | ✓ | — | [Beta](docs/help/hosting.md#bitbucket-data-center) |
| **GitHub Enterprise Server** | ✓ | ✓ | ✓ | [Beta](docs/help/hosting.md#github-enterprise-server) |

> [!NOTE]
> **An honest disclaimer.** GitHuttBr is young. Beta here means tested against
> simulated servers, not yet against real ones. Among the AI providers, OpenAI and
> Anthropic speak their own APIs; the others share an OpenAI-compatible call shape
> and are less proven. If something breaks,
> [open an issue](https://github.com/StarleyDev/githuttbr/issues): well, *it works on
> my machine*. 💜

## Everything else

The ordinary things, done properly, are most of what using git actually is. Open a
group to see them; each links to its page in the handbook.

<details>
<summary><b>Read history</b> — graph, blame, search, semantic diff</summary>
<br />

| | |
|---|---|
| [Commit graph](docs/help/graph.md) | Real lanes, octopus merges, focus modes, windowed for huge histories |
| [Semantic diff](docs/help/semantic-diff.md) | `startServer` → `bootServer`, instead of a red and green wall |
| [Diffs and previews](docs/help/diffs.md) | Split or unified, word level, moved code, images, Word, Excel and PDF |
| [Blame and history](docs/help/blame.md) | Follow a line, or blame again before a commit |
| [Search](docs/help/search.md) | Command palette, code search and a history pickaxe |
| [Compare any two refs](docs/help/merging.md#compare-any-two-refs) | Everything at once, or one commit at a time |
| [Commit notes](docs/help/notes.md) | Annotate a pushed commit without rewriting it |
| [Signed commits](docs/help/signing.md) | GPG, SSH or X.509, with a badge on every commit |
| [Insights](docs/help/insights.md) and [timelapse](docs/help/timelapse.md) | Churn and hotspots, or the repository's whole life as a video |
| [Object explorer](docs/help/objects.md) | Walk blobs, trees and refs, the layer under the graph |

</details>

<details>
<summary><b>Change code and history</b> — commits, rebase, stashes, branches</summary>
<br />

| | |
|---|---|
| [Commit composer](docs/help/committing.md) | Conventional, Gitmoji or plain, with co-authors and a live linter |
| [Branches](docs/help/branching.md) | Grouped, filtered and pinned, or started from an Azure Boards work item |
| [Interactive rebase](docs/help/rebase.md) | Drag to reorder, squash, fixup, reword or drop |
| [Stashes](docs/help/stashes.md) | Stash some files, apply one hunk, or turn a stash into a branch |
| [Cherry-pick by dragging](docs/help/merging.md#drag-a-commit-onto-a-branch) | Drop a commit on a branch |
| [Merge options](docs/help/merge-options.md) | `-X ours`, whitespace-blind, squash and subtree |
| [Git flow](docs/help/gitflow.md) | Features, releases and hotfixes in one undoable step |
| [Branch cleanup](docs/help/branch-cleanup.md) | Finds what merged pull requests left behind, and what deleting it would cost |
| [Tags](docs/help/tags.md) and [changelog](docs/help/changelog.md) | Annotated or signed tags, and release notes from your commits |
| [External tools](docs/help/diff-tools.md) | Kaleidoscope, Beyond Compare, Meld and the rest of git's list |

</details>

<details>
<summary><b>Sync and collaborate</b> — push, issues, notifications, credentials</summary>
<br />

| | |
|---|---|
| [Sync any branch](docs/help/syncing.md) | Pull or push without checking it out, or several branches at once |
| [Errors that explain themselves](docs/help/syncing.md#when-the-host-refuses) | Why the push was refused and what to do, with git's own text one click away |
| [Comments](docs/help/writing-comments.md) | One Markdown editor everywhere, with mentions and references |
| [Create a pull request](docs/help/hosting.md#creating) | Commits, files and conflicts shown before you press Create |
| [Notifications](docs/help/hosting.md#notifications--every-integration) | Every host in one list, and which one could not be read |
| [Issues, milestones and releases](docs/help/hosting.md#issues-milestones-releases--github-and-forgejo) | On GitHub and Forgejo, with a branch started from an issue |
| [Local CI](docs/help/local-ci.md) | Run your GitHub Actions with [act](https://nektosact.com) before pushing |
| [SSH keys](docs/help/ssh-keys.md) and [credentials](docs/help/credentials.md) | Which key or account a push will use, and why it asks again |
| [Secure share](docs/help/secure-share.md) | Secrets and workspace layouts for a teammate, in one encrypted file |

</details>

<details>
<summary><b>Git's less visited rooms</b> — worktrees, submodules, LFS, attributes</summary>
<br />

| | |
|---|---|
| [Worktrees and submodules](docs/help/worktrees.md) | What each one holds, with lock, move and repair |
| [LFS and sparse checkout](docs/help/lfs-sparse.md) | Download only what you pick, or move history into LFS |
| [File attributes](docs/help/attributes.md) | `.gitattributes` with a UI: line endings, `merge=union`, readable diffs |
| [Hooks and `.gitignore`](docs/help/hooks.md) | Edited in the app |
| [Subtrees](docs/help/subtree.md) | Vendored code that remembers where it came from |
| [Replace and graft](docs/help/replace.md) | Shorten a clone's history without rewriting a byte |
| [Bundles and archives](docs/help/export.md) | The repository as one file git can clone from |
| [Maintenance](docs/help/maintenance.md) and [clean](docs/help/clean.md) | Where the disk went, and a dry run before anything is removed |

</details>

<details>
<summary><b>Stay in the flow</b> — terminal, debugging, themes, settings</summary>
<br />

| | |
|---|---|
| [Terminal](docs/help/terminal.md) | Your shell, with splits and suggestions for scripts and branches |
| [Run and debug](docs/help/launch.md) and [dev tools](docs/help/devtools.md) | Straight from `.vscode/launch.json`, with hot reload |
| [Problems and tests](docs/help/problems.md) | What `tsc`, ESLint, Clippy and friends say, for the files you changed |
| [Code TODOs](docs/help/code-todos.md), [todos](docs/help/todos.md), [bookmarks](docs/help/bookmarks.md) | What the source left for later, and what you did |
| [Open in your editor](docs/help/editor.md) | The repository, the file or the exact line |
| [Repository rules](docs/help/repo-config.md) | Protected branches, scopes and a doctor, travelling with the clone |
| [Repositories](docs/help/repositories.md) and [their settings](docs/help/repo-settings.md) | Everything you have opened or scanned, searchable |
| [Settings](docs/help/settings.md) | A page with search and a live preview, after a [first run](docs/help/first-run.md) that finds the AI you already have |
| [Spacing](docs/help/themes.md#layout) | Compact, or roomier with every sidebar section explained |
| [Themes](docs/help/themes.md) and [avatars](docs/help/avatars.md) | Light, dark or AI-generated, with a capybara that reacts to conflicts |
| [Languages](docs/help/languages.md), [accessibility](docs/help/accessibility.md), [shortcuts](docs/help/keyboard.md) | English and Brazilian Portuguese, screen readers, keys you can rebind |

</details>

## Your secrets stay yours

- **Asked first.** Tokens and [vault](docs/help/vault.md) entries are encrypted with
  your OS keychain, and the app asks before touching it. Say no and it keeps working.
- **One token, one server.** A token is only ever sent to the server it was saved for.
- **Out of plain sight.** Git receives it through a private, per-operation endpoint:
  not `.git/config`, not the command line, not the environment your hooks inherit.
- **Checked on the way out.** Files that look like secrets are masked in previews and
  flagged before a commit or a push.
- **A bad update is not the end.** You can [go back](docs/help/rollback.md) to one of
  the three previous versions *(beta)*.

The reasoning, and the limits, are in [Security & secrets](docs/help/security.md).

## Under the hood

Electron, React and TypeScript, driving the `git` you already have installed. There
is no reimplementation of git inside: what you see is what the command line would say.

- **Git runs in the main process only.** The interface never spawns a process or
  touches the disk; it goes through one typed bridge, locked per repository.
- **Tested against real git.** More than 5,000 tests, and the ones about git run on
  generated repositories with real conflicts, submodules, LFS and signed commits.
- **Docs that cannot fall behind quietly.** A new dialog, page or command with no
  handbook page fails the build. The images above come from the built app, driven by
  a script.

```sh
git clone https://github.com/StarleyDev/githuttbr.git
cd githuttbr
npm install
npm run dev
```

Needs Node 22.22.2 or later. **[CONTRIBUTING.md](CONTRIBUTING.md)** has the working
agreement, and **[ROADMAP.md](ROADMAP.md)** what might come next and what is out of
scope on purpose. A good bug report is worth as much as a pull request.

## Support the project

GitHuttBr is free, with nothing to upsell. If it saves you an afternoon of
`git reflog`, consider [sponsoring it](https://github.com/sponsors/StarleyDev). 💜

## License and origin

[Apache 2.0](LICENSE). GitHuttBr began as a fork of an open-source MIT project and still
contains code from it; [NOTICE](NOTICE) names it and keeps its terms.

<div align="center">
<br />

Made by **[Starley - Mestre Jedi](https://github.com/StarleyDev)** 💜

</div>
