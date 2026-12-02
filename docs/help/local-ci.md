---
title: Local CI
category: Sync & many repos
order: 58
summary: Run the repo's GitHub Actions locally with act — before anything is pushed.
keywords: local ci act actions workflow runner docker pipeline test before push nektos verdict badge notes per-commit
---

# Local CI

The push–wait–red-cross–fix–push loop wastes ten minutes per round trip. With
[act](https://nektosact.com) the same workflows run in Docker containers on
your machine, and GitHuttBr drives them: pick a workflow, press Run, watch the
same log CI would print — before anything leaves your machine.
To follow the runs the host itself started after you pushed, see
[CI runs](ci-runs.md).

![Local CI](../screenshots/local-ci.webp)

## An integration, not a bundled runtime

GitHuttBr deliberately does **not** ship act or Docker — an app that drags a
container runtime along is the opposite of a git client. This is an opt-in
integration: enable it in **Settings → Connected accounts** (or on the page
itself), and GitHuttBr detects what is installed and guides you through the rest
— `brew install act`, a running Docker daemon, done. Nothing runs until all
three are true: enabled, act installed, Docker reachable.

## What it does

- Lists every workflow under `.github/workflows`, by its `name:`.
- **Run** executes the workflow with act against your **working tree** — your
  uncommitted changes included, which is exactly the point: test before you
  commit, not after you push.
- Output streams live into the page's console; **Stop** kills the run. A
  failed run names the job and step that broke, with a **Re-run** button.

## The page

Local CI is a page of the repository, opened from the toolbar's tools menu,
the command palette or a commit's menu in the graph. It sits in the
repository's page bar beside the graph, so a run keeps going — and keeps its
output — while you look at something else.

- **The bar** names the branch and HEAD's short sha, and warns with a pill
  when the working tree has uncommitted changes (a run tests them, so its
  verdict will not be pinned). Pick the workflow there and press **Run
  locally**; while it runs the button becomes **Stop**. The refresh button
  checks again for act, Docker and the workflow files.
- **The cards** under it say what is true on this machine: the act version
  (or that it is missing), whether Docker answers, the events the workflow's
  `on:` lists, and how long the current run has taken.
- **Current run**, in the side column, is the run as jobs and steps, read
  from act's output, each with its state and act's own duration. Click a job
  or a step to narrow the console to it.
- **History** lists the verdicts recorded in the repository, newest first:
  workflow, commit, pass or fail, and when. A row's button fills the range tab
  to run that commit again.
- **Console** is the live output, grouped by job and step — green steps
  fold, failed and running ones stay open. Search it, turn auto-scroll off to
  read back, or copy the whole output.
- **Workflow YAML** shows the selected workflow file, read-only, and the exact
  `act` command GitHuttBr runs for it — copy either to run it yourself.
- **Test a range** is the range run described below.

## Per-commit verdicts on the graph

![Local-CI verdicts on the graph](../screenshots/local-ci-verdicts.webp)

A finished run pins its result to the commit it tested: a small flask marks the
row **green or red** in the graph, so you can see at a glance which commits
have already survived CI locally. The verdict is stored as a git note under
`refs/notes/githuttbr-ci` — local to your machine, never pushed by default.

Honesty rule: the verdict is only pinned when your working tree was **clean**.
A run over uncommitted changes tested something no commit contains, so it shows
its result on the page but marks nothing.

## Test a commit or range — without leaving your branch

The page's **Test a range** tab runs a workflow against commits
you are *not* on. Each commit is checked out **detached into a throwaway
worktree** under the system temp directory, act runs there, and the worktree is
removed however the run ends — your working tree and your branch never move.
Because that checkout is pristine by construction, the verdict always pins to
the commit it tested. Right-clicking a commit in the graph offers **Run local
CI on this commit** directly: the page opens on this tab, filled in for that
commit. Each commit's output stays on its row once its run is over —
**Show output** puts it back in the console.

The cost is stated before anything runs, not discovered after: type a revision
or a range (`main..HEAD`, `HEAD~5..`, a sha), press **Preview**, and GitHuttBr
shows how many commits the spec matches and which newest N — the explicit
budget, capped at 50 — would actually run. A sweep runs them **sequentially**
(act plus Docker is heavy enough that parallel runs would fight for the
machine), streams each run's log, marks each commit pass/fail live, and
**Stop** aborts between commits while killing the one in flight. Expect real
minutes per commit.

One more limit worth knowing: the throwaway worktree contains the commit's
files but not your repository's submodule checkouts — a workflow that depends
on initialized submodules will behave as it would on a fresh clone without
them.

## Limits

- act is a very good imitation of GitHub's runners, not a perfect one: actions
  that need GitHub-hosted services, secrets, or exotic runner images may behave
  differently. A local green is strong evidence, not a guarantee.
- One run at a time per repository; starting another cancels the first.
- Workflow-level runs only — picking individual jobs, matrices or events is
  act territory; run it in the [terminal](terminal.md) when you need flags.
- First run downloads runner images — expect it to be slow once.
- Jobs and steps are read from act's console output. A version of act that
  prints them differently still runs and still streams; the side column then
  stays empty and the console shows everything.
- History keeps one verdict per commit — the last recorded run on it — not
  every run.

**See also:** [Hosting & pull requests](hosting.md) · [Terminal](terminal.md)
