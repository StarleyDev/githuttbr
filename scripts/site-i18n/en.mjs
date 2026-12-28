/**
 * Copy for the website's own chrome — everything the generator writes that does
 * not come from `docs/help/`.
 *
 * The handbook translates itself: its pages are Markdown, one directory per
 * locale. The landing page, the nav, the footer and the feature cards had no
 * such home, so they lived as literals inside `build-site.mjs` and stayed
 * English no matter what language the reader picked. This is that home.
 *
 * Rules, mirroring the app's dictionaries in `src/renderer/src/i18n/`:
 *
 *   - `en` is the reference. A locale may omit a key; the generator falls back
 *     to English rather than printing the key.
 *   - Values may carry inline HTML (`<code>`, `<em>`, `<strong>`, `<br />`).
 *     Keep the tags; translate around them.
 *   - `{version}`, `{pages}` and `{os}` are substituted at build time. Keep the
 *     token spelled exactly; word order around it is yours.
 *   - Product names, git commands and file paths stay as they are.
 *
 * `npm run site` prints per-locale coverage, and `test/docs.test.ts` fails if a
 * locale invents a key English does not have.
 */

export const en = {
  'nav.handbook': 'Handbook',
  'nav.roadmap': 'Roadmap',
  'nav.github': 'GitHub',
  'nav.sponsor': 'Sponsor',
  'nav.download': 'Download',
  'nav.webhuttbrTitle': 'WebHuttBr — intercept and change HTTP responses in the browser, from the same author',

  'foot.license': 'Apache 2.0 licensed · Made by <a href="https://github.com/StarleyDev">Starley - Mestre Jedi</a> with 💜',
  'foot.source': 'Source',
  'foot.roadmap': 'Roadmap',
  'foot.reportIssue': 'Report an issue',
  'foot.sponsor': 'Sponsor',
  'foot.webhuttbr': 'WebHuttBr',

  'meta.title': 'GitHuttBr — the whole of git, in plain sight',
  'meta.description':
    'A fully vibe-coded Git client. Free. Graph, staging by line, rebase, worktrees, submodules, LFS — plus a few things you did not know git could do.',

  'hero.title': 'The whole of git,<br /><em>in plain sight</em>',
  'hero.lede':
    'Graph, staging by line, rebase, worktrees, submodules, LFS.<br />The ordinary things, done properly — plus a few you did not know git could do.',
  'hero.download': 'Download for your platform',
  'hero.source': 'View source',
  'hero.terms': 'Free · Apache 2.0 · v{version}',
  'hero.graphAlt': 'The GitHuttBr commit graph',

  'features.title': 'A few things you did not know git could do',
  'features.sub':
    'None of these is the reason to use GitHuttBr — the list above is. They exist because git already knows the answer; GitHuttBr just asks.',

  'ordinary.title': 'What you get',
  'ordinary.sub':
    'A complete client, not a subset. All of it built, documented and in the app today — the ordinary things, which is most of what using git actually is.',
  'ordinary.graph': 'Commit graph with real lanes, windowed for huge histories',
  'ordinary.staging': 'Staging down to individual lines',
  'ordinary.conflicts': 'Three-pane conflict resolver that says which side is which',
  'ordinary.rebase': 'Interactive rebase by dragging',
  'ordinary.stacks': 'Stacked branches with a cascade restack',
  'ordinary.recovery': 'Reflog, WIP snapshots, guided bisect',
  'ordinary.prs': 'Pull requests on GitHub, GitLab, Bitbucket and Azure DevOps',
  'ordinary.terminal': 'Integrated terminal — a real PTY',
  'ordinary.launch': 'Run &amp; debug straight from <code>.vscode/launch.json</code>',
  'ordinary.ai': 'Optional AI that cites the lines it read',
  'ordinary.themes': 'Built-in themes, light and dark, plus AI-generated ones',
  'ordinary.languages': 'Translated throughout, handbook included — Arabic and Hebrew mirror the layout',

  'download.title': 'Download',
  'download.sub': 'Latest release: <strong>v{version}</strong>. Every build is published from CI.',
  'download.cli':
    'Or open a repository from your terminal with <code>githuttbr .</code> — see <a href="{cli}">the command line</a>.',
  'download.macNote': 'macOS 13+ · Apple silicon &amp; Intel',
  'download.winNote': 'Installer (x64)',
  'download.linuxNote': 'AppImage · deb',
  'download.forOs': 'Download for {os}',

  'handbook.title': 'A {pages}-page handbook, one click from the app',
  'handbook.sub': 'Every feature explained — the Help button opens it right here.',

  'sponsor.title': 'Sponsor GitHuttBr',
  'sponsor.body':
    'Free, Apache 2.0, no backend, no telemetry, nothing to upsell — so there is nothing to buy. Sponsorship pays for the Apple Developer certificate the signed macOS builds need, the handbook and the translations. Bug reports are worth just as much.',
  'sponsor.cta': 'Sponsor on GitHub',

  'doc.titleSuffix': 'GitHuttBr handbook',
  'doc.filter': 'Filter pages…',
  'doc.filterLabel': 'Filter pages',
  'doc.edit': 'Edit this page on GitHub',
  'doc.improve': 'Improve this translation on GitHub',

  'feature.conflict-radar.title': 'Conflict radar',
  'feature.conflict-radar.body':
    'See which branches will conflict <strong>before</strong> merging any of them. The merges happen inside the object database — no checkout, no working-tree change, nothing to clean up.',
  'feature.recovery.title': 'WIP snapshots',
  'feature.recovery.body':
    'Your whole working tree — untracked files included — snapshotted on a timer and <strong>right before every destructive action</strong>. A discard you regret is a restore away.',
  'feature.commit-edit.title': 'Edit any commit',
  'feature.commit-edit.body':
    'The typo is three weeks back? Edit the file <strong>inside the old commit</strong> — everything above replays, and the whole cascade is previewed before a single ref moves.',
  'feature.ai.title': 'Bring your own models',
  'feature.ai.body':
    'Several AI accounts at once — an OpenAI key for commit messages, Claude for chat, a local Ollama for the rest. Model lists come live from each provider, and a CLI you are already signed into works instead of an API key.',
  'feature.semantic-diff.title': 'Semantic diff',
  'feature.semantic-diff.body':
    '<code>startServer</code> → <code>bootServer</code>, instead of a 400-line red/green wall. Real tree-sitter parsing, not a regex.',
  'feature.range-diff.title': 'What changed since',
  'feature.range-diff.body':
    'They force-pushed the branch you reviewed. See which commits were rewritten, dropped or added — the old positions come free from the reflog.',
  'feature.repo-chat.title': 'Repository chat',
  'feature.repo-chat.body':
    'Ask this repository a question and get an answer that cites the lines it read. Pin the files and commits it must look at — drag them from the graph, the file tree, or anywhere on disk.',
  'feature.absorb.title': 'Absorb',
  'feature.absorb.body':
    'Stage your review fixes and let blame route each hunk into the commit that introduced it, as a <code>fixup!</code>.',
  'feature.time-machine.title': 'Time machine',
  'feature.time-machine.body':
    'Drag a slider and watch the repository change: files appear, move, come back. HEAD never moves and your uncommitted work is untouched.',
  'feature.timelapse.title': 'Timelapse',
  'feature.timelapse.body':
    "Replay the repository's whole life as an animation — and export it as a video, recorded in the page with no encoder to install.",
  'feature.pr-preview.title': 'Preview a pull request',
  'feature.pr-preview.body':
    "Run someone else's PR — forks included — without committing anything. No API token, no second remote: the head is fetched from the ref the forge already publishes, on GitHub, GitLab, Bitbucket, Azure DevOps or Gitea.",
  'feature.pull-requests.title': 'Review a pull request in one go',
  'feature.pull-requests.body':
    'Comment on lines and ranges as you read, hold the comments, and send them together with your verdict — one review on GitHub, comment by comment on GitLab, Azure DevOps, Bitbucket and Forgejo — without opening the browser.',
  'feature.ai-reviews.title': 'AI reviews that stay',
  'feature.ai-reviews.body':
    'Have the AI review a pull request, a branch or your uncommitted changes in the background. The last 200 are kept on your computer, each finding sits on a real line, and nothing reaches the pull request until you publish it.',
  'feature.mission-control.title': 'Mission control',
  'feature.mission-control.body':
    'Every repository of the workspace on one screen, ordered by what needs you: blocked first, then to sync, then dirty, then quiet.',
  'feature.attributes.title': 'File attributes, with a UI',
  'feature.attributes.body':
    'The most useful file in git that nobody writes. Line endings settled once for everyone, a changelog that stops conflicting, fixtures kept out of release tarballs — and readable diffs for Word and PDF, when the converter is installed.',
  'feature.languages.title': 'Your language, probably',
  'feature.languages.body':
    'Not a stub translation of the buttons — the whole interface, explanations included. Arabic and Hebrew mirror the layout, while the graph, diffs, paths and the terminal stay left-to-right, because that is the direction code reads in.',
  'feature.security.title': 'Your secrets stay yours',
  'feature.security.body':
    'No backend. Tokens and vault entries are encrypted with your OS keychain — and nothing touches that keychain until you have been told what for and said yes.',
  'feature.cli.title': 'A Git GUI with a real CLI',
  'feature.cli.body':
    '`githuttbr .` opens a repository, `githuttbr blame src/api.ts -l 84` opens it at that line, and `githuttbr doctor` never opens a window at all — it checks what the repository requires and exits with a code your CI can read.',
  'feature.hosting.title': 'Pull requests on every server',
  'feature.hosting.body':
    'Create, review and merge on GitHub, GitLab, Bitbucket, Azure DevOps and Forgejo — your company\'s own GitHub Enterprise, GitLab and Bitbucket Data Center servers too — with reviewers, assignees and labels picked from the repository.',

  // The landing page: stats, showcase, security, disclaimer, downloads.
  'nav.language': 'Language',
  'stat.platforms': 'platforms — macOS, Windows and Linux',
  'stat.languages': 'languages, handbook included',
  'stat.pages': 'handbook pages',
  'stat.servers': 'servers of ours in between',
  'showcase.more': 'Read the handbook page',
  'more.title': 'And more — built, documented and in the app today',
  'hosts.title': 'Works with your host',
  'hosts.beta': 'beta',
  'ai.compatible': 'any compatible endpoint',
  'sec.keychain.title': 'Asked before the keychain',
  'sec.keychain.body':
    'Tokens are encrypted with your OS keychain, and the app asks before it touches it. Say no and it keeps working.',
  'sec.server.title': 'One token, one server',
  'sec.server.body':
    'A github.com, Enterprise, GitLab or Data Center token is only ever sent to the server it was saved for.',
  'sec.plain.title': 'Git never sees the token in plain text',
  'sec.plain.body':
    'It reaches git through a private, per-operation endpoint — not <code>.git/config</code>, not the command line, not the environment.',
  'sec.confirm.title': 'Destructive means confirmed',
  'sec.confirm.body':
    'Force push, discard, hard reset: the confirmation says exactly what is lost, and a snapshot is taken first.',
  'themes.title': 'Themes, shortcuts, profiles — and a capybara',
  'themes.body':
    'Light and dark themes, AI-generated ones included. A profile per identity, bound per repository. Run and debug from your <code>launch.json</code>, and see what <code>tsc</code>, ESLint or Clippy say in a dock at the bottom.',
  'honest.title': 'An honest disclaimer',
  'honest.body':
    'GitHuttBr is young. <strong>GitHub</strong> is the battle-tested path. GitHub Enterprise Server, self-managed GitLab and Bitbucket Data Center are <strong>beta</strong> — tested against simulated servers, not yet against real ones. If it breaks: well, <em>it works on my machine</em>. Issues and PRs welcome. 💜',
  'download.yours': 'Your system',
  'download.macHint':
    'Signed with a Developer ID and notarized by Apple: it opens like any other app, and updates itself.',
  'download.autoUpdate': 'Updates itself from each new release.'
}
