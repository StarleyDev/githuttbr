# Roadmap

What GitHuttBr might do next, and why. Nothing here is a promise — it is the
shortlist, kept honest about cost and about what each item actually buys.

Two sources feed it: gaps against other clients (GitKraken, Fork, Tower,
SourceTree, Sublime Merge), and **[Pro Git](https://git-scm.com/book/en/v2)** —
the parts of git the book teaches that no client surfaces. Shipped items leave
this file; what is here is what is not built yet.

Ideas are welcome as [issues](https://github.com/StarleyDev/githuttbr/issues).

---

## Near term

### Windows code signing
The release workflow already builds and publishes Windows and Linux — unsigned.
An unsigned Windows build hits the SmartScreen wall on first run. The CI change
is about fifteen lines; the blocker is a certificate, and the only option that
buys immediate reputation for a project this size is Azure Trusted Signing.

### A helper binary, so RunAsNode can go
The `githuttbr` command, the bundled diff converter and the credential helper all
run the app's own executable as Node (`ELECTRON_RUN_AS_NODE`), which is why the
RunAsNode fuse stays on. On Linux that makes the `.deb`'s AppArmor profile —
unconfined, user namespaces allowed, attached to that executable — available to
any local program that wants a Node interpreter with `userns`
([security](docs/help/security.md)). A small separate helper (Node SEA or a
native shim) for those three would let the fuse go off and the profile cover
only the browser. The cost is a second binary to sign, notarize and keep in
step with the app on three platforms.

### Reviewing a pull request like on the host
The pull request page now covers a review end to end, on every host including
bitbucket.org: line comments and ranges, comments held and sent with the
verdict (as one review on GitHub, one by one elsewhere), editing and deleting
your own, rendered comments, the files as a tree, updates per push and
image diffs. What is still missing:

- **Images and files on GitHub, and outside pull requests.** A pasted or
  dropped file is uploaded on GitLab, Azure DevOps and Forgejo pull requests.
  GitHub has no public API for comment attachments, so there it still means the
  website; issue comments and new descriptions do not take files yet.
- **A range of lines on GitLab, natively.** GitLab anchors a range by a
  `line_code` built from both sides' line counters, which an added line's
  anchor does not carry; until that is worked out against a real GitLab, a
  range there is named in the comment's text (`L9–L12`) instead.

### Issue trackers beyond GitHub
Branch-from-issue and smart commits against Jira or Linear. Both are what teams
actually run, and both mean another token and another API surface.

### Running tests, beyond vitest and jest
The [Tests tab](docs/help/problems.md#tests) already runs a vitest or jest suite
from its machine report and turns it into a tree, with a click from a failure to
the line that failed. What is left is the rest of the adapter table — every
runner worth targeting can emit machine-readable output (`flutter test
--machine`, `go test -json`, `cargo nextest`, junit-xml for the rest) — and a
monorepo's per-package suites.

What would make it GitHuttBr's rather than an IDE's: running only the tests that
cover what you changed, before the commit, and hanging the verdict off the
commit the way local CI already does. The cost is honest — an adapter per
runner, and a promise to keep them working across runner versions.

### A real debugger
Breakpoints, stepping, variables. Doing it properly means a Debug Adapter
Protocol client — launch the adapter, capabilities, breakpoints, stack frames,
scopes, evaluate — plus an adapter per language (`dart debug_adapter`,
vscode-js-debug, debugpy, `dlv dap`, codelldb). It is the largest single item
on this list, and today the handbook says plainly that GitHuttBr is not a
debugger.

If it happens: one adapter first (Dart, because it ships with the SDK), with
the protocol layer written generic, and no second language until the first one
is genuinely pleasant.

### A device preview
Choosing the device a launch runs on already ships ([run target](docs/help/launch.md#run-target--which-device-a-config-launches-on));
showing it is the open part. For web, this is small: the dev server's URL is already detected for
`serverReadyAction`, so a preview pane is a webview pointed at it.

For mobile it is not. No API embeds an iOS Simulator or an Android emulator
window inside an Electron app. The alternatives are worse than they sound: a
screenshot mirror (`adb exec-out screencap`, `simctl io screenshot`) is laggy
and cannot be touched, and `scrcpy` is genuinely good but is its own window —
at best GitHuttBr could launch it, not contain it. A laggy mirror that looks like
a device but does not behave like one is not worth shipping.

---

## Keeping the platform current

Not features, but they decide when features can ship. Electron supports its
three newest majors, so staying current is a schedule, not a choice.

### Electron 46, and the keychain key it changes
Electron 46 removes the synchronous `safeStorage` calls the token store and the
vault are read and written with. The asynchronous ones can take a different
key on Linux — under KDE they go through the secret portal — so the move is a
migration, not a rename: re-seal every store under the new key, keep a copy
under the old one for a rollback, and prove it on real data from the previous
release on KDE, GNOME, macOS and Windows. Mocked tests did not catch the key
change in v4.52.0; they will not catch this one either.

### A smaller installer — verify the move before a release
The renderer-only libraries (React, three, lucide, framer-motion, highlight.js,
xterm, DOMPurify, zustand, blobatar) moved to `devDependencies`: Vite already
bundles them into the renderer, so they no longer ship a second time in
`node_modules`. A Linux `--dir` package went from a 112 MB `app.asar` to 43 MB;
every package main and preload load is still inside it, and
`test/runtimeDeps.test.ts` keeps it that way. `marked` stays a dependency: the
website's CI installs with `--omit=dev`. What is left is the part a build
cannot prove — installing and starting each package type (AppImage, deb, rpm,
dmg, NSIS). v4.94.0 shipped the move before that check; it is still owed.

---

## Deliberately not doing

- **Cloud workspaces, telemetry, shared team boards.** GitHuttBr has no backend
  and phones nothing home. That is a feature, and these would end it.
- **Hosting our own git implementation.** GitHuttBr drives the real `git`. A bug
  in git is a bug you can reproduce in a terminal, and that is worth more than
  any speed-up.
- **A plugin system**, until the core is finished. An extension API freezes
  internals that still need to move.

---

## How something gets here

Any of: it closes a gap another client has and users hit; the book teaches it and
git already does it; or it removes a reason to drop into a terminal. Cost and
limits get written down at the same time as the idea — a roadmap that only lists
upside is a wish list.
