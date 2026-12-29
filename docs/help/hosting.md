---
title: Hosting & pull requests
category: Sync & many repos
order: 56
summary: Create PRs anywhere; review and merge them on GitHub and GitLab.
keywords: comment on work item comment on issue comment template bypass rules bypass branch protection merge without waiting for requirements override branch policies bypass policy force merge admin merge close pull request reopen abandon decline draft ready for review mark ready move to draft change target branch retarget change base branch edit base wrong target branch pull request PR merge request reviewers assignees labels request review GitHub GitLab Bitbucket Azure DevOps review approve merge issues GitHub Enterprise Server GHES self-hosted on-premises self-managed GitLab servers several GitLab instances Data Center Stash HTTP access token
---

# Hosting & pull requests

## Creating

Create a pull (or merge) request without leaving the app: branch dropdowns,
title and body prefilled from the branch's commits, a draft toggle, and the
people and labels it should land with. Before you press **Create**, the dialog
also tells you what the pull request will carry and whether it merges cleanly,
so a wrong target or a forgotten rebase shows up here rather than on the host.

The prefilled body lists only what the target does not have yet. A commit it
already carries under another hash is left out — copied over one by one
(cherry-pick), or folded into a squash merge that listed it (`* fix: …`), even
one merged long ago, as when a long-lived branch goes to `main` again and again.
The dialog says how many were left out. A squash that did not list its commits
cannot be matched, and those still show.

![Creating a pull request: the branches card with 4 commits, 4 files and no conflicts, a feat title, a reviewer, an assignee and two labels](../screenshots/create-pr.webp)

### What the dialog shows

| Part | What it tells you |
|---|---|
| **Header** | The repository and the host the request goes to (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **From → Into** | The two branches, each with an icon: a branch for one you have here, a cloud for one only on the remote |
| **What goes in** | How many commits and files, the lines added and removed, and **No conflicts with main** or **Conflicts with main** (hover it for the files). **View the commits** unfolds their subjects in place |
| **Source line** | Where the source stands on the remote — see the table below |
| **Title** | The Conventional Commits type as a coloured chip, the same colours as the pull request list, and a character count against 72 |
| **Description** | The Markdown editor with **AI draft** beside its label. Write starts at about ten lines, and its bottom edge drags it taller; Preview starts as tall and scrolls inside, so a long description never stretches the dialog |
| **Reviewers, Assignees, Labels** | One row each in a single card: the picks as chips, then **+ add** to type and pick more |
| **Options** | **Create as draft** and **Open in browser after creating**, side by side |

The counts come from the same comparison the prefill uses (below), and the
conflict check is the one [Conflict Radar](conflict-radar.md) runs: git merges
the two branches in memory and reports which files would clash, without
touching your working tree, your index or any branch.

*Limits:* the conflict check works on what this computer has: your copy of the
source, and the target as last fetched. A conflict the host sees with commits
you have not fetched does not show here. With a git older than 2.38 (no
`merge-tree --write-tree`) the check stays silent rather than guessing. When
the target already contains the whole source, the line says **Already in main**
— there is nothing for the pull request to bring. The 72 of the counter is
where lists and notifications start cutting titles; it turns amber past it but
never stops you from creating.

### Which branches you can pick

A pull request is opened between branches of the host, so both dropdowns list
every branch: the local ones, and — with a cloud icon — the ones that exist only
on the remote the pull request is opened on. Under the source, a line says where
it stands:

| The source is… | What the dialog does |
|---|---|
| **Here and there, in step** | *Up to date with origin.* — nothing to do |
| **Only on the remote** | Nothing to do: the pull request opens from there, and the prefill reads the remote's copy. **Bring it here too** makes a local branch of it, without switching to it |
| **Only on this computer** | **Create** waits: the host has nothing to open it from. **Push to origin** sends it, and the line goes away |
| **Here and there, with commits not pushed** | A warning with the count — the pull request shows only what is on the remote — and the same **Push** |

Remote branches are the ones the last fetch brought: a branch pushed from
another machine since shows up after a fetch.

### What the prefill counts

The title, the body and **Draft with AI** describe what the host will show as
the pull request's changes — so they are measured the way the host measures
them: against the **remote's** copy of the target branch (`origin/main`), not
your local `main`. That matters after `git pull origin main` on a feature
branch: the merge brings upstream work in while your local `main` stays where
it was, and a comparison with the local branch would list every upstream
commit as if it were yours.

- When the dialog opens, it fetches that one branch from the remote — quietly,
  with no password prompt and a short timeout — so the comparison is current.
- Only your own commits are listed. Merge commits are left out, and so is
  anything the remote's target already contains.
- The diff the AI reads is the branch's changes since it forked from the
  remote target (`git diff origin/main...feature`).
- The remote is the one the dialog creates the PR on; with no match, the
  source branch's upstream remote, else `origin`.

*Limits:* offline, or when the remote refuses the fetch, the comparison uses
the last fetched `origin/main` and a small note under the branch pickers says
so — if upstream moved since, the list can include commits the host would not.
When the remote has no such branch at all, the local branch stands in, with a
note as well. The fetch updates `origin/<target>` and nothing else; your local
branches are never moved. The pull request itself is unaffected either way —
the host computes its own commits.

### After you press Create

The new pull request is listed in the app: the sidebar's **PULL REQUESTS**
section refreshes straight away, and a message — *Created PR #12. Follow it
under PULL REQUESTS in the sidebar.* — carries a **View in app** link that
opens it on its own page, the same one a click in the list opens (see
[Reviewing](#reviewing--github-and-gitlab) for what each host shows there).

The browser stays shut unless you ask for it. Tick **Open in browser after
creating** and the host's page for the new request opens
as well, as it did before this option existed. The choice is remembered on
this computer for the next pull request; it starts off.

**Open in browser**, at the bottom left, is something else: it skips creating
anything here and opens the host's own *compare* page with the two branches
filled in.

*Limits:* the section lists `origin`'s pull requests. When the dialog was
opened for another remote, **View in app** still opens the new request, but the
section does not list it. The message with the link fades after a few
seconds; the request itself is then one click away in the section (origin) or
on the host.

### Reviewers, assignees and labels

A pull request opened without reviewers waits until someone notices it; one
opened without labels skips the triage the team relies on. So the dialog asks
for them up front, as pickers: type part of a login, a name or a label, open
the list with ↓ (or Enter), pick with ↑/↓ and Enter (or the mouse), and each
choice becomes a chip that × — or Backspace in an empty field — removes. Enter
never adds a row you cannot see: with the list closed it only opens it, and
while an input method (Japanese, Chinese, Korean) is composing, the keys are
its own. Tab moves on and closes the list. Labels show their colour, people
their picture where the host gives one.

Text left in a field when you press **Create** is not thrown away. If it names
a listed row exactly (a login or a label, ignoring case) that row is added; if
the field takes typed entries (a new label, or a login where the list could not
be read) the text is added as it is. A field that only takes listed rows has
nothing it could add, so unmatched text there is dropped rather than blocking
the create. A login may be typed with its `@` — `@ana` is sent as `ana`.

All three are optional. Leave them empty and the request is exactly the one
the app always sent. The choices are read when the dialog opens — a small
*Loading…* line shows meanwhile — and kept for a few minutes, so reopening the
dialog does not ask the host again. That memory is per account: switch
profile, or change a token, and the lists are read afresh. If that happens with
the dialog open, the picks made so far are cleared too — people and labels
chosen from one account's lists are never sent under another.

Reading the choices never touches your saved credentials. If the token cannot
read a list — an Azure DevOps PAT with only the Code scope, say, which cannot
read teams — that field says so and the rest of the dialog works as before;
the saved git login the pull request and your pushes use is left alone.

The same holds after the create. Only the create itself may replace a saved git
login the host turned down (and only once); the calls that follow it — Azure
DevOps labels, GitHub's reviewers, assignees and labels — use the login the
create succeeded with and never remove a saved credential. A label Azure DevOps
refuses because your account may not create tag definitions costs the labels,
nothing more.

A remote on a Bitbucket Data Center whose path the app cannot read as a
repository (`<server>/scm/PROJECT/repo.git`) is refused with a message saying
so. It never falls back to bitbucket.org, so the Data Center's token is never
sent there.

Each host takes a different set, and the dialog shows only the fields the
repository's host supports:

| Host | Reviewers | Assignees | Labels | Choices come from |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | The repository's assignable users; its labels, or a new one typed |
| **GitLab**, gitlab.com and self-managed | ✓ | ✓ | ✓ | The project's members, inherited ones included; its labels, or a new one typed |
| **Azure DevOps** | ✓ | — | ✓ | The project's teams and their members; labels are typed freely |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | The workspace's members, else the repository's default reviewers |
| **Bitbucket Data Center** | ✓ | — | — | The users who can read the repository |
| **Forgejo**, Gitea | ✓ | ✓ | ✓ | Who the server says can review or be assigned; the repository's labels and its organization's |

How each one is set:

- **GitHub** opens the pull request first and then requests the reviewers,
  adds the assignees and applies the labels — three calls after the create.
  **Forgejo** works the same way.
- **GitLab**, **Azure DevOps** reviewers and both **Bitbucket**s send them
  with the create itself. Azure labels follow, one call each.
- If **Azure DevOps** or either **Bitbucket** refuses the create over its
  reviewers — someone without access, the author, an account since removed —
  the app creates the pull request once more without them and tells you the
  reviewers were not set. It only retries after a validation answer (400 or
  409, or Data Center's 404 for a user name it does not know) that means
  nothing was created, so a pull request is never opened
  twice; a sign-in failure, a server error or a lost connection is reported as
  it was, and a refusal the host pins on another field (bitbucket.org) or
  another cause (Data Center's duplicate pull request) is not retried.

*Limits:*

- **You are not offered as your own reviewer** on GitHub, Bitbucket or Forgejo:
  they refuse the author. GitLab and Azure DevOps allow it, so there you are listed.
- **The lists stop at a thousand** people or labels, read 100 at a time. Azure
  DevOps reads the members of the project's first ten teams (up to 500 each);
  every team is still offered as a reviewer itself. A Bitbucket Data Center
  list stops at the same thousand. On bitbucket.org, when the token may not
  list the workspace's members and only the repository's default reviewers
  are offered instead, the list is marked the same way. A list cut short by
  any of these — or by a team whose members could not be read — says *This list may
  be incomplete* under the field, so a missing name is not mistaken for someone
  without access.
- **New labels can be typed** on GitHub, GitLab and Azure DevOps: a name that
  is not in the list is offered as *Add “…”*, and the host creates the label.
  Azure DevOps has no label list to read at all, so there the field is typed
  only. It has no assignees. Forgejo takes only labels that already exist.
- **Bitbucket has no assignees or labels** on pull requests, cloud or Data
  Center.
- **A list the token may not read** — a GitLab token without the right scope,
  a Bitbucket token that cannot list workspace members and a repository with no
  default reviewers — gets a note saying so, and the pull request can still be
  created. Where a person is named by login (GitHub, Bitbucket Data Center) the
  field stays usable: type the login and press Enter. Where the host wants an
  internal id (GitLab, bitbucket.org, Azure DevOps reviewers) nobody could
  type, the field is disabled. Labels can always be typed.
- **A pick the host refuses after the fact** does not undo the pull request:
  it is created, listed (and opened in the browser, if you ticked that) as
  usual, and a second message names
  what could not be set (*reviewers*, say), so you can add it on the host. This
  covers GitHub refusing a review request, GitHub quietly skipping an
  assignee it will not take (the assignees it answers with are checked against
  your picks), GitLab silently dropping a reviewer
  without access, a reviewer Azure DevOps or Bitbucket rejects outright (see
  the retry above), and a host that leaves a picked reviewer off. Reviewers the
  host adds on its own — Bitbucket's default reviewers, say — do not count
  towards your picks: each pick is looked for by name or id.

Forgot one, or changed your mind? All three can be
[edited on the open pull request](pull-requests.md#editing-reviewers-assignees-and-labels).

### Work items — Azure DevOps

Many Azure DevOps projects have a branch policy that refuses to complete — or a
team that refuses to review — a pull request with no work item linked. On an
Azure repository the dialog has a **Work items** field for that: type the
number (`1234`, `#1234` or `AB#1234`) or paste the item's link, press Enter,
and the app looks it up and shows it as a chip with its type and title. The
links go out with the create itself, so the policy sees them from the start.

A branch named after a work item — `feature/1234-title` or `bugfix/1234`, the
shape [a branch from a work item](branching.md#a-branch-from-an-azure-boards-work-item)
gets — has it filled in already. Take the chip off if it is not the one, and
the field stays as you left it, even when you change the source branch.

*Limits:*

- **Every number is looked up first.** One that cannot be read — no such item,
  another organization, a token without *Work Items: Read* — is not added; a
  number still typed when you press **Create** is looked up then, and a failure
  stops the create with the reason instead of opening a pull request with a dead
  link.
- **There is no list to pick from**: a board holds thousands of items, so the
  number is the way in.
- **Azure DevOps only.** The other hosts have no work items; the field is not
  shown there.

Work items can also be
[linked and unlinked on the open pull request](pull-requests.md#linking-work-items).

### Issues — GitHub, GitLab and Forgejo

On those hosts an issue is linked to a pull request by a line in its
description, so that is what the **Issues** field writes. Type the number
(`12`, `#12`) or paste the issue's link, press Enter, and the app reads it and
shows it as a chip; a number that is a pull request is refused. When you press
**Create**, each one is added to the end of the description, one line each.

Which word that line uses is the repository's choice, set in
[its configuration](repo-config.md#pull-requests) (`pr.issueKeyword`):

| Setting | Line written | What the host does |
|---|---|---|
| `refs` (the default) | `Refs #12` — on GitLab `Related to #12`, its own word | Links the issue (GitLab lists it as related; GitHub and Forgejo show the mention on the issue) and closes nothing |
| `closes` | `Closes #12` | Closes the issue when the pull request merges into the **default branch** |

A pull request started from an issue's page gets that issue in the field
already, under the same word.

*Limits:*

- **With `refs`, GitHub does not list the issue under the pull request's
  *Development* box** — only a closing keyword or a link made by hand on
  github.com goes there. The mention shows on the issue's timeline. A team that
  relies on that box sets `closes`.
- **`closes` waits for the default branch.** A pull request into
  `release/sprint-12` closes nothing until that branch reaches `main`.
- **The line is the link.** Remove it from the description and the issue is
  unlinked, on every host.
- **GitLab's own work item links are not used**: they need GitLab 19.1 and a
  feature flag, and the description line works on every version.
- **Bitbucket is not covered**: its pull requests link Jira keys, which this
  app does not read.

The issues can also be [linked and unlinked on the pull request's page](pull-requests.md#linking-issues).

### Comment on the linked item

Some teams ask for a comment on the work item or issue saying which pull request
handles it. The dialog can write it for you: once something is linked, **Comment
on the work item** (or **on the issue**) appears below the field. Tick it and the
comment is posted on each linked item right after the pull request is created.

![Creating a pull request in two columns: the comment for the linked issue beside the description](../screenshots/create-pr-comment.webp)

The text comes from a template and follows the title and branches as you change
them, until you edit it by hand; **Back to the template** undoes that. With two or more
items, **Send to** lets you leave one out.

The window can be one narrow column, or put the comment beside the description:
see [the Create pull request window](themes.md#the-create-pull-request-window).

The template lives in **Settings › Git & sync › Pull request review**, and
**Edit template** opens it inside the dialog too. There is one for every
repository, and a repository can have its own. It is Markdown, with these fields:

| Field | Becomes |
|---|---|
| `{link}` · `{number}` | The pull request's address and number, once it exists |
| `{title}` · `{description}` | What you typed in the dialog |
| `{source}` · `{target}` | The two branches |
| `{author}` | Your name, as your commits carry it |
| `{commits}` | How many commits it has |

![Settings → Pull request review: the comment's template beside its preview](../screenshots/settings-item-comment.webp)

Their Portuguese names (`{titulo}`, `{origem}`…) work as well. Anything else in
braces stays as written.

If the host refuses the comment, the pull request is still created. The text
waits on its page with the reason, and you can **Try again**, copy or discard it.

*Limits:*

- **It is off at first**, since it writes where others read. **Start ticked** in
  Settings turns it on for every new pull request.
- **The token must be allowed to write there**: *Work Items: Read & write* on
  Azure DevOps, *Issues: write* on GitHub and Forgejo, the `api` scope on GitLab.
- **Trying again can comment twice** when the first attempt timed out after the
  host had taken it. Look at the item first.
- **GitLab obeys commands in a comment**: a line such as `/close` runs there.
- **An unsent comment is kept on this computer only**, for the last 50 pull
  requests.
- **Bitbucket is not covered**, for the same reason its issues are not.

Works on **GitHub, GitLab, Bitbucket and Azure DevOps**. Open PRs/MRs for all
four are listed in the sidebar.

Start one from [the branch comparison](merging.md#compare-any-two-refs), the
graph, the `+` in the PR panel, or from an issue (which [links it](#issues--github-gitlab-and-forgejo)).

Branch-compare offers **Create PR** only when the profile the repository uses
has something to sign in with on that host — a token, or a linked sign-in. Right
after start-up, while saved tokens are still locked in the keychain, it offers
the button anyway rather than ask the keychain just to draw it: clicking unlocks
the store, and the dialog says plainly if no account turns out to be there.

## Stacks in the list

Pull requests that sit on each other collapse into one row with a stack icon,
the branch the chain lands on, and how many are in it. Expand it to see the
chain in reading order — leaf first, down to the base — with a small arrow under
each one naming what it merges into, so the direction is on screen rather than
inferred from four base branches.

Two things put a group there: GitHub's own stack number, when the pull requests
belong to a [native stack](stacks.md), and otherwise the refs themselves — a
pull request whose base is another's head sits on it. The second rule is why
this also works on GitLab, Bitbucket and Azure DevOps, and for chains opened
before any of that existed.

![A stack in the pull request list](../screenshots/pr-stack-list.webp)

Each row carries the state of its head's **checks** — hover for the counts —
and, on GitHub, the levels that are already closed or merged, which a list of
open pull requests would otherwise hide. A level above a **closed** one is
marked blocked: its own checks may be green, but the branch it targets is never
going to land. The row's actions appear on hover, so the title keeps the width.

Reading the checks costs one request per pull request, and only when the list is
refreshed.

The list of every open repository is **refreshed on its own** every five
minutes, and as soon as the window comes back into view when the last read is
older than that — so a list left open overnight does not keep showing pull
requests merged in the meantime. **Refresh** spins while the host answers. The
automatic read costs one request per open repository every five minutes, the
same budget Mission control spends.

## Your pull requests on the parent of a fork

In a fork, the pull requests that matter are usually the ones you opened on the
repository you forked from, and those live there, not on your fork. So when a
repository has an `upstream` remote that points at a different GitHub repository
than `origin`, the list also asks `upstream` for its open pull requests and keeps
**only the ones whose branch comes from your fork**. They appear under a caption
naming the parent, **On owner/repo**, below your fork's own. A click opens the
same detail view, with its checks and review, on the parent.

![A fork's own pull request, then its pull requests on the parent under On example/pr-ready-branch](../screenshots/fork-upstream-prs.webp)

*Limits:* GitHub only, and only a remote named `upstream`. The parent's other
pull requests are left out on purpose: that is the parent's queue, not your
work. Stacks and branch lookups still act on `origin`'s list alone. Listing the
parent costs one more request per refresh.

## Reviewing — GitHub and GitLab

![Pull request page with conversation and reviewer sidebar](../screenshots/pull-request-page.webp)

Clicking a pull request opens it as a **page of its own**. It rides on its
repository like the wiki does: an icon with the PR number on the repository's
tab, or on its chip inside a group. Click the icon again, or the repository's
name, to go back. **Open in a new tab** in the PR's right-click menu gives it a
top-level tab instead. If the repository is not open anywhere, the PR opens in a
tab of its own.

The work happens in the main column, and the sidebar says what the PR *is*, so
you do not have to scroll through it. With AI on, the ✨ button in the header
reviews the PR's diff as the host reports it, so it works even for a branch you
have never fetched (a fork, someone else's).

The main column has three sections:

| Section | What it holds |
|---|---|
| **Conversation** | The description, comments and inline review threads (`file:line`, with replies). The comment box stays fixed at the bottom. Beside it, a column holds [what is left to merge](pull-requests.md#what-is-left-to-merge), the merge itself (merge, squash or rebase) and your review |
| **Files** | Every changed file, and the selected one's diff beside the list, with syntax highlighting and word-level changes (secret-looking files masked when that setting is on). A ✓ "viewed" checklist remembers your progress. A file the host sends no diff for (a binary, or one too large) links to it on the host |
| **Checks** | How the head commit's CI went, and why it failed — see [the Checks tab](#the-checks-tab). Every run of the repository — not only this pull request's — is on the [CI runs](ci-runs.md) page |

The sidebar shows:

| Row | Shows |
|---|---|
| **Author** | Who opened it, and when |
| **Status** | Open, draft, merged (by whom, when) or closed |
| **Reviewers** | Each reviewer's latest decision (approved, changes requested, commented) and who is still awaiting review, teams included |
| **Assignees, labels, milestone** | As set on the host, labels in their own colours |
| **Branches** | Source → target, and the fork it comes from |
| **Changes** | Files changed, commits, lines added and removed, with a bar |
| **Checks** | Passed / failing / running, a click away from the Checks section |
| **Participants** | Everyone who took part |
| **Activity** | When it was opened and last updated |

GitLab does not report line totals for a merge request; they are summed from
the file list once it loads. A row the host does not report is left out.

If someone force-pushes mid-review, [what changed since](range-diff.md) shows
you exactly what moved.

### The Checks tab

A red check answers one question badly: *what* broke. The Checks tab answers
it without a trip to the CI's website. The tab's label carries a red count of
the failing checks, so you know before opening it.

![The Checks tab: a summary of the run, the failed test read from the log, and the numbered log](../screenshots/pr-check-log.webp)

- **The summary** at the top says how many checks failed (or that they all
  passed, or how many are still running), on which commit, when the last one
  finished and how long they took together. **Re-run failed** starts the
  failed jobs again on the host; **Open CI runs** opens the repository's
  [CI runs](ci-runs.md) page.
- **One card per check**, with how it ended and how long it took. A failed
  check opens on its own; a passed one stays one line until **View log**.
  **Copy log** copies the log as plain text; **View on host →** opens the
  check on the host's site.
- **The failed test.** When the log is a **vitest**, **jest** or **pytest**
  run, the card names the tests that failed, the error, and where: the
  `path:line` chip and **Open in editor** open the file at that line in your
  [editor](editor.md), and **View in the PR diff** switches to the Files tab
  on that file when the pull request changes it.
- **The full log** folds under the card, numbered, colours kept, with the lines
  that mark a failure highlighted. Very long logs show their last few thousand
  lines, numbered from the real start.

Where each host stands:

| Host | Log in the app | Times and commit | Re-run failed |
|---|---|---|---|
| GitHub | GitHub Actions jobs | Yes | Yes — the job's workflow run |
| GitLab | Pipeline jobs | Yes | Yes — retries the pipeline's failed jobs |
| Azure DevOps | Build validation and pipeline statuses | No | Build validation — retries the build's failed jobs |
| Forgejo | Forgejo Actions jobs | From the status, so the time counts the wait in the queue | No — Forgejo has no API for it |
| Bitbucket Data Center | No | No | No |

Limits:

- The failed test is read from the log's text, not from a test report. Another
  runner, a failure before the tests ran (a build or install error), or a log
  cut before the failure section shows the log alone, as before. At most twenty
  failures are listed.
- A path the log prints as the CI machine's own (`/home/runner/work/…`) is
  turned back into a path in the repository when it can be; one that cannot is
  shown, but not opened.
- A check from another app (a coverage or security service) has no log in the
  app: **View on host →** is its only way in.

### Closing, reopening and drafts

Opened one by mistake, or the work is no longer wanted? Beside the merge box,
**Close pull request** closes it without merging. It asks first, and says what
stays: the branch, its commits and the conversation. A closed pull request
shows **Reopen pull request** in its sidebar's Status row, which undoes the
close.

**Move to draft** takes an open pull request back to draft — not ready, nobody
asked to review it — and **Ready for review** takes a draft out again. Each
asks first, and undoes the other.

After a merge, a close or a draft change the page shows the new state at once,
and its buttons follow. Some hosts answer the next read with the old state for
a moment — Azure DevOps completes a merge in the background — so the page keeps
the new one and reads the pull request again a few times, over about ten
seconds, until the host agrees.

| Host | Close | Draft |
|---|---|---|
| GitHub, GitHub Enterprise | Closed | The host's draft state |
| GitLab | Closed | The title starts with *Draft:* — GitLab's own way |
| Azure DevOps | **Abandoned**, its word for closed | The host's draft state |
| Bitbucket Data Center | **Declined**, its word for closed | The host's draft state (8.18 or newer) |
| Forgejo | Closed | The title starts with *WIP:* — Forgejo's own way |

Limits: the host decides who may do it — usually the author and the
repository's maintainers — and its refusal is shown as it words it. Closing
does not delete the branch; [branch cleanup](branch-cleanup.md) does that.

### Changing the target branch

Opened it against `main` when it belonged in `develop`, or the release branch
it was aimed at has been cut since? Closing it and opening another costs the
number, the conversation and the reviews. Instead, in the sidebar's
**Branches** field, the pencil beside the target branch turns it into a field:
pick a branch — or type one pushed since the last fetch — and press Enter.

It asks first, naming the old target and the new one, because what the pull
request *is* depends on the target: the diff, the checks and the merge rules
are all measured against it from then on. The toast that confirms it has
**Undo**, which points it back at the branch it had.

The list holds the branches of the remote the pull request lives on, as this
clone last fetched them — less the pull request's own source and its current
target. A branch that exists only here is left out: the host would refuse it.

| Host | What changes |
|---|---|
| GitHub, GitHub Enterprise | The pull request's base |
| GitLab | The merge request's target branch |
| Azure DevOps | The target branch; Azure records it as an update, shown in [Updates](pull-requests.md#updates) |
| Bitbucket Data Center | The destination branch |
| Forgejo | The base (Forgejo 1.17 / Gitea 1.17 or newer) |

Limits:

- Only an **open** pull request can change target; a merged or closed one
  shows no pencil.
- The host decides who may do it and whether it can: it refuses a target that
  already has an open pull request from the same source, and its words are
  shown as they are.
- **Approvals may be lost.** A host or a repository rule can dismiss them when
  the target changes — GitHub's *dismiss stale approvals*, Azure's *reset votes
  on new pushes* — and some re-run the checks.
- Changing the target moves nothing in git: the source branch is not rebased.
  When the new target is far from the old one, the diff can grow by every
  commit the new target lacks; rebase the source onto it if that is not what
  you meant.
- It is GitHuttBr's to change one pull request. To retarget a whole chain,
  [stacks](stacks.md) does it on Submit.

### Which merge methods are offered

A repository can turn merge commits, squash or rebase off. On GitHub and Forgejo
the merge box lists **only the methods the repository allows** and starts on the
first of them, so a squash-only repository opens on **Squash** instead of
failing with *Merge commits are not allowed on this repository*.

The limits: this reads the repository's settings, not a branch rule or ruleset
that narrows the methods further, so there the host may still refuse. Where the
app cannot tell (the other hosts, or a token GitHub's GraphQL API refuses), every
method the host has is listed and the host answers.

### Merging past unmet requirements

A hotfix that cannot wait for the second approval, a required check that is
broken for reasons unrelated to the change: hosts let a few trusted people
merge anyway. When the host says the requirements are not met, the merge box
reads **Merging is blocked — requirements not met** and **Merge** stays off.
If you are allowed to override them, a box appears under it:
**Merge without waiting for requirements to be met (bypass rules)**. Ticking it
turns the button into **Bypass rules and merge**. The choice is for that pull
request only; opening another one starts unticked.

![A blocked pull request seen by someone allowed to bypass: the box ticked, and Merge turned into Bypass rules and merge](../screenshots/pr-bypass-rules.webp)

| Host | When the box shows | What is sent |
|---|---|---|
| GitHub, GitHub Enterprise | GitHub reports the PR as *blocked* and says you may bypass (`viewerCanMergeAsAdmin`) | The ordinary merge — GitHub lets it through for someone allowed to bypass |
| Azure DevOps | A **blocking** policy has not passed (reviewers, build, linked work items, comments…) | `bypassPolicy`, with the optional reason you type, which Azure records |
| Forgejo | You administer the repository and the PR is open — Forgejo does not say whether its protection is met | `force_merge` |
| GitLab | Never — its API has no override | — |
| Bitbucket Data Center | Never — a merge-check veto cannot be overridden over the API | — |

Limits, stated plainly:

- **It does not resolve conflicts.** A PR that conflicts, or a Bitbucket merge
  check that vetoes it, keeps **Merge** off whatever the box says.
- **Azure DevOps cannot be asked beforehand** whether you hold *Bypass policies
  when completing pull requests*, so the box shows to anyone on a blocked PR.
  Without that permission Azure refuses the merge, and its words are shown.
- **Forgejo shows the box to every admin**, blocked or not, because it does
  not report the protection's state. Ticking it on a PR that meets its
  requirements changes nothing.
- **Older GitHub Enterprise servers** that do not know the field show neither
  the block nor the box; **Merge** then behaves as before and the server
  answers.
- The host records who merged and, on Azure DevOps, the reason. The app does
  not ask a second time: the tick is the confirmation.


GitLab differences, stated plainly: GitLab has no single "submit review" call,
so **approve** uses its approval endpoint and **request changes** removes your
approval and posts your comment. **Rebase-merge** is not offered — GitLab
decides merge-commit vs fast-forward from the project's settings, so the merge
menu shows merge and squash only. Inline threads show the file and line but not
the surrounding diff hunk, which GitLab's API does not return. Review and merge
work on gitlab.com and on a [self-managed GitLab](#self-managed-gitlab). Bitbucket
still opens in the browser for review.

Azure DevOps differences: approving casts your vote (*Approved*); **request
changes** votes *Waiting for author*. Completing the PR takes merge, squash or
rebase. Azure lists a PR's changed files but sends no diff, so the app fetches
both versions of each file and diffs them itself — for the first 200 files; a
binary file, or a change too large to diff here, links to the host. People show
as initials, because Azure's profile pictures need a signed-in browser.

The sidebar also lists the **work items linked to the PR** — number, title,
type and state — each opening in the browser. Reading them takes a token that
can read work items (*Work Items: Read*); without it the row is simply left out.
The pencil beside it [links and unlinks them](pull-requests.md#linking-work-items).

**Checks** include the branch's **build validation** — the pipeline its policy
requires, which Azure records as a policy result rather than as a status — next
to any status a pipeline or an external CI posts. A check that is one of this
organization's Azure Pipelines builds shows its log under the row: the tasks
that failed, each under its name, or each job's whole log when nothing failed,
starting at the end. The token goes only to builds in the PR's own
organization. The panel reads at most three logs, sharing a 512 KB tail budget.
Reading logs takes *Build: Read*; without it the row offers the
browser instead. A token missing a scope is simply refused — the app never
takes that for a revoked sign-in and never drops the credential git uses.

## Self-managed GitLab

> **Beta.** self-managed GitLab support is new in 4.38 and has been tested against simulated
> servers, not yet against a real self-managed GitLab. If anything here does not work on
> yours — sign-in, cloning, pull requests, the reviewer lists — please
> [open an issue](https://github.com/StarleyDev/githuttbr/issues) with the server
> version and what you saw. Leave tokens and private addresses out of it.

A company GitLab lives at its own address, and many people work with more than
one: gitlab.com for open source and the company server for work, or two
company servers after a merger. A profile holds all of them at once —
gitlab.com plus a list of self-managed servers, each with its own token — so
nobody has to switch profiles to move between them.

gitlab.com is the token at the top of **Settings → Connected accounts → GitLab**.
Below it, under **Self-managed GitLab**, type a server's address — for example
`gitlab.example.corp`, or `https://example.net/gitlab` for one served under a
path — press **Add server**, then paste a token for it. The row says which
account the token signs in as.

![The self-managed GitLab list in Settings, with two servers added and a plain http address refused](../screenshots/gitlab-servers.webp)

From then on, a remote on one of those servers is GitLab: merge requests list,
open, review and merge, and push, fetch and clone sign in with that server's
token. The clone browser and *create repository* get a **Server** picker with
gitlab.com and every server of the profile.

**Each token goes only to its own GitLab.** Which token a remote gets is decided
by where the remote is: gitlab.com remotes get the gitlab.com token, a remote on
a server in the list gets that server's token, and any other host gets nothing —
the app never guesses that an unknown host "is probably GitLab". A gitlab.com
token never reaches a company server, one server's token never reaches another,
and neither ever reaches gitlab.com. When two servers share a host, the one
with the longer path wins for https remotes (`example.net/gitlab` before
`example.net`). Tokens are stored with your OS keychain like every other token,
filed under their server's address, and left out of a settings export unless
you tick the option to include secrets.

**Create a token on …** opens that server's token page with `api` and
`write_repository` pre-selected. A read-only token connects fine and then fails
on the first push.

**Upgrading from one GitLab per profile.** Before this list existed, a profile
had a single *GitLab address* and its token belonged to that address. Such a
profile — on disk, in an old settings export, or in the encrypted token store —
is converted the first time it is read: the address becomes the first server in
the list and keeps its token (and, if the profile was signed in through a login
on this computer, that link). The gitlab.com field is then empty, ready for a
gitlab.com token of its own. Nothing is sent anywhere it was not sent before: a
token is only ever moved to the instance that issued it, and one whose issuer
cannot be told is dropped rather than guessed — re-enter it if a server shows
*Not connected* after the upgrade.

Limits:

- **https only.** A plain `http://` address is refused, because the token would
  cross the network in clear text. So is an address with a user name or
  password in it (the token has its own field), or with `?` or `#`.
- **Servers sign in with a token.** *Link to the profile* finds a gitlab.com login;
  for a server, paste a personal access token. git's own credential helper still
  answers for push and fetch where the profile has nothing, as it always did.
- Over ssh the host is matched, not the path, so two servers on one host under
  different paths cannot be told apart for an ssh remote.
- Remote avatars are drawn only for gitlab.com and github.com. A self-managed
  remote gets the plain icon, so its group names are never sent to a public
  host.

## GitHub Enterprise Server

> **Beta.** GitHub Enterprise Server support is new in 4.38 and has been tested against simulated
> servers, not yet against a real GitHub Enterprise Server. If anything here does not work on
> yours — sign-in, cloning, pull requests, the reviewer lists — please
> [open an issue](https://github.com/StarleyDev/githuttbr/issues) with the server
> version and what you saw. Leave tokens and private addresses out of it.

A company GitHub that runs on its own servers — GitHub Enterprise Server, at an
address like `github.acme.corp` — speaks the same API as github.com, just at a
different place: REST under `https://<host>/api/v3`, GraphQL at
`https://<host>/api/graphql`. Without telling the app about it, a remote on such
a host is "some git server": push and fetch work, but no pull requests, issues
or checks.

Add the server in **Settings → Connected accounts → GitHub → GitHub Enterprise
Server**: type its address, press **Add server**, then paste a token for it.
The row says which account the token signs in as. A profile can hold several
servers, each with its own token, next to its github.com token.

![The GitHub Enterprise Server list in Settings, with a server added and a plain http address refused](../screenshots/github-enterprise.webp)

From then on, a remote whose host is that server is GitHub:

| Works on the server | Notes |
|---|---|
| Open pull requests, the pull request page, checks, review, comment, merge | Same as on github.com |
| Create a pull request, with reviewers, labels and assignees | |
| Issues, milestones, releases, create a branch for an issue | |
| Linked pull requests and Projects fields on an issue | GraphQL; see the limits |
| CI status in the graph and the pull request list | |
| Commit, tag and compare links | Open on the server, not on github.com |
| Push, fetch and clone over https | Signed in with that server's token |
| The clone browser and *create repository* | Against the server you pick |

**Each token goes only to its own server.** The github.com token is never sent
to an Enterprise Server, one server's token is never sent to another, and a
server that is not in the list gets nothing at all — the app never guesses
that an unknown host "is probably GitHub". Nor does a host count as github.com
just for ending in it: the github.com token goes to `github.com`,
`api.github.com`, `gist.github.com` and `ssh.github.com` (ssh over port 443)
only — the same holds for `gitlab.com` (plus `altssh.gitlab.com`) and
`bitbucket.org` (plus `api.bitbucket.org` and `altssh.bitbucket.org`); any other
subdomain is an unknown host. The server's port is part of its identity over
https, so `ghe.example.corp:8443` and `ghe.example.corp` are two servers. Tokens are stored with your OS keychain like every other token, and
left out of a settings export unless you tick the option to include secrets.

**Create a token on …** opens the server's token page with the `repo` scope
pre-selected, which covers pull requests, issues, checks and pushing. Add
`workflow` if you push changes to `.github/workflows`, and `read:org` if the
server's policy hides organization membership without it. Fine-grained tokens
work too, if your server offers them; give them read and write access to
*Contents*, *Pull requests* and *Issues*.

Limits:

- **https only.** A `http://` address is refused, because the token would cross
  the network in clear text. Internal and private addresses are fine — that is
  where most Enterprise Servers live.
- **Only the address.** A path, a query, or a user name and password in the
  address are refused. github.com itself is set up above the list, not in it.
- **Older servers lack newer features.** Each server version ships the API of
  its day. What a server does not have is left out quietly instead of failing
  the page: native stacks, the linked pull requests of an issue (they show
  "couldn't load"), and Projects fields stay empty on a server that predates
  them.
- **Not on a server:** the notifications inbox and uploading an SSH key stay
  github.com's, and *Link to the profile* (the GitHub CLI or git's helper) links
  github.com accounts only — a server always takes a token.
- GitHub Enterprise Cloud with data residency (`<name>.ghe.com`) is not
  covered: its API lives at a different address, so the list refuses it.
  Enterprise Cloud on github.com itself is just github.com.

## Bitbucket Data Center

> **Beta.** Bitbucket Data Center support is new in 4.38 and has been tested against simulated
> servers, not yet against a real Bitbucket Data Center. If anything here does not work on
> yours — sign-in, cloning, pull requests, the reviewer lists — please
> [open an issue](https://github.com/StarleyDev/githuttbr/issues) with the server
> version and what you saw. Leave tokens and private addresses out of it.

Bitbucket Data Center — and Bitbucket Server, its predecessor, which shares
its API — is the Bitbucket a company runs itself, at an address like
`bitbucket.acme.corp`, often under a path such as `/bitbucket`. It is not
bitbucket.org with another name: it has its own REST API
(`https://<host>[/<path>]/rest/api/…`), projects instead of workspaces, and its
own tokens. Without telling the app about it, a remote on such a server is
"some git server": push and fetch work if git can sign in by itself, but there
are no pull requests and no build status.

Add the server in **Settings → Connected accounts → Bitbucket → Bitbucket Data
Center**: type the address you open Bitbucket at — with its path, if it has
one — press **Add server**, then paste an HTTP access token for it. The row
says which user the token signs in as. A profile can hold several servers, each
with its own token, next to its bitbucket.org credential.

![The Bitbucket Data Center list in Settings, with a server under a context path added and a plain http address refused](../screenshots/bitbucket-data-center.webp)

From then on, a remote on that server is Bitbucket Data Center — the https
clone URL (`https://<host>[/<path>]/scm/<project>/<repo>.git`), the ssh one
(`ssh://git@<host>:7999/<project>/<repo>.git`), and personal repositories
(`~user`) alike:

| Works on the server | Notes |
|---|---|
| Open pull requests in the sidebar, with build status and a 👁 on the ones waiting for you | Every page of the list, not just the first |
| The pull request page: conversation, line comments, changed files and their diffs, checks | |
| Comment, reply in a line thread, approve, request changes | The verdict is set first and a review's text posted after it, so a failed verdict leaves no stray comment |
| Merge | The page shows a merge-check veto (*Requires 2 approvals*, …) in the server's own words, apart from real conflicts, and keeps **Merge** off until it clears; the checks are asked again before merging and nothing is merged on a veto |
| Create a pull request | Title, description, draft; source and target in the same repository |
| Build status in the graph | One request finds the commits that have builds, then only those are read. In the pull request list, the 50 newest heads with builds are read in full; older rows show none |
| Push, fetch and clone over https | Signed in with that server's token — **Clone → URL** too, for an address under a server in the list, signed in as the profile picked in the clone dialog — the one the new repository is then bound to |
| The *create pull request* page in the browser | Opens on the server, under its path |

**Each token goes only to its own server.** The bitbucket.org credential is
never sent to a Data Center, one server's token is never sent to another, and a
host that is not in the list gets nothing. Over https the port *and* the path
are part of a server's identity: `bitbucket.acme.corp/bitbucket` and
`bitbucket.acme.corp` are two servers. Over ssh, which has no path and its own
port, the host name is what is compared. Tokens are stored with your OS keychain
like every other token, and left out of a settings export unless you tick the
option to include secrets.

**A Data Center sharing a host name with another server.** When a self-managed
GitLab, a Forgejo or a GitHub Enterprise Server lives on the same host name —
`git.acme.corp` for GitLab, `git.acme.corp:7990` or `git.acme.corp/bitbucket` for
the Data Center — an https remote belongs to the server whose whole address
(port and path included) it sits under, the longest path winning. An ssh remote
says less. Written `ssh://git@git.acme.corp:7999/…`, it is the Data Center. A
remote that reaches port 22 — the short form `git@git.acme.corp:team/app.git`,
which cannot name a port at all, and `ssh://git@git.acme.corp/…` or
`ssh://git@git.acme.corp:22/…` — reaches the ssh daemon on port 22, not the Data
Center's 7999, and counts as the *other* provider on that host name, as long as
there is exactly one other. An `ssh://` remote on any other port, on a host name
two providers share, is left unrecognised — no pull requests, and no token
offered for it — rather than guessed, and the Pull requests section says so
instead of showing an empty list. Use the https remote in that setup.

The limit: a port-22 remote is read by what git itself would do with it. If your
`~/.ssh/config` sends that host name to port 7999, the app does not read that
file, and treats the remote as the other provider's. Write the remote as
`ssh://git@host:7999/…`, or use https.

**Two providers on one address.** If two providers in Settings name the very
same server address — the same GitLab added again as a Forgejo, say — an https
remote there cannot be told apart either, and gets no token. The Pull requests
section says the server is configured under two providers; remove the one that
is wrong.

**Paths that could mean two things.** A remote whose path holds an encoded
slash, backslash or dot (`%2F`, `%5C`, `%2E`), any other encoded plain letter
or digit, a literal backslash, or a `.` or `..` segment matches no server, and
no token is offered for it. A reverse proxy in front of the server may decode
such a path and route it somewhere else than it appears to go —
`https://git.acme.corp/bitbucket%2F..%2Fteam/app.git` reads as the Data Center
but can land on the GitLab at the root. Ordinary escapes such as `%20` are fine.

**The token.** Create an HTTP access token in Bitbucket (your avatar → *Manage
account* → *HTTP access tokens*; **Create a token on …** opens that page).
Give it **Project read** and **Repository write**: that covers listing,
reviewing and merging pull requests, and pushing. **Repository read** is
enough to see pull requests and pull, but not to approve, merge or push. A
project or repository token works too, with the same permissions.

**Token type and user name.** Git sends a user name with the token, and which
one depends on whose token it is — Atlassian's [HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html)
page sets the rule. The app never guesses the type: it is what you pick, and it
stays until you change it.

| Token type | User name git sends |
|------------|---------------------|
| **Not set** (the default) | The **User name** field; left empty, the one in the remote URL (Bitbucket's own clone URLs read `https://<you>@<host>/scm/…`); with neither, `x-token-auth` |
| **Personal token** | The **User name** field, else the one in the remote URL — never `x-token-auth`. With neither, no credential is sent: git reports the failed sign-in, and the remote's sign-in check says the token needs a user name |
| **Project or repository token** | Always `x-token-auth`, which Bitbucket requires for these tokens — even when the remote URL names whoever copied it. The **User name** field is disabled |

*Not set* covers both kinds as long as the remote URL is a plain one for a
project token, or names you for a personal one. Pick a type when it does not:
a project token cloned from a URL that names a person needs **Project or
repository token**. For a personal token, once the row says *Connected as …*,
a **Use …** button fills in the name the server reported (it is not offered for
a project token, whose account is the server's bot user). Approving and requesting changes find your account's *slug* on the
server (an email-style name `jdoe@corp.com` has the slug `jdoe_corp.com`), so
those work for such names too. When the server does not let the token search
users, a plain name is tried as a slug, and kept only if the server answers for
it — Atlassian does not document how a slug is derived from a name, so it is not
assumed. With no slug found at all, **Approve** still works through the older
approve resource, which needs none; **Request changes** then says your user was
not found, and has to be done on the server.

**Merging.** The PR page asks the server whether the pull request can merge
before enabling **Merge**. A merge check that refuses (say, *Requires 2
approvals*) is shown in the server's own words; a refusal the server gives no
reason for is shown as such, and **Merge** stays disabled either way.

![A Data Center pull request whose merge check asks for one more approval, with Merge disabled](../screenshots/bitbucket-merge-blocked.webp)

Builds the
server reports as *cancelled* or *unknown* are counted under those names in the
pull request list, not as skipped.

Limits:

- **https only, and only the address.** A `http://` address is refused, because
  the token would cross the network in clear text; so is a user name and
  password in the address, or a path that is not the server's own (a pasted
  project, repository or REST address). Internal and private addresses are
  fine.
- **Written against the documentation, not a live server.** The calls follow
  Atlassian's Bitbucket Data Center REST reference (the 10.x documentation
  and its `latest` API). Older Bitbucket Server releases and servers with
  plugins that change these resources may behave differently. Something the
  server does not offer is left out quietly — no build status, no merge
  check — instead of failing the page.
- **ssh on another host name.** The app recognises an ssh remote by the
  server's own host name. A company that serves ssh from a different name (say
  `git.acme.corp` next to `bitbucket.acme.corp`) gets push and fetch, but no
  pull requests for those remotes; clone over https, or set the remote to the
  https URL, to have both.
- **A certificate from a company CA** (or a self-signed one) is a known gap.
  Git checks it with its own settings (`http.sslCAInfo`), so push and fetch
  work once git trusts it; the app's own API calls trust only the certificates
  that ship with it, so pull requests and build status may fail to load
  against such a server. The app never offers to skip the check.
- **Not covered:** default reviewers are not added when a pull request is
  created here (add them on the server, or open it in the browser); you cannot
  withdraw an approval from the app; the clone browser and *create repository*
  stay bitbucket.org's; Jira links, tasks and comment threads' "resolved" state
  are not shown; the commit menu's *View on GitHub* entries are GitHub-only.
- **Bitbucket Cloud is unchanged.** bitbucket.org keeps its own token above the
  list, and works as before.

## Forgejo

Set the instance address before entering its token. Changing the address clears the previous sign-in.
The token field stays closed until the address above it is a valid https address, and says so
under the field; what is wrong with the address is shown in red under the address itself.

![A Forgejo address that is not https, and the token field below it saying why it is closed](../screenshots/forgejo-address-needed.webp)

![Forgejo integration settings](../screenshots/forgejo-integration.webp)

Forgejo, and Gitea, which shares its API, always runs at an address its owner
chose: your own server, or a public one such as codeberg.org. Give a profile
that address in **Settings → Connected accounts → Forgejo**, together with an access
token. **Create token** opens the token page on that server. Give the token
read and write permission on *repository*, *issue* and *notification*, and
read permission on *user* and *organization*. A token's permissions cannot be
changed later: one made without *issue* or *notification* lists no issues or
notifications, and a new token is the fix.

From then on, remotes on that server are Forgejo:

| Works | How |
|-------|-----|
| Push and fetch | Signed in with the profile's token |
| Open pull requests | Listed in the sidebar, and open in the [pull request page](#reviewing--github-and-gitlab): conversation, each file's diff, checks (commit statuses, including Forgejo Actions), comment, approve, request changes, and merge / squash / rebase |
| Create a pull request | From the app, with reviewers, assignees and labels; a draft is marked with the `WIP:` prefix Forgejo uses |
| Clone browser, create repository | Against that server, under your account or an organization |

A check that is a **Forgejo Actions** job shows its log under the row, colours
included, starting at the end where a failure is. Forgejo has no API for job
logs, so the app asks for the same page its web log viewer downloads, sending
the token only when the link is a job on this very server; a status from an
external CI is never sent it. A server that serves logs only to a signed-in
browser answers with its sign-in page, and the row says so and offers the
browser instead. Very long logs show their last few thousand lines; [the Checks tab](#the-checks-tab)
shows what it does with them.

Just like GitLab tokens, **a Forgejo token only goes to the server that issued
it**. A profile without a Forgejo address has no Forgejo credential at all.
There is no default server to fall back to.

Limits:

- Line-comment threads are shown but cannot be replied to from the app:
  Forgejo has no API for a reply inside an existing thread. Reply on the server.
- https only, one Forgejo server per profile.
- Lists stop after twenty requests: 1,000 pull requests or repositories at the
  server's default page size.

## Issues, milestones, releases — GitHub and Forgejo

Browse issues and open a full issue tab: body, comments, labels, assignees,
milestone, Projects v2 fields, close/reopen, and **create a branch for this
issue** (with AI naming). Milestones show progress and their issues. Releases
are browsable with a changelog page.

**Linked pull requests** answers "is someone already fixing this?": the PRs
that will close the issue, or closed it — a `Closes #N`-style keyword or a
manual link in GitHub's *Development* box — open first, then merged, then
closed. A PR that merely *mentions* the issue is deliberately left out, and so is
anything past the first 50. One in this repository opens in a PR tab; one from
another repository opens in the browser. A token that cannot read the
repository's pull requests (a fine-grained token without *Pull requests: read*)
gets a quiet "couldn't load" instead of a wrong "none".

On a [Forgejo](#forgejo) server the same lists and pages work, with the
profile's Forgejo token. Two things are GitHub's alone: Projects v2 fields stay
empty, and the linked pull requests section is not shown. Releases list the
most recent ones, not the whole history.

## Waiting for your review

In the sidebar's pull request list, a 👁 marks the PRs where **you** are a
reviewer who has not answered yet — on GitHub, GitLab and Forgejo alike. Who
"you" are is asked of the host with the profile's credential and remembered for
ten minutes. A token that cannot read its own user (no `read:user` on Forgejo,
for example) marks nothing.


![Pull requests waiting for your review, marked with an eye](../screenshots/pr-awaiting-review.webp)

With **Settings → General → Desktop notifications** on, a GitLab, Forgejo, Azure DevOps
or Bitbucket pull request that *starts* waiting for you raises one; clicking it opens the PR page. The
first look at a repository only takes note of what is already waiting, so
opening the app does not replay a backlog. GitHub's review requests are left to
its notifications inbox, below, which already announces them.

## Notifications — every integration

One page for everything that wants your attention, whichever host it came
from, so you do not have to open each integration to find out. Above the list,
a row of badges — one per integration the profile is connected to, plus any
that has something to show — counts what each one holds; clicking a badge
filters the list to it, **All sources** brings the rest back.

The list comes in three groups, the ones that need you first: **Waiting for
your review**, **Your pull requests** — what changed in the ones you opened —
and **Other**, which can wait. An empty group is not shown.

[AI reviews](ai-reviews.md) that ended and you have not opened come first, in a group
of their own. They belong to no host, so filtering by one hides them.

| Integration | What lands on the page |
|-------------|------------------------|
| GitHub | The whole inbox — review requests, mentions, CI activity — across every repository, marked read on GitHub |
| Forgejo | The active profile's server inbox, marked read on that server |
| GitLab, Azure DevOps, Bitbucket | Pull requests waiting for your review, and news about the ones you opened — approved, changes requested, merged, closed — across the repositories in your tabs |

Opening a row marks it as read, and so do **Mark all read** and the row's own
**Mark as read**. **Remove from the list**, for news about your own pull
requests, is in the row's **…** menu; the
**Unread** and **All** filters hold for every host. GitHub and Forgejo keep the mark
themselves. GitLab, Azure DevOps and Bitbucket have nowhere to keep it, so the app
does, on this computer (for news, until the app closes): opening the pull request from anywhere in the app counts
too. A review request you have seen becomes unread again when new commits arrive, or
when you are asked again after answering. Seen is not answered: it stays under
**All**, and keeps its 👁 in the sidebar, until you review it. The bell in the
title bar is always there, and its badge counts the inbox's unread plus the unseen review requests and news from the
other hosts. One click on it shows the notifications; another closes them and goes
back to what you were looking at. The GitHub and Forgejo inboxes are read when the app opens, every
five minutes (or at the automatic fetch interval, when that is longer) and when
you come back to the window, at most once every 30 seconds. Optional desktop notifications fire when a review is requested or
CI finishes.

**News about your own pull requests.** Each time a repository's list is read,
your open pull requests are compared with the last read: a reviewer who has
just approved or asked for changes is news, and so is one of yours that left
the open list — the host is asked once whether it was merged or closed. On
GitLab, Azure DevOps and Bitbucket that news lands on this page (**Remove from the
list** takes a row out once seen); with desktop notifications on, each one also raises a desktop
notification — on GitHub and Forgejo too, for the repositories you have
opened, since their inboxes do not announce these.

**Opening one.** Clicking a pull request's row — or its desktop notification —
opens it [inside the app](pull-requests.md); the row's **…** menu copies its link
or opens it on the host instead. An inbox covers repositories you may not have here:
the app looks for a clone with a remote of that repository (a fork's `upstream`
counts) among the open ones, the tabs of every workspace and the recent ones, and
when there is none the browser opens, saying why. Issues, releases and the rest
open in the browser.

The limits: GitLab, Azure DevOps and Bitbucket expose no inbox this app reads,
so their rows come from the pull request lists. Repositories in a tab are read
whether or not you have opened them — the unopened ones every five minutes at
most, one request each — but a repository in no tab is not watched. On
bitbucket.org, whose list does not name the commits, any later activity makes a seen
review request unread again. News is
noticed only while the app runs, from the second read on: the first read of
each repository just remembers where things stand, so opening the app does
not replay old approvals, and what happened while it was closed shows as the
state it left (a merged PR is simply gone from the list). Forgejo does not say *why*
you were notified, so its rows carry no reason, and they never raise a desktop
notification — that is decided by the reason.

**Refresh** asks every host again: the inboxes, the open repositories and the
ones in your tabs not opened yet. The button turns until the last of them
answers; after 30 seconds it is given back, and late answers still show up. When
a host fails, the page keeps the rows it had and says which one and why:

![A host that did not answer, named above the notifications](../screenshots/notifications-host-failed.webp)

- **Could not read** — the network, the token or the host itself, with the
  repositories it happened for. Their rows are the ones from the last good read.
- **Did not say who you are** — the list arrived, but the token could not be
  matched to your account, so new review requests cannot be told apart. On Azure
  DevOps this is asked per organization. A host that refused is asked again
  after a minute, so access you have just been given shows on the next Refresh.

## Tokens

Per-profile tokens for multiple accounts or orgs, stored with your OS keychain.
GitHuttBr can also borrow whatever your **git credential helper** already holds,
so an org you have already authenticated for often needs no setup at all. See
[Security & secrets](security.md).

Each profile **links its own account**. In Settings → Connected accounts, **Link to the
profile** looks for a login already on the machine — git's credential helper,
then the **GitHub CLI**'s active account, then the helper's own sign-in window
— and ties that account to the profile. Nothing is shared implicitly: a new
profile starts disconnected, and an account another profile already linked is
refused. To link a second GitHub account, add it to gh (`gh auth login`), make
it active (`gh auth switch`) and sign in from the other profile — or paste that
account's token. Git never asks for a username and password on a terminal.

The page says whether the connection is the profile's token, its link to git's
helper or its link to the GitHub CLI, and **Disconnect** undoes it for this
profile only: a token is cleared (it stays valid on the host until you revoke
it there), a link is dropped (the login stays in gh or the helper).

### Checking a token

Every token you type — on a provider's tab or on a server row (GitHub
Enterprise Server, self-managed GitLab, Bitbucket Data Center) — is checked by
asking the host who it belongs to. The answer is one of three, and they mean
different things:

| What you see | What happened | What to do |
|--------------|---------------|------------|
| The account, with its picture | The host accepted the token | Nothing |
| **Red** — *… refused this token* | The host answered and turned it down (401 or 403): the token is wrong, expired, or lacks a scope it needs | Create a new token and paste it over the old one |
| **Amber** — *Couldn't reach … to check this token* | No verdict: offline, DNS, TLS or a proxy failed, the request timed out, the server answered 5xx, or the host rate-limited the check | **Retry** when the network or the server is back |

![The amber note when the server could not be reached to check a token](../screenshots/token-check-unreachable.webp)

**A refused token stays saved.** The check never deletes what you typed: a
token can be refused for a reason that passes (an SSO session to re-authorize,
a scope added on the host a minute later), and clearing it would lose the
token for good. Until you replace it, anything that uses it — fetch, push, the
pull request list — fails the same way. An amber note says nothing about the
token at all; it may well be fine.

The limits: the check reads only the account (and, where the host offers it,
its organizations). A token that signs in but lacks a scope a later action
needs — creating a pull request, reading CI — is only found out by that action.
GitHub answers a rate limit with a 403 as well; the app tells it from a refusal
by GitHub's rate-limit headers, so a limit without them would read as refused.

The host's API — pull requests, issues, CI — and git's own fetch, pull and
push over https both use the profile's token or linked account: the profile
the repository is [bound to](profiles.md#per-repository-binding), else the
active one. A repository's hosting actions always run as its bound profile,
whichever profile is active. The credential
reaches git for that one command, scoped to the remote's host, and is never
written to `.git/config`. A profile with neither leaves git to its own
credential helper. Azure DevOps, GitLab and Bitbucket link through git's
credential helper — Git Credential Manager keeps several accounts per host — or
take a token per profile. A link names one account per provider, so
organizations that need different accounts take one profile each.

**See also:** [Stacked branches](stacks.md) · [AI features](ai.md)
