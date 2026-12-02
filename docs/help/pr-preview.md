---
title: Preview a pull request
category: Sync & many repos
order: 57
summary: Run someone else's pull request on your machine without committing anything — on any host, including PRs from forks.
keywords: preview pull request merge request PR MR fork check out locally test try refs/pull refs/merge-requests pull-requests remote branch
---

# Preview a pull request

Reviewing a diff in a browser tells you whether the code reads well. It does
not tell you whether the app still starts. To find that out you have to run the
branch — and that is where people get stuck, because a pull request from a fork
lives in a repository you have never cloned, often one you cannot push to.

Preview locally solves that with a fact most people never need to learn: forges
publish the head of every pull request as an ordinary git ref **on the target
repository**. The fork does not have to be reachable, you do not need an API
token, and no second remote is added. One fetch, and the code is on your disk.

![Preview locally: the open pull requests on the left, the chosen one and how to apply it on the right](../screenshots/pr-preview.webp)

| Host | Where the PR head lives |
|------|-------------------------|
| GitHub, GitHub Enterprise, Gitea, Forgejo, Gogs | `refs/pull/<n>/head` |
| GitLab (cloud and self-hosted) | `refs/merge-requests/<n>/head` |
| Bitbucket Cloud, Bitbucket Server | `refs/pull-requests/<n>/from` |
| Azure DevOps | `refs/pull/<n>/merge` |

GitHuttBr probes all four in a single `ls-remote`, so an unfamiliar or self-hosted
forge works as long as it follows one of these conventions.

## Opening it

It opens as a page of the repository, in its page bar beside the graph, so it
stays there while you go back and forth. Opening it again for another pull
request moves the page to that one. Until something is picked it shows **How
it works** — the four steps below in short — and the button of that name brings
it back later.

- The pull request list in the sidebar — the arrow button on any entry. This
  works for every host, unlike the detail view, which is GitHub-only.
- The toolbar's pull request menu, and the command palette: **Preview pull
  request locally**.
- Inside a pull request's detail view, next to the "open in browser" button.

## What you give it

**Remote** — the repository the pull request was opened *against*, normally
`origin`. Not the fork.

**Pull request** — pick it from the list on the left: the open pull requests
the host reported, with author, branch, draft and fork badges and the state of
their checks. The search box filters them by title, author or branch, and also
takes a number or a pasted browser URL — `7`, `#7` and
`https://github.com/owner/repo/pull/7` all work, as do the GitLab, Bitbucket and
Azure DevOps shapes. A number the list does not have (no token, another host)
gets a **Look up** row of its own. As soon as one is chosen GitHuttBr reports
the ref it resolved and the commit it points at, before anything is fetched.

**Remote branch** — the second tab at the top, for when there is no PR ref to
find: a host that does not publish them, or a branch you simply want to try.
Pick it from the remote's branches in the side column, or type a name the list
does not have yet and use it as typed.

Below the modes, **What runs** shows the exact git commands the preview will
run. With uncommitted changes in the way, the page says so and offers to stash
them first.

## The two ways to apply it

Neither writes a commit. That is deliberate — a preview you cannot walk away
from is not a preview.

| Mode | What happens | How you undo it |
|------|--------------|-----------------|
| **A local branch** | The ref is fetched onto its own branch (`pr/7` by default) and checked out. Your other branches are untouched. | Undo returns to the branch you were on and deletes the preview branch. |
| **A merge you have not committed** | The ref is merged into the current branch with `--no-commit --no-ff`, leaving the combined tree staged so you can build and test it. | Undo aborts the merge. |

Previewing the same pull request twice reuses the same branch, moving it to the
new head — handy when the author pushes a fix while you are testing. When that
branch already exists, GitHuttBr says so and asks before resetting it, because
any commit that lives only there would be lost.

## What it will not do

- **It cannot invent a ref the host does not publish.** Some self-hosted
  configurations disable PR refs; some forges never had them. You get a clear
  "no ref for #n" and the remote-branch tab as the way through.
- **It does not fetch tags.** A preview should not drag someone else's tag
  namespace into your repository.
- **The merge mode needs a clean working tree.** Git refuses to merge over
  uncommitted work; [stash](stashes.md) first.
- **A preview is not a review.** It puts the code on your machine — it does not
  approve, comment or merge anything. That is
  [hosting & pull requests](hosting.md).
- **Private forks stay private.** The PR ref is served by the target repository,
  so access follows your credentials for *that* remote — see
  [security](security.md).

## Cleaning up

Earlier previews — the `pr/<n>` and `preview/…` branches on this machine — are
listed at the top of the page's side column: switch to one, **Update** it to the
pull request's new head, or delete it (with a confirmation, and undo brings it
back). They are ordinary branches, so the sidebar works too, and so does undo
straight after the preview. A preview merge left uncommitted
can be dropped with undo, or resolved and committed if you decided you want it
after all — at which point it stops being a preview and becomes
[a merge](merging.md).
