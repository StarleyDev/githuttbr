---
title: CI log
category: Sync & many repos
order: 59.5
summary: One CI job's whole log on a page of its own — steps beside it, search, the first error one click away, errors-only, and a running job followed as it prints.
keywords: ci log job log build log actions log pipeline log trace console output search errors warnings follow tail download steps first error github gitlab azure forgejo
---

# CI log

A failed job's log is where the answer is, and it is often tens of thousands of
lines long — the failure somewhere near the end, under the noise of installing
dependencies. The **CI log** page reads the whole log and lets you get to the
part that matters: the job's steps beside it, the failed one marked, a jump to
the first error, a search that counts, and a switch that hides everything but
the errors and warnings.

![The CI log page: the job's steps on the left with the failed one marked, the toolbar with search, the first error and the errors-only switch, and the log scrolled to the failure](../screenshots/ci-log.webp)

## Opening it

From [CI runs](ci-runs.md): open a run and press **View log** on a job, or
**view this step in the log** beside one of its steps to land on that step. The
log opens in its own page, on the repository's tab, next to the runs page —
the list stays light while you read, and each job you open keeps its own page.

It opens where you most likely want to be: on the step you asked for, else on
the first error of the failed step, else — for a job still running — at the end.

## What the page shows

| Part | What it is |
|---|---|
| **Header** | The job, its state and time, and the run it belongs to: title, workflow and number, branch, commit (click to copy) and pull request (click to open). **Re-run what failed**, **Cancel run** while it runs, **Download log** and **Open in browser** |
| **Steps** | The job's steps with their state and time. Click one to go to where it starts in the log; the failed one is marked in red. A skipped step wrote nothing and cannot be clicked. On a host without steps (GitLab), the rail lists the sections the log itself marks, if any |
| **Search** | Every occurrence, case aside, with *N of M*; ↑ ↓, Enter and Shift+Enter walk them |
| **First error · line N** | The first error line of the failed step — or of the whole log when no step failed |
| **Only error and warning lines** | Hides every other line, keeping their numbers, so you read the failures in a row |
| **Wrap lines** | Long lines wrap instead of scrolling sideways |
| **Copy the step** | The text of the step you are reading — without colours — on the clipboard. Without steps it copies the whole log |
| **Footer** | How many lines and how big, and the keys |

Errors and warnings are read from the text: the runner's own `##[error]` and
`##[warning]`, test failures (vitest, jest, pytest), `Error:` and
`SomethingError:` lines, compiler errors (`error TS…`), `npm ERR!`,
`fatal:`; and `warning:`, `WARN`, `⚠` and deprecation notices for warnings.

### Keys

They work while the log page has the focus — nowhere else.

| Key | Does |
|---|---|
| **Ctrl+F** (⌘F) | Search the log |
| **F3** / **Shift+F3** | Next / previous match |
| **E** | Next error line, from where you are; wraps to the top |

## A job that is still running

The page asks for new lines every five seconds while the window is visible.
**Follow the end** keeps the newest line in view. Scroll up to read and the
page stops jumping: a **N new lines · go to the end** button counts what
arrived meanwhile and takes you back. Reaching the end yourself turns following
on again.

![A running job's log: the running step on the rail, Follow the end switched off after scrolling up, and the pill counting the new lines](../screenshots/ci-log-running.webp)

On Azure DevOps only the new lines are asked for. GitHub, GitLab and Forgejo
can only hand out the whole log, so it is downloaded again — but only the new
lines are read and only the visible ones are drawn.

## Why it stays fast

Only the lines on screen are drawn, and each line's colours are worked out when
it is drawn — never for the whole log. A 50,000-line log opens, scrolls,
searches and closes like a short one. The log used to open inside the runs
list, which redrew every second while a run was moving; a big log there could
freeze the app.

## Limits

- **GitHub and Forgejo hand out a job's log only once it finishes.** While
  such a job runs, the page shows its steps moving and says the log is not
  available yet; it loads the log as soon as the host serves it.
- **Up to 64 MB of a log.** A job that printed more shows its last 64 MB and
  says so in the footer — the end is where a failure is.
- **Colours are worked out per line.** A colour a tool opened on one line and
  closed on another shows only on the first; almost every runner resets each
  line, so this rarely shows.
- **Steps are matched to the log by the runner's markers.** GitHub prints each
  step's command, not its name, so steps take those openings in order; an
  unusual workflow (a composite action with its own groups) can shift them.
  Azure prints the task's name and matches exactly. GitLab reports no steps.
- **Wrapping assumes fixed-width text.** A line full of wide characters
  (emoji, CJK) can wrap a little short of the edge.
- **Downloading saves the log as the host sent it** — timestamps and colour
  codes included — as `<job>.log`.

**See also:** [CI runs](ci-runs.md) · [Hosting & pull requests](hosting.md)
