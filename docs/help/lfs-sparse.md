---
title: LFS, sparse-checkout & patches
category: Sync & many repos
order: 55
summary: Big files, partial checkouts, and moving changes as files.
keywords: lfs large file storage sparse checkout cone partial clone patch am apply
---

# LFS, sparse-checkout & patches

## Git LFS

![The LFS manager](../screenshots/lfs.webp)

Detects whether `git-lfs` is installed, whether this repository uses it, and
which patterns are tracked. The file list shows what is **downloaded** versus
what is still a **pointer**, and you can pull or prune from there.

### File locks

Binary files cannot be merged, so teams that share them (art, design files,
game assets) lock a file before editing it. **Check locks** lists the locks the
LFS server holds — yours marked as yours, with who took each one and when.
Right-click an LFS file to **Lock** or **Unlock** it. Breaking someone else's
lock asks first, because work they have not pushed can then be overwritten.

Limits: locks live on the server, so the list is fetched only when you ask and
needs the server to support the LFS locking API; whether a lock is yours is
known only when the server answers `--verify`.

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
