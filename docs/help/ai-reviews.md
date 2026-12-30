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
the part it was on, with the account chosen for reviews at that moment. The review says
why it stopped; when a Claude plan ran out, also when its limit resets, if Claude says it.

## Where the reviews are

![A pull request's AI reviews tab, with its rounds](../screenshots/pr-ai-reviews.webp)

- **The pull request's AI reviews tab**, beside Conversation and Checks. It
  carries a mark while a review runs and when one is ready. Each round has its
  button, and is read, published, copied or deleted right there.
- **The AI reviews section of the sidebar**, after Pull requests: the newest
  review of each pull request or branch.
- **The AI reviews page**, with the whole history of the repository. Search it by
  pull request, branch or author, or show only the ready or the pending ones.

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

**Delete** removes a round from the app, after asking. It cannot be undone. Its file in
`.reviews`, when there is one, stays.
Comments already published stay on the pull request.

### Finding your way in a long one

The actions and the filters stay at the top while the findings scroll. On a branch
or uncommitted changes there is no pull request, so there is nothing to publish.

| Use | To |
|---|---|
| **Blocking**, **Important**, **Minor** | Show only those. The numbers count what the search and the file leave |
| **Search this review** | Find a word in a title, a path or the text. Accents and capitals do not matter |
| **All files** | Show one file's findings |
| The list at the side, and its arrows (on the AI reviews page) | Go to a finding, or to the previous and next ones on screen |
| **See in the diff** | Open the pull request's Files tab on that line. Without a pull request, the button opens the file in your editor, if you set one |

Minor findings start folded. The filters change only what you see: what is ticked is
published, on screen or not. A finding you unticked is struck through in the list.
If new commits moved the line since the review, **See in the diff** may land beside
it, and when the diff no longer has the line it opens the file at the top.

### The whole review as one document

**Export** (**Copy as Markdown** or **Save as a file**) and the `.reviews` folder give
the whole review as a document, made to be read or pasted without the app:

| Part | What it holds |
|---|---|
| **PR general comment**, or **Changes overview** without a pull request | How much was read and what the change does in one sentence, the verdict, and the blocking 🔴, important 🟠 and minor 🟡 points by name |
| **Files checked** | Each file that was read and how it came out. With more than 10 files that have nothing to point out, those are only counted |
| **The round before and Done well** | How each earlier point stands, and what was done well ✅ |
| **One block per finding** | The file and lines, then **Problem**, **Scenario** and **Suggestion**, enough to be read alone. When there is some, also what is left to confirm and where else it happens |
| **Minor** | The small points together, one line each, numbered inside their group: 10.1, 10.2, 10.3. Their code and tables stay on the screen |

In the file, a place is a link that opens it at the line, in an editor that has the
repository as its folder. Other places a finding names become links only when the app
found them; a line past the end of its file loses its number.
A file goes by its name alone, or by its whole path when the review speaks of another
with the same name.

The copy button of a finding gives its block, ready for a comment on its line. The
overview keeps up to 6 things done well; the screen has all of them.

It always says that no build or test was run. For a local branch it counts the
commits and names those the base already has under another hash, such as a
cherry-pick. The AI is told about them, so it can leave their problems aside.
Changes not committed yet get a verdict about the commit, not the merge.

A review made by an older version shows in this format too, without the parts it did
not keep, such as the files checked. **Continue** adds them for the parts still to read.

The verdict is **only a notice**. It shows beside the merge checklist, and
neither allows nor stops the merge. **See it in the review** leads to the blocking
points.

## Publishing to the pull request

![Publishing a review: the comments as they will read, and how they go](../screenshots/ai-review-publish.webp)

Read the round, untick the findings you do not agree with, and use **Check and
publish** at the foot of the tab (**Publish to the PR** on the AI reviews page).
It asks how to publish and shows the comments as they will read:

| How | What goes | Good for |
|---|---|---|
| **Whole review** | One comment in the conversation, with everything | Reading it in one go, or keeping it on record |
| **Separate comments** | A summary in the conversation with the minor findings together, and a comment on the line of each blocking or important one | Fixing: each one is answered and resolved on its own |

The foot of the page counts what goes. **Edit** changes any text before that. Changing
how to publish writes the general comment again, and asks first if you had edited it.
Once published, the pull request opens on its conversation. The general
comment is titled with what the change does, then the verdict; each finding's block reads
as in the copied review.
Each keeps its number when others are left out. Files are named without a link, as the
copy's links open in an editor, not on the host.

| Option | What it does |
|---|---|
| **Tag who opened the PR** | Puts their @name in the general comment, so the host notifies them. Azure DevOps and bitbucket.org tag by an internal id: the app shows the name and writes the id as it sends |
| **Send as "Request changes"** | Ticked when something is blocking. Not offered on your own pull request |
| **More actions → Keep in my review** | Sends nothing: what you chose joins your own pending comments, to send together later. It stays until the app closes |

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
- **How the AI should answer**: the text of the **General comment** and of **Each
  finding**, one at a time, when you want another than the review's own. Click a field,
  such as `{verdict}`, to put it where the cursor is; the marked ones are in the text
  already. In a heading, `{summary}` is only its first sentence and `{verdict}` comes with
  its colour mark; what a heading says is left out of `{overview}`. The preview beside it shows a made-up review with your text. The app leaves
  out a line whose fields are empty, and warns of a name it does not know. Fields work
  under their English and Portuguese names, whatever the app's language. The general comment is used only for a pull
  request, when you publish; the document always keeps its own overview.
- **Where to use it**: every repository, or only some.

![The format of the general comment: its fields as buttons, and the preview beside the text](../screenshots/settings-ai-review-format.webp)

**My rules** are your own, for every model and every repository, on top of the ones
above. They are sent exactly as you typed them, and nothing is taken from your other
files, so leave out names you would not send. Untick **Use my rules in reviews** to
keep the text and send none of it, also when a stopped review goes on.

For every model, you choose the **language when the project does not say one** and whether each one is
also saved in the repository's `.reviews` folder, one file per round. Saving is on
from the start; untick it to keep reviews only in the app. If the
project's `.gitignore` does not have the folder, the app adds `.reviews/` to it, and
that line shows among your changes, to commit once. A project that keeps the folder in
git on purpose, with `!.reviews/`, is left as it is.

The app keeps its own record of each review too, as the screens and **Continue** need
it: what was published is only there. A finished one takes tens of kilobytes.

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
