---
title: CI runs
category: Sync & many repos
order: 59
summary: Follow GitHub Actions, GitLab pipelines, Azure Pipelines and Forgejo Actions from the app — the runs on the left, the selected run's jobs and its log step by step on the right, with re-run, cancel and trigger workflow.
keywords: ci runs actions workflow pipeline build github actions gitlab pipelines azure pipelines forgejo actions jobs steps logs ci log job log build log trace console search errors warnings live tail follow raw logs download exit code rerun re-run cancel dispatch trigger workflow_dispatch badge status graph
---

# CI runs

You pushed, and now you wait: switch to the browser, find the repository, open
Actions, find your run, open the job that went red, scroll to the end of a log
tens of thousands of lines long. **CI runs** puts that loop next to the code,
on one page: the remote's runs on the left, newest first; on the right the run
you picked, its jobs, and the log of the one that failed — opened on the step
that failed, with the test it names one click from your editor. The buttons to
run it again or stop it are in the run's header.

It talks to the host's own API with the token you already gave GitHuttBr. Nothing
runs on your machine — for that, see [Local CI](local-ci.md).

![The CI runs page: the filter bar, the workflow cards across the top, the runs on the left with the failed one selected, its jobs as a strip, and the failed job's log with the failed step's card open on the error](../screenshots/ci-runs.webp)

## Opening it

**Tools → CI runs…**, or *CI runs* in the command palette (⌘K). The page rides
on the repository's tab, like the wiki and insights, and reads the remote
called `origin` — or the first remote, when there is no `origin`. With more
than one remote, a button beside the search switches to another (a fork's
`upstream`, say).

It opens on the newest failed run, on its failed job, with the failed step
open at its first error — which test broke is what you came for. With no
failure it opens on the newest run.

## The bar and the list

| Part | What it is |
|---|---|
| **Filter** | Narrows the runs by commit title, SHA, workflow, branch, author or event; `#147` finds run 147. **×** or Esc clears it |
| **All · Running · Success · Failed · Canceled** | Only the runs in that state |
| **Branch** | One branch's runs. This one asks the host, so it finds older runs of that branch than the last 100 of the remote |
| **Workflow · Event** | Only one workflow's runs, or only the runs a push, a pull request, a schedule or a manual start began |
| **Trigger workflow** | Starts a workflow on a branch or tag — see below |
| **Workflows** | A band across the whole page, above the runs and their checks: one card per workflow: its pass rate over its last 10 finished runs (green from 90 %, amber from 70 %, red below), those runs as coloured squares — the newest on the right — its average time, and its slowest job or how its last run went. Click a card to set the Workflow filter, again to clear it. When the cards do not fit, drag the strip, turn the mouse wheel, or rest the pointer near an edge to bring the hidden ones in. The section folds away with its header |
| **Reset filters** | Above the list while any filter is on |
| **A run card** | Its state, the workflow and run number, how long it took (a running one counts up); the commit's title; the branch, the short SHA — click to copy the whole one — and one dot per job, coloured by how it went (a running job pulses in the accent colour, a queued one is grey); who started it, what started it (with the pull request number when there is one) and how long ago |

↑ and ↓ walk the list. A card draws its job dots once the page has read its
jobs: the cards on screen are read as they scroll in, a finished run once.

## The selected run

| Part | What it is |
|---|---|
| **Header** | The workflow, run number and state; the commit's title; the branch, the commit — 12 characters, click to copy — who started it, what started it, the pull request (click to open its page), how long it took and when. While it runs: *Running · step 3 of 5* and a progress bar — the step is the running job's; on a host without steps (GitLab, Forgejo) it counts jobs |
| **Cancel run** | While it is queued or running. Asks first: the jobs in progress are interrupted and their work is lost |
| **Re-run failed jobs** | When it failed or was cancelled: only the jobs that did not pass run again |
| **Re-run all** | When it finished, on hosts that allow it: every job runs again |
| **View commit** | The commit in the repository's graph, selected. A commit this clone has not fetched yet says so instead |
| **Pipeline jobs** | The run's jobs in order, as a strip — state, name, stage where the host has stages (GitLab, Azure), time. Click one to read its log. While something runs, **Go to what is running** beside the title selects the running job, opens its running step and follows the log. The machine that ran the selected job is on the right, when the host says |

A selected run opens on its most telling job: the first that failed, else the
one running, else the last.

## The log

The log of the selected job sits under the strip, in the job's **steps** — one
header per step with its state, its time and, for the step that failed, the
exit code it reported (*Exit code 1*). Click a header to open or close the
step. The failed step, a running one and the last step open by themselves. On
a host without steps (GitLab), the headers are the sections the log itself
marks, if any.

Each step is a card of its own, the failed one edged in red. Its lines are
numbered from 1 — as the host's own page numbers them — next to the time the
runner stamped on each, to the millisecond. Error lines are tinted red with a
red edge, warnings amber, the commands a step ran in bold. **Raw logs** shows
the whole log flat, without the steps, numbered from its first line.

| In the toolbar | Does |
|---|---|
| **Search the log** | Every occurrence, case aside, with *N of M*; ↑ ↓, Enter and Shift+Enter walk them. A match in a closed step opens it, and each step header counts the matches inside it |
| **First error · line N** | The first error line of the failed step — or of the whole log when no step failed. With no error in the log it is only a greyed-out icon |
| **Only error and warning lines** | Hides every other line — inside each open step, or in the whole log when it is raw — keeping their numbers and the step headers |
| **Wrap lines** | Long lines wrap instead of scrolling sideways |
| **Copy** | The step you are reading, as text without colours — or the whole log, when it is raw or has no steps |
| **Download log** | The log as the host sent it, timestamps and colour codes included, as `<job>.log` |
| **Live tail** | While the job runs: keeps the newest line in view |
| **Raw logs** | The whole log, no steps |

On a narrow window the toolbar keeps every tool: *First error* shrinks to its
icon, then *Live tail* and *Raw logs* to theirs — the tooltips still name them.
The job's page on the host's site is one click away in the run's header.

When a failed job's log names failed tests (Vitest, Jest, pytest), they are
listed above the steps: the test, the first line of the error and **path:line** —
click it, or *Open in editor*, to land on that line. The same reading as a pull
request's [Checks tab](hosting.md#the-checks-tab).

Errors and warnings are read from the text: the runner's own `##[error]` and
`##[warning]`, test failures, `Error:` and `SomethingError:` lines, compiler
errors (`error TS…`), `npm ERR!`, `fatal:`; and `warning:`, `WARN`, `⚠` and
deprecation notices for warnings.

### Keys

They work while the log has the focus — nowhere else.

| Key | Does |
|---|---|
| **Ctrl+F** (⌘F) | Search the log |
| **F3** / **Shift+F3** | Next / previous match |
| **E** | Next error line, from where you are; wraps to the top |

### A job that is still running

![A running run selected: its jobs moving in the strip, and the running job's log with Live tail on](../screenshots/ci-runs-live.webp)

The log asks for new lines every five seconds while the window is visible, and
its steps move with it. **Live tail** keeps the newest line in view and the
running step open. Scroll up to read and it stops: a **N new lines · go to the
end** button counts what arrived meanwhile and takes you back. Reaching the end
yourself turns it on again.

On Azure DevOps only the new lines are asked for. GitHub, GitLab and Forgejo
can only hand out the whole log, so it is downloaded again — but only the new
lines are read and only the visible ones are drawn.

### Why it stays fast

Only the rows on screen are drawn, and each line's colours are worked out when
it is drawn — never for the whole log. A step header is a row like any line,
so closing a 40,000-line step costs one row and opening it costs one screen. A
50,000-line log opens, scrolls, searches and closes like a short one. Nothing
in the log runs on a clock: the only things that tick every second are the
durations of what is still running.

## How often it asks

While anything on the page is queued or running, the list asks the host again
every 15 seconds, and the jobs of the selected run and of the running runs in
view with it. When two minutes of answers bring nothing new — a run waiting for
a deployment approval, say — it slows to once a minute, and speeds up again as
soon as something moves. A list where everything has finished asks nothing
until you press refresh, and nothing is asked while the window is hidden.

A run the host sends without a title — every GitLab pipeline, a scheduled Azure
build — is named after its commit's subject when the commit is in the graph,
read from your local repository at no cost; otherwise after its workflow.

## Trigger workflow

Pick the workflow and a branch or tag — the list holds the repository's local
and remote branches and its tags — and press **Run workflow**; it starts as if
that ref had been pushed, and shows up in the list a few seconds later. Only
what every host's API takes is asked — the workflow and the ref.

What each host allows:

| Host | List & jobs | Steps | Log | Re-run all | Re-run failed | Cancel | Trigger |
|---|---|---|---|---|---|---|---|
| **GitHub** (and Enterprise Server) | ✓ | ✓ | ✓ once the job ends | ✓ | ✓ | ✓ | ✓ — the workflow needs a `workflow_dispatch` trigger |
| **GitLab** (and self-managed) | ✓ — pipelines, jobs by stage | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — runs `.gitlab-ci.yml` on the ref |
| **Azure DevOps** | ✓ — builds, jobs by stage | ✓ (tasks) | ✓ while it runs | — | ✓ | ✓ | ✓ — any build definition of the repository |
| **Forgejo / Gitea** | ✓ on servers with the Actions runs API | ✓ | ✓ once the job ends, when the server serves it to a token | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Badges in the graph

The same CI shows up as a small badge beside each commit in the graph: green,
red or a clock while it runs. Hover it for the jobs; click it for the host's
page. The badges come from:

| Host | Source |
|---|---|
| GitHub | The commit's check runs — any CI that reports to GitHub, not only Actions |
| GitLab | The commit's statuses, which include every pipeline job. A manual job (a deploy, say) does not leave the badge stuck on the clock |
| Azure DevOps | The repository's 100 most recent builds, matched by commit |
| Forgejo / Gitea | The commit's combined status — Forgejo Actions and any external CI |
| Bitbucket Data Center | The commit's build statuses |

Every answer is remembered — including "no CI here" — and a commit is asked
about again only when its answer may have changed: every 45 seconds while it
runs, every 10 minutes once it finished, and less and less often for a commit
that never had CI. That keeps a busy graph inside the host's hourly allowance.

## Limits

- **Three choices on purpose.** The failed tests are listed above the steps,
  because the file and line one click from the editor is what a failed run is
  opened for. *First error*, errors only, wrap, copy and *Download log* sit in
  the log's toolbar beside the search. *Trigger workflow* asks for the workflow, the ref and — for a
  GitHub workflow — the inputs its `workflow_dispatch` declares, read from the
  workflow file on that ref in your clone: a checkbox, a list or a text box
  each, required ones marked.
- **The workflow cards only know the runs the page listed** — the last 100, of
  the branch filter in force — and name a slowest job once the page has read
  some finished run's jobs.
- **The list holds the last 100 runs** (Forgejo servers usually cap it at 50). The status, workflow and event filters
  narrow those; only the branch filter asks the host for more.
- **GitHub and Forgejo hand out a job's log only once it finishes.** While
  such a job runs, its steps move in the log's headers and the page says the
  log is not available yet; it loads as soon as the host serves it.
- **Up to 64 MB of a log.** A job that printed more shows its last 64 MB and
  says so above the log — the end is where a failure is.
- **Steps are matched to the log by the runner's markers.** GitHub prints each
  step's command, not its name, so steps take those openings in order; an
  unusual workflow (a composite action with its own groups) can shift them.
  Azure prints the task's name and matches exactly. GitLab reports no steps.
- **The exit code is read from the step's error lines** ("exit code 1",
  "exited with code '1'"). A step that failed without printing one shows
  *Failed* instead.
- **The failed test is read from the log's text.** Vitest, Jest and pytest are
  recognised; any other runner, a build error or a log cut short shows the log
  alone. A path the runner wrote outside the checkout cannot be opened.
- **Colours are worked out per line.** A colour a tool opened on one line and
  closed on another shows only on the first; almost every runner resets each
  line, so this rarely shows.
- **Wrapping assumes fixed-width text.** A line full of wide characters
  (emoji, CJK) can wrap a little short of the edge. Unwrapped, long lines
  scroll sideways while the step headers stay in place.
- **PR numbers depend on what the host says.** GitHub lists the pull request
  only for runs from the same repository, not from a fork; GitLab says it for
  merge request pipelines and Azure for PR builds. Forgejo runs carry no link.
- **The runner's name comes from the host** — GitHub's runner, GitLab's runner
  description, Azure's agent. Forgejo servers that do not report it show none.
- **The token needs CI access.** A GitHub fine-grained token needs *Actions:
  read* to list and *Actions: write* to re-run, cancel or trigger; a classic
  one needs `repo`. A GitLab token needs `read_api` to list and `api` for the
  buttons. An Azure token needs *Build: read* (and *Build: read & execute* for
  the buttons); without it the page and the badges stay empty rather than
  failing.
- **Azure badges only reach back 100 builds.** An older commit has no badge,
  though the CI runs page still lists its build.
- **Azure's re-run is "retry failed".** It works on YAML pipelines with stages;
  a classic pipeline may refuse it, and the page shows the host's answer.
- **Inputs are asked for only on GitHub**, and only as the workflow file in your
  clone declares them — fetch first if the remote's copy changed. A GitLab
  pipeline with required inputs without a default is refused by the host, with
  its own message.
- **Forgejo is read-only, and only on recent servers.** Older Forgejo and Gitea
  servers have no API to list runs; the page says the host is not supported,
  and the graph badges still work through commit statuses. A repository the
  token cannot see shows as an access error, not as "not supported".
- **Bitbucket has no runs page.** On Data Center, CI is an outside system
  (Jenkins, Bamboo…) that only reports a status — that status is the graph
  badge. bitbucket.org Pipelines is not supported.
- **One remote at a time.** The page reads the remote picked in its bar; runs
  on two remotes are never listed together.

**See also:** [Local CI](local-ci.md) · [Hosting & pull requests](hosting.md)
