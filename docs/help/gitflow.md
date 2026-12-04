---
title: Git flow
category: Branching & surgery
order: 46
summary: Start and finish features, releases and hotfixes without memorising which branch merges where.
keywords: gitflow git flow feature release hotfix develop main master prefix versiontag branching model start finish tag
---

# Git flow

The [git-flow branching model](https://nvie.com/posts/a-successful-git-branching-model/)
is five rules and a lot of bookkeeping. The rules are easy; the bookkeeping is
what people get wrong at 6pm on a release day — merging a hotfix into `main` and
forgetting `develop`, or tagging the wrong branch.

`⌘K` → **Git flow** does the bookkeeping, and shows where everything stands:

- **The flow map** — main (with its latest version tags), the open hotfixes,
  releases, develop and features, each with how far it is ahead of and behind
  where it started. The branch you are on is marked *you are here*.
- **Start a branch** — feature, release or hotfix as three cards, each with what
  a mistake there costs (low, medium, high risk) and where it starts and lands.
- **In progress** — every open flow branch, how old its last commit is, and
  **Switch to it** for any but the current one.
- **Finish** — the current branch, in four visible steps.

![The git flow dialog on a release branch: the flow map, start and in progress above, finish below](../screenshots/gitflow.webp)

## The layout

| Branch | Holds |
|--------|-------|
| **Released branch** (`main`) | What is in production. Every release is tagged here. |
| **Integration branch** (`develop`) | Where finished work accumulates between releases. |
| `feature/*` | One unit of work, branched off develop. |
| `release/*` | A version being stabilised, branched off develop. |
| `hotfix/*` | An urgent fix, branched off **main** — production cannot wait for develop. |

GitHuttBr reads and writes the same `gitflow.*` git config keys the `git flow`
CLI uses (`gitflow.branch.master`, `gitflow.prefix.feature`, …). A repository
someone already ran `git flow init` on is recognised immediately, and a
repository set up here works with the CLI afterwards. GitHuttBr runs plain git
commands throughout — the CLI does not need to be installed.

**Set up** writes those keys and, if the integration branch does not exist yet,
creates it from the released branch. Nothing else is touched. The first visit
opens on the setup, with a **How it will look** preview of the names each kind
will get and the branches that already match a prefix. You can change any name
or prefix later from **Edit layout**, in the dialog's header.

![Setting up git flow the first time: the permanent branches, the prefixes, and how the names will look](../screenshots/gitflow-setup.webp)

## Starting

Pick a kind, type a name, press **Start**. The dialog shows the branch it is
about to create and the branch it will be created from before you commit to it:

```
feature/search   from develop
hotfix/1.0.1     from main
```

The name is what you type; the prefix comes from the layout.

## Finishing

**Finish** is the part worth automating, because it is several steps that must
all happen:

| Kind | What GitHuttBr does |
|------|-------------------|
| Feature | Merges into develop with `--no-ff`, deletes the branch, leaves you on develop |
| Release | Merges into main, tags it, merges into develop, deletes the branch, leaves you on develop |
| Hotfix | Merges into main, tags it, merges into develop, deletes the branch, leaves you on **main** |

`--no-ff` is deliberate: the merge commit is what makes the branch visible in
the [graph](graph.md) afterwards. Without it a short feature vanishes into a
straight line and the model loses the thing it was for.

The tag is `<version tag prefix><name>` — `release/1.1.0` becomes `v1.1.0` with
the default prefix. Untick **Tag the release** to skip it, and write a tag
message if you want more than the default. The last step, **Delete the
branch**, can delete its copy on the remote too (**on the remote too**, ticked
when the branch has an upstream); that part happens after the local finish and
is the one thing **Undo** cannot bring back — the confirmation says so.

### Finishing through pull requests

When main and develop are protected on the host, nothing may be merged locally.
Switch **Finish** to **Open pull requests**: the branch is pushed and a pull
request is opened for each target — main, then back into develop for a release
or hotfix — titled after the branch. They are listed with a link once opened.
Nothing changes in your local branches, and no tag is created in this mode: tag
the release after it is merged on the host.

![Finishing a release through two pull requests](../screenshots/gitflow-finish-pr.webp)

### What it refuses to do

- **A dirty working tree stops it.** Commit or [stash](stashes.md) first;
  finishing merges two branches and moves HEAD twice, and doing that around
  uncommitted work is how people lose it.
- **A conflicting merge rolls the whole thing back.** If merging into main
  succeeds but merging into develop conflicts, you would otherwise be left with
  a half-finished release. GitHuttBr restores every branch to where it was and
  reports the conflict. Merge that branch manually, resolve it in the
  [conflict resolver](conflicts.md), and the flow is yours to finish by hand.
- **Merging here never pushes.** Finishing is local. Push main, develop and the
  new tag when you are ready — see [syncing](syncing.md). Only **Open pull
  requests** pushes, the flow branch alone.

### Undo

One **Undo** puts everything back: both branches return to their previous
commits, the tag is deleted, and the finished branch is recreated at its old
tip. That is the whole reason finish is safe to try.

## When not to use it

Git flow suits software with versioned releases and a supported production
branch. If you deploy from `main` several times a day, the release and hotfix
branches are ceremony you will not use — [stacked branches](stacks.md) or plain
short-lived branches off `main` fit that better. The feature half of the model
still works fine on its own.
