

## [4.106.1](https://github.com/StarleyDev/githuttbr/compare/v4.106.0...v4.106.1) (2026-12-30)

### Bug Fixes

* **ai:** say why the AI stopped instead of showing raw data ([bba7312](https://github.com/StarleyDev/githuttbr/commit/bba7312480251de4bacceb8187aa0347f1bcc359))
  - A used-up plan says so, and when it resets. A signed-out account, no credit, an overloaded provider and a missing or slow command have their own message.
  - An AI review stopped by the 5-hour or weekly limit is marked as a plan limit, not as an error.
* **ai:** title the published review, tag its author and group the minor findings ([578e139](https://github.com/StarleyDev/githuttbr/commit/578e139c211114ee2e9a66503cfde1cce81ef712))
  - The general comment opens with what the change does and the verdict, as headings.
  - The author shows by name instead of an id on Azure DevOps and bitbucket.org, also in the comments of the pull request.
  - The minor findings go together in the general comment, numbered 10.1, 10.2 and so on, instead of one comment each.

## [4.106.0](https://github.com/StarleyDev/githuttbr/compare/v4.105.0...v4.106.0) (2026-12-30)

### Features

* **ai:** read, publish and delete AI reviews inside the pull request ([ea6ff54](https://github.com/StarleyDev/githuttbr/commit/ea6ff543015ba16d44a11a70792ee2d55c412df7))
  - The AI reviews tab shows each round whole, with its findings, filters and actions.
  - Publish the whole review as one comment, or a summary with a separate comment on each line.
  - The notice beside the merge checklist leads to the blocking points.
  - Search the findings of a review, or show only the blocking, important or minor ones, or one file's. A list beside them goes to each.
  - See in the diff opens the pull request on the finding's line. Each finding can be copied and folded.
  - Settings → AI → Review: write the general comment and each finding by clicking their fields, with a preview beside the text. Formats written before still work.
  - The app adds the `.reviews` folder to the project's `.gitignore` when no rule there decides it.
* **ai:** write reviews as one report and add your own rules ([d79765a](https://github.com/StarleyDev/githuttbr/commit/d79765a6893d2301fc06e01b2d2a8e7b2242c1d6))
  - One overview, ready for the pull request's general comment, has the verdict, the points by severity and a table of the files checked. Each point says its lines, the problem, the scenario and the suggestion.
  - Other places a point names are looked up before they become links.
  - Publish to the PR sends the same text: the overview as the general comment, and each point's block on its line.
  - Reviews made before show in this format too.
  - Add your own rules to every AI review, in Settings → AI → Review → My rules. Only the text typed there is sent, and one switch turns it off.

## [4.105.0](https://github.com/StarleyDev/githuttbr/compare/v4.104.0...v4.105.0) (2026-12-29)

### Features

* **pr:** choose a compact or a two-column create pull request window ([0a1a5bb](https://github.com/StarleyDev/githuttbr/commit/0a1a5bbf9c2a012fc5b01e6b0d4ede27df8fd85a))
  - The window is tighter: the description starts small and grows with its text.
  - Settings → Appearance → Theme offers one column, or the comment beside the description.
* **pr:** comment on the linked work item or issue when a pull request is created ([83fafd7](https://github.com/StarleyDev/githuttbr/commit/83fafd729cc00cfc4d6979943fa2ad21bf1f524e))
  - Works for work items on Azure DevOps and for issues on GitHub, GitLab and Forgejo. It is off until you tick it, or turn it on in Settings → Git & sync → Pull request review.
  - The text comes from a template with fields such as the link, the title and the branches. A repository can have its own.
  - A comment the host refuses never costs the pull request: the text waits on its page, to send again, copy or discard.
* **settings:** show any appearance choice in the preview on hover ([bee73ba](https://github.com/StarleyDev/githuttbr/commit/bee73ba25cda8104403272e1be6cf929707f274b))
  - Rest the pointer on spacing, tabs, panels, switches or fonts, or reach them with the keyboard, to see them before picking. Nothing is saved until you click.
* **settings:** show every appearance choice in the live preview ([6859cfb](https://github.com/StarleyDev/githuttbr/commit/6859cfb9060871793e94e22632db9094bf2db2c8))
  - The sample now has the tab strip, the sidebar's sections, an open file, commit dates, author pictures and the icon colors.
  - An option that matters only in some situation sets it up: many tabs, a commit being split, the release notes in Mission control.

## [4.104.0](https://github.com/StarleyDev/githuttbr/compare/v4.103.0...v4.104.0) (2026-12-28)

### Features

* **pr:** show each pull request's progress while several are closed ([72ae71f](https://github.com/StarleyDev/githuttbr/commit/72ae71f539399e1c2524163e8281dceb0d193976))
  - The bar fills up with the count. Each row shows a spinner, then a check, or a cross when the host refused it.
  - The status bar keeps the count on every screen, for an Undo too.
  - Cancel waits for the end: it only leaves the selection, and never stopped the change.

### Bug Fixes

* **ai:** check ignore rules under a folder that became a file ([eb2c37b](https://github.com/StarleyDev/githuttbr/commit/eb2c37baa7c581692580dab06c612d6395952017))
* **ai:** do not offer Explain while a file's values are masked ([0ee7cd3](https://github.com/StarleyDev/githuttbr/commit/0ee7cd3d385c9570c888f3b2d365532eda83e26e))
  - Explain sent the whole file, with its values, even while the screen hid them.
  - A renamed file is judged by its old name too, and a colour or diff tool set in your git config no longer changes what the app reads.
  - One file behind a symbolic link no longer stops the chat or the wiki.
* **ai:** keep ignored and secret files out of what the AI reads ([39330b3](https://github.com/StarleyDev/githuttbr/commit/39330b3d84793b817a852b7eb17ed81089dbb207))
  - The repository chat checks every file of a commit it reads, deleted and renamed ones too. A commit could carry an ignored file, or a .env under a folder with an accent.
  - The commit message, the pull request description, an explained change and composed commits name a file that may hold secrets and leave its content out.
  - The wiki leaves out what an ignore rule covers, even when git still tracks it.
  - The code search, the TODO list and Split commit show names with an accent as they are, and the search finds text in files with Windows line ends.
* **pr:** keep the mark of a refused pull request on screen ([70f852b](https://github.com/StarleyDev/githuttbr/commit/70f852b3613815ae1e34f63a0d40d3fc99a61b82))
  - When none could be changed, the mark went at once; it now stays for a moment.
  - Cancel says why it waits, and a screen reader hears how each row went.
* **pr:** say that none could be changed when all were refused ([3eac6eb](https://github.com/StarleyDev/githuttbr/commit/3eac6ebd96b500a8412016a94358abe557701cf0))
* recognise files with an accent in the name everywhere ([97136db](https://github.com/StarleyDev/githuttbr/commit/97136dba7373678440e679bfaf9cdbc8a084bf22))
  - An ignored file that git still tracks is no longer read by the repository chat.
  - The Time machine opens each version of the file.
  - The LFS warnings and locks, a submodule's pinned commit and the list of files to remove from the history match the name too.
* **settings:** ask before erasing the analytics or the operation log ([d3e92ec](https://github.com/StarleyDev/githuttbr/commit/d3e92ec0ba3a94560c28742387d3cb48c835bb7a))
  - A shorter history period asks too, when it would erase days already recorded.
  - A code block left open in an AI review is closed when its text has Windows line ends.

## [4.103.0](https://github.com/StarleyDev/githuttbr/compare/v4.102.1...v4.103.0) (2026-12-28)

### Features

* **ai:** keep AI reviews and publish them to the pull request ([a395bd5](https://github.com/StarleyDev/githuttbr/commit/a395bd5ff785307fbf414f5420a94b0a7dfb4073))
  - Have the AI review a pull request, a branch or your uncommitted changes in the background. Close the tab or go to another repository: the review goes on, and the bell says when it is ready.
  - The last 200 reviews are kept on this computer, in the pull request's AI reviews tab, in the sidebar and on a page of its own. A new round says which points were fixed.
  - Publish what you agree with: one comment per line, a single comment, or kept in your own pending review. Nothing is sent before you say so.
  - Settings → AI → Review holds the review models: Full, Quick and Security only, or your own, with your team's rules.
* **ai:** write reviews as a sectioned document and follow every change further ([db2fc35](https://github.com/StarleyDev/githuttbr/commit/db2fc356dfeacd2432316e0adcd43a2bc63b6ac8))
  - The full review checks what each changed function calls, who calls it and who writes the values it reads, and reads the rules of the changed folders.
  - Copied, saved or in .reviews, a review is one document, with a block per finding to paste on its line.
* **ai:** write reviews in the language the project asks for ([e66a2b0](https://github.com/StarleyDev/githuttbr/commit/e66a2b0ef7be1b62ae43e5a8990968430c928df5))
  - The language comes from the project's Claude settings or CLAUDE.md, and New review shows where it was found. Pick another and it is kept for that repository.
* **pr:** close several pull requests or move them to draft ([9496330](https://github.com/StarleyDev/githuttbr/commit/94963309cf0cdac578291c5921fe19b3c14cb4c2))
  - Select, on the pull request list and in Mission control, now closes the picked ones or moves them to draft. It asks first, names each one, and can be undone where the host allows it.
  - Esc on a confirmation no longer reaches the page under it.
* **pr:** copy any comment as Markdown ([69c60f1](https://github.com/StarleyDev/githuttbr/commit/69c60f16ed7871a1e2e2b6a1e99a3d8920411379))
  - An icon on every comment copies its source, with the lists, links and code blocks.
* **settings:** show every section as a card with its options as rows ([529b874](https://github.com/StarleyDev/githuttbr/commit/529b874c5842361a5993d8513a322a1d5f4b9bff))
  - The side menu says what each area holds, with the search on top. An option's text stays on the left and its control on the right.
* **ui:** keep the action buttons at the right, the main one last ([a178dd9](https://github.com/StarleyDev/githuttbr/commit/a178dd959da1ed035647f4374c2bdfbf75a57678))
* **ui:** take the Settings cards to the other screens ([ed37f88](https://github.com/StarleyDev/githuttbr/commit/ed37f887bedd7cecfbdc1ce40bbdc22b28fa4d58))
  - Repository settings, notifications, the first-run wizard and the dialogs with several options have the same look.

### Bug Fixes

* **pr:** keep the focus where it is after a line comment is sent ([fbe2b85](https://github.com/StarleyDev/githuttbr/commit/fbe2b857473d5d61af6b3b3f90430e8e6e1736cf))

## [4.102.1](https://github.com/StarleyDev/githuttbr/compare/v4.102.0...v4.102.1) (2026-12-28)

### Bug Fixes

* **ai:** color the plan limits by how much is used ([534c8c6](https://github.com/StarleyDev/githuttbr/commit/534c8c67d10c0d0f38dde5bb076a3cc0b99b9b45))
  - The rings in the title bar and the bars go from green to blue, yellow, orange and red as a limit runs out, for Claude and Codex alike. The monthly spending limit follows the same colours.
  - A plan with a limit for one model gets a third ring, for the model limit closest to its end.
* **appearance:** make Compact the default spacing, and show the choice in the live preview ([73818b7](https://github.com/StarleyDev/githuttbr/commit/73818b798e88d1c943a2331e35fb46ef9eab7637))
  - 4.102.0 opened every install in Comfortable. Compact is the default again, and this version moves everyone to it once; Comfortable stays in Settings → Layout.
  - The live preview in Settings draws the toolbar and the sidebar in the spacing you pick, so the difference shows before you leave the page.
  - The title bar's buttons sit side by side, which leaves more room for the tabs.
* **notifications:** let the bell close the notifications it opened ([6c52fe5](https://github.com/StarleyDev/githuttbr/commit/6c52fe51c98cd178d2c0c4aefb10d4d75a6ff19a))
  - One click on the bell shows the notifications; the next closes them and goes back to what you were looking at.

## [4.102.0](https://github.com/StarleyDev/githuttbr/compare/v4.101.0...v4.102.0) (2026-12-28)

### Features

* **appearance:** use the system font, or any font installed on the computer ([32c45ce](https://github.com/StarleyDev/githuttbr/commit/32c45ceadd89f0b059fa9de068f42e7b9991b38f))
  - Fonts & icons gains a System option and a list of the installed fonts, for the interface and for code.
  - It says when a chosen font is missing on this computer, or when a code font does not give every character the same width.
* **layout:** more room on the main screens, a pull request checklist and a guided AI setup ([f7f10ff](https://github.com/StarleyDev/githuttbr/commit/f7f10ff973cf2cabe052c21d4bf5218f92b43e12))
  - Spacing, in Settings → Layout, switches between Comfortable (the new default) and Compact, which keeps the dense rows and the toolbar's order. In Portuguese, the toolbar now says Buscar, Puxar, Enviar and Guardar.
  - The toolbar says what is waiting to be pushed, and leaves Redo, Pop and the repository's settings under More.
  - The sidebar says what each section is for, which branches are only on this computer and what is left to push or pull.
  - A commit's panel has buttons to branch from it, to revert it and to open the full menu.
  - Secondary text in the built-in themes has enough contrast to be read.
  - Start, in Settings → AI, opens a step-by-step setup with three choices — a subscription, an API key or a model on your computer — each asking only for what it needs, with a test before it is put in use. The page still opens on your providers.
  - A pull request says what is left to merge, in one list: reviews, checks, open conversations and conflicts, beside the conversation, with your review in a card of its own.
  - Merge, Approve, Request changes and moving to or from draft ask first, so a stray click sends nothing; the merge question lists what is still open.
  - On GitHub and Forgejo, a reviewer who asked for changes can be asked again.
  - Notifications are grouped by what needs you: reviews waiting for you come first, then your own pull requests, then the rest; each row says in words what happened.
* **pr:** ask before sending a review or requesting a new one ([c32cd88](https://github.com/StarleyDev/githuttbr/commit/c32cd882235df59b2d7bd52d6b257f6a9abe9d07))
  - Send review says how many line comments go along, and asking a reviewer to look again names who will be told.
* **settings:** turn Settings into a page with areas, live preview and AI usage ([ddb96b0](https://github.com/StarleyDev/githuttbr/commit/ddb96b0a52d705c73f57aef1606a1ef49d6b2af1))
  - Settings opens as a centred page tab with six areas, each with its pages as tabs with icons, and Appearance shows a live preview beside the options.
  - SSH keys and hosts have a page of their own: which keys exist, which one the agent holds, and a test per host.
  - AI gains Grok, usage and cost by account and by task, and a monthly limit that can pause paid calls.
  - A Claude or Codex subscription shows what is left of its plan, in Settings and as a ring in the title bar, read from the CLI you are signed in to. "Pay with" switches an account between the subscription and an API key.
  - A disabled switch no longer paints its hidden checkbox over the card.

### Bug Fixes

* **notifications:** remember what was seen on GitLab, Azure DevOps and Bitbucket ([1f43947](https://github.com/StarleyDev/githuttbr/commit/1f43947c961927b983d23c328ce9784c80e6ab1c))
  - Opening a review request, or news about your pull request, marks it as read, wherever in the app it was opened from; it leaves the bell's count and moves to All.
  - A review request stays under All until you answer it, its mark survives a restart, and new commits or being asked again make it unread again.
  - Mark all read and the Unread filter now cover these hosts too.
* **notifications:** wait for every host, and say which one could not be read ([4527e0c](https://github.com/StarleyDev/githuttbr/commit/4527e0c7e1146bb2c80a840347a26ceba796df7a))
  - Refresh turns until every host answers, instead of stopping with the inboxes while Azure DevOps was still on its way; a press during another read is no longer dropped.
  - A host that fails is named above the list, with the repositories and the reason, and the rows it had stay.
  - One Azure DevOps organization refusing the token no longer hides the review requests of another, and a refusal is asked again after a minute.
  - The bell and the page share the same rows, so the count survives leaving the page, and a slow answer never replaces a newer one or another profile's.

## [4.101.0](https://github.com/StarleyDev/githuttbr/compare/v4.100.0...v4.101.0) (2026-12-21)

### Features

* **graph:** right-click menu on the WIP row ([9e9a017](https://github.com/StarleyDev/githuttbr/commit/9e9a017ea60aab9d973082fa01d2ab5a442ad4af))

### Bug Fixes

* **conflicts:** ask before marking unresolved files, keep Stage all off conflicts ([dce1d87](https://github.com/StarleyDev/githuttbr/commit/dce1d875f1d732fcbbe82b94715dace48ad503e9))
  - Mark (All) Resolved names the files that still have markers, or a side nobody chose, and asks first; it is now an undoable conflict resolution.
  - Stage all stages every change except conflicted files, which `add -A` silently marked as resolved, markers included.
  - The repository watch no longer drops what changes while it is muted for the app's own write: it reports it at the end, and the renderer refreshes what no refresh has read since (status and refs tracked apart).
* **conflicts:** stage all in a single add, show progress before marking ([f0d19be](https://github.com/StarleyDev/githuttbr/commit/f0d19bee740f3d06c0a9529e5b7eb88357973578))
  - Stage all with conflicts open passes every path on stdin to one `git add --pathspec-from-file`, instead of one `add` per hundred paths: no command-line limit, and the stage is all-or-nothing.
  - Mark (All) Resolved shows the busy indicator while it reads the conflicted files.

## [4.100.0](https://github.com/StarleyDev/githuttbr/compare/v4.99.0...v4.100.0) (2026-12-18)

### Features

* **pr:** link work items and issues to pull requests ([bb5a1b3](https://github.com/StarleyDev/githuttbr/commit/bb5a1b3274ef49af9c085ff54acaadd3d06190cc))
  - Older versions warn "pr: unknown (dropped)" when they read a .githuttbr.json that sets pr.issueKeyword; nothing breaks.
  - "Create pull request" from an issue now links it with the repository's word (Refs by default) instead of always writing "Closes #N".

## [4.99.0](https://github.com/StarleyDev/githuttbr/compare/v4.98.0...v4.99.0) (2026-12-16)

### Features

* **conflicts:** follow conflicts resolved in another editor ([27f39d1](https://github.com/StarleyDev/githuttbr/commit/27f39d10671b9647e65ff39b3ec529d9ad5accda))
  - A file saved in VS Code with no conflict markers left is shown as ready, and one button marks every such file as resolved, with Undo
  - The resolver reloads a file changed on disk, and asks first when you had already made choices in it, instead of saving over the other program's work
  - The banner names the next step: resolve the files, mark them as resolved, or finish the merge, in green once nothing is left to decide
  - Aborting from the banner asks first and says what is lost

## [4.98.0](https://github.com/StarleyDev/githuttbr/compare/v4.97.1...v4.98.0) (2026-12-15)

### Features

* **pr:** edit reviewers, assignees and labels of an open pull request ([af7e39c](https://github.com/StarleyDev/githuttbr/commit/af7e39c5f4639a4c1062a4c13ef31475fe4383e3))
  - A pencil beside Reviewers, Assignees and Labels in the pull request's sidebar adds and takes them off, with Undo: GitHub, GitLab and Forgejo all three, Azure DevOps reviewers and labels, Bitbucket reviewers
  - Only what you added and removed is sent, so someone added by another person meanwhile stays
  - Removing someone who already reviewed asks first where the host drops their verdict, and people the host silently left out are named
  - Creating a pull request on Forgejo offers reviewers, assignees and labels

## [4.97.1](https://github.com/StarleyDev/githuttbr/compare/v4.97.0...v4.97.1) (2026-12-15)

### Bug Fixes

* **commits:** list only the files a merge commit has a diff for ([17db370](https://github.com/StarleyDev/githuttbr/commit/17db370a3818eb2edad347bb5956d199241a949e))
  - A merge commit lists what it brought into its branch, the same comparison each file's diff makes: no more files that open on "No changes to display"
  - A merge that changed nothing on its branch lists no files
* **git:** survive a git that exits before reading its input ([7577acc](https://github.com/StarleyDev/githuttbr/commit/7577acc76f790bb6ea9c9f19eab381f5db08694c))
  - Purging text from history, splitting a commit and undoing a conflict resolution report git's own error instead of raising an unhandled one

## [4.97.0](https://github.com/StarleyDev/githuttbr/compare/v4.96.0...v4.97.0) (2026-12-15)

### Features

* **notifications:** read the inbox again when the window comes back ([70b7b4b](https://github.com/StarleyDev/githuttbr/commit/70b7b4b45439b0cfa89a5b7e0d3010b25780d730))
  - Coming back to the window updates the bell and the notifications page, at most once every 30 seconds
  - A notification just marked as read is not brought back by an older answer
  - Switching profiles no longer lets the previous account's answer set off desktop notifications for the new one

### Bug Fixes

* **pr:** offer only the merge methods the repository allows ([27c3bcb](https://github.com/StarleyDev/githuttbr/commit/27c3bcb9b94167ecac6ace6b8423ecb8e627ca59))
  - On GitHub and Forgejo the merge box lists only the methods the repository allows and starts on the first one: a squash-only repository no longer fails with "Merge commits are not allowed on this repository"
  - A branch rule that narrows the methods further is not read: the host may still refuse there

## [4.96.0](https://github.com/StarleyDev/githuttbr/compare/v4.95.0...v4.96.0) (2026-12-15)

### Features

* **pr:** count the conflicts in the sidebar and resolve them with a plain merge ([1908b0b](https://github.com/StarleyDev/githuttbr/commit/1908b0bf9703674fb3aad01c15865f254f8ef368))
  - The pull request's sidebar says how many files conflict instead of listing them; clicking it opens the Files tab narrowed to the files in conflict
  - "Resolve here" always starts as a plain merge commit: the squash or "ours" last used in the merge dialog no longer carries over
* **pr:** show which files conflict with the target branch ([330b84b](https://github.com/StarleyDev/githuttbr/commit/330b84b8f70b9cde04b3ad459952bc4870863ec7))
  - When the host says a pull request conflicts, its page now lists the files in conflict and why, next to the warning
  - Files in conflict are marked in the Files tab, with a filter for them and both sides' lines above the diff
  - "Resolve here" checks out the pull request's branch and opens the merge dialog with the target branch picked; nothing is merged until you confirm
  - The conflicts are worked out by git in memory: your files, index and branches are not touched

### Bug Fixes

* **notifications:** open a pull request inside the app ([39f5824](https://github.com/StarleyDev/githuttbr/commit/39f5824e9f4fe3699e7c59bd8ba82430e58f359a))
  - Clicking a pull request in the notifications page, or its desktop notification, opens it in the app instead of the browser - GitHub and Forgejo rows used to leave the app
  - Every pull request row has buttons to copy its link, open it on the host and open it here
  - A repository that is not cloned here still opens in the browser, and says why

## [4.95.0](https://github.com/StarleyDev/githuttbr/compare/v4.94.1...v4.95.0) (2026-12-15)

### Features

* **pr:** attach images and files to pull request comments ([55ec990](https://github.com/StarleyDev/githuttbr/commit/55ec990a889363a4c5e737fc8387a31ad7ffeb48))
  - Paste, drop or pick a file in any comment box of a pull request on GitLab, Azure DevOps or Forgejo: it is uploaded to the host and linked in the text, an image shown inline
  - Sending waits for the uploads, and they go on while you look at another file, tab or pull request: the link is in the text when you come back
  - A file that looks like it holds credentials (.env, a private key) is uploaded only after a confirm

## [4.94.1](https://github.com/StarleyDev/githuttbr/compare/v4.94.0...v4.94.1) (2026-12-14)

### Bug Fixes

* **pr:** show GitHub's reason for a refused review, and keep pending comments a push did not touch ([7585af3](https://github.com/StarleyDev/githuttbr/commit/7585af345d623f6f4be04315bd863e36fd4eabd9))
  - A refused review or comment shows GitHub's own reason — approving your own pull request, a line outside the diff — instead of "Unprocessable Entity"
  - A pending comment stays after a push that left its file's diff unchanged, and moves to the notice only when that diff changed
  - A pending comment opened with Edit survives leaving the pull request, and Cancel still puts it back
  - The roadmap and the website catch up with the review in one go and bitbucket.org pull requests

## [4.94.0](https://github.com/StarleyDev/githuttbr/compare/v4.93.0...v4.94.0) (2026-12-14)

### Features

* **pr:** review in one go, bitbucket.org pull requests and every integration's notifications ([3b6c36d](https://github.com/StarleyDev/githuttbr/commit/3b6c36df357a930f0b4a88ed35b71f2f3ea50250))
  - Review in one go: "Add to review" holds line comments under their lines and sends them with Approve, Request changes or Send review — one review on GitHub, comment by comment elsewhere, never posting one twice on a retry
  - Comment on a range of lines with Shift+click: native on GitHub and Azure DevOps, named in the text on the other hosts
  - bitbucket.org pull requests open in the app: conversation, line threads, files, commits, checks, verdicts, merge, decline, draft and target
  - The notifications page lists every integration, filtered by host, with review requests and news about your own pull requests from GitLab, Azure DevOps and Bitbucket — also for repositories open in a tab but not loaded
  - The bell is always shown; desktop notifications cover Azure DevOps and Bitbucket too
  - Pull request lists refresh on their own every five minutes and when the window comes back; every refresh button shows that it is working
  - Copy several pull requests as a list, Markdown links or a table, from the pull requests page and from Mission control
  - The commit details follow a commit that was rewritten — edited, split, amended, squashed or rebased, from the app or a terminal — instead of reading "Commit not found"
  - Undoing an amend goes back to the commit it replaced
  - A smaller installer: the packages only the interface uses are bundled, not shipped twice

## [4.93.0](https://github.com/StarleyDev/githuttbr/compare/v4.92.1...v4.93.0) (2026-12-12)

### Features

* **pr:** copy a pull request's link from the list ([da51689](https://github.com/StarleyDev/githuttbr/commit/da51689dedd306c02d7015615611d3c37b4f29e5))
* **settings:** copy the settings after a version switch made outside the updater ([08731eb](https://github.com/StarleyDev/githuttbr/commit/08731eb9927e55cfddf701294c2af7114d07be90))

## [4.92.1](https://github.com/StarleyDev/githuttbr/compare/v4.92.0...v4.92.1) (2026-12-10)

### Bug Fixes

* **stash:** show the working tree changes after applying a stash ([dcf7b1d](https://github.com/StarleyDev/githuttbr/commit/dcf7b1d8da9846adca9859e7af8952df24fd39a8))
  - Apply keeps the stash, so its panel looked unchanged and invited a second click
  - After a successful apply from the stash panel, the details show the changes it brought back
  - Nothing switches when the apply fails or another row was picked while it ran

## [4.92.0](https://github.com/StarleyDev/githuttbr/compare/v4.91.0...v4.92.0) (2026-12-08)

### Features

* **pr:** change an open pull request's target branch ([c1285fe](https://github.com/StarleyDev/githuttbr/commit/c1285fec5530447c7afac8f59ca10d2a434a6a79))
  - A pencil beside the target turns it into a picker of the branches the host has, less the pull request's own source and its current target
  - It confirms first, naming the old and the new target, since the diff, checks and merge rules are measured against it from then on
  - The toast has Undo, which points it back at the target it had
  - GitHub, GitLab, Azure DevOps, Bitbucket Data Center and Forgejo
  - The branch name is checked in the main process before it reaches the host

## [4.91.0](https://github.com/StarleyDev/githuttbr/compare/v4.90.0...v4.91.0) (2026-12-05)

### Features

* **branch-cleanup:** remove merged worktrees together with their branches ([24ecb42](https://github.com/StarleyDev/githuttbr/commit/24ecb4225fcae95650d7a3216cfed7f120fe6e63))
  - Lists linked worktrees whose branch is merged or gone on the server, and worktrees whose folder is missing (Forget runs git worktree prune)
  - Ticked when clean, unlocked, not open in a tab and the branch has no commits of its own: the worktree and the branch go in one undoable step
  - A branch with commits of its own is kept even when asked; locked, dirty and open worktrees are held back with the reason on the row
  - Everything is checked again before removing, and git worktree remove runs without --force; the confirm warns that ignored files go too
  - Undo restores each branch at its commit and each worktree in its folder
  - An inspector per worktree: folder, tip, where it merged, changes, commits of its own, lock, and what removing does
  - A drag handle shares the pane's height between branches and worktrees
  - The sidebar's Worktrees section shows a broom with a count when merged worktrees are waiting, which opens the page
  - The summary strip is one line instead of a row of cards, the filters and the stale control take less room, and rows are denser
* **sidebar:** resize the open sections by dragging the line between them ([228c097](https://github.com/StarleyDev/githuttbr/commit/228c097ae288832176bf6076fa5f44a60c45910e))
* **site:** highlight WebHuttBr in the nav ([7182f92](https://github.com/StarleyDev/githuttbr/commit/7182f921fa0fda045790710b965b14fe6cf65287))
  - An orange pill in WebHuttBr's own colours, with a sheen that passes a few times and stops — the mirror of the one in the app's status bar
  - On a phone it folds to its icon and the wordmark beside the logo folds away, so Download still fits
  - A WebHuttBr link in the footer too
* **themes:** start a new install on Capivara ([ed714b5](https://github.com/StarleyDev/githuttbr/commit/ed714b5af0ae22ec4209d33e0e98dcd407eff8bf))
  - App, code and terminal start on Capivara, WebHuttBr's stone and orange; an install you already had keeps the theme it was on
  - A Capivara terminal theme: the stone ground, the orange cursor, the goggles' cyan for blue and cyan
  - Screenshots keep their pinned theme, terminal included, so the install default can change without retaking them

### Bug Fixes

* **fonts:** load the bundled font subsets the page's CSP was blocking ([faab3a5](https://github.com/StarleyDev/githuttbr/commit/faab3a5e10e3b92edba2c8e65bfd958d69cb0f59))

## [4.90.0](https://github.com/StarleyDev/githuttbr/compare/v4.89.0...v4.90.0) (2026-12-05)

### Features

* **site:** a share card per language ([f540b2d](https://github.com/StarleyDev/githuttbr/commit/f540b2dbb22b6e9b917742237802133c33662c4a))
  - A new 1200x630 card: the capybara, the name and the tagline beside the commit graph, in place of a bare screenshot
  - Portuguese pages share a Portuguese card; a language without its own card falls back to the English one
* **statusbar:** support, WebHuttBr and the author's credit on every screen ([ae7fb6c](https://github.com/StarleyDev/githuttbr/commit/ae7fb6c4f9c5bbf498e7631ad8fcdbfb1681d843))
  - ☕ Coffee? opens GitHub Sponsors; the WebHuttBr pill points to the sister extension, as WebHuttBr's own bar points here
  - The author's picture is bundled: no request to GitHub on every launch, and it shows offline
  - The pill's sheen passes three times and stops, replays on hover, and respects reduced motion
  - On a narrow bar (raised zoom) the credit folds to its picture and the coffee to its cup
  - The version is asked once per run, and a failed answer is not cached

## [4.89.0](https://github.com/StarleyDev/githuttbr/compare/v4.88.0...v4.89.0) (2026-12-04)

### Features

* **pr:** merge past unmet requirements (bypass rules) ([40a765d](https://github.com/StarleyDev/githuttbr/commit/40a765de090810640a9ab001dd96b4e2b56a84b7))
  - GitHub: blocked state and viewerCanMergeAsAdmin read over GraphQL; the plain merge goes through for someone allowed to bypass
  - Azure DevOps: blocking policies not passed; completes with bypassPolicy and an optional reason
  - Forgejo: offered to repository admins; merges with force_merge
  - GitLab and Bitbucket Data Center have no override in their API
* **themes:** move Capivara to WebHuttBr's stone and orange ([b3c50a8](https://github.com/StarleyDev/githuttbr/commit/b3c50a80331c94e9d677f773f7274aff9fdd5200))
  - text2 sits between stone-400 and stone-500: stone-500 falls under 4.5:1 on the background
  - bg4, the hover and scrollbar step, is WebHuttBr's thumb, a visible step above bg3
  - the dark accent is orange-600, on which the buttons' white text reads better than on orange-500

### Bug Fixes

* **styles:** derive the scrollbar thumb hover from the theme ([813d800](https://github.com/StarleyDev/githuttbr/commit/813d80095dd41746e95a931d2fd3298b428427a0))

## [4.88.0](https://github.com/StarleyDev/githuttbr/compare/v4.87.0...v4.88.0) (2026-12-04)

### Features

* **themes:** add Capivara, a warm brown theme with orange and cyan ([a6b24fc](https://github.com/StarleyDev/githuttbr/commit/a6b24fca2feb6c6d80ae5b7a340396bb83d33487))

## [4.87.0](https://github.com/StarleyDev/githuttbr/compare/v4.86.0...v4.87.0) (2026-12-04)

### Features

* **clone:** filter the host list by organization; read every page of repositories ([79c0386](https://github.com/StarleyDev/githuttbr/commit/79c0386a48ab63cc35ffbf8f6ee0c078448b429e))
* **clone:** profile, search and organization in one row ([b52a4af](https://github.com/StarleyDev/githuttbr/commit/b52a4af0044f8f178be947a59f97ccb3857205fd))
* **clone:** search and organization stay visible, disabled until the list is there ([f68dba9](https://github.com/StarleyDev/githuttbr/commit/f68dba906c954d5720e552d6cafc907c40f2f4f0))

### Bug Fixes

* **clone:** a click on a repository row ticks it without clearing the others ([4f30106](https://github.com/StarleyDev/githuttbr/commit/4f30106ebe20c2cb7b4f6e88caf0c629ce3865c7))
* **clone:** the picker says profile, and the organization sits beside the search ([9bff8e8](https://github.com/StarleyDev/githuttbr/commit/9bff8e879cb2b47d964ebb8f67f73eb66b5216bc))

## [4.86.0](https://github.com/StarleyDev/githuttbr/compare/v4.85.0...v4.86.0) (2026-12-04)

### Features

* **branches:** local and remote titles in the branch picker marked like the sidebar sections ([989e5a3](https://github.com/StarleyDev/githuttbr/commit/989e5a39f50688185815ec72812f8d89e3a1501a))
* **lfs:** file sizes from ls-files --json and a download of the picked files only ([eb66e07](https://github.com/StarleyDev/githuttbr/commit/eb66e07a9cc28598c56d3516a01710a7ad490246))
* **lfs:** fill the dialog height; playground repo with folders and pointer-only files ([ee42a73](https://github.com/StarleyDev/githuttbr/commit/ee42a735248cfc5efd5ed1370d2d566a400bd078))
* **lfs:** manager in a large dialog — files as a tree with sizes, download the picked ones ([8d9e226](https://github.com/StarleyDev/githuttbr/commit/8d9e2269433f5c279c936e9a9e469da712bca4e0))
* **lfs:** storage tab — local usage, a prune preview, objects not pushed yet, download preferences ([a8485cb](https://github.com/StarleyDev/githuttbr/commit/a8485cbb1f9505275fcb2203fc14a67dc3921f7c))
* **lfs:** suggest big binaries outside LFS and move them out of the branch history ([bf3438a](https://github.com/StarleyDev/githuttbr/commit/bf3438a0c60b8b6582d5997d8684e7521079fe8a))
* **lfs:** warn in the composer about changed files somebody else has locked ([1339e42](https://github.com/StarleyDev/githuttbr/commit/1339e42d1e081053b5353d206d3f89ed158919de))
* **push:** a real checklist before pushing; one checkbox style everywhere ([cd9ab31](https://github.com/StarleyDev/githuttbr/commit/cd9ab3192aab3b0276f85cbd5490e51decaaebac))
* **tabs:** search and group colours in the repository switcher; group chips as tall as tabs ([eeee656](https://github.com/StarleyDev/githuttbr/commit/eeee6564c8e73f5c516d0806921057467ed75657))
* **toolbar:** icons in the pull and push menus ([1665adf](https://github.com/StarleyDev/githuttbr/commit/1665adfe7a32eb4e3c7e4e38eece04a01a838809))
* **toolbar:** tools menu and its groups in alphabetical order ([3c6e82d](https://github.com/StarleyDev/githuttbr/commit/3c6e82dc187e47fd386e2f10b04656fe9f5137eb))

### Bug Fixes

* **lfs:** lock check without the repo lock; keep hooks and toggles intact; no fetch in migrate ([792b70b](https://github.com/StarleyDev/githuttbr/commit/792b70b599ddac132245ea2b42f08a80593da4f0))
* **lfs:** storage no longer waits on the server; select all suggestions; clearer empty state ([8b3c78e](https://github.com/StarleyDev/githuttbr/commit/8b3c78e491848030f44f7e6f56636872e55d2b74))

## [4.85.0](https://github.com/StarleyDev/githuttbr/compare/v4.84.1...v4.85.0) (2026-12-04)

### Features

* **commit-edit:** files, message and impact in a right column, like split commit ([efd8f55](https://github.com/StarleyDev/githuttbr/commit/efd8f550663caeec3922f5c091a6c4495f17f2f9))
* **commit-edit:** list and tree views for the commit's files ([afa6bae](https://github.com/StarleyDev/githuttbr/commit/afa6bae7703b2681b5d2694ef220795c52d8d8a5))
* **commit:** changelists to keep unrelated uncommitted changes apart ([f5fe98f](https://github.com/StarleyDev/githuttbr/commit/f5fe98f3787816bfed73ba4ea843c34489e2c6bf))
* **commit:** compose uncommitted work into a series of commits with AI ([e449359](https://github.com/StarleyDev/githuttbr/commit/e449359c9c41ebb59d9781846bbcd328ae767ffb))
* conflict warnings, line history, AI branch review, LFS locks and a PR inbox ([6fd2ded](https://github.com/StarleyDev/githuttbr/commit/6fd2dedcb8528307463f7b13363d7e2b34ec5b65))
  - Predict cherry-pick, revert and rebase conflicts in memory and ask first
  - History of selected lines (git log -L) from the file view
  - Review a branch with AI before a PR exists; explain a commit or branch with AI
  - LFS file locks: check, lock, unlock, break with a confirm
  - Interactive rebase carries stacked branches along (--update-refs)
  - Offer committing without hooks when a hook stops the commit
  - Open PR list up to 100 (bitbucket.org 50); the list page reads its own PRs
  - CI runs: 100 runs, workflow_dispatch inputs, pick the remote
  - Mission control pull request inbox across repositories
  - Time machine file history follows renames
  - Feature survey and backlog notes
* **difftool:** open a commit, or two commits, in the external diff tool ([7a7834a](https://github.com/StarleyDev/githuttbr/commit/7a7834a0119cf6ddd87c48f28041ab8d602dc280))
* **gitflow:** flow map, risk per kind, in progress, four-step finish, finish by PRs ([63be1f6](https://github.com/StarleyDev/githuttbr/commit/63be1f68ab96b1434d3542aaf0f8fc0d299d46e7))
* **graph:** a WIP row for every other worktree with uncommitted work ([a99b049](https://github.com/StarleyDev/githuttbr/commit/a99b049aa5bc38d1a297b708117004ac383523f6))
* **history,gitflow:** split commit as a page with the commit composer; wider git flow dialog ([890fc3d](https://github.com/StarleyDev/githuttbr/commit/890fc3dbc7e46f2b4adceb0dca418ebe4abea0c6))
* **history:** split a commit by picking its hunks ([b8b1ba1](https://github.com/StarleyDev/githuttbr/commit/b8b1ba1f04ace3e1722fa6611fb1a87accdd100d))
* **history:** split commit opens in place of the graph, like editing a commit ([d8a02ea](https://github.com/StarleyDev/githuttbr/commit/d8a02ea9d24885d865a9b31bf283b12bb1a135e6))
* **insights:** treemap of where change concentrates ([b6e8fb9](https://github.com/StarleyDev/githuttbr/commit/b6e8fb964a654bd36622b0d85a625bbc91dacc53))
* **layout:** hide the side panel while splitting or editing a commit ([d673782](https://github.com/StarleyDev/githuttbr/commit/d67378203d64b0ae57595a4449bf746297663419))
* **merge:** remember the merge-with-options switches per repository ([9be8677](https://github.com/StarleyDev/githuttbr/commit/9be86779d88edbf02f978ce050e72a72b281b756))
* **purge:** remove a piece of text from every version of every file ([bb0c81a](https://github.com/StarleyDev/githuttbr/commit/bb0c81a1d4bb3c04967c3cbbcd90a9daba6b09d9))
* **radar,bookmarks:** follow renamed files ([80acf70](https://github.com/StarleyDev/githuttbr/commit/80acf701da07fda56f998f746bba40df7f5706c3))
* **search:** author:, message:, path:, contents: and sha: fields in the graph search ([3c0def2](https://github.com/StarleyDev/githuttbr/commit/3c0def2f5aa1948ae57796edc5a769c8f865ed29))
* **search:** find tools and pages from the toolbar search box ([a81a1ad](https://github.com/StarleyDev/githuttbr/commit/a81a1aded28c15b035d5a7ec71aa1ebbabfdc7a3))
* **split,commit-edit:** checkbox at the row start, slimmer side column, icons in the file menu ([950d63b](https://github.com/StarleyDev/githuttbr/commit/950d63b323eb18c678323a7df7fb2473a0af19b5))
* **split,commit-edit:** files and a compact composer on the right; message beside the impact panel ([018fb1b](https://github.com/StarleyDev/githuttbr/commit/018fb1bd34f8a6c3752b2b12cdb31449da1e63e2))
* **split,commit-edit:** side column as wide as the details panel; no card frame ([faca933](https://github.com/StarleyDev/githuttbr/commit/faca933feb8979e499145dcaa1b721202e2c2488))
* **split:** files on the left like the PR page; a folder checkbox ticks everything under it ([4bbc82a](https://github.com/StarleyDev/githuttbr/commit/4bbc82ad66b804a91d6ef664e933297d90b7aad6))
* **split:** show hunks in the shared diff viewer; icons in the commit file menu ([5747e28](https://github.com/StarleyDev/githuttbr/commit/5747e284952d675e9cee9cdc745bdc82a1249b4a))
* **tabs:** optionally show the tab strip as a column on the left ([1fd6d76](https://github.com/StarleyDev/githuttbr/commit/1fd6d76c483b9b1674efff0ae387dc2f7d4c8351))

### Bug Fixes

* **gitflow:** fit one screen — the map and the open branches scroll in their cards ([1fa93be](https://github.com/StarleyDev/githuttbr/commit/1fa93be2bc7009a96a70a45fd7aab62a74463021))
* **gitflow:** standard large dialog width and a layout that folds on narrow windows ([9c74ac3](https://github.com/StarleyDev/githuttbr/commit/9c74ac349c56be1a0f3e2f9a98ae924eb3bef630))
* **graph,commit:** no WIP row for this checkout via a symlink; hide create until a plan exists ([74f463d](https://github.com/StarleyDev/githuttbr/commit/74f463d41f0323ea1e39d75b143efb356e85799e))
* **layout:** keep the side panel while the conflict resolver is in front; fresh commit-edit shots ([6ee8927](https://github.com/StarleyDev/githuttbr/commit/6ee8927100068304b6339ded67f2e70dd15b219b))
* **styles:** drop a stray brace left by the commit edit layout change ([9b2ed3b](https://github.com/StarleyDev/githuttbr/commit/9b2ed3b8d1e64b08f4bfe23deb8753eb7e5598d5))

## [4.84.1](https://github.com/StarleyDev/githuttbr/compare/v4.84.0...v4.84.1) (2026-12-03)

### Bug Fixes

* **create-pr:** leave commits the target already holds out of the description ([c4023df](https://github.com/StarleyDev/githuttbr/commit/c4023df5b4b3b3fa141f0a3bafb34077320d5992))
* **prs:** recognise your pull requests and review requests on Azure DevOps and bitbucket.org ([e14e42b](https://github.com/StarleyDev/githuttbr/commit/e14e42bfcc90879490ff79f4b108f1c49259a979))
* **prs:** sizes on two lines, a column legend, every pull request shown, the author on each row ([17e3ea6](https://github.com/StarleyDev/githuttbr/commit/17e3ea682f555ddf5615cdaf537ccb03efca63dd))

## [4.84.0](https://github.com/StarleyDev/githuttbr/compare/v4.83.0...v4.84.0) (2026-12-03)

### Features

* **onboarding:** pick the language first, on the welcome step ([6c5e460](https://github.com/StarleyDev/githuttbr/commit/6c5e46028634ff623c39e96fe67d35ad3b2e5f4d))

## [4.83.0](https://github.com/StarleyDev/githuttbr/compare/v4.82.0...v4.83.0) (2026-12-03)

### Features

* **repos:** select every shown repository in Scanned repositories ([1451c51](https://github.com/StarleyDev/githuttbr/commit/1451c51a3821277a7650fef1297e48bf9e9540a6))
* **tabs:** groups start on Picker on hover, three repositories shown ([9118c6c](https://github.com/StarleyDev/githuttbr/commit/9118c6c2011933434215a2f34429183aeb4ab325))

### Bug Fixes

* **clone:** leave already-cloned repositories out of select all; space the URL account row ([4715ed8](https://github.com/StarleyDev/githuttbr/commit/4715ed86e2a750efabd021a918b8e4435724adbb))

## [4.82.0](https://github.com/StarleyDev/githuttbr/compare/v4.81.0...v4.82.0) (2026-12-03)

### Features

* **radar:** branch list beside the pair, contested files that filter, no layout jump ([db65dc6](https://github.com/StarleyDev/githuttbr/commit/db65dc6e2206527ce23d44ab7b9eea6cb817b4b3))

## [4.81.0](https://github.com/StarleyDev/githuttbr/compare/v4.80.0...v4.81.0) (2026-12-03)

### Features

* **clone:** say which repositories are already on this machine ([22ec6c1](https://github.com/StarleyDev/githuttbr/commit/22ec6c122ddf4112fec65c5a23b67fb4856e497c))
* **launcher:** open repository as a screen; show linked hosts in clone ([9fb1c76](https://github.com/StarleyDev/githuttbr/commit/9fb1c76207813953c58deaa6514d5ca42ae2b200))

## [4.80.0](https://github.com/StarleyDev/githuttbr/compare/v4.79.0...v4.80.0) (2026-12-03)

### Features

* **clone:** list the account's Azure organizations and mark linked hosts ([7da749f](https://github.com/StarleyDev/githuttbr/commit/7da749fd7c8962b392b48022a01fdf36862fb8a4))
* **repos:** clone a missing repository back into its place ([8823794](https://github.com/StarleyDev/githuttbr/commit/8823794d759b014cd4aa7a3fc41d2c54043eaeef))

## [4.79.0](https://github.com/StarleyDev/githuttbr/compare/v4.78.0...v4.79.0) (2026-12-02)

### Features

* **package:** lighter installer — Help on the website, no PowerPoint preview ([a450ee6](https://github.com/StarleyDev/githuttbr/commit/a450ee6070f6fc463d1eea469810a262ed0d5754))
  - Help opens the handbook on git.huttbr.com, in the app's language, instead of bundling it: about 19 MB of screenshots and pages no longer ship. Help no longer works offline, and it always shows the newest handbook.
  - The bundled fonts ship only the woff2 files the app uses, not whole font packages (about 85 MB less on disk). Their licences stay on the licences page.
  - The Hack code font is gone; a code font set to Hack falls back to the default.
  - The PowerPoint (.pptx) preview is gone, and with it about 67 MB of charting libraries it pulled in.
  - A binary file with no preview (.zip, .pptx) shows a notice in File view and History instead of unreadable text, and can no longer be opened in the editor, where saving would have corrupted it.

### Bug Fixes

* **build:** build before packaging in the dist scripts ([fc2cb94](https://github.com/StarleyDev/githuttbr/commit/fc2cb9469d3edfb954db2fb56ef661e6f768983e))
  - Packaging the app locally always builds it first, so a stale or incomplete build can no longer end up in the installer.

## [4.78.0](https://github.com/StarleyDev/githuttbr/compare/v4.77.4...v4.78.0) (2026-12-02)

### Features

* **appearance:** bundled fonts with light weight and interface size ([5531403](https://github.com/StarleyDev/githuttbr/commit/5531403097cf7f2804cbf7983ac8efa9d2c5e2b5))
* **mission:** filter by group and sort by CI status ([c65469c](https://github.com/StarleyDev/githuttbr/commit/c65469c26f499e76284c043735aa45e1eaabfe59))

### Bug Fixes

* **mission:** stop a full rescan when Settings opens; colour group filters ([bb2037f](https://github.com/StarleyDev/githuttbr/commit/bb2037f961ca7a07af1919f00c8a1eeabcd43712))
* **themes:** keep custom themes visible after switching away from them ([2075cfc](https://github.com/StarleyDev/githuttbr/commit/2075cfc1ffa352f96196cf2f53222289a86ed2d2))

## [4.77.4](https://github.com/StarleyDev/githuttbr/compare/v4.77.3...v4.77.4) (2026-12-02)

### Features

* **mission:** paint each repository's group badge in its group colour ([afabb18](https://github.com/StarleyDev/githuttbr/commit/afabb18240015fbf13bbb099146de3cc14da3c45))

## [4.77.3](https://github.com/StarleyDev/githuttbr/compare/v4.77.2...v4.77.3) (2026-12-02)

### Performance Improvements

* **conflict:** render resolver panes in memoized blocks for large files ([85b5d41](https://github.com/StarleyDev/githuttbr/commit/85b5d41245198757419f56b9f73d2fd0198ddd3d))

## [4.77.2](https://github.com/StarleyDev/githuttbr/compare/v4.77.1...v4.77.2) (2026-12-02)

### Bug Fixes

* **mission:** count pull requests from the host, not a list no longer refreshed ([98545c4](https://github.com/StarleyDev/githuttbr/commit/98545c4f18baa591cd6968e96297b079ecd5ecc6))

## [4.77.1](https://github.com/StarleyDev/githuttbr/compare/v4.77.0...v4.77.1) (2026-12-02)

### Performance Improvements

* **radar:** run the radars and hosting refreshes only while their screen is open ([260e13e](https://github.com/StarleyDev/githuttbr/commit/260e13ebf9d3f6f57f8b8319a945bc7f3d8ef9ec))
* **terminal:** read a terminal's title only while it is on screen ([c4686b2](https://github.com/StarleyDev/githuttbr/commit/c4686b25a11f67aec0ee0aa831afe2bb75e84214))

## [4.77.0](https://github.com/StarleyDev/githuttbr/compare/v4.76.2...v4.77.0) (2026-12-02)

### Features

* **radar:** side by side first, a view that stays, the standard file list and a swap ([5e5bff6](https://github.com/StarleyDev/githuttbr/commit/5e5bff63db7b884dc7736ed2b9844c4e77573ee0))
  - The view picked — side by side, hunk map, commits — stays while the files are walked; side by side is first and where the page opens.
  - The files are the app's usual list: tree or paths with the shared switch, file-type icons, the standard selection, a level dot and the count of live conflict markers. The code fragments that sat on each row are gone; the function a hunk touches stays in the hunk map.
  - The six summary cards become one line: risk, counts, the level filters and the distribution bar.
  - ⇄ between source and target swaps the pair.

### Bug Fixes

* **release:** retry the signed macOS build when Apple's timestamp server drops out ([4497d9b](https://github.com/StarleyDev/githuttbr/commit/4497d9bebd776bbaf64eeaafc9fd7fbf5546f210))

## [4.76.2](https://github.com/StarleyDev/githuttbr/compare/v4.76.1...v4.76.2) (2026-12-02)

### Bug Fixes

* **release:** run the release scripts as commands on Windows too ([31e7434](https://github.com/StarleyDev/githuttbr/commit/31e7434895f489de36530f513dc8493ae9aa77b1))

## [4.76.1](https://github.com/StarleyDev/githuttbr/compare/v4.76.0...v4.76.1) (2026-12-02)

### Bug Fixes

* **release:** upload Linux and Windows to the one draft, by its id ([51463c6](https://github.com/StarleyDev/githuttbr/commit/51463c6e342dd7654481b64f6acc1211cd98c49e))

## [4.76.0](https://github.com/StarleyDev/githuttbr/compare/v4.75.0...v4.76.0) (2026-12-02)

### Features

* **radar:** compare any two branches, by person, with hot files and a file tree ([c9e2a71](https://github.com/StarleyDev/githuttbr/commit/c9e2a715c50c43b89070d3f0f13bc8f6c0a3aae3))
  - Origin, compare with and destination are picked in the page bar: any branch can be the origin, a teammate's pull request included, against yours or every active branch, landing in any destination. Shortcuts for "mine against all" and "a teammate's PR against mine"; a help button says how to read the page.
  - By branch or by person: people are told apart by e-mail and shown under the name they used most; each branch shows once, under its main author; groups fold when there are many.
  - Period, search and filter chips; hot files counts the people changing a file, not the branches carrying it, and filters the list by file.
  - The detail is one line plus Files (tree or list, the diff beside it, a resizable column), Commits (the same range the row counts) and Pull request.
  - The reference branch can be picked (develop, a release branch); it is saved per repository, also in Repository settings and in a settings export, and falls back to the default branch if it disappears.
  - One selected-row look in every list and the sidebar: rounded, a light accent tint and a 2px bar.
  - Icons follow Settings > Themes > Icon colours; file trees show an icon per file type; letter avatars get a colour per person.
  - Tool pages drop the repository name from their header; CI runs, local CI and Preview locally get a title icon; tree rows cut long names at the end.

## [4.75.0](https://github.com/StarleyDev/githuttbr/compare/v4.74.0...v4.75.0) (2026-12-02)

### Features

* **tabs:** remove a repository from a group straight from its picker ([931fca1](https://github.com/StarleyDev/githuttbr/commit/931fca131e8b830187b7c334925690a8e1dfdec3))

## [4.74.0](https://github.com/StarleyDev/githuttbr/compare/v4.73.1...v4.74.0) (2026-12-02)

### Features

* **tabs:** short names or a picker for groups with many repositories ([e756d0a](https://github.com/StarleyDev/githuttbr/commit/e756d0adfd0e77cb33a0a67d6ac2ccca34b83f83))
  - Default: as it always was.
  - Short names: the words the group's repositories share are left out of each tab (shop-api reads api; ShopApi reads Api), a +N lists the tabs out of sight with a search, and the active tab is kept in view.
  - Picker on hover: a group shows a few repositories (3 by default, configurable), the one in use among them, and counts the rest in its chip, Platform (+7). Resting the pointer on the chip or clicking it opens a picker with every repository: branch, ahead and behind, changes, and a search.

## [4.73.1](https://github.com/StarleyDev/githuttbr/compare/v4.73.0...v4.73.1) (2026-12-02)

### Features

* **copy:** select and copy text on any screen, and pick CI log lines ([2650b5e](https://github.com/StarleyDev/githuttbr/commit/2650b5ee7c0e512df23c8250d42cccbc79e0fa00))

## [4.73.0](https://github.com/StarleyDev/githuttbr/compare/v4.72.0...v4.73.0) (2026-12-02)

### Features

* **pages:** turn the repository tools into pages beside the graph ([1dfd8d5](https://github.com/StarleyDev/githuttbr/commit/1dfd8d573cb31ceb6a9e21abe47549dc3ab8b57e))
  - Preview locally lists the open pull requests and the previews already on this machine, explains how it works, and shows the git commands it runs.
  - Bisect lists the verdicts so far (git bisect log), and a bisect run keeps running with its output while you look elsewhere.
  - Code search previews the lines around a hit, masking secret files.
  - Snapshots ask before deleting one, and show its files as a list or a tree.
  - The todo picked opens in a column beside the list.
  - The reflog dialog is gone: the Time Machine reads HEAD's or a branch's reflog and can check a point out. Its changed files now sit beside the diff, as a list or a tree.

## [4.72.0](https://github.com/StarleyDev/githuttbr/compare/v4.71.2...v4.72.0) (2026-12-02)

### Features

* **compare:** compare branches on a page of its own ([6404e48](https://github.com/StarleyDev/githuttbr/commit/6404e48bbcda6e23fe6f2e8a90baf36eb1597517))
* **dialogs:** a clearer confirm, with refs drawn as refs ([a58ffdb](https://github.com/StarleyDev/githuttbr/commit/a58ffdb7f78e255c76d2cc712a98f57341aa8d61))
* **local-ci:** run workflows on a page of their own ([18d79be](https://github.com/StarleyDev/githuttbr/commit/18d79be6d56d9f1e8cf02c0ac8472988e9b6bbab))
* **sidebar:** section icons, a green check, and hide empty sections ([0749c63](https://github.com/StarleyDev/githuttbr/commit/0749c6308198ee7dd8818f57211dbde7b020a7ba))
* **themes:** add Tokyo Night, Catppuccin, Gruvbox and Atom One, behind Show more ([623e88e](https://github.com/StarleyDev/githuttbr/commit/623e88ea0f1e8f8070f57941e18ca7424526f669))
* **themes:** edit any theme, built-in ones into a copy ([0cf5a1a](https://github.com/StarleyDev/githuttbr/commit/0cf5a1a209098ede66c9c9a0fd02247718d6aa37))
* **themes:** four more icon palettes, a custom one, and AI-made palettes ([f7b230e](https://github.com/StarleyDev/githuttbr/commit/f7b230ee2a1ea7f81b2320bd0d56e0d121913228))
* **themes:** say what each theme color paints, and restore a built-in ([0cae7ae](https://github.com/StarleyDev/githuttbr/commit/0cae7aecce4b78dfc72729bef7630fb5e8f013e3))

### Bug Fixes

* **local-ci:** guard workflow names on every platform and cap the console ([235bb87](https://github.com/StarleyDev/githuttbr/commit/235bb87b9c6022ba0cbec893120af87675422813))
* **settings:** tighten the space between settings sections ([387f31f](https://github.com/StarleyDev/githuttbr/commit/387f31f5d361fb2735c019594c88c3fc04723c10))

## [4.71.2](https://github.com/StarleyDev/githuttbr/compare/v4.71.1...v4.71.2) (2026-12-01)

### Bug Fixes

* **chat:** sign chat commits as the repository, and handle merges there ([4df0e18](https://github.com/StarleyDev/githuttbr/commit/4df0e180d3643dd70016b16667bf933588455936))
* **cherry-pick:** handle merge commits in picks and reverts ([0725d65](https://github.com/StarleyDev/githuttbr/commit/0725d6585a8f3c9150c7974cd6d60026cb5037a7))

## [4.71.1](https://github.com/StarleyDev/githuttbr/compare/v4.71.0...v4.71.1) (2026-12-01)

### Bug Fixes

* **deps:** minor updates and the cross-spawn advisory fix ([c5593f5](https://github.com/StarleyDev/githuttbr/commit/c5593f5faa7590a552313d3f5da2e5a4cd183fff))
* **settings:** follow the repository's remotes for its profile notice ([95815b9](https://github.com/StarleyDev/githuttbr/commit/95815b9ae977a6b8a4243c8caa6bfdf07698a440))
* **settings:** show a repository's signature only on its own profile ([28b4597](https://github.com/StarleyDev/githuttbr/commit/28b4597af68fc547feed34aed3ed67a622bc70fd))

## [4.71.0](https://github.com/StarleyDev/githuttbr/compare/v4.70.1...v4.71.0) (2026-12-01)

### Features

* **composer:** add stash actions beside Stage all ([7f0c236](https://github.com/StarleyDev/githuttbr/commit/7f0c2362d2335181298e69219020b2d447d02c0a))
* keep the last errors of each repository in the problems dock ([b97b334](https://github.com/StarleyDev/githuttbr/commit/b97b33422f2eafb43df68cc6abdca924990660a2))
* open pages as sub-tabs under the title bar ([3f1b558](https://github.com/StarleyDev/githuttbr/commit/3f1b55870ff3cf282dfe19f2d5e706e5bf5197b1))
* **push:** choose where the fixed signature is kept ([3534eba](https://github.com/StarleyDev/githuttbr/commit/3534ebadc0c1d7ec3fa2a66240df7e766656622d))
* **repo-settings:** a commit signature of the repository's own ([667c40b](https://github.com/StarleyDev/githuttbr/commit/667c40b2aff8cce121458be4d6bb6376ccc7e972))
* **repo-settings:** start a repository's own signature from the profile's name ([53f6ce3](https://github.com/StarleyDev/githuttbr/commit/53f6ce31337e8883f44e7a1881b91a9d87331a39))

### Bug Fixes

* **ai:** co-author trailer off by default ([3bb4513](https://github.com/StarleyDev/githuttbr/commit/3bb4513644deb32a11d4e9b0893eb9a08204dff8))
* **commit:** commit as the repository's profile, and re-author refused pushes ([6a88081](https://github.com/StarleyDev/githuttbr/commit/6a88081f1ec2a62f801dbff65b32b95493ea102b))
* **commit:** sign merges, cherry-picks and reverts as the repository too ([07ced7d](https://github.com/StarleyDev/githuttbr/commit/07ced7d8dc3d341f964d4416800958375eb71d4f))
* **push:** recognise GitLab's verified-email refusal as an author problem ([4682e71](https://github.com/StarleyDev/githuttbr/commit/4682e71bbd4311cd9e3fc5269e0942c83e899bb4))
* **push:** show which e-mail and profile a re-author uses ([6f6c1b3](https://github.com/StarleyDev/githuttbr/commit/6f6c1b38c4bcf34601e485fe2469ab0ab39c46f7))
* **repo-settings:** keep a repository's signature when the profile's is chosen ([6571eae](https://github.com/StarleyDev/githuttbr/commit/6571eaee23a88f6dba3b40acbbc445efb99a24a8))
* **settings:** name the repository signature in the export's repositories part ([2acfe0f](https://github.com/StarleyDev/githuttbr/commit/2acfe0fb026307b2628949f58ba27099ec5f0e52))

## [4.70.1](https://github.com/StarleyDev/githuttbr/compare/v4.70.0...v4.70.1) (2026-12-01)

### Bug Fixes

* **profiles:** auto mode picks the profile of the remote's Azure organization ([e909117](https://github.com/StarleyDev/githuttbr/commit/e90911780bbf42c87b251f36e553615fb3c6b229))

## [4.70.0](https://github.com/StarleyDev/githuttbr/compare/v4.69.1...v4.70.0) (2026-12-01)

### Features

* resizable side columns on every page, file tree on comparisons ([ee2b4f0](https://github.com/StarleyDev/githuttbr/commit/ee2b4f060a885da15f9c9fd37baca1be03cf2e6a))

## [4.69.1](https://github.com/StarleyDev/githuttbr/compare/v4.69.0...v4.69.1) (2026-12-01)

### Bug Fixes

* **range-diff:** stop comparing while the Before ref is still being typed ([6228e56](https://github.com/StarleyDev/githuttbr/commit/6228e56eade1ab43188fed53f0acd01316a93237))

## [4.69.0](https://github.com/StarleyDev/githuttbr/compare/v4.68.0...v4.69.0) (2026-12-01)

### Features

* go to what is running from the ci runs pipeline jobs ([4c82a6e](https://github.com/StarleyDev/githuttbr/commit/4c82a6ed2f0c8c4314d68dbc218c0b26189db3e8))
  - CI runs: "Go to what is running" selects the running job and follows its running step
  - A link to a step the log does not have no longer turns live tail on

## [4.68.0](https://github.com/StarleyDev/githuttbr/compare/v4.67.1...v4.68.0) (2026-12-01)

### Features

* ci runs split page, time machine, conflict radar, cleanup and range-diff pages ([f2ac20c](https://github.com/StarleyDev/githuttbr/commit/f2ac20c5ae42c6ded62d79f2c22e96476df49ab1))
  - CI runs and their logs on one split page, with workflow cards and per-step log cards
  - Time Machine as a page: commits, reflog, stashes and tags on one track, with undoable restores
  - Conflict Radar as a page: all branches against a base, or one pair file by file, with simulation
  - Clean up local branches as a page with an inspector of what each deletion would lose
  - What changed since as a review page: previous positions, pairs to review, interdiff
  - Copy a pull request's link; create pull request redesigned with a resizable description
  - One-box Markdown editor everywhere; a tab's page chips scroll and list the hidden ones
  - Files with accents in their names show their change instead of "No changes to display"
  - The app now ships English and Portuguese (Brazil) only; other saved languages open in English

## [4.67.1](https://github.com/StarleyDev/githuttbr/compare/v4.67.0...v4.67.1) (2026-11-30)

### Features

* **pr:** create a pull request from any branch; viewed timer refinements ([db83e94](https://github.com/StarleyDev/githuttbr/commit/db83e9493574b997d571d56a42fb750482068ba8))
  - the create pull request dialog lists every branch, the local ones and those only on the remote; a branch only on the remote opens as it is, with "bring it here too" to make a local copy, and a branch only here waits for "push to origin" before create and open in browser
  - the mark-viewed timer starts over when the window is back, and an update's own diff no longer ticks the pull request's file
  - the handbook passages of this release and of 4.67.0 in every language

## [4.67.0](https://github.com/StarleyDev/githuttbr/compare/v4.66.0...v4.67.0) (2026-11-30)

### Features

* **pr:** search the files tab, mark files viewed after a set time, buttons follow actions ([9bde706](https://github.com/StarleyDev/githuttbr/commit/9bde706ac1552e6210cc518c11420e4e68bf8768))
  - a search box over a pull request's files list finds files by every word typed, in any order, and a renamed file by its old path
  - "mark as viewed after 5 seconds": a file left open that long is ticked on its own, an image as much as a diff; the switch and the seconds (3 to 300) are also in Settings, Git & sync
  - the two viewed options in the Files tab sit one over the other
  - a viewed tick on Azure DevOps no longer comes undone at the next refresh
  - after a merge, close or draft change the page shows the new state at once and confirms it with the host, so the buttons no longer come back after the action

## [4.66.0](https://github.com/StarleyDev/githuttbr/compare/v4.65.0...v4.66.0) (2026-11-29)

### Features

* say when git is missing, and how to install it ([1309eb3](https://github.com/StarleyDev/githuttbr/commit/1309eb399898981f83d5c82e7677a1cdf3f86325))
  - a red band at start-up when no git is found, with the install command, Download Git, Check again and the Environment page
  - on Windows, a git installed while the app is open, or installed for Git Bash only, is found without a restart
  - a repository whose folder was moved or deleted is told apart from a missing git
  - the handbook's environment page in every language, with a screenshot
* **settings:** leaner profile, accounts and ai settings pages ([1943405](https://github.com/StarleyDev/githuttbr/commit/194340536f6ed55296090b1aa750ca89c7fd98a6))
  - the profile card: the picture opens the avatar editor, the name switches profiles and a pencil renames it; a picked photo is cut to its centred square
  - Use noreply beside Email, with Restore email kept in the profile
  - connected accounts: one-line account cards, the required address first, and the token behind a link when the host is already linked
  - ai settings: the scope bar in the profile pattern, providers as one list with a collapsible editor, sections without nested cards
  - a Co-author field chooses who the co-author trailer names; it stays on by default and can be turned off
  - the signing key and format stay in view for signed tags
  - the help texts keep what each option does and costs
  - an outside contribution, with maintainer adjustments on top
  - the handbook pages of these settings in every language

## [4.65.0](https://github.com/StarleyDev/githuttbr/compare/v4.64.0...v4.65.0) (2026-11-28)

### Features

* edit a wiki page in place, and the project's own wiki in docs/wiki ([da80107](https://github.com/StarleyDev/githuttbr/commit/da80107f0ea953b712af48dcd837b1250562cabf))
  - a pencil above a wiki page opens its Markdown in place, in the same editor as a pull request comment: Cmd/Ctrl+Enter saves, Esc cancels and asks first when something changed; an open edit survives switching tabs
  - the edit is saved where the wiki lives: this machine's copy, or the page's own file for a wiki read from the repository's folder (only a file the export wrote, keeping its note)
  - an edited page shows as edited, and its Sources are read back from the new text; the export stamps edited pages so the mark survives a read-back
  - editing waits while the wiki is generating, and Regenerate asks first when pages were edited or an edit is still open
  - the handbook passage in every language, a README mention, and a screenshot entry for the edit state
  - GitHuttBr's own generated wiki, exported into docs/wiki

## [4.64.0](https://github.com/StarleyDev/githuttbr/compare/v4.63.0...v4.64.0) (2026-11-28)

### Features

* wiki in the background, read from the repo's folder; the last AI account deletable ([9513c1d](https://github.com/StarleyDev/githuttbr/commit/9513c1de6788683b1e27b29f3bf6430580d4798d))
  - the wiki keeps generating when you leave its page; coming back shows its progress, and Cancel stops it without touching the previous wiki
  - a page that fails stops the rest of the run instead of paying for pages that will not be published
  - a wiki already exported into the repository is read from its folder when this machine has none, stack and page kinds included
  - a stored wiki saved under a path with a trailing slash is found again
  - the wiki folder can be changed beside Export; docs/wiki stays the default, and Export never replaces a file it did not write
  - deleting a wiki read from the folder asks first and removes only the files the export wrote
  - the wiki page as wide as the pull requests page
  - the only AI account can be deleted; a blank one takes its place
  - a page chip's close button opens beside it on hover, and the repository's own close is hidden while it has pages open
  - a playground repo and a handbook screenshot for the wiki read from its folder; the handbook passages in every language

## [4.63.0](https://github.com/StarleyDev/githuttbr/compare/v4.62.0...v4.63.0) (2026-11-28)

### Features

* pull request pages, edit commit, conflict resolver and object explorer ([a27502f](https://github.com/StarleyDev/githuttbr/commit/a27502fa487388f714e73cc0bff5d3af504584cc))
  - a pull request's conversation as one timeline of comments, threads, reviews and pushes, comments first, with what is new since your last visit
  - the Commits tab with type chips, stats and CI, marking commits new since your last visit
  - the Files tab with progress and filters, and Previous / Next unviewed file, optionally marking each file viewed as you move on
  - the Checks tab with a run summary, the failed tests and a numbered log
  - the pull requests list: size, each reviewer's name with their verdict under it, checks and last activity per row, sorted into what waits on you
  - Azure DevOps rows show their changed-file count on the open and draft tabs, read when the page opens and kept until someone pushes
  - a CI runs page as wide as the pull requests list
  - Edit commit as a page of cards, with what will happen beside it and the lines an edit changes tinted
  - a conflict resolver with progress, the base and actions on each block; every resolution can be undone, and says so when it cannot
  - the Object explorer redesigned: a walked path, colours per object kind, readable dates and fields, trees as a file list and a map of the git model
  - dialogs sized by group: large ones at the Settings width and as tall as their content, browsing ones at a fixed height, footers pinned
  - Preview locally, Bundle & archive, Git flow, Subtrees and Remove a file from history at the Settings width
  - repository settings headings in the Settings pattern, with icons
  - the changelog generator writes and previews in the Markdown editor
  - one select style across every screen
  - branch comparison, the conflict screens, Edit commit and the changelog on the app's surfaces instead of the theme's darkest shade
  - the centre-pane pages as wide as the pull requests list; the wiki keeps a reading width
  - the handbook pages of this release in every language

## [4.62.0](https://github.com/StarleyDev/githuttbr/compare/v4.61.0...v4.62.0) (2026-11-27)

### Features

* pull requests, CI and releases in Mission Control; commit descriptions; colored menus ([5b26a0a](https://github.com/StarleyDev/githuttbr/commit/5b26a0a30ce1c43552cef6088fdd0544877f98f5))
  - Mission Control shows each repository's open pull requests and CI, a click away from their pages
  - a release column with the newest tag and the commits since, colored in ranges set in Themes
  - Mission Control's refresh interval in Settings, 30 seconds at least, only while it is open
  - a commit's description under its subject, in a box that can be dragged taller
  - Edit commit uses the composer's message tools
  - a worktree joins its project's group, created or opened from Recents
  - icon color palettes, and colored icons on commit, branch and repository menus
  - the hosting services' own logos in their colors
  - AI providers as cards, the one in use marked green at the end of its row
  - a terminal can open with another shell from the terminal list
  - the status bar's icons in color, the AI chip green when ready
  - editing surfaces in a field tone instead of the theme's darkest shade
  - the handbook pages of this release in every language

## [4.61.0](https://github.com/StarleyDev/githuttbr/compare/v4.60.1...v4.61.0) (2026-11-27)

### Features

* **pr:** close, reopen and draft a pull request from its page, and steadier AI ([4b2db4c](https://github.com/StarleyDev/githuttbr/commit/4b2db4c2eb468ca51968320e913587b9e9cd9275))
  - Close a pull request opened by mistake without merging it, after a confirm that says what stays; Reopen undoes it. Move to draft and Ready for review flip the draft state. On GitHub, GitLab, Azure DevOps, Bitbucket Data Center and Forgejo.
  - The repository chat sends a single system message, so local models whose chat template accepts only one (Mistral-style, in llama.cpp and LM Studio) answer instead of failing or losing the context.
  - A prompt too long for the model is no longer sent a second time.
  - The commit subject's length ignores the leading gitmoji.
  - The summary and description are read-only while the AI writes them, and Undo and Generate again survive a tab switch.
  - Onboarding: fixing the key, or switching provider, after saving updates the account instead of adding a second one.
  - The AI account list works with screen readers, and a failed CLI detection no longer leaves accounts "not checked".
  - The handbook covers all of it in every language.

## [4.60.1](https://github.com/StarleyDev/githuttbr/compare/v4.60.0...v4.60.1) (2026-11-27)

### Bug Fixes

* **composer:** keep the commit description across tabs, and a compact AI row ([16bc04a](https://github.com/StarleyDev/githuttbr/commit/16bc04a412baf894fd5308b5fd81e9e6cb595b4e))
  - The commit description you typed, or the one the AI wrote, stays when you switch to another tab and come back, like the summary.
  - The AI row fits on one line: the sparkle button (named on hover), a narrower account · model picker, and the running time with Cancel beside them.
  - Undo and Generate again are coloured icons on the same row; hover Undo to see who generated the text and how long it took.
  - The description box is taller.

## [4.60.0](https://github.com/StarleyDev/githuttbr/compare/v4.59.1...v4.60.0) (2026-11-27)

### Features

* **ai:** a chat that answers anything, clearer AI settings, and a redesigned app ([6218645](https://github.com/StarleyDev/githuttbr/commit/6218645e13c7fd87ba9c58fe44186a4e164193ee))
  - The repository chat answers any question, opens the repository only when the question is about it, and keeps its input enabled while it answers.
  - The chat header shows the account and model in use, what the chat may do and how it asks before acting, each changeable in place.
  - A slow or closed local server is reported while you wait: keep waiting, move the same request to another account, or stop it.
  - Providers are edited as drafts with a Save button; the account in use is marked "In use", and any other one is a click away with "Use".
  - Every AI setting lives on the AI page, and the behaviour screen follows the engine in use; models per task follow the provider.
  - The status bar shows the AI in use and switches it in one click.
  - Writing a commit message with AI names the account and model, lets you pick another one for that run, and can be cancelled and undone.
  - Settings are regrouped into focused pages and the window is larger.
  - First run is a short stepper with an optional AI step that finds and tests Claude Code or Codex.
  - The sidebar has one filter for every section, counts, keyboard reordering and quick Checkout and Create PR on branches.
  - Repository settings have a grouped side menu and a summary header.
  - Every corner is rounded, and the PR file list colours its status chips and folders.

## [4.59.1](https://github.com/StarleyDev/githuttbr/compare/v4.59.0...v4.59.1) (2026-11-26)

### Bug Fixes

* **brand:** remove the remaining mentions of the original project ([364ede9](https://github.com/StarleyDev/githuttbr/commit/364ede9cb7195e0db3af8da3b99b0f7b865939da))
  - The upgrade page, the site footer, the README and the changelog no longer name another app; the NOTICE keeps the licence notice.
  - The changelog lists only this app's releases.
  - A test keeps the name from coming back, now in the changelog too.

## [4.59.0](https://github.com/StarleyDev/githuttbr/compare/v4.58.0...v4.59.0) (2026-11-26)

### Bug Fixes

* **identity:** ship as its own app, with its own identifier ([4c7db95](https://github.com/StarleyDev/githuttbr/commit/4c7db9569e1b3242bad7da5714328cc7ec94068b))
  - The app identifier is now com.huttbr.git. Settings, tokens and repositories stay where they are: the data folder and the keychain entry keep the GitHuttBr name.
  - On Windows the installer removes the previous GitHuttBr install before copying the new files, so one entry is left; an unrelated app is never touched. An upgrade test installs the last release and this build on top.
  - The .deb and .rpm no longer replace, conflict with or provide another package, and the first run no longer imports another app's data.
  - Every text says GitHuttBr: the UI in 16 languages, the handbook and the site. A test keeps the old name from coming back.
  - The notes of this release open with what to do if the automatic update fails: download the version from the site, or uninstall and reinstall.
  - macOS may ask once for the password so the app can read its saved tokens.
* **release:** stage the enriched changelog before the release commit ([31f686d](https://github.com/StarleyDev/githuttbr/commit/31f686d20f57d9244587c56be621d919093df7b8))

## [4.58.0](https://github.com/StarleyDev/githuttbr/compare/v4.57.0...v4.58.0) (2026-11-26)

### Features

* **pr:** image diffs, every file's diff, and a page that keeps your place ([646763f](https://github.com/StarleyDev/githuttbr/commit/646763f302ef299d3c7ef65672e0c2f4e426af38))
  - Images in a pull request's Files tab show before and after, as in a commit, read from this clone first and from the host otherwise; Git LFS pointers are recognised instead of drawn as a broken image.
  - Every changed file gets its diff, however large the pull request: it is computed here from the two commits (fetched once, quietly, within 20 s when missing), and the host's API is only the fallback. A file without a diff says why, and its counts show a dash instead of +0 -0.
  - Leaving a pull request and coming back returns to the same tab, file and scroll, with every unsent comment, reply and edit still there.
  - A changed file can be copied by path, old path or folder, opened in your editor or shown in its folder; Devin Desktop joins the editors, found through the Linux application menu.
  - Text in legacy encodings and accented file names show correctly.
  - The changelog and release notes list each release's items, not one line.

## [4.57.0](https://github.com/StarleyDev/githuttbr/compare/v4.56.0...v4.57.0) (2026-11-26)

### Features

* **remotes:** spot a password saved in a remote URL and offer to remove it ([cddfb21](https://github.com/StarleyDev/githuttbr/commit/cddfb21d1acb07ac2c06488d853fd0826e10d2df))
  - A password or token saved in a remote URL wins over the profile's token, and an old one fails every fetch and push with "Invalid username or token". On that failure the app now says why and offers to remove it from the URL; the sidebar marks such a remote with a key.
  - Removal asks first, says what changes, warns when the profile has no token for that host (with a way to add one first), and has no undo on purpose: undoing would write the secret back in plain text.
  - The password no longer reaches the window: copying a remote URL, the edit dialog, web links, the workspace export, the sign-in status, subtree URLs and the repository owner all saw it before.
  - Renaming a remote keeps its URLs as they are, never copying a password from a global insteadOf rule or overwriting a separate push URL.

## [4.56.0](https://github.com/StarleyDev/githuttbr/compare/v4.55.0...v4.56.0) (2026-11-26)

### Features

* **pr:** an Updates tab that shows each push to a pull request ([f2e4cc8](https://github.com/StarleyDev/githuttbr/commit/f2e4cc80826d8763a98b36002fd15be29ac3e91a))
  - The pull request page has an Updates tab: every push, newest first, with its date, who pushed and the commits it added or removed; a force push or rebase is marked as history rewritten, and a retarget on Azure as such.
  - "View changes in this update" shows only what that push changed, compared here from its two heads (fetched by id when missing), and says so when it has to fall back to the host's comparison from the common base.
  - Updates that arrived since your last visit carry a New badge.
  - Azure, GitLab and Bitbucket Data Center report pushes natively; on GitHub and Forgejo they are inferred from the commits, and the tab says so.
  - Every diff the app reads now forces the a/ and b/ prefixes, so a global diff.noprefix no longer hides added and binary files.

## [4.55.0](https://github.com/StarleyDev/githuttbr/compare/v4.54.0...v4.55.0) (2026-11-26)

### Features

* **pr:** show comments formatted, and close the pull request gaps ([6c37fda](https://github.com/StarleyDev/githuttbr/commit/6c37fdac17e7dcf35450b625adc346ef254a310b))
  - Pull request and issue comments render as Markdown through a strict profile: no scripts, styles or forms, web and mail links only. Images from other sites wait for a click (a setting in Security can load them always), GitHub comments use GitHub's own HTML, and a very long or deeply nested comment falls back to plain text instead of stalling the window.
  - The editor's Preview matches what the comment will look like once posted.
  - Replying works on a GitHub review thread whose first comment was deleted, and warns when the reply lands in a pending review.
  - A fork pull request's commits can be fetched into a private ref the graph shows, never into a branch name.
  - On Azure, your comments are recognised by account id or sign-in name.
  - Page headers no longer slide up before they pin.
  - The handbook pages for workspaces, branch cleanup, pull requests and security are current in every language.

## [4.54.0](https://github.com/StarleyDev/githuttbr/compare/v4.53.0...v4.54.0) (2026-11-26)

### Features

* **pr:** review pull requests in the app, and clean up local branches ([3894593](https://github.com/StarleyDev/githuttbr/commit/3894593569ed2c30c62973209b9f5ac9ce01de43))
  - Pull requests: comment on a line of the diff, edit and delete your own comments, a Commits tab, the files as a tree with viewed marks that reset when a push changes a file, a count of conversations per file, and cards with the title of #⁠123 / AB#⁠123 references. The page uses the whole tab.
  - Every comment box is a Markdown editor: toolbar, shortcuts, Write/Preview, @mentions and #references, buttons on the right.
  - Tools → Clean up local branches: gone, merged and squash-merged branches, never one whose commits exist nowhere else without a red confirm; undoable.
  - Page headers and dialog buttons stay in view while the body scrolls; page chips carry a word; PR icons follow the icon colours setting.
  - The window never navigates away from the app, and only web and mail links open outside it.

## [4.53.0](https://github.com/StarleyDev/githuttbr/compare/v4.52.1...v4.53.0) (2026-11-25)

### Features

* **pr:** go to a pull request's branches, and right-click in text fields ([a679cc4](https://github.com/StarleyDev/githuttbr/commit/a679cc498f04576137aae0e06cb78c0a8baae31f))
  - From a pull request, "Go to source branch" and "Go to target branch" (header buttons and links in the Branches field) check the branch out and open the repository on it. A branch that only exists on the server is fetched alone, never the whole remote. A copy button sits next to each name, fork pull requests are recognised on GitLab, Azure and GitHub, and the checkout can be undone.
  - Text fields get a right-click menu: cut, copy, paste, select all and spelling suggestions.
  - The PR page stacks its sidebar by the panel's width and keeps the merge bar in view; Mission Control spins the button that is actually running.
  - The pull requests handbook page is now in 14 more languages.

## [4.52.1](https://github.com/StarleyDev/githuttbr/compare/v4.52.0...v4.52.1) (2026-11-25)

### Bug Fixes

* **keychain:** bring back tokens saved before v4.52.0 ([f34a58d](https://github.com/StarleyDev/githuttbr/commit/f34a58d9c861c638ef6267023198bd7b558a88c2))

## [4.52.0](https://github.com/StarleyDev/githuttbr/compare/v4.51.0...v4.52.0) (2026-11-25)

### Features

* **platform:** a pull requests page, clearer token checks, and Electron 45 APIs ([f0bfceb](https://github.com/StarleyDev/githuttbr/commit/f0bfceb223b020b85af1b607b7d210377dc8539f))
  - Pull requests page: open, draft, merged and closed PRs with search, author, reviewer and target-branch filters, CI status, and ‹ › / Alt+←/→ to step through the filtered list from a PR's detail.
  - Token checks tell a refused token from a server that could not be reached, and the server address now comes before the token.
  - The keychain uses Electron's async safeStorage and refuses a basic_text store on Linux; the vault keeps drafts and stops exports when it cannot write.
  - xterm.js 6, web-tree-sitter 0.27 with official grammars (signature changes in 18 languages), React 19, zustand 5, framer-motion 14, lucide 1.x.

## [4.51.0](https://github.com/StarleyDev/githuttbr/compare/v4.50.0...v4.51.0) (2026-11-25)

### Features

* **updates:** roll back to an earlier version from Settings (beta) ([1920a73](https://github.com/StarleyDev/githuttbr/commit/1920a733717ec5bba34f813e92ed7cba73c05847))

## [4.50.0](https://github.com/StarleyDev/githuttbr/compare/v4.49.0...v4.50.0) (2026-11-25)

### Features

* **platform:** move to Electron 45 — macOS 13 Ventura or later is required ([41f66ff](https://github.com/StarleyDev/githuttbr/commit/41f66ff8dcd3df52d5c9ee5dea1b08e29cdcac1a))
* **settings:** warn before importing credentials on Linux without a keyring ([0a227cf](https://github.com/StarleyDev/githuttbr/commit/0a227cf193424a5b63a11884f65d54c6da384018))
* **worktrees:** tell a worktree tab apart from its main repository ([85ffa3f](https://github.com/StarleyDev/githuttbr/commit/85ffa3f0fec3e6e855a94b3d2a5ec827159b12f0))

### Bug Fixes

* **docs:** read handbook images whose alt text wraps onto several lines ([011e362](https://github.com/StarleyDev/githuttbr/commit/011e362da34ceb44ab1c32e6a13d69e20eeb49fb))
* **i18n:** name Settings and the Vault in French and Spanish as the app does ([75d299b](https://github.com/StarleyDev/githuttbr/commit/75d299b3ea01e983e523bdbc1c6006389a9f683d))
* **release:** keep merge commits in the changelog ([3d1a0eb](https://github.com/StarleyDev/githuttbr/commit/3d1a0ebc89a5e26822794e4a5dd62d086d17e9f8))
* **worktrees:** suggest and open new worktrees at an absolute path ([f32ced4](https://github.com/StarleyDev/githuttbr/commit/f32ced43bb257d01f6bd7c3060935197af22aeeb))

## [4.49.0](https://github.com/StarleyDev/githuttbr/compare/v4.48.0...v4.49.0) (2026-11-25)


### Features

* **security:** keep new tokens session-only on Linux without a keyring ([8b4666d](https://github.com/StarleyDev/githuttbr/commit/8b4666defcd82b1917b5e63a14e0b6c9468779bf))
* **settings:** choose what an exported settings file carries ([2db1f38](https://github.com/StarleyDev/githuttbr/commit/2db1f38d5e9a4dae36ad6b8465b3482ed34b82f9))
* **settings:** merge imported profiles with yours instead of replacing them ([b65858c](https://github.com/StarleyDev/githuttbr/commit/b65858ce5304bdc312890857b84d082175ccda41))


### Bug Fixes

* **i18n:** proofread recent Spanish, French and German strings ([c5286c5](https://github.com/StarleyDev/githuttbr/commit/c5286c5dd7377b073911e140a68a35f70018499d))

## [4.48.0](https://github.com/StarleyDev/githuttbr/compare/v4.47.0...v4.48.0) (2026-11-25)


### Features

* **settings:** import only the parts you choose, translating repository paths between machines ([4a510b5](https://github.com/StarleyDev/githuttbr/commit/4a510b573db9397b8467b1ae494e307c34c1964c))
  - Open repository greets with the same art as a new workspace, and its Clone, Create, Create group and Scanned repositories dialogs have a Back arrow to it.
  - Scanned repositories keeps its header and buttons fixed while only the list scrolls; a new group's page offers it too.
  - Settings hints sit between a section title and its control.
  - "Git" is capitalised where it names the program, in every language.

## [4.47.0](https://github.com/StarleyDev/githuttbr/compare/v4.46.0...v4.47.0) (2026-11-25)


### Features

* **avatars:** use an icon from the profile's repositories as its picture ([c184ea8](https://github.com/StarleyDev/githuttbr/commit/c184ea8b3ffe6daf3d66c71e2753eba9fe1016d4))
* **settings:** create profiles without switching, name AI providers, flag a weak Linux keychain ([b3674e2](https://github.com/StarleyDev/githuttbr/commit/b3674e2898e1ffb18df5ab8d1d106181deb0bc52))
  - Settings → Profile → "New profile" creates the profile to edit it, not to switch to it: the app keeps the profile in use and the bar shows the new one. The title-bar switcher still switches, as before.
  - The AI page's "Providers" section says provider throughout ("Add provider", "Default provider"…), not account.
  - Settings → Security warns when Linux has no keyring and Electron falls back to basic_text, where tokens are scrambled with a fixed password. It only warns: nothing already saved becomes unreadable.
  - The license badge opens the license of the installed version's tag, not main's.
  - A failed settle of the general AI's keys is logged (it retries on the next unlock).
  - The model picker's list-or-typed decision moves into lib/modelPicker with tests, and the repository-chat ignore test runs in a repository of its own, so it passes in a worktree too.
* **settings:** set up every AI on the AI page, and stop the model picker jumping ([6fcd2e5](https://github.com/StarleyDev/githuttbr/commit/6fcd2e573dfd4449526dac981d2b5d6ccc831606))

## [4.46.0](https://github.com/StarleyDev/githuttbr/compare/v4.45.0...v4.46.0) (2026-11-24)


### Features

* **settings:** split profile and app settings, and share one AI across profiles ([42ae873](https://github.com/StarleyDev/githuttbr/commit/42ae873a0fcf1228892e935f9f800baad20db95a))
  - The sidebar is two groups: "This profile" (Profile, Integrations) and "App" (the rest, each saying it applies in any profile).
  - A profile bar on the profile pages picks the profile being edited without changing the one in use; an amber band says when they differ, with "Use this profile". New and delete live there, delete confirms.
  - Integrations names the profile on each card, on the link button ("Link to the profile Work") and in the success toast.
  - One general AI serves every profile (AppSettings.ai). A profile may use its own (Profile.ownAI) from its Profile page; going back confirms and removes its accounts. How the AI writes (commit style, instructions, repository chat...) stays per profile.
  - Migration keeps everyone's setup: the in-use profile's AI becomes the general AI, a profile with a different AI keeps it as its own. Keys move to a "@general-ai" keychain entry, settled in the main process on the first unlock so no copy is left behind and none is lost.
  - Section titles in Settings carry the accent and a rule to the edge.


### Bug Fixes

* **site:** name the Apache 2.0 license in the hero badge and sponsor copy ([ac9dad1](https://github.com/StarleyDev/githuttbr/commit/ac9dad1a0453be36c3ea01039919134ebe5f0da7))

## [4.45.0](https://github.com/StarleyDev/githuttbr/compare/v4.44.0...v4.45.0) (2026-11-24)


### Features

* **license:** ship GitHuttBr under the Apache 2.0 license ([7ad585b](https://github.com/StarleyDev/githuttbr/commit/7ad585b056412c0e9076c6b72c20d931a85d94c9))

## [4.44.0](https://github.com/StarleyDev/githuttbr/compare/v4.43.0...v4.44.0) (2026-11-24)


### Features

* **ci:** follow CI runs from GitHub, GitLab, Azure DevOps and Forgejo ([a43a14e](https://github.com/StarleyDev/githuttbr/commit/a43a14eebfaef6a6f150f0258484079aff4c5593))
* **pr:** keep the review and merge actions fixed below the PR conversation ([6a6d73b](https://github.com/StarleyDev/githuttbr/commit/6a6d73bc69141a51cf10630e09221072cb345c0b))


### Bug Fixes

* **repos:** list repositories reached through a link under their scanned folder ([3db2c73](https://github.com/StarleyDev/githuttbr/commit/3db2c732317fb50d61b1ceb0630523a1e816cadd))

## [4.43.0](https://github.com/StarleyDev/githuttbr/compare/v4.42.0...v4.43.0) (2026-11-24)


### Features

* **repos:** list scanned repositories from the Open repository window ([6127790](https://github.com/StarleyDev/githuttbr/commit/6127790dd8d3420d55ad2f46e959bdb427b6ee6f))
* **themes:** color toolbar, sidebar, menu and settings icons by what they do ([26580e1](https://github.com/StarleyDev/githuttbr/commit/26580e12869b7ab41535152d9a213329fdc72b2d))

## [4.42.0](https://github.com/StarleyDev/githuttbr/compare/v4.41.0...v4.42.0) (2026-11-24)


### Features

* **settings:** protect a settings export with an optional password ([54738c0](https://github.com/StarleyDev/githuttbr/commit/54738c01553e29202c04037c67c872f5d0a204b3))
* **ui:** keep a dialog's title and close button fixed while its content scrolls ([8e2c0e9](https://github.com/StarleyDev/githuttbr/commit/8e2c0e95d9a8a5f809ff11e4ad08028b5590f333))
  - Dialogs built for a fixed header — a root that fills the height with a list that scrolls on its own — finally get that height: the conflict and teammate radars, the time machine, range-diff and local CI (and Settings, which already worked this way). Only their list moves now.
  - Every other dialog scrolls as a whole with its title pinned: an <h3> or .modal-title-row at the top sticks, its gap below turned from margin into padding so the resting layout is unchanged.
  - Dialogs rendered as a fragment (title, label, input) stay in normal flow, so inputs and buttons do not stretch.
  - The close button sits above the pinned title; the stacked dialog and the theme dialog get the same frame.

## [4.41.0](https://github.com/StarleyDev/githuttbr/compare/v4.40.3...v4.41.0) (2026-11-24)


### Features

* **commit-edit:** open the editor in the centre pane, with the code editor ([cc50920](https://github.com/StarleyDev/githuttbr/commit/cc50920451055b87800cdf547d094f266e1bdce9))
  - Esc or the header's close button leaves; with unapplied edits it asks first. Clicking outside can no longer throw an edit away, as it could in the modal.
  - The draft lives in the ui store, so switching repository tabs (which unmounts the pane) keeps it; opening another commit over unapplied edits asks before replacing them.
  - The file editor is the file viewer's own editor, extracted as CodeEditor: syntax colours, plus line numbers here. FileViewer uses it unchanged.
  - The commit message follows the code font size setting, like the editor.
  - Handbook page updated in all 16 languages, docs-map entry removed (it is no longer a modal), both screenshots recaptured.
* **compare:** open branch comparison in the centre pane, all at once or by commit ([bfbb418](https://github.com/StarleyDev/githuttbr/commit/bfbb4180ae9a21df9d5c660caefd7b7d30fb1f2d))
  - Two modes, one click apart: All changes (the combined diff, as before) and By commit (one commit's diff). Clicking any commit shows just that commit.
  - The changed files are listed beside the diff with added/removed counts, split from the diff by lib/diffFiles (renames, binaries, quoted paths).
  - Refs, mode, commit and file live in the ui store, so switching repository tabs comes back to the same place.
  - Every entry point (toolbar, palette, ref menu, branch drop, conflict and teammate radars) goes through lib/branchCompare. It refuses while the conflict resolver or commit editor is open in that repository, since the comparison would open behind it; opening a file there closes it instead.
  - Escape closes the view, except an Escape the diff's find box handled.
  - The "commits in / not in" sentence was built by concatenation; it is one interpolated key now. Handbook section rewritten in every language, a by-commit screenshot added, docs-map entry dropped (no longer a modal).
* **settings:** search every settings page from the header ([09636af](https://github.com/StarleyDev/githuttbr/commit/09636af720376805c27ba08741036804bdf46505))
  - Results are grouped by page, with each setting's description; the sidebar counts the matches per page and dims the pages that have none.
  - It matches the label, the description and the page name, ignores case and accents, needs every word typed, and reads the interface language and English together — a Portuguese reader typing "font" still finds it.
  - A result (or Enter for the first) opens its page — and the right Themes tab — scrolls to the setting and flashes it. Esc clears the search first.
  - Only the open page is ever rendered, so the search runs over an index in lib/settingsSearch.ts; a test walks the components each page renders and fails when a labelled setting is missing from it.
  - The code and terminal font-size sliders get a name (aria-label/title): they had none, and the terminal one announced itself as "Terminal theme".
  - Handbook section in all 16 languages, a screenshot, and a README line.
* **site:** redesign the landing page and serve it from git.huttbr.com ([545faf7](https://github.com/StarleyDev/githuttbr/commit/545faf7c0851ab1fecd828dcc455a55ae66b65d8))
  - Hero with the mascot, the graph in a window frame and a stats strip whose counts come from the build (locales, handbook pages), never typed.
  - A showcase row per headline feature beside its screenshot, reusing the already-translated feature.<id>.* copy; the cards keep the rest.
  - Hosts, repository chat with the AI providers, security, themes, an honest disclaimer, and a download card per platform with a button per installer, resolved from the latest release and limited to github.com URLs.
  - A language menu in the header, alongside the footer switcher.
  - 25 new site keys in all 16 locales; the macOS note no longer claims the build is signed and notarised, which this fork's build is not.
  - SITE_URL now points at https://git.huttbr.com (Cloudflare).
  - The share card is recaptured: it still showed the app's old name.


### Bug Fixes

* **compare:** keep the comparison fast, current and in sight ([1f43b99](https://github.com/StarleyDev/githuttbr/commit/1f43b99a431422d5112a5589561de9cea5c0795f))
  - App selected the whole compareView, which the view rewrites on every click and keystroke, so the whole app re-rendered; it now selects the repository only and the view reads its own state.
  - Jumping to a commit in the graph (sidebar branch, palette, code search) closes a comparison open in that repository: it covers the graph, so the jump landed out of sight.
  - Typing a ref compares once, 300 ms after the last keystroke, instead of on every key; the first comparison still runs at once. A refresh that moved a ref (fetch, pull, commit) compares again.
  - A commit whose diff fails to load says why instead of spinning forever; picking it again retries.
  - File rows are buttons, so the list is reachable by Tab.
  - hosting.md links the branch comparison instead of naming the old modal.
* keep the commit editor and settings search fast and their reveal reliable ([42f2845](https://github.com/StarleyDev/githuttbr/commit/42f28455d59209a8de52e8be6b6b54b323833a3e))
  - The app re-rendered on every keystroke in the commit editor: App selected the whole commitEditView, which the draft mirror replaces each time. It now selects the repo path and sha only, and the editor reads its saved draft once, on mount.
  - The code editor re-highlighted every line per keystroke — ~770 ms for a 1.75 MB file, which the commit editor accepts up to 2 MB. Past HUGE_LINES (5000, now shared from lib/highlight with the file viewer) it shows the text uncoloured.
  - Settings search: the reveal's canceller ran as the effect cleanup, which the clearReveal re-render triggered at once — a row rendering late was never scrolled to, and the flash was never removed. It lives in a ref now.
  - Searching no longer unmounts the open page; it is hidden, so unsaved local state (a theme being edited) survives a look at the results.
  - Results are announced as buttons again (listitem role removed); the code editor's text area is labelled with the file name; the commit editor ignores an Escape something else already handled.

## [4.40.3](https://github.com/StarleyDev/githuttbr/compare/v4.40.2...v4.40.3) (2026-11-24)


### Bug Fixes

* **release:** read the macos upload list without mapfile ([0bfb5ea](https://github.com/StarleyDev/githuttbr/commit/0bfb5ea1384068453a94b07b776c710daffd70c0))

## [4.40.2](https://github.com/StarleyDev/githuttbr/compare/v4.40.1...v4.40.2) (2026-11-23)


### Bug Fixes

* **mac:** the unsigned macOS app opens again — 4.38.0 to 4.40.1 wrote a file into the bundle after sealing it, and macOS refused the app as damaged ([bb8668a](https://github.com/StarleyDev/githuttbr/commit/bb8668a12ffd2473ba34ab7daf850948827de5a6))


### Releases

* build macOS on an Intel runner; GitHub's macOS arm64 runners were out of capacity ([8f055e4](https://github.com/StarleyDev/githuttbr/commit/8f055e4a5986332dd6bc2d2bd97891f8733e861d))
* verify every macOS app's signature before uploading it ([e6d79f2](https://github.com/StarleyDev/githuttbr/commit/e6d79f2520c8016277eca27eb44b263b917f202c))
* close, not open, the macOS-missing issue when the build is already on the release ([a15bf0c](https://github.com/StarleyDev/githuttbr/commit/a15bf0c830bf32658180c2e118919cc1737b0534))

## [4.40.1](https://github.com/StarleyDev/githuttbr/compare/v4.40.0...v4.40.1) (2026-11-23)


### Features

* **terminal:** pick the shell on macOS and Linux in Settings → Layout (system default, the shells in /etc/shells, or a custom path) ([54283b6](https://github.com/StarleyDev/githuttbr/commit/54283b6c488aa6129fcf9b56a4ad316372e70c31), [287d678](https://github.com/StarleyDev/githuttbr/commit/287d6785a122af0363325add9390779a353ab4a7))


### Bug Fixes

* **terminal:** start `$SHELL`, falling back to the account's login shell, and tell programs inside the terminal which shell runs ([755773d](https://github.com/StarleyDev/githuttbr/commit/755773d27bfe379f7eebf5955652218e5146dfec), [5097177](https://github.com/StarleyDev/githuttbr/commit/50971776b9a75b223f17aeeb8615f983a3d8a1e0))
* **terminal:** keep a fish user's PATH in launch tasks on Debian/Ubuntu ([5097177](https://github.com/StarleyDev/githuttbr/commit/50971776b9a75b223f17aeeb8615f983a3d8a1e0))


### Releases

* build macOS on macos-15, and let a manual backfill run while a release is still queued ([c53911e](https://github.com/StarleyDev/githuttbr/commit/c53911e39f094cdd54a8ea86cb0d47dacf90f4e9))
* move every GitHub action to its Node 24 release ([980e1ac](https://github.com/StarleyDev/githuttbr/commit/980e1ac570692cdd15044f43ec8ae00cd752dbe2))

## [4.40.0](https://github.com/StarleyDev/githuttbr/compare/v4.39.1...v4.40.0) (2026-11-23)


### Features

* **terminal:** dock under the graph and open with each repository by default ([570cab3](https://github.com/StarleyDev/githuttbr/commit/570cab3e49abdf11bef555768b62a42016ec1477))
* **terminal:** move a bottom-docked terminal to the center once on upgrade ([eb251a4](https://github.com/StarleyDev/githuttbr/commit/eb251a496dd08dcc665b6a0f0a1c652d8310441b))
* widen the create pull request dialog by 20px ([9ff2d21](https://github.com/StarleyDev/githuttbr/commit/9ff2d217a4911ab28e80ba741ac344bb7df609fd))

### Bug Fixes

* **pr:** prefill a new pull request from the remote base, not the local branch ([eb30f86](https://github.com/StarleyDev/githuttbr/commit/eb30f862bc64c3e00d3a5370352952157a9bae3b))
  - refreshPrBase (write, exclusive lock): a quiet, non-interactive `git fetch --no-tags <remote> <target>` with a 10 s timeout; never throws, returns whether the ref was refreshed.
  - prComparison (read): compares against refs/remotes/<remote>/<target>, falling back to the local target when the remote has no such branch; `log --no-merges base..source` and `diff base...source`.
* **updater:** treat a release without this platform's update file as no update ([97d4137](https://github.com/StarleyDev/githuttbr/commit/97d413776935caf4db25b4304d7fa292044e3667))


### Releases

* publish Linux and Windows without waiting for a macOS runner; macOS uploads when it builds, retries on its own for 48 h, and opens an issue while it is missing ([f6d506b](https://github.com/StarleyDev/githuttbr/commit/f6d506bfaf0df51332877700ba7beb5994b260f5), [9ecceef](https://github.com/StarleyDev/githuttbr/commit/9ecceefa51c3b48eeb72762172d27fc8677f10db))
* retry only the macOS job, never republish after a manual cancel, and never let two macOS builds of one tag overwrite each other ([d9cc191](https://github.com/StarleyDev/githuttbr/commit/d9cc19127b4bd69312685ec02f05f48bfe48e95e), [4921395](https://github.com/StarleyDev/githuttbr/commit/49213953e0912378e0422213ef51f90740d6448b), [5251319](https://github.com/StarleyDev/githuttbr/commit/525131984fc88d51e8ded924c0d18b16e796fc98), [dbaf96d](https://github.com/StarleyDev/githuttbr/commit/dbaf96dbbb3aa1d9d307e2b5b2fde475689e5cb3))

## [4.39.1](https://github.com/StarleyDev/githuttbr/compare/v4.39.0...v4.39.1) (2026-11-23)


### Features

* **pr:** make opening the new pull request in the browser optional ([c20aa65](https://github.com/StarleyDev/githuttbr/commit/c20aa65a0614c22bc63bffe03d8d5e8f7808bf04))

## [4.39.0](https://github.com/StarleyDev/githuttbr/compare/v4.38.0...v4.39.0) (2026-11-23)


### ⚠ Upgrading from 4.38

Export your settings **with tokens** (Settings → Data) before installing. Settings and preferences move automatically; saved tokens and AI keys must be imported from that export or typed again, because the OS keychain entry is new. See [Upgrading from 4.38](docs/help/upgrading.md).


### Features

* rename the product to GitHuttBr: app name, settings folder, packages, the `githuttbr` command and `GITHUTTBR_*` variables ([5f9d92a](https://github.com/StarleyDev/githuttbr/commit/5f9d92a46837f1f25bf0b3514a9e5a47426eab65), [2cb3ce2](https://github.com/StarleyDev/githuttbr/commit/2cb3ce22923b1d66352d48949f298eae092fa63f))
* write repository data as `.githuttbr.json`, `githuttbr.*` config keys and `refs/githuttbr/*`, still reading the old names ([ba2aefc](https://github.com/StarleyDev/githuttbr/commit/ba2aefc7966968912fb4512230ad4ad477cd1cf8), [f69004a](https://github.com/StarleyDev/githuttbr/commit/f69004a9ca9cfa77405cac905718cb841aedee4c))
* carry settings, preferences and plain user data over from 4.38 on first launch, once; tokens and AI keys come back from an export made with tokens ([5eaaeb3](https://github.com/StarleyDev/githuttbr/commit/5eaaeb3b4a3a7def73014f9e27d8b1741651f069), [f51d458](https://github.com/StarleyDev/githuttbr/commit/f51d458e7cfe07b77318ef01c90a6d8b05a095ef), [9536409](https://github.com/StarleyDev/githuttbr/commit/95364095248a66c4d9589b127fa9e7b0550cb91a))
* repoint 4.38 diff converters automatically and flag git editors left on the old command ([d319758](https://github.com/StarleyDev/githuttbr/commit/d3197585fd2153e4c8872db6b416679bb020db10), [6065f87](https://github.com/StarleyDev/githuttbr/commit/6065f87c39c56bad40694bd88bc934bbd001a019), [f3b7872](https://github.com/StarleyDev/githuttbr/commit/f3b787278bf331b518c00976d98286821eefb520))
* show GitHuttBr and the new identifiers everywhere the app and the website display text ([0746009](https://github.com/StarleyDev/githuttbr/commit/0746009853482ca8fa4c67c52a7dfd6eaa2715f0), [2215424](https://github.com/StarleyDev/githuttbr/commit/22154248465b3f4c7281a2833c501cdbe6e999d3))
* website points at this repository ([e8a6bad](https://github.com/StarleyDev/githuttbr/commit/e8a6bad654c30ce86f9fa8b2c276a1da1af2469b), [aff412c](https://github.com/StarleyDev/githuttbr/commit/aff412ccaa76d0d9fc2306fb95f5212948d5f385))


### Bug Fixes

* keep the pre-rename app id so updates replace 4.38 in place; the deb replaces the old package ([db068b2](https://github.com/StarleyDev/githuttbr/commit/db068b2108abada2b58522113bbf7454a8883af7))
* read the legacy repository config file in doctor, status and config ([bf6c8a3](https://github.com/StarleyDev/githuttbr/commit/bf6c8a3c3c478b11b4af1e273f198ad04c269e1f))
* also export the pre-rename device variables to launch configurations ([d72af9a](https://github.com/StarleyDev/githuttbr/commit/d72af9a830294a34aa3b70e1cc7b50587e798acc))
* name the stale command link that was actually found ([22edd84](https://github.com/StarleyDev/githuttbr/commit/22edd84601fcd8f254756cf8d1d98a4c1409f68e))


### Documentation

* add an upgrading from 4.38 page, rename the fork's own docs and regenerate the screenshots ([de6044c](https://github.com/StarleyDev/githuttbr/commit/de6044c319b6de176031181f36f056a2ec6bee8a), [53ed46f](https://github.com/StarleyDev/githuttbr/commit/53ed46fc433aa08445838f7f94153f3d202cced1), [cabe9e2](https://github.com/StarleyDev/githuttbr/commit/cabe9e2a229b845fb8b0e27611e342b0089d7751))

## [4.38.0](https://github.com/StarleyDev/githuttbr/compare/v4.37.2...v4.38.0) (2026-11-23)


### Features

* support github enterprise server hosts ([c14249e](https://github.com/StarleyDev/githuttbr/commit/c14249e5c017747e61dfdc876a9fabd15deae5d7))
* let a profile hold several self-managed gitlab servers ([3ce66a7](https://github.com/StarleyDev/githuttbr/commit/3ce66a786e0ba888383e28657501e813bdeaaf1e))
* support bitbucket data center servers ([30d5543](https://github.com/StarleyDev/githuttbr/commit/30d55435bba0b65f510492c0cbce3b6b18e6fc3c))
* show github profile pictures for commit authors ([cc36e4a](https://github.com/StarleyDev/githuttbr/commit/cc36e4aae42269dcd36e5c754c8235624dff0ccf))
* pick reviewers, assignees and labels when creating a pull request ([d8ac9df](https://github.com/StarleyDev/githuttbr/commit/d8ac9df091eaa775c1440ca33b5a7732f247255b), [f3d1506](https://github.com/StarleyDev/githuttbr/commit/f3d15060d93adcedf29cadd3ddd6a8a67f62b9c5), [b824d9c](https://github.com/StarleyDev/githuttbr/commit/b824d9ca9faef2b3e4130976f30d69e667e07da6), [f195a48](https://github.com/StarleyDev/githuttbr/commit/f195a4892d36f3b0ca060af5275554f0ab69e73e), [9658372](https://github.com/StarleyDev/githuttbr/commit/96583724976c287fced99e89ecb1f4df6b9fb9a5))
* run every repository hosting action as the profile the repository is bound to ([68088de](https://github.com/StarleyDev/githuttbr/commit/68088deaba6dfbfc460076929926e0f4f7658073), [ad513f4](https://github.com/StarleyDev/githuttbr/commit/ad513f4fd55171630cb37699dbb987c682a6e63c), [7c544f6](https://github.com/StarleyDev/githuttbr/commit/7c544f67132bdf762277ea02c1ebd1725bb86132), [6f1de1e](https://github.com/StarleyDev/githuttbr/commit/6f1de1e4ac3ebcd6bdea81c3040cfd983d81bb13))


### Security

* serve the profile token to git's helper over a private endpoint, not the environment ([a77fef5](https://github.com/StarleyDev/githuttbr/commit/a77fef5268693369da9eb830e12a789c1cd952e3), [d911de1](https://github.com/StarleyDev/githuttbr/commit/d911de13049955fc389cf57404367590d845ddd5))
* scope credential config to the server and encode its key ([fe4af8e](https://github.com/StarleyDev/githuttbr/commit/fe4af8ea6985258d931c9e19d4a57a225e1b2ff4))
* match remotes on their encoded path and exact cloud hosts; resolve a provider by its full server address ([26204dc](https://github.com/StarleyDev/githuttbr/commit/26204dc519ad6de9e5ccc8806a64314391bf9331), [46e8288](https://github.com/StarleyDev/githuttbr/commit/46e828845b02bce3d9d056e1e0fee4a9f2b468ee), [b663d07](https://github.com/StarleyDev/githuttbr/commit/b663d0732ec39a89b649927ad78f5ae115477925))
* keep private servers, profile names and stale tokens out of reports and files ([acd6e34](https://github.com/StarleyDev/githuttbr/commit/acd6e34e7cefb95e024bf28d33671dcd87bbf211), [00a9218](https://github.com/StarleyDev/githuttbr/commit/00a92181d18439b83a72e6c6fb10a7428696a56c))
* harden appimage paths, packaged cli shims and mac notarization ([ca5020c](https://github.com/StarleyDev/githuttbr/commit/ca5020c33544778779c3862aac875899060cbaba))
  - AppImage: never persist a path under the per-launch /tmp mount. "Install the command" refuses with a translated reason; the bundled textconv is offered disabled and setDiffDriver refuses a mount path. Stale links and textconv entries an older AppImage wrote are flagged, with a removal action.
  - Packaged shims: after-pack writes cli/app-binary with the real executable per platform; the command and textconv shims run it with ELECTRON_RUN_AS_NODE and fail closed instead of falling back to a node on PATH. macOS opens the bundle the shim lives in, not an app looked up by name.
  - macOS privileged install: every path is single-quoted for the root shell.
  - Warn on stderr when the app runs with --no-sandbox; document the AppImage sandbox behaviour and the .deb AppArmor/RunAsNode limitation.
  - Release workflow: fail a signed mac build whose notarization secrets are empty.
* stop saved tokens and ai keys from being silently wiped; atomic settings writes and safe recovery from a damaged settings file ([c74cb3a](https://github.com/StarleyDev/githuttbr/commit/c74cb3a2428bd1e440cf011d573c4b6bc12a7283), [da849a0](https://github.com/StarleyDev/githuttbr/commit/da849a021abfe80231a74094a1ed1cbc20b214f6), [c320269](https://github.com/StarleyDev/githuttbr/commit/c32026937f89318b83d6c717d093faf7ad6f9076), [20198b0](https://github.com/StarleyDev/githuttbr/commit/20198b0d8297f2717658d6b6d4900ce9d9ff0542), [a5f682d](https://github.com/StarleyDev/githuttbr/commit/a5f682df81540154b99c2147f25550173dfaa216), [0d60b44](https://github.com/StarleyDev/githuttbr/commit/0d60b4485de103422b8f41450b32b0cc9f04ea6d))
* keep avatar lookups off the keychain and stop caching 404s as misses ([b49a885](https://github.com/StarleyDev/githuttbr/commit/b49a8854e2436df0a6652078e777227bbc015e3d), [d09f66b](https://github.com/StarleyDev/githuttbr/commit/d09f66b81b76f63dba0564faa180588dc053fb31), [be2597c](https://github.com/StarleyDev/githuttbr/commit/be2597c4cfeec2417d2b551510767dab5450a0b9))


### Bug Fixes

* clone as nobody when the picked profile has no credential ([1849827](https://github.com/StarleyDev/githuttbr/commit/18498272279e2a501bd1041508b932f14bf4b961))
* offer create pr for profiles with only an enterprise or data center token ([8813b7c](https://github.com/StarleyDev/githuttbr/commit/8813b7ce11d7fe07d2ad1ca9a026d401adef31a1), [ae3471f](https://github.com/StarleyDev/githuttbr/commit/ae3471f432feb91af36dbc2cb06cf46400a7eb75))
* drop a removed server's token from the encrypted store; clear a session-only token the user empties ([3fa6240](https://github.com/StarleyDev/githuttbr/commit/3fa62409866d097da9d4ef277d98833e177c0fe0), [9c56808](https://github.com/StarleyDev/githuttbr/commit/9c568082d34ae276fbaffc2f70f7995db6beb6c1))
* translate hosting errors and no-credential messages shown outside toasts ([bccfe7c](https://github.com/StarleyDev/githuttbr/commit/bccfe7c50d1d653dc57738264a5e513ccc62a3f0), [407a0e5](https://github.com/StarleyDev/githuttbr/commit/407a0e51453017f07cf98050f5f7ee60148171c4))
* let a settings row check its token against a server not saved yet ([e810589](https://github.com/StarleyDev/githuttbr/commit/e8105897cdaafc92b674cbf5ea776f5db63d2867), [faf5b9b](https://github.com/StarleyDev/githuttbr/commit/faf5b9b9f3d734e8bbabc7065b4e8c1519770d0c))
* keep empty commit lists per repository and re-ask avatars on unlock ([2b0df70](https://github.com/StarleyDev/githuttbr/commit/2b0df70a7ba9aed3f71bc0df61557fbf819285ba))

## [4.37.2](https://github.com/StarleyDev/githuttbr/compare/v4.37.1...v4.37.2) (2026-11-23)


### Bug Fixes

* catch appimage mount paths anywhere on a textconv line ([c7bb0b0](https://github.com/StarleyDev/githuttbr/commit/c7bb0b0bc40efd520f55235c3b355db1981e2711))
* docs guard sees wrapped palette entries, map the cli commands ([9ca94d5](https://github.com/StarleyDev/githuttbr/commit/9ca94d51b604d8413ea216af17d0a4473ce7dc1a))
* keep background reads read-only and explain a refused move-aside ([c3fffa2](https://github.com/StarleyDev/githuttbr/commit/c3fffa29f2349435b03e818200c189d0677f82bc))
  - remove the persisted tombstones (pendingSecretClears, loadPendingClears, flushTombstones, forgetPendingClears). Clears made with the keychain off hold for the session and reach the store when the keychain is turned on in that session; a stale list in the file is dropped, never obeyed
  - readers outside the settings queue (profileAuth, allProfileAuth, activeProfileAiKey) never write; the plaintext-token migration runs only from the queued settings:unlock
  - the keychain question settles only on a main-frame, cross-document navigation, not on the PDF preview's iframe loading
  - a move-aside refused because the token store could not be copied answers { refused: 'secrets-copy', dir } and the boot screen explains it
* refuse appimage mount paths for cli and textconv ([67cc87b](https://github.com/StarleyDev/githuttbr/commit/67cc87b5e0223252fe2a0b1ee1cf54086f6818ac))
  - cli: install refuses with a translated reason under an AppImage; a stale command link into a mount is warned about once per launch and removable from the palette (re-read before unlink, never escalated).
  - attributes: bundled converters are disabled under an AppImage, setDiffDriver refuses a mount path, and an existing stale driver is flagged with a Remove button (no undo).
  - handbook: cli, attributes and security notes, including how to find stale textconv entries in other repositories.
* settle abandoned keychain asks and keep keychain-off clears for the session ([905b2f1](https://github.com/StarleyDev/githuttbr/commit/905b2f13612459575972c71a5080b00f93640306))
  - a consent question whose page reloads, crashes or is destroyed settles as unanswered, so settings:get is never stuck behind it
  - clears made with the keychain off persist as slot ids (pendingSecretClears) and reach the store at the next load or write, surviving a restart
  - the keychain-enable move bumps the generation on arrival, not in the queue
  - moving a damaged settings file aside copies the secrets first, or refuses
  - a failed directory fsync after the rename never fails the write
  - a fresh store (keychain usable, or first created by a save) counts as served
  - separate retry budgets for busy reads and parse failures
  - textconv globs into /tmp or before a mount name count as ephemeral
  - a refused save on a damaged file is toasted once, in every locale
  - a failed read-back after an import no longer hides why the import failed
* stop settings imports and saves from wiping saved tokens ([4c22542](https://github.com/StarleyDev/githuttbr/commit/4c225420b04337ed325fdbabd0855a920d5ee6f6))
  - Importing a tokenless export (the default) with Settings unlocked cleared every token and AI key. An import now merges; a file carrying credentials asks Add to mine / Replace all / Cancel, and only Replace all overwrites.
  - A debounced save scheduled before settings:unlock but landing after it was read as "clear everything". get/unlock replies carry a generation, saves echo it, and only a save from the latest reply can clear; persist sends the state at fire time and a pending save is flushed before a load.
  - The settings JSON and the token store were written in place: torn reads, interleaved writes, and a half-written file read as defaults. Writes are now atomic (owner-only temp file, fsync, rename) and serialized per path; a file that exists but cannot be parsed is retried, then an error, and the window says so instead of spinning.
* stop settings saves from overwriting unreadable files or reviving tokens ([ff6e9ad](https://github.com/StarleyDev/githuttbr/commit/ff6e9adc3793a0af8e0417f47a678863514bf455))
  - refuse every settings save until a get/unlock has answered, and while the file is known unparseable; the renderer store also ignores changes until it has loaded, so the boot error screen can no longer save defaults
  - pass the load failure kind (parse, io, other) through ipc; only a parse error is called damaged, every error offers a retry, and a damaged file can be renamed aside (never deleted) to start fresh; locked files retry ~2 s
  - refuse "replace all" imports while the keychain is off instead of reporting success and keeping the old tokens
  - decide whether a save may clear credentials when it arrives, take the reply generation before reading, serialize settings reads and writes, and make reloads wait for saves in flight
  - with the keychain off, a cleared token is gone for the session and its stored copy is deleted when the keychain is turned on
  - only a reply carrying the decrypted store lets a blank mean a clear, and moving session tokens into the store starts a new generation
  - write through a symlinked settings file and fsync the directory after the rename

## [4.37.1](https://github.com/StarleyDev/githuttbr/compare/v4.37.0...v4.37.1) (2026-11-23)


### Bug Fixes

* bump electron to 43.8.12 and audit it in ci ([3084669](https://github.com/StarleyDev/githuttbr/commit/3084669d1f45228ac435877ef475153871b1b47d))
* drop cwd-relative search path entries before main spawns anything ([00da47b](https://github.com/StarleyDev/githuttbr/commit/00da47b3a670fd83a00eb8406df499d502743b28))
* harden git argument, credential redaction and clone paths ([c34c7c1](https://github.com/StarleyDev/githuttbr/commit/c34c7c1bdabe7a7e864cc98abaa3db2a564319d7))
  - remoteBranches runs `ls-remote --heads -- <url>` from a neutral cwd and refuses option-shaped URLs; every network call (fetch, push, ls-remote, subtree, submodule, remote add/edit, bundle fetch) now puts `--` before its positionals, and withRemoteAuth refuses an option-shaped remote
  - one shared redaction helper (shared/redact.ts) takes URL userinfo up to the last `@`, so a token holding `/` no longer leaks; it also masks bare GitHub, GitLab, Atlassian and Bitbucket DC token shapes. Used by the op log, toasts, the repo-chat result and bug reports
  - Forgejo job-log and Azure build-log URLs refuse `..` segments and are checked again after normalisation, so the token stays on its instance
  - the multi-branch push secret guard holds a branch whose outgoing files could not be listed instead of treating it as clean
  - clone refuses folder names that escape the parent, name a Windows device or read as an option; the batch dialog sanitises server names
  - the handbook states that a profile token reaches repository hooks
* ignore --shot in packaged builds ([216b753](https://github.com/StarleyDev/githuttbr/commit/216b7538fe0f0fe28c42bb4162d2901c44e8c6b0))
* set electron fuses and drop dyld entitlements on macos ([bacc2cc](https://github.com/StarleyDev/githuttbr/commit/bacc2cce5f2d0977a52fd654a43069e9d0ec764b))

## [4.37.0](https://github.com/StarleyDev/githuttbr/compare/v4.36.1...v4.37.0) (2026-11-23)


### Features

* **docs:** warn when a translated handbook page has fallen behind its english ([b96f092](https://github.com/StarleyDev/githuttbr/commit/b96f092d25bc8228b66ef8fc7d6cef40c27df3d2))
* extend the i18n guard with a syntax pass ([8f6649a](https://github.com/StarleyDev/githuttbr/commit/8f6649a8aa787f984b0e9c679fcf2d638da4be83))
* push several branches at once ([331150a](https://github.com/StarleyDev/githuttbr/commit/331150acd9281423ead909acdf53b1c26f8ef899))


### Bug Fixes

* **build:** derive the licence list from the lockfile, not npm ls paths ([50d9020](https://github.com/StarleyDev/githuttbr/commit/50d9020881f9da0f0db0a51f9a4a1282ff1fae7a))
* clear the push destination clash on select all/none ([c3ddc78](https://github.com/StarleyDev/githuttbr/commit/c3ddc78a63fda751ac240ed845ca3e9721b33306))
* clear the push destination clash when the remote changes ([a693a6a](https://github.com/StarleyDev/githuttbr/commit/a693a6a5abaa6a2d9a76aaf473314147e145157a))
* highlight on-demand code fences that mount after their language loads ([65afd76](https://github.com/StarleyDev/githuttbr/commit/65afd76cd0e8e04a3ba6d30e7f11d53aed8c76f9))
* push each branch to its own name in the push branches dialog ([6bb2f04](https://github.com/StarleyDev/githuttbr/commit/6bb2f04cd7bc5d50f5bb66fcf99f96e80e783588))
* send chat action failures to the model in english, translated on the card ([2f37f8b](https://github.com/StarleyDev/githuttbr/commit/2f37f8b89288855e01d82c851ab109a2306f6bb4))
* translate the renderer copy the i18n guard could not see ([3fe620f](https://github.com/StarleyDev/githuttbr/commit/3fe620f9c7156c25541f68907362654fb546f45e))


### Performance Improvements

* load xterm with the first terminal instead of at startup ([b79d87e](https://github.com/StarleyDev/githuttbr/commit/b79d87e732d4d53b54f5fa2df0a2044dc469b8c9))
* register a curated highlight.js set and load other languages on demand ([9d6b70b](https://github.com/StarleyDev/githuttbr/commit/9d6b70be789d424d2c4f532ce6e68c89dbcb6fc6))

## [4.36.1](https://github.com/StarleyDev/githuttbr/compare/v4.36.0...v4.36.1) (2026-11-22)


### Bug Fixes

* allow the app's own config keys in simple-git before its next major blocks them ([0f48aef](https://github.com/StarleyDev/githuttbr/commit/0f48aef4ca2a44d569fe0138bb609d7bbf35830b))
* show the pull requests that close an issue, from github's graphql ([b9f6ef9](https://github.com/StarleyDev/githuttbr/commit/b9f6ef9c32487dd7a5fbf0119bfbfdd662c7fd9d))
* upgrade echarts and uuid past their security advisories ([b0984b9](https://github.com/StarleyDev/githuttbr/commit/b0984b9ed913e80268372cf5a558cb01f70a6cd6))


### Performance Improvements

* load only the active ui language at startup ([d2fd25e](https://github.com/StarleyDev/githuttbr/commit/d2fd25ec586f70e6820a6477e5b760dab1152bdf))
* load the 3d cosmos view and the licenses page only when they open ([a366fc4](https://github.com/StarleyDev/githuttbr/commit/a366fc4c589d075d8e744fb38685fcd90b6553dd))

## [4.36.0](https://github.com/StarleyDev/githuttbr/compare/v4.35.0...v4.36.0) (2026-11-22)


### Features

* keep clones running in the background, cancel them, and clone several at once ([c62b9c7](https://github.com/StarleyDev/githuttbr/commit/c62b9c7fd40a075cf074268ae75c968ca5547857))


### Bug Fixes

* apply imported settings immediately, not after a restart ([ae6e550](https://github.com/StarleyDev/githuttbr/commit/ae6e5501976c475e6abb2ae16b8d86d13f5d6f0b))

## [4.35.0](https://github.com/StarleyDev/githuttbr/compare/v4.34.4...v4.35.0) (2026-11-21)

### Features

* connect a ChatGPT or Claude subscription during onboarding and in Settings → AI ([1af5b46](https://github.com/StarleyDev/githuttbr/commit/1af5b4632e483856feaa3b3a96987cf4dde03dad))


### Bug Fixes

* update SheetJS to 0.20.3, past its prototype-pollution and ReDoS advisories for spreadsheet parsing ([cf82c5e](https://github.com/StarleyDev/githuttbr/commit/cf82c5e90580f3577a9a687a171b953bd8f4b6d6))
* validate and deduplicate Azure build links, and read build logs through the shared streaming reader ([ea373f1](https://github.com/StarleyDev/githuttbr/commit/ea373f1f35ea282282815193c632f917f43f9254))
* isolate commit-signing drafts and queue reversible config writes ([6d99f31](https://github.com/StarleyDev/githuttbr/commit/6d99f314e400289bbe6fd2b65bc3f2db0a85e643))
* ignore review notifications that come from a previous profile's request ([e67c61a](https://github.com/StarleyDev/githuttbr/commit/e67c61a0cfbe3861a69a69219cf32cac0d9006e9))
* stop a cancelled test run before its runner starts ([862d7e5](https://github.com/StarleyDev/githuttbr/commit/862d7e5057e4a74a07af1bdbaf0ebd15d4790742))
* track test cancellation while the report directory is prepared ([f0d9730](https://github.com/StarleyDev/githuttbr/commit/f0d9730f3015baff1f98411068efbc450c014bc1))
* resolve canonical repository paths in test reports ([add00bc](https://github.com/StarleyDev/githuttbr/commit/add00bc4314bf5e35d1c6e1d1944d1e80c6f00c5))


## [4.34.4](https://github.com/StarleyDev/githuttbr/compare/v4.34.3...v4.34.4) (2026-11-21)


### Bug Fixes

* never send an AI API key over plaintext http off this machine ([5889253](https://github.com/StarleyDev/githuttbr/commit/5889253b9132cd8e58f575fcf985fefd4735ead7))
* strip private details from an error before reporting it as an issue ([c2de86e](https://github.com/StarleyDev/githuttbr/commit/c2de86ed8ede96a71da283c3f9492a3ec471cee1))

## [4.34.3](https://github.com/StarleyDev/githuttbr/compare/v4.34.2...v4.34.3) (2026-11-21)


### Bug Fixes

* let Linux desktops tie the app's window to its menu entry ([29bb878](https://github.com/StarleyDev/githuttbr/commit/29bb878783680e4cb0034899c53859d86551c051))

## [4.34.2](https://github.com/StarleyDev/githuttbr/compare/v4.34.1...v4.34.2) (2026-11-21)


### Bug Fixes

* save commit-signing settings as they change, like the rest of Settings ([4028e20](https://github.com/StarleyDev/githuttbr/commit/4028e20ab33ca814861687f82ac7837f85a7d892))

## [4.34.1](https://github.com/StarleyDev/githuttbr/compare/v4.34.0...v4.34.1) (2026-11-21)


### Bug Fixes

* move to simple-git 4, past its command-execution advisories ([1594dc7](https://github.com/StarleyDev/githuttbr/commit/1594dc7a3f9cc144c0324040c272082e73d8a4a1))
* update js-yaml, dompurify and xmldom past their security advisories ([8eb7d13](https://github.com/StarleyDev/githuttbr/commit/8eb7d138b056ba0c5ddd23749faaa2ca6744ec3d))

## [4.34.0](https://github.com/StarleyDev/githuttbr/compare/v4.33.0...v4.34.0) (2026-11-21)


### Features

* fetch only the stale repos from mission control, and name the operation in the row's language ([76111a4](https://github.com/StarleyDev/githuttbr/commit/76111a46c0541f6fef339399ba0729d1260443c1))
* show Azure build validation as checks, and read an Azure Pipelines build's log ([d9b47f0](https://github.com/StarleyDev/githuttbr/commit/d9b47f03475a25db1b6164c106a143dba5201c45))


### Bug Fixes

* define the colour variables the stylesheet uses but no theme sets ([c08f32a](https://github.com/StarleyDev/githuttbr/commit/c08f32a30afd6b34e0ff772cc871b6bf7f86ed08))

## [4.33.0](https://github.com/StarleyDev/githuttbr/compare/v4.32.0...v4.33.0) (2026-11-20)


### Features

* show each repo's last commit, last fetch and a column layout in mission control ([60278ad](https://github.com/StarleyDev/githuttbr/commit/60278adad91151a7ca9178a50c17fb95f0af5710))

## [4.32.0](https://github.com/StarleyDev/githuttbr/compare/v4.31.0...v4.32.0) (2026-11-20)

### Bug Fixes

* keep only a Forgejo job log's tail in memory, and keep its panel on its check ([b78b6e8](https://github.com/StarleyDev/githuttbr/commit/b78b6e803512407001a7ccd6beaed4714f33c140))
  - The whole log was read into the main process and only then cut to its last 512 KB, so a job that printed hundreds of megabytes allocated all of it. readTail streams the body and keeps just the tail, trimmed to a whole line.
  - The open log was tracked by position in the checks list, so a refresh that reordered the list showed another check's log. It is tracked by the check's link now.
  - The GitHub notifications doc comment sat above forgejoInbox; it is back on the function it describes.
* no burst of review notifications after a profile switch ([362957e](https://github.com/StarleyDev/githuttbr/commit/362957eaa24ddaad74128a46cfa99369b5db4b74))
* tell a cancelled test run apart from the next one ([7c5149f](https://github.com/StarleyDev/githuttbr/commit/7c5149ff9b59d846d38e24d4d7e0ab0b58fe9210))
* translate the notification reasons ([acd023a](https://github.com/StarleyDev/githuttbr/commit/acd023a839852f4915f1bb29918157d151684867))

## [4.31.0](https://github.com/StarleyDev/githuttbr/compare/v4.30.0...v4.31.0) (2026-11-20)


### Features

* run the project's tests from the Problems dock ([632b771](https://github.com/StarleyDev/githuttbr/commit/632b7716512ff3f6487c3db92f7cc600f91d1d33))


### Bug Fixes

* run tests without a shell, and make a stopped run look stopped ([72b5d45](https://github.com/StarleyDev/githuttbr/commit/72b5d45677ea255484048849b949eee5cde1c98e))
  - Windows ran the runner's .cmd shim through a shell, which concatenates arguments unescaped: a space in the user's temp path broke every run, and an & in a repository folder's name executed a command. The runner's own JS entry (its package.json bin) now runs through Node directly — the Node on PATH, else Electron's as Node — with no shell anywhere.
  - A cancelled run came back as "the runner finished without a report" and replaced the last result; it now reports itself cancelled and is dropped.
  - No runner installed: an untranslated English error toast from the palette. The store re-detects before running and the panel's translated text explains; main returns 'unavailable' instead of throwing.
  - The error chip and the Problems command open the dock on Problems, not on whichever tab was used last.
  - A test at the root no longer takes its failing line from another file of the same name in a subfolder.
  - The runner is re-detected when the window regains focus; rows key by position; the report goes to a private mkdtemp directory; a timeout says so; the Tests section is translated into every locale.

## [4.30.0](https://github.com/StarleyDev/githuttbr/compare/v4.29.0...v4.30.0) (2026-11-20)


### Features

* a desktop notification when a pull request starts waiting for your review ([da21fa3](https://github.com/StarleyDev/githuttbr/commit/da21fa3098df8cf0c09ac566ba8d2176c86846a9))
* issues, milestones, releases and notifications on Forgejo ([88dade2](https://github.com/StarleyDev/githuttbr/commit/88dade2155acfdaf39e6d10cc69831c2a13b8946))
  - issues: list, detail with comments, close/reopen, create;
  - milestones: list (their page is /owner/repo/milestone/<id>, which the API does not send) and the issues in each;
  - releases: the most recent, a draft counted as unpublished;
  - notifications: the active profile's Forgejo inbox joins GitHub's, newest first, its ids prefixed fj: so marking one read goes back to Forgejo.
* read a Forgejo Actions job's log in the PR page's Checks tab ([8d7dce1](https://github.com/StarleyDev/githuttbr/commit/8d7dce1d50a77cb462c5f18203ec73d460b08d86))

## [4.29.0](https://github.com/StarleyDev/githuttbr/compare/v4.28.0...v4.29.0) (2026-11-20)


### Features

* show the work items linked to an Azure DevOps pull request ([a217c67](https://github.com/StarleyDev/githuttbr/commit/a217c67f8bbcca430a43238fb031144deb40a518))
* suggest Makefile targets, Composer scripts and branches in the terminal ([d8cebb0](https://github.com/StarleyDev/githuttbr/commit/d8cebb032589f7c10a124c13778bd4ffafdc4685))
* suggest package.json scripts after npm run in the terminal ([1822268](https://github.com/StarleyDev/githuttbr/commit/1822268cb072a565c914e3d494ad678fd62a56bd))


### Bug Fixes

* read every page of Forgejo lists and Azure DevOps pull requests ([6f5278d](https://github.com/StarleyDev/githuttbr/commit/6f5278d303634c6879b37bad9bb9fe42cd2ec032))

## [4.28.0](https://github.com/StarleyDev/githuttbr/compare/v4.27.2...v4.28.0) (2026-11-20)


### Features

* branch from an Azure Boards work item, and link AB# mentions ([44a39d0](https://github.com/StarleyDev/githuttbr/commit/44a39d0c8d234f768e0c1e139bd305acf14f6f19)), closes [AB#1234](https://github.com/StarleyDev/AB/issues/1234) [AB#1234](https://github.com/StarleyDev/AB/issues/1234) [#1234](https://github.com/StarleyDev/githuttbr/issues/1234) [#1234](https://github.com/StarleyDev/githuttbr/issues/1234)
* check which account each remote signs in with ([ad1571c](https://github.com/StarleyDev/githuttbr/commit/ad1571c67cf3242e838e230beb63b5d51c8a776b))
* drag a commit onto a branch to cherry-pick it or move the branch ([9911e39](https://github.com/StarleyDev/githuttbr/commit/9911e394b62986d6e659e90de4892ef58a9572da))
* mark the pull requests waiting for your review ([21d6e97](https://github.com/StarleyDev/githuttbr/commit/21d6e979e8aaf6f967bae18430bcf9499611bf59))
* review a PR with AI from its page, on the host's diff ([451c489](https://github.com/StarleyDev/githuttbr/commit/451c48906317de2bf70f5de641fb9f85f3efc55f))
* review Azure DevOps pull requests in the PR page ([a7603ab](https://github.com/StarleyDev/githuttbr/commit/a7603ab780314e0e378e1939b1b1e5dd80a7d0df))
* review Forgejo pull requests in the PR page ([c9d6c0a](https://github.com/StarleyDev/githuttbr/commit/c9d6c0a0274f8e1bbcb10a27e6deb41d1bd5ab94))
* suggest package.json scripts after npm run in the terminal ([bd9d5fa](https://github.com/StarleyDev/githuttbr/commit/bd9d5fade0fe821ae1ad5348a23135e8e260011f))


### Bug Fixes

* bind self-managed credentials to their issuing instance ([2a8d0b7](https://github.com/StarleyDev/githuttbr/commit/2a8d0b7efcbde4d1616e66437e1785a3cf4b824d))
* constrain credential probes to recognized instances ([45b7199](https://github.com/StarleyDev/githuttbr/commit/45b7199ec204d95e64dba2d27edaf66af9656da5))
* credit the fork's author with the right Portuguese article ([ca5b76b](https://github.com/StarleyDev/githuttbr/commit/ca5b76babf17be0b68ac7887bef65fc8c70218f9))
* enforce HTTPS origin and reject authenticated redirects ([3a1b41e](https://github.com/StarleyDev/githuttbr/commit/3a1b41e1c80b6046a7f77c4409d1ad3302478515))
* isolate PR tab state and keep credentials out of saved tabs ([f8f0678](https://github.com/StarleyDev/githuttbr/commit/f8f0678dd6fcff23f26e783d8ca5bdec8c53cdea))
* keep helper commands private and document environment checks ([55c6b43](https://github.com/StarleyDev/githuttbr/commit/55c6b43e6acfbc13600422b33e41622c55997f4c))
* keep the Settings window one size while moving between sections ([cc7f18f](https://github.com/StarleyDev/githuttbr/commit/cc7f18f1ab40ade3c455cad94b75be8562b71854))
* **main:** don't crash when stdout or stderr has lost its reader ([6dc9baf](https://github.com/StarleyDev/githuttbr/commit/6dc9baf5c8b0ee1d7698747cdeb312ca5dcffb47))
* match hosting names only in the remote authority ([fafdd46](https://github.com/StarleyDev/githuttbr/commit/fafdd46cdc8a0eb6d299b73c5d66c02ccdcb3e75))
* read a PR's whole conversation, not its first 100 comments ([cf12614](https://github.com/StarleyDev/githuttbr/commit/cf12614ddb7363d692e3bc17d40596b90de9b5e9))
* resolve the remote sign-in check per GitLab/Forgejo instance ([29671ff](https://github.com/StarleyDev/githuttbr/commit/29671ff79e6e659cf48694b3effc4ec7c986d0b0))
* share push credential selection with sign-in diagnostics ([19b76da](https://github.com/StarleyDev/githuttbr/commit/19b76da97ad69c5ad36417e85911010457de9119))
* **tabs:** keep fit-mode groups compressible and reachable ([dd01cec](https://github.com/StarleyDev/githuttbr/commit/dd01cec57a9cadbbfb106a3f441c8e940f75edca))
* translate the remove-remote confirmation ([e14ac41](https://github.com/StarleyDev/githuttbr/commit/e14ac41bc25b46bd778cace426b98c6514b00b1a))

## [4.27.2](https://github.com/StarleyDev/githuttbr/compare/v4.27.1...v4.27.2) (2026-11-20)


### Bug Fixes

* give the package author an e-mail, which the .deb maintainer field needs ([f756c51](https://github.com/StarleyDev/githuttbr/commit/f756c510b850f232425d1e8f9149562383677a49))

## [4.27.1](https://github.com/StarleyDev/githuttbr/compare/v4.27.0...v4.27.1) (2026-11-20)

## [4.27.0](https://github.com/StarleyDev/githuttbr/compare/v4.26.0...v4.27.0) (2026-11-20)


### Features

* add an environment check to settings ([1e4e38e](https://github.com/StarleyDev/githuttbr/commit/1e4e38e936bb15885ed90de92af73f3f008943d2))
* add Forgejo (and Gitea) as a hosting provider ([094bd6e](https://github.com/StarleyDev/githuttbr/commit/094bd6e558bb73fac6e1095ac026cefb7e1648ef))
* check which account each remote signs in with ([a7bbb7c](https://github.com/StarleyDev/githuttbr/commit/a7bbb7c431ff5cd71212362b369f6bcd6b8fcb5f))
* explain common push and auth errors in the toast ([82011bf](https://github.com/StarleyDev/githuttbr/commit/82011bf3c7cf483e27f9d8dcba34264cdc636cb2))
* list the Forgejo token scopes under the create-token link ([95f36e4](https://github.com/StarleyDev/githuttbr/commit/95f36e4d0cce4b64675cb497536bd43aaf2688b3))
* open a pull request on its repository's tab or group chip ([e6eb492](https://github.com/StarleyDev/githuttbr/commit/e6eb4924f46554d1c3bf80ba93302490ba1ae759))
* open pull requests as a page with a details sidebar ([5f02ab4](https://github.com/StarleyDev/githuttbr/commit/5f02ab443dd8210377ce15257d76d26820140f18))
* show each changed file's diff on the PR page ([a0a5517](https://github.com/StarleyDev/githuttbr/commit/a0a55175e69614961fc2caa95d9d3b7de1743990))
* support self-managed GitLab instances ([0c35533](https://github.com/StarleyDev/githuttbr/commit/0c3553364732131d6e507a2927da5881a30c3d3b))


### Bug Fixes

* count per-host credential helpers in the environment check ([821a7f8](https://github.com/StarleyDev/githuttbr/commit/821a7f8ea124c3532e7155feaf65137a4cd613ca))
* explain missing token scopes, and unwrap errors in Integrations ([9dccc0c](https://github.com/StarleyDev/githuttbr/commit/9dccc0cbdb1e8eaa3b83cba5e3ef263cf23ff7bd))
* keep git's messages in English whatever the system locale ([92bd7f9](https://github.com/StarleyDev/githuttbr/commit/92bd7f9a6fbe0325dfb7299e7abb65764415fc0e))
* keep GitLab and Forgejo tokens on their own instance in every path ([56378e3](https://github.com/StarleyDev/githuttbr/commit/56378e34651eeb1e55e2aa5a6ad3388b6d7ee999))
  - Clone and the clone dialog's ls-remote checked the instance for GitLab only: with two profiles on two Forgejo servers, the active profile's token could be sent to the other server. Forgejo gets the same check.
  - tokenForProvider took the instance from the renderer's `org` but the token from the active profile; it now refuses an instance that is not the active profile's.
  - The onboarding wizard reuses the Integrations page but dropped the GitLab address and the Forgejo address and token. It also stripped an import's secrets with a hand-kept list that missed the Forgejo token and AI account keys; it now uses the shared strip and detection.
  - Remove the unused activeProfileToken, which bypassed the instance rule.
  - Forgejo compare links keep slashes in branch names.
  - Read settings at startup so the instance registry is filled for runs without a window.
* list every file of a large PR, and tidy the PR page ([2ac5e6b](https://github.com/StarleyDev/githuttbr/commit/2ac5e6b259e85cbef9ee3bba80396634834ff231))
  - GitHub caps per_page at 100, so `?per_page=300` listed only the first 100 files of a larger PR while the sidebar counted all of them. GitLab's diffs had the same cut. Both now follow the pages (up to 30).
  - The header read "wants to merge" on merged and closed PRs; it now says what happened.
  - A GitLab MR with 100+ commits showed "100 commits"; it shows "100+".
  - Avatars are drawn only from https URLs.
  - Remove the six translation keys only the old modal used.
  - README: the PR line describes the page.
* match hosting providers at a host boundary, and surface GitLab owner errors ([09e2aee](https://github.com/StarleyDev/githuttbr/commit/09e2aee3a055c4048241c995098a74e48d7b2118))
* resolve the remote sign-in check per GitLab/Forgejo instance ([f99ded7](https://github.com/StarleyDev/githuttbr/commit/f99ded7c71c011322b180b1ccacc2e6993ea91ab))
* restore a brace lost when merging the stylesheet ([9bc8194](https://github.com/StarleyDev/githuttbr/commit/9bc81949f0b7546032f5c7c2c13ece27815d1c5e))
* say an expired token can also cause a refused write ([24dc5ae](https://github.com/StarleyDev/githuttbr/commit/24dc5aec06ab44abcd9848a7facee190465b2cb2))
* translate the remove-remote confirmation ([41f6761](https://github.com/StarleyDev/githuttbr/commit/41f6761f9b45d29473febb3575ed719a2f99a775))
