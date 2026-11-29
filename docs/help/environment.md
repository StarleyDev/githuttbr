---
title: Environment check
category: Start here
order: 6
summary: What GitHuttBr relies on outside its own install — git, LFS, the native terminal, git's credential helper, the GitHub CLI and file watches — checked in one place.
keywords: git not found spawn git ENOENT install git windows winget environment doctor diagnostics health check git version lfs node-pty terminal basic shell credential helper store gh github cli scopes workflow inotify max_user_watches
---

# Environment check

Some failures are not about the repository at all. They come from the machine:
a git too old for profile sign-in, a terminal that silently fell back to basic
mode, a GitHub CLI login that cannot push workflow files. Each one shows up
later as a vague error, in the middle of something else. **Settings →
Environment** (also *Settings: Environment* in the command palette) checks them
up front.

The [repository doctor](repo-settings.md) answers a different question: whether
*this repository* can build here, from what its `.githuttbr.json` asks for. The
environment check covers the app itself and is the same for every repository.

![Environment checks in Settings](../screenshots/settings-environment.webp)

## When git is missing

GitHuttBr runs the git installed on your computer and does not bring its own.
Without one on `PATH`, every action fails, and the raw error, `spawn git ENOENT`,
does not say why. So the app checks for git every time it starts. When none is
found, a red band across the top of the window says so. It offers the install
command where the platform has an obvious one (`winget install --id Git.Git -e`
on Windows, `xcode-select --install` on macOS), a link to the git download page,
and this page. An error that still reaches a toast is explained the same way.

![The band across the top when git is not found, on Windows](../screenshots/git-missing.webp)

A repository whose folder is gone — moved, renamed, deleted, or on a drive that is
not connected — fails with the same raw error. GitHuttBr checks the folder first
and says that instead, so nobody reinstalls git for a missing folder.

On Windows, the most common causes are:

- Git for Windows was never installed. GitHub Desktop, for example, uses a
  private copy of git that other programs cannot see.
- The installer was told to use git *from Git Bash only*. GitHuttBr still finds
  it in its install folder (below), but other programs will not. To fix that,
  run the installer again and pick the option that puts git on the command line
  for third-party software.
- Git was installed while GitHuttBr was already open.

A Windows program keeps the `PATH` it started with. So after installing git,
press **Check again** on the band — no restart needed. GitHuttBr reads the current `PATH` back from
the registry and also looks in the folders the Git installers use
(`Program Files\Git\cmd`, `AppData\Local\Programs\Git\cmd`, Scoop's
`shims`), which also covers the *Git Bash only* install. When git turns up, the
open repositories load again. If an action fails with git missing in the
meantime, the app does the same lookup by itself: it repeats a read once, and
leaves a write for you to run again.

On macOS and Linux, **Check again** only finds a git in a folder that was
already on `PATH` at launch, which is where Homebrew and the system package
manager put it. Anywhere else, restart the app. Run `where git` (Windows) or
`command -v git` (macOS, Linux) in a new terminal to see what git the system
finds.

## What it checks

| Row | Green means | Yellow or red means |
|-----|-------------|---------------------|
| **Git** | git 2.31 or newer is on `PATH` | Older than 2.31: a [profile](profiles.md)'s account cannot sign in for fetch and push. Missing: nothing works until git is installed |
| **Git LFS** | `git lfs` is installed | Not installed. Only repositories that keep files in LFS need it |
| **Terminal** | The native terminal loaded | The [terminal](terminal.md) runs in basic mode: no colors, no resizing, no full-screen programs |
| **Credential helper** | git has a helper for HTTPS passwords — globally, or for specific hosts (what `gh auth setup-git` sets up) | No helper, so git outside GitHuttBr asks every time. Or `store`, which keeps them in plain text. See [Credential helper](credentials.md) |
| **GitHub CLI** | `gh` is signed in with the `workflow` scope | Signed in without it: GitHub refuses any push that changes `.github/workflows` |
| **File watches** (Linux) | The inotify limit is at least 65,536 | A lower limit runs out with a few large repositories open, and new folders stop refreshing the status |

A row that does not apply is left out: the GitHub CLI when it is not installed
or not signed in, file watches on macOS and Windows.

## Fixing what it finds

Where there is a fix, the row shows it as a command with a copy button. For
example, `gh auth refresh -h github.com -s workflow` adds the missing scope, and
a `sysctl` line raises the inotify limit. **The page never runs anything
itself.** Some fixes need `sudo` or change global configuration, and those are
yours to read before you run them. After running one, press **Check again**.

## Limits

- It checks what the app can see from its own process. A shell profile that
  changes `PATH` only inside your terminal can make the two disagree.
- The GitHub CLI row reflects `gh`'s own login, not the accounts connected in
  **Settings → Connected accounts**. Those are separate credentials. A missing
  `workflow` scope there shows up as a refused push instead.
- It reports what is installed. It does not install or upgrade anything.
- Beyond `PATH`, it looks for git only in the standard install folders. GitHub
  Desktop's private copy and portable installs are not found until their folder
  is on `PATH`.
