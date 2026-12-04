---
title: LFS, sparse-checkout & patches
category: Sync & many repos
order: 55
summary: Big files, partial checkouts, and moving changes as files.
keywords: lfs large file storage sparse checkout cone partial clone patch am apply lock locks migrate history pointer download size prune storage
---

# LFS, sparse-checkout & patches

## Git LFS

![The LFS manager: the files as a tree with sizes, one folder ticked](../screenshots/lfs.webp)

A repository of art, video or game assets can hold gigabytes in LFS, and most
people need a fraction of it. The LFS manager (Tools → Files & patches → Git
LFS) shows what the repository keeps there and lets you take only what you work
on. A summary on top says how much is in LFS, how much is here, how much is
still only a pointer, and the locks once you have checked them.

| Tab | What it is for |
|-----|----------------|
| **Files** | The LFS files as a list or a tree, each with its size and whether its content is here or only its pointer. Tick files, or a folder for everything under it, and **Download selected** fetches just those (`git lfs pull --include`). Picking a file shows what tracks it and its lock. |
| **Patterns** | The tracked patterns with how many files and bytes each covers. Below, the big binaries of the branch still outside LFS, one pattern per file type: track them from now on, or also move them out of the branch's history. |
| **Locks** | The locks the server holds — all, yours or other people's. A lock older than two weeks is marked: usually someone forgot it. **Ask to release** copies a message to paste in your team chat; breaking someone else's lock asks first. |
| **Storage** | How much disk the local LFS store takes, what a prune would free (shown before it runs), what the next push still has to upload — with a way to push only those objects — and the download preferences: paths never downloaded, and checkout that leaves pointers. |

### Locked files in the commit composer

When you change an LFS file somebody else has locked, the composer says so: the
commit works, but the push will be refused until the lock goes. **Leave out of
the commit** unstages it. The server is asked when the set of changed LFS files
changes, not on every refresh.

### Moving history into LFS

Tracking a pattern only changes new commits; the old versions stay in every
clone. **Also move them out of history…** runs `git lfs migrate import` on the
current branch after a preview of the bytes and commits it rewrites. Those
commits get new hashes, so a branch already on the remote needs a forced push
and a fresh clone for everyone — the confirm says so. Undo puts the branch back.

Limits:

- **Remote only:** locks live on the server, so they need a server with the LFS
  locking API, and knowing which are yours needs it to answer `--verify`.
- **Big files:** suggestions look at the files of the current commit over
  512 KB; text types (JSON, CSV, SVG…) are never suggested.
- **History:** a migration rewrites the checked-out branch only, and refuses
  uncommitted changes.
- **Downloads:** a path with a comma cannot be downloaded on its own.
- **Old git-lfs:** below 3.3 there are no file sizes.

## Sparse-checkout

![Cone-mode sparse-checkout](../screenshots/sparse-checkout.webp)

Cone mode: tick the top-level folders you actually work in, and the rest leave
your working tree while staying in history. Useful on a monorepo where you only
own two packages.

A **partial clone** (`--filter=blob:none`) is offered when cloning, so you do not
download blobs you will never open.

## Patches

- **Export** a commit (or a multi-selection) as a `.patch`.
- **Apply** one to the working tree (`git apply`) or as a commit (`git am`).

Both from the Tools menu.

**See also:** [Worktrees & submodules](worktrees.md)
