---
title: AI reviews
category: AI
order: 83
summary: Have the AI review a pull request, a branch or uncommitted changes, keep every review, and publish what you agree with.
keywords: ai review code review pull request branch uncommitted history background running rounds publish comments tag author mention request changes model template rules import markdown .reviews verdict blocking findings bell
---

# AI reviews

A review is worth more when it is thorough, and a thorough one takes minutes. So
it runs **in the background**: start it, go do something else, and come back to a
list of findings that is still there tomorrow. Nothing reaches the pull request
until you read it and publish it.

It needs [an AI set up](ai.md#getting-started). The changes are sent to the
account chosen for **PR review** in [Model per task](ai.md#model-per-task).

## Starting one

![A new review: what to review, the review model and the language the project asks for](../screenshots/ai-review-new.webp)

| From | What happens |
|---|---|
| **Review with AI** on a pull request | Starts at once, with the model set for that repository |
| **+** in the sidebar's **AI reviews** section, or **New review** on the page | Pick a pull request, a branch against another, or your uncommitted changes, and the review model |
| A branch's or pull request's menu, or the command palette | Opens the page; the menus fill the form for you |

**Language of the review** starts on *Automatic*, which uses the language your
project asks for and shows which file said it. The first that says one wins:

1. `language` in the project's `.claude/settings.local.json` or
   `.claude/settings.json`.
2. An instruction such as *Always respond in English* in the project's
   `CLAUDE.local.md`, `CLAUDE.md`, `.claude/CLAUDE.md` or `AGENTS.md`.
3. The `settings.json` and then the `CLAUDE.md` of your own Claude folder
   (`~/.claude`).
4. The language in **Settings → AI → Review**.

Pick another and it is kept for that repository, also for the reviews that start
at once. Pick *Automatic* to go back. Your own Claude files are read only on this
computer, to find the language: their text is not sent by this.

Uncommitted changes leave out new files git does not track yet. Stage them to
include them.

## While it runs

![A review under way: its parts, and the status bar saying which one it is on](../screenshots/ai-review-running.webp)

A large change is read **in parts**, one after the other, so the AI reads all of
it rather than the first pages. You can change tab, close it, or go to another
repository: the status bar shows which part it is on, and the bell tells you
when it ends. Two reviews run at a time; the others wait in line.

Each part is saved as it is answered. If a review stops — you cancel it, your
plan runs out, the AI does not answer, the app closes — **Continue** goes on from
the part it was on, with the account chosen for reviews at that moment.

## Where the reviews are

![A pull request's AI reviews tab, with its rounds](../screenshots/pr-ai-reviews.webp)

- **The pull request's AI reviews tab**, beside Conversation and Checks. It
  carries a mark while a review runs and when one is ready, and holds every
  round of that pull request.
- **The AI reviews section of the sidebar**, after Pull requests: the newest
  review of each pull request or branch.
- **The AI reviews page**, with the whole history of the repository.

The last 200 reviews are kept, on this computer only. They are not shared with
your team, and another computer does not have them.

## Reading a review

![A finished review: the verdict and the findings, each on its line](../screenshots/ai-reviews.webp)

Each finding is **blocking**, **important** or **minor**, and sits on a real line:
the AI can only cite lines it was shown, and one that cites anything else is
dropped. The verdict comes from the findings, not from the AI's opinion: any
blocking one means *Fix before merging*, any important one *Worth adjusting
before merging*, otherwise *Ready to merge*.

Reviewing the same pull request again makes a new **round**, which checks each
point of the last one and says whether it was fixed or is still open.

### The whole review as one document

**Copy as Markdown**, **Save as a file** and the `.reviews` folder give the
document the screen shows, made to be read or pasted without the app:

| Part | What it holds |
|---|---|
| **PR general comment** | Ready to paste. Only when there is a pull request, and only in the file: on the screen it is in **Publish to the PR** |
| **Changes overview** | How much was read and what the change does, the verdict, and the blocking 🔴, important 🟠 and minor 🟡 points by name |
| **Files checked** | Each file that was read and how it came out |
| **The round before and Done well** | How each earlier point stands, and what was done well ✅ |
| **One block per finding** | The file and lines, then **Problem**, **Scenario** and **Suggestion**, enough to be read alone. When there is some, also what is left to confirm and where else it happens |
| **Minor** | The small points together, in one list |

In the file, a place is a link that opens it at the line, in an editor that has the
repository as its folder. Other places a finding names become links only when the app
found them; a line past the end of its file loses its number.

It always says that no build or test was run. For a local branch it counts the
commits and names those the base already has under another hash, such as a
cherry-pick. The AI is told about them, so it can leave their problems aside.
Changes not committed yet get a verdict about the commit, not the merge.

A review made by an older version shows in this format too, without the parts it did
not keep, such as the files checked. **Continue** adds them for the parts still to read.

The verdict is **only a notice**. It shows beside the merge checklist, and
neither allows nor stops the merge.

## Publishing to the pull request

![Publishing a review: the comments as they will read, and how they go](../screenshots/ai-review-publish.webp)

**Publish to the PR** shows the comments as they will read. Untick the findings
you do not agree with, edit any text, and choose how they go:

| Option | What it does |
|---|---|
| **General + one comment per line** | A summary in the conversation, and each finding on its line |
| **One comment** | The whole review in one text |
| **Keep in my review** | Joins your own pending comments, to send together later. It stays until the app closes |
| **Tag who opened the PR** | Puts their @name in the general comment, so the host notifies them |
| **Send as "Request changes"** | Ticked when something is blocking. Not offered on your own pull request |

If new commits arrived since the review, the page says so. A finding follows its
line when the line moved; when the line is gone, it goes whole in the general
comment. If the host refuses halfway, publishing again sends only the rest.
You can leave the page while it goes. If the app closes in the middle or no
answer comes, the page says that part may be there already: check the pull
request before publishing again.

A branch or uncommitted changes have no pull request to publish to: copy the
review as Markdown or save it as a file.

## How the AI reviews

![Settings, AI, Review: the review models](../screenshots/settings-ai-review.webp)

The repository's rules are its `CLAUDE.md` and `AGENTS.md`: the ones at the root and
those in the folders of the changed files, as they are on the branch you have open.

**Settings → AI → Review** holds the **review models**. Three come ready:

| Model | For |
|---|---|
| **Full** (the default) | Reads everything; for each function that changed, follows what it calls and who calls it; for each value it reads, every place that writes or removes it; checks the repository's rules; and compares with the round before |
| **Quick** | The first parts of the change, only for bugs. Costs less |
| **Security only** | Exposed passwords, permissions and unchecked input |

Change any of them, or **Duplicate and edit** to keep the original. **Back to the
original** undoes your changes to a ready-made one. In each model you set:

- **What the AI should do** and **What to look for**.
- **Your team's rules**, one per line, sent with every part. **Import from a .md
  file** makes a new model with the file's text as its rules.
- **How the AI should answer**: the text of the general comment and of each
  finding. The app fills in what is between braces, such as `{verdict}`, and
  leaves out a line whose parts are empty. The general comment is used only for a pull
  request; the overview of the document always keeps its own form.
- **Where to use it**: every repository, or only some.

**My rules** are your own, for every model and every repository, on top of the ones
above. They are sent exactly as you typed them, and nothing is taken from your other
files, so leave out names you would not send. Untick **Use my rules in reviews** to
keep the text and send none of it, also when a stopped review goes on.

For every model, you choose the **language when the project does not say one** and whether each one is
also saved in the repository's `.reviews` folder, one file per round. Saving is on
from the start; untick it to keep reviews only in the app. The folder is kept out of
git through `.git/info/exclude`, on this computer only.

## Limits

- **It can be wrong, and it can miss things.** It does not run the code or the
  tests.
- **The language is found only in a clear instruction**, in English or Portuguese. A
  file that orders two different ones counts as saying none. Reviews are written in
  English or Brazilian Portuguese only.
- **Files not sent:** lock files and other generated ones, files with no text to
  compare, and files that may hold secrets, such as `.env`. The review lists them.
- **At most 40 parts.** What is past that is listed as not reviewed. Without
  *Read every changed part*, the limit is 5.
- **How much it sees outside the change** depends on the account. Claude Code
  can read files in your folder, which may be on another branch. It cannot run
  commands, and the app tells it to refuse files that may hold secrets, but no
  such block is perfect. The other CLIs and API keys never see the folder: they
  get a search of where the changed functions and stored keys are
  used, 12 names per part at most.
- **It costs one request per part**, plus one for the summary. A monthly limit
  with *Pause at the limit* also stops reviews.
- **Tagging** uses each host's own way of writing a mention. Whether the person
  is notified is up to the host and their settings.

**See also:** [AI features](ai.md) · [Pull requests](pull-requests.md)
