// Declarative screenshot manifest.
//
// Each entry describes ONE feature shot: which playground repo(s) to load, an
// optional `prepare` step that mutates the repo on disk before launch (e.g.
// start a merge so there are live conflicts), and a `drive` step that puts the
// running UI into the exact state to capture via the `__shot` store bridge.
//
// `themes` controls output: a single theme writes `<out>.webp`; multiple themes
// write `<out>-<theme>.webp` (matching the README's graph-light / graph-dark).
//
// Add a feature → add an entry here. `npm run screenshots <name>` regenerates
// just that one; `npm run screenshots` regenerates all.

import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { appendFile, readFile, writeFile, mkdir, rm, chmod } from 'node:fs/promises'
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), 'assets')

// The README the markdown-preview shot renders: the sections a real project has.
const MARKDOWN_README = `# Ticket desk

A help desk that lives next to the code: tickets, replies and SLAs in one place.

## Getting started

1. Install the dependencies: \`npm install\`
2. Copy \`.env.example\` to \`.env\` and fill in the database URL
3. Run the app: \`npm run dev\` — it opens on http://localhost:5173

## Configuration

| Variable | What it sets | Default |
|---|---|---|
| \`DATABASE_URL\` | Where tickets are stored | — |
| \`SLA_HOURS\` | Hours before a ticket is overdue | \`24\` |
| \`MAIL_FROM\` | Sender of reply notifications | \`desk@example.com\` |

## Features

- **Inbox** — every open ticket, oldest first, with its SLA countdown
- **Replies** — Markdown with attachments; customers reply by email
- **Assignment** — round-robin across the team, or by tag
- **Reports** — first-response time and backlog per week

## Development

\`\`\`bash
npm test          # unit tests
npm run e2e       # browser tests against a local server
npm run lint      # eslint + prettier
\`\`\`

> Releases are cut from \`main\` by the release workflow; see CONTRIBUTING.md.
`

// More of the .env the secret-masking shot previews: a real service's worth.
const SECRETS_ENV_TAIL = `
REDIS_URL=redis://cache.internal:6379/0
JWT_SIGNING_KEY=demo-jwt-signing-key-0f3a9c
SMTP_HOST=smtp.example.com
SMTP_PASSWORD=demo-smtp-password-77d2
S3_BUCKET=ticket-desk-uploads
S3_SECRET_ACCESS_KEY=demoS3SecretAccessKey00000000000000
SENTRY_DSN=https://demo@o0.ingest.example.io/1
SLACK_WEBHOOK_URL=https://hooks.slack.example/services/T000/B000/demo
`

/** Throwaway SSH keys for the ssh-keys shot. Outside the repository on purpose:
 *  disposable or not, these are real private key files. */
const DEMO_SSH = join(tmpdir(), 'githuttbr-demo-ssh')

/** A neutral shell for terminal shots. The real one runs the machine's profile,
 *  whose prompt prints the user, the host name and often the LAN address.
 *  `bash --noprofile --norc` reads none of it; the prompt is a bare `$ `.
 *  The shots pick it through the terminalShell setting as well as SHELL: the
 *  app prefers the account's login shell over SHELL, as a Dock launch would. */
const DEMO_SHELL = join(tmpdir(), 'githuttbr-demo-shell.sh')
/** Its own HOME, not DEMO_HOME: the credential shot wipes that one in `prepare`,
 *  which under --jobs would pull it from under a running terminal. */
const DEMO_SHELL_HOME = join(tmpdir(), 'githuttbr-demo-shell-home')
const neutralShell = () => {
  writeFileSync(DEMO_SHELL, '#!/bin/sh\nexport PS1="$ "\nexec bash --noprofile --norc\n')
  chmodSync(DEMO_SHELL, 0o755)
  mkdirSync(DEMO_SHELL_HOME, { recursive: true })
  return { SHELL: DEMO_SHELL, HOME: DEMO_SHELL_HOME }
}

/** A throwaway HOME for the credential-helper shot: the real one holds this
 *  machine's global git config and possibly live passwords. */
const DEMO_HOME = join(tmpdir(), 'githuttbr-demo-home')
// Stand-in SDK CLIs for the run-target shot — see the launch-device entry.
const DEMO_SDK = join(tmpdir(), 'githuttbr-demo-sdk')

/**
 * Expand sidebar sections by their title (as rendered: 'WORKTREES').
 *
 * Every section renders the same `.sb-section` / `.sb-header` markup and keeps
 * `open` in local component state, so there is nothing to set through the store
 * and no per-section selector to aim at — the visible title is the only thing
 * that tells them apart. A single click is right because each shot launches
 * with a fresh userData dir, so these sections are always at their collapsed
 * default.
 */
async function openSections(page, titles) {
  await page.evaluate((wanted) => {
    for (const header of document.querySelectorAll('.sb-header')) {
      // The first text node only: the section's hint sits inside the title too.
      const title = header.querySelector('.sb-title')?.firstChild?.textContent?.trim()
      if (!title || !wanted.includes(title)) continue
      header.click()
      wanted = wanted.filter((other) => other !== title)
    }
    // Loud: a section that never opened still photographs, of the wrong thing.
    if (wanted.length) throw new Error(`no sidebar section titled ${wanted.join(', ')}`)
  }, titles)
}

/**
 * Open the branch comparison in `mode` ('all' | 'commit').
 *
 * The combined diff is computed as branchB...branchA, so the branch that is
 * ahead has to go first — with main first the view reads "No differences" and
 * the shot teaches nothing. `branches` is a BranchesPayload, not an array: the
 * locals carry the names.
 */
async function openCompareShot(page, repoPath, mode) {
  await page.evaluate(
    ({ p, mode }) => {
      const s = window.__shot
      const names = (s.repo.getState().repos[p]?.branches?.locals ?? []).map((b) => b.name)
      const branchB = names.find((n) => n === 'main') ?? names[0]
      const branchA = names.find((n) => n !== branchB) ?? names[1]
      if (branchA && branchB) {
        // A page of the repository now: the page holds the refs, the session the mode.
        s.settings.getState().openPageTab({ type: 'compare', repoPath: p, branchA, branchB })
        s.ui.getState().setCompareView({ repoPath: p, branchA, branchB, mode, commit: '', file: '' })
      }
    },
    { p: repoPath, mode }
  )
  await page.waitForTimeout(1200)
}

/**
 * A made-up Claude plan: the real numbers belong to whoever is capturing. Main
 * never reads a plan under --shot, so without this nothing shows.
 */
async function fakePlanLimits(app, page) {
  await app.evaluate(({ ipcMain }) => {
    const limit = (windowMins, percent, leftMins) => ({
      windowMins,
      percent,
      resetsAt: Date.now() + leftMins * 60_000 - 1000,
      severity: 'normal'
    })
    // The account form says where the CLI is, which would be a path of this machine.
    ipcMain.removeHandler('ai:detectCli')
    ipcMain.handle('ai:detectCli', () => [{ binary: 'claude', label: 'Claude Code', path: '/opt/demo/bin/claude' }])
    ipcMain.removeHandler('ai:planLimits')
    ipcMain.handle('ai:planLimits', () => ({
      status: 'ok',
      readAt: Date.now(),
      limits: [limit(300, 13, 217), limit(10_080, 41, 5_300)]
    }))
  })
  await page.evaluate(() => {
    window.__shot.settings.getState().update((s) => ({
      ...s,
      ai: {
        ...s.ai,
        enabled: true,
        defaultAccountId: 'plan',
        accounts: [
          {
            id: 'plan',
            label: 'Claude',
            provider: 'cli',
            endpoint: '',
            apiKey: '',
            cli: 'claude',
            cliPath: '/opt/demo/bin/claude',
            subscription: true,
            model: 'sonnet'
          }
        ]
      }
    }))
  })
}

/**
 * A loopback stand-in for an OpenAI-compatible provider: it answers the model
 * listing, and a chat completion with one fixed commit message, so an AI shot
 * can show a "Ready" provider and a finished generation without reaching one
 * on the capturing machine. Unref'd: it never keeps a run alive.
 */
let fakeModelsPort
async function serveFakeModels() {
  if (fakeModelsPort) return fakeModelsPort
  const { createServer } = await import('node:http')
  const body = JSON.stringify({
    object: 'list',
    data: ['llama3.2', 'qwen2.5-coder', 'mistral'].map((id) => ({ id, object: 'model', created: 1700000000 }))
  })
  const message = JSON.stringify({
    summary: 'feat(app): greet the visitor by name',
    description: 'Reads the name from the query string and falls back to "there".'
  })
  const completion = JSON.stringify({
    id: 'shot',
    object: 'chat.completion',
    choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: message } }]
  })
  const server = createServer((req, res) => {
    const isList = req.url?.endsWith('/models')
    const isChat = req.method === 'POST' && req.url?.endsWith('/chat/completions')
    // The request body is drained and ignored: the answer is the same for any prompt.
    req.resume()
    res.writeHead(isList || isChat ? 200 : 404, { 'content-type': 'application/json' })
    res.end(isList ? body : isChat ? completion : '{}')
  })
  // A fixed port keeps the endpoint in the shot the same between runs; a busy
  // one falls back to any free port rather than failing the capture.
  await new Promise((resolve) => {
    server.once('error', () => server.listen(0, '127.0.0.1', resolve))
    server.listen(47811, '127.0.0.1', resolve)
  })
  server.unref()
  fakeModelsPort = server.address().port
  return fakeModelsPort
}

/**
 * The chat's AI for the chat shots: a ready account on the loopback fake model
 * server and a keyless hosted one, so the model pill shows a real status dot
 * without a request to any provider. Files are on so the capabilities pill
 * reads past the defaults.
 */
async function seedChatAI(page, extra = {}) {
  const port = await serveFakeModels()
  await page.evaluate(({ port, extra }) => {
    window.__shot.settings.getState().update((s) => {
      const local = {
        id: 'ollama',
        label: 'Local models',
        provider: 'ollama',
        endpoint: `http://127.0.0.1:${port}/v1`,
        apiKey: '',
        model: 'llama3.2'
      }
      const hosted = { ...local, id: 'openai', label: 'OpenAI', provider: 'openai', endpoint: '', model: 'gpt-4o-mini' }
      return {
        ...s,
        ai: { ...s.ai, accounts: [local, hosted], defaultAccountId: 'ollama', repoChatReadOnly: false, ...extra }
      }
    })
  }, { port, extra })
}

/**
 * Seed a repository's todo list through the settings store.
 *
 * Written straight into `repoTodos` rather than through `addTodo` so the ages
 * are fixed offsets from launch: "2 days ago" instead of "just now" for every
 * row, which is what makes the sort order legible in a still.
 */
async function seedTodos(page, repoPath) {
  await page.evaluate((p) => {
    const day = 86400000
    const now = Date.now()
    window.__shot.settings.getState().update((cur) => ({
      ...cur,
      repoTodos: {
        ...(cur.repoTodos ?? {}),
        [p]: [
          {
            id: 'shot1',
            title: 'Retry limit is hard-coded to 3 — make it configurable',
            done: false,
            priority: 'high',
            createdAt: now - 3 * day,
            branch: 'main',
            notes: 'src/net/client.ts, the loop at the bottom of send(). Config lives in settings.ts already, so this is one field plus a default. Ask whether 0 should mean "never retry" or "retry forever" before shipping.'
          },
          { id: 'shot2', title: 'Rename `tmp2` in the parser before the PR goes up', done: false, priority: 'normal', createdAt: now - 2 * day, branch: 'main' },
          { id: 'shot3', title: 'Fixture path is wrong on Windows', done: false, priority: 'normal', createdAt: now - day, branch: 'feature/report-export' },
          { id: 'shot4', title: 'Drop the dead flag in the CLI help text', done: false, priority: 'low', createdAt: now - 4 * day, branch: 'main' },
          { id: 'shot5', title: 'Write the migration note for the schema change', done: true, priority: 'normal', createdAt: now - 5 * day, doneAt: now - 4 * 3600000, branch: 'main' },
          { id: 'shot6', title: 'Ask design about the empty state on the reports page', done: false, priority: 'normal', createdAt: now - 6 * day, branch: 'feature/report-export' },
          { id: 'shot7', title: 'Flaky test: checkout spec times out on CI', done: false, priority: 'high', createdAt: now - 7 * 3600000, branch: 'main' },
          { id: 'shot8', title: 'Bump the node version in the release workflow', done: false, priority: 'low', createdAt: now - 8 * day, branch: 'main' },
          { id: 'shot9', title: 'Remove the old feature flag after the rollout', done: true, priority: 'low', createdAt: now - 9 * day, doneAt: now - 2 * day, branch: 'main' },
          { id: 'shot10', title: 'Document the new env variables in the README', done: true, priority: 'normal', createdAt: now - 10 * day, doneAt: now - 3 * day, branch: 'main' }
        ]
      }
    }))
  }, repoPath)
}

/**
 * @typedef {Object} Shot
 * @property {string}   out      Output basename under docs/screenshots.
 * @property {string[]} repos    Playground repo dir names; first is active.
 * @property {'repo'|'group'} [kind]  Tab kind (default 'repo').
 * @property {boolean}  [groupLanding]  Show the group landing page (no active repo).
 * @property {('light'|'dark')[]} [themes]  Themes to emit (default ['dark']).
 * @property {boolean} [keychain]  Grant keychain consent for this shot. Only for
 *   shots that need a readable vault — granting makes macOS raise its own
 *   dialog, which Playwright cannot dismiss. Everything else runs declined.
 * @property {Record<string,string>} [env]  Extra env for the launched app. For
 *   redirecting something machine-specific (e.g. GITHUTTBR_SSH_DIR) at a fake.
 * @property {string} [clipTo]  CSS selector to crop the shot to. For a detail too
 *   small to read in a 1440px window (a title-bar control, a single badge).
 * @property {number} [clipPad]  Padding around `clipTo`, in px (default 12).
 * @property {(ctx: {repoPaths: Record<string,string>, run: Function}) => Promise<void>} [prepare]
 * @property {(userDataDir: string) => Promise<void>} [userData]  Write files into the
 *   shot's own userData dir after it is seeded, before launch — the app's own
 *   files in a given state (a damaged settings file), never a copy of yours.
 * @property {Record<string, unknown>} [settings]  Settings merged over the seeded
 *   file. Every shot is seeded with `openTerminalOnRepoOpen: false`, so only a
 *   shot about the terminal shows one; a shot of the default layout sets it back.
 * @property {(page: import('playwright').Page, repoPaths: Record<string,string>) => Promise<void>} [drive]
 * @property {{name: string, durationMs: number, drive: Function}} [gif]  Optional motion clip.
 */

/**
 * Made-up releases and settings copies for the Settings → About shots, served
 * from main in place of GitHub's list and this machine's backup folder.
 * Dates are relative to now, so "3d ago" stays true whenever the shot is taken.
 */
async function fakeRollbackData(app) {
  await app.evaluate(({ ipcMain }) => {
    const ago = (days) => new Date(Date.now() - days * 86400000).toISOString()
    const stamp = (iso) => iso.replace(/[-:.]/g, '')
    ipcMain.removeHandler('rollback:releases')
    ipcMain.removeHandler('settingsBackups:list')
    ipcMain.handle('rollback:releases', () => ({
      ok: true,
      releases: [
        { version: '4.51.2', publishedAt: ago(3), summary: 'Keep the branch list where it was after a fetch', url: '' },
        { version: '4.51.1', publishedAt: ago(9), summary: 'Faster graph on repositories with many tags', url: '' },
        { version: '4.51.0', publishedAt: ago(16), summary: 'Settings copies before every update', url: '' },
        { version: '4.50.0', publishedAt: ago(30), summary: 'Electron 45', url: '' }
      ]
    }))
    const copy = (version, target, reason, days) => {
      const createdAt = ago(days)
      return { name: `settings-${version}-to-${target}-${reason}-${stamp(createdAt)}.json`, version, target, reason, createdAt }
    }
    ipcMain.handle('settingsBackups:list', () => [
      copy('4.51.2', '4.52.0', 'update', 2),
      copy('4.51.1', '4.51.2', 'update', 3),
      copy('4.51.0', '4.51.1', 'update', 9)
    ])
  })
}

/** @type {Shot[]} */
/** The pr-updates shots' fictional Azure DevOps pull request. */
/**
 * The conversation timeline's fake pull request (#42 on a fictional GitHub
 * repository): pushes, a line thread still open, a change request, an approval,
 * a resolved thread, and a last visit between them. Dates count back from now,
 * so "2d ago" reads the same on every run. `full` adds the review round;
 * without it the detail keeps to the rendered-comment shot's comments.
 */
const PR_TIMELINE_REMOTE = 'https://github.com/example/workspace.git'
const PR_TIMELINE_VISIT_KEY = 'https://github.com/example/workspace#42'
function prTimelineFake({ full, comments }) {
  const now = Date.now()
  const ago = (h) => new Date(now - h * 3600e3).toISOString()
  const commit = (sha, subject, h) => ({
    sha: sha.padEnd(40, '0'), shortSha: sha, subject, authorName: 'Sam', authorLogin: 'sam', authoredAt: ago(h)
  })
  const commits = [
    commit('3f9a2c1', 'feat: index filenames per repository', 72),
    commit('b71e08d', 'feat: cap results at 50', 71.6),
    commit('e04c7aa', 'feat: a setting for the search cap', 5)
  ]
  const at = (list) => list.map((c, i) => ({ ...c, createdAt: ago(c.h ?? 30 - i) }))
  const detail = {
    number: 42, title: 'Add workspace search', author: 'sam', source: 'workspace-search', target: 'main',
    body: [
      'Adds **workspace search** to the command palette. Closes #41.',
      '',
      '- [x] A filename index per open repository',
      '- [x] Results capped at 50',
      '- [ ] A setting for the cap'
    ].join('\n'),
    createdAt: ago(73),
    state: 'open', draft: false, merged: false, mergeable: true, url: 'https://github.com/example/workspace/pull/42',
    viewer: 'sam',
    comments: at(comments),
    reviews: [
      ...(full
        ? [{ author: 'kalani', state: 'CHANGES_REQUESTED', submittedAt: ago(47.5), body: 'The cap needs to be configurable before this goes in.' }]
        : []),
      { author: 'alex', state: 'APPROVED', submittedAt: ago(3) }
    ],
    reviewThreads: full
      ? [
          {
            path: 'src/search/index.ts', line: 42, side: 'new', rootId: 601, resolved: false,
            diffHunk: [
              '@@ -40,2 +41,2 @@ import { index } from \'./index\'',
              ' export function search(query: string) {',
              '-  return index.all().filter(match(query))',
              '+  return index.search(query, { limit: 50 })'
            ].join('\n'),
            comments: [
              { id: 601, author: 'kalani', createdAt: ago(48), handle: { id: 601, kind: 'review' },
                body: 'Should 50 come from the setting the description promises, rather than a literal here?' },
              { id: 602, author: 'sam', createdAt: ago(26), handle: { id: 602, kind: 'review' }, body: 'Yes — next commit.' }
            ]
          },
          {
            path: 'src/palette.tsx', line: 18, side: 'new', rootId: 611, resolved: true, diffHunk: '',
            comments: [
              { id: 611, author: 'alex', createdAt: ago(1.5), handle: { id: 611, kind: 'review' }, body: 'Debounce this?' },
              { id: 612, author: 'sam', createdAt: ago(1), handle: { id: 612, kind: 'review' }, body: 'Done.' }
            ]
          }
        ]
      : [],
    requestedReviewers: [],
    ...(full ? { labels: [{ name: 'enhancement', color: '84c5dd' }] } : {}),
    commits: 3, changedFiles: 2, additions: 84, deletions: 12
  }
  return { detail, commits: { commits, truncated: false, kept: 'oldest' }, lastVisit: now - 12 * 3600e3 }
}

/** alex's comment with a table, shared by both conversation shots. */
const PR_TIMELINE_TIMINGS = {
  author: 'alex', h: 24, handle: { id: 501, kind: 'conversation' },
  body: ['Timings on the large fixture:', '', '| Repositories | Files | First query |', '|---:|---:|---:|',
    '| 3 | 92k | 41 ms |', '| 8 | 240k | 118 ms |'].join('\n')
}

/** Answers the PR page's reads with `fake` in main, and sets the last visit before the page opens. */
async function openPrTimelineShot(page, app, repoPath, fake) {
  await app.evaluate(({ ipcMain }, f) => {
    for (const method of ['prDetail', 'prChecks', 'prFiles', 'prListCommits', 'prListUpdates']) {
      ipcMain.removeHandler('hosting:' + method)
    }
    ipcMain.handle('hosting:prDetail', () => f.detail)
    ipcMain.handle('hosting:prChecks', () => [])
    ipcMain.handle('hosting:prFiles', () => ({ files: f.files ?? [], revision: null }))
    ipcMain.handle('hosting:prListCommits', () => f.commits)
    ipcMain.handle('hosting:prListUpdates', () => ({ updates: [], truncated: false, grouping: 'approximate' }))
  }, fake)
  await page.evaluate(({ repoPath, remoteUrl, key, at }) => {
    const settings = window.__shot.settings.getState()
    settings.update((s) => ({ ...s, prVisits: { ...(s.prVisits ?? {}), [key]: at } }))
    settings.openPageTab({ type: 'pr', repoPath, remoteUrl, number: 42, title: 'Add workspace search' })
  }, { repoPath, remoteUrl: PR_TIMELINE_REMOTE, key: PR_TIMELINE_VISIT_KEY, at: fake.lastVisit })
}

/** Finished and running AI reviews, made up: the real thing would call a model. */
function aiReviewFakes(repoPath) {
  const now = Date.now()
  const labels = {
    verdictFix: 'Fix before merging', verdictAdjust: 'Worth adjusting before merging', verdictReady: 'Ready to merge',
    blocking: 'Blocking', important: 'Important', minor: 'Minor', fixed: 'Fixed', open: 'Still open', unknown: 'Not checked',
    previousHeading: 'From the previous round', positivesHeading: 'Done well', skippedHeading: 'Not reviewed',
    generalFormat: '# Review - {summary}\n\n## {verdict}\n\n{author}\n\n{overview}\n\n{files}\n\n{previous}\n\n{positives}\n\n{skipped}\n\n{blocks}',
    findingFormat: '## {number}. {mark} `{path}` — {lines}\n\n**Problem:** {problem}\n\n**Scenario:** {scenario}\n\n**Suggestion:** {suggestion}\n\n**To confirm:** {confirm}\n\n{elsewhere}',
    document: {
      overviewHeading: 'Changes overview', scope: 'Scope', files: '{n} files', filesOne: '{n} file', checks: 'Checks',
      checksText: 'none. The AI read the changes; it ran no build, tests or type check.', verdict: 'Verdict', blockingList: 'Blocking',
      importantList: 'Important', minorList: 'Minor', item: 'item {n}', items: 'items {list}', readHeading: 'Files checked', positivesHeading: 'Positives', and: 'and', otherFiles: 'Nothing to point out in the other {n} files.', file: 'File', finding: 'Finding', status: 'Status',
      result: 'Result', nothing: 'Nothing to point out', line: 'line {n}', lines: 'lines {from}–{to}', problem: 'Problem',
      scenario: 'Scenario', suggestion: 'Suggestion', confirm: 'To confirm'
    }
  }
  const template = { id: 'full', name: '', steps: [], focus: [], rules: '', generalFormat: '', findingFormat: '' }
  const pr = (number, author) => ({ number, remoteUrl: PR_TIMELINE_REMOTE, author, url: '' })
  const base = (id, minutesAgo, target, over) => ({
    id, createdAt: now - minutesAgo * 60e3, finishedAt: now - minutesAgo * 60e3, round: 1, template, templateLabel: 'Full', labels,
    accountLabel: 'Claude', status: 'done', files: 6, parts: [{ label: 'src/search', files: 6, status: 'done' }], skipped: [],
    summary: '', findings: [], positives: [], previous: [], seen: true, ...over, target: { repoPath, target: 'main', ...target }
  })
  const search = { title: 'Add workspace search', source: 'workspace-search', pr: pr(42, 'sam') }
  const finding = (id, severity, path, line, code, title, problem, scenario, suggestion) => ({
    id, part: 0, severity, path, line, side: 'new', code, title, problem, scenario, suggestion
  })
  const done = base('demo2-00000002', 12, search, {
    round: 2,
    files: 3,
    readFiles: [
      { path: 'src/search/index.ts', from: 11, to: 16, note: 'The index has no cache' },
      { path: 'src/palette.ts', from: 40, to: 58, note: '' },
      { path: 'test/search.test.ts', from: 1, to: 34, note: 'Covers names, not capital letters' }
    ],
    summary: 'Adds a filename index per open repository and a search box in the command palette. The index is built on the main thread, which is what matters most here.',
    findings: [
      finding('1.1', 'blocking', 'src/search/index.ts', 12, '  const files = readAll(repo)', 'The index is read whole on every keystroke', 'The list of files is read again each time the query changes, with no limit.', 'In a repository with 90,000 files, typing freezes the window for seconds.', 'Build the index once per repository and reuse it until the file list changes.'),
      finding('1.2', 'important', 'src/search/index.ts', 15, '  return files.filter((f) => f.includes(query))', 'The search tells upper and lower case apart', 'A query typed in lower case misses files with capital letters.', 'Searching for `readme` does not find `README.md`.', 'Compare both sides in lower case.'),
      finding('1.3', 'minor', 'src/search/index.ts', 11, 'export function find(repo: string, query: string): string[] {', 'The name does not say what it finds', '`find` reads the same as the array method.', '', 'Call it `findFilesByName`.')
    ],
    positives: ['The cap of 50 results keeps the list readable.'],
    previous: [
      { title: 'The palette stays open after a result is picked', severity: 'important', path: 'src/palette.ts', status: 'fixed' },
      { title: 'The index is read whole on every keystroke', severity: 'blocking', path: 'src/search/index.ts', status: 'open' }
    ]
  })
  const first = base('demo1-00000001', 60 * 26, search, { publishedAt: now, publishedIds: ['1.1', '1.2'], findings: done.findings.slice(0, 2) })
  const running = base('demo3-00000003', 2, { title: 'Cache the catalog index', source: 'cache-index', pr: pr(57, 'rita') }, {
    status: 'running', finishedAt: undefined, files: 34, findings: done.findings.slice(0, 2),
    parts: ['src/catalog', 'src/catalog/cache', 'src/api', 'src/api/routes', 'test'].map((label, i) => ({
      label, files: 7, status: i < 2 ? 'done' : i === 2 ? 'running' : 'pending'
    }))
  })
  const local = base('demo4-00000004', 60 * 50, { title: 'fix/login-timeout', source: 'fix/login-timeout' }, { findings: [] })
  const stopped = base('demo5-00000005', 60 * 72, { title: 'Export to CSV', source: 'export-csv', pr: pr(38, 'noor') }, {
    status: 'stopped', stopReason: 'planLimit', parts: running.parts.map((p, i) => ({ ...p, status: i < 2 ? 'done' : 'pending' }))
  })
  return Object.fromEntries([running, done, first, local, stopped].map((r) => [r.id, r]))
}

const AI_REVIEW_PATCH = [
  '@@ -8,3 +8,8 @@',
  " import { readAll } from './files'",
  ' ',
  ' const LIMIT = 50',
  '+export function find(repo: string, query: string): string[] {',
  '+  const files = readAll(repo)',
  '+  // The palette shows the first ones.',
  '+  const shown = files.slice(0, LIMIT)',
  '+  return files.filter((f) => f.includes(query))',
  '+}'
].join('\n')

/** The files AI_REVIEW_PATCH stands for, as a host lists them. */
const AI_REVIEW_FILES = () => [{ filename: 'src/search/index.ts', status: 'modified', additions: 6, deletions: 0, patch: AI_REVIEW_PATCH }]

/** A pull request on its AI reviews tab. */
async function openPrAIReviewShot(page, app, repoPath) {
  await page.evaluate((reviews) => window.__shot.aiReviews.setState({ reviews }), aiReviewFakes(repoPath))
  const fake = prTimelineFake({ full: true, comments: [] })
  await openPrTimelineShot(page, app, repoPath, { ...fake, detail: { ...fake.detail, viewer: 'mara' }, files: AI_REVIEW_FILES() })
  await page.locator('.prp-tab', { hasText: 'AI reviews' }).click()
  await page.locator('.air-overview').waitFor()
}

/** The AI reviews page on one of the made-up reviews. `page` holds what else the page opens with. */
async function openAIReviewShot(page, app, repoPath, content) {
  await app.evaluate(({ ipcMain }, { detail, files }) => {
    for (const method of ['prDetail', 'prFiles']) ipcMain.removeHandler('hosting:' + method)
    ipcMain.handle('hosting:prDetail', () => detail)
    ipcMain.handle('hosting:prFiles', () => ({
      files,
      revision: null
    }))
  }, { detail: { ...prTimelineFake({ full: true, comments: [] }).detail, viewer: 'mara' }, files: AI_REVIEW_FILES() })
  await page.evaluate(({ reviews, repoPath, content }) => {
    window.__shot.aiReviews.setState({ reviews })
    window.__shot.settings.getState().openPageTab({ type: 'ai-reviews', repoPath, ...content })
  }, { reviews: aiReviewFakes(repoPath), repoPath, content })
  await page.locator('.air-detail, .air-done, .air-comment').first().waitFor()
  await page.waitForTimeout(400)
}

// The origin is fake: give it the branches as if both were pushed, so the
// dialog shows a source in step with it and Create enabled, not "push first".
async function pushReadyBranch({ repoPaths, run }) {
  const repo = repoPaths['pr-ready-branch']
  const branch = 'feat/awesome-feature'
  await run('git', ['-C', repo, 'update-ref', 'refs/remotes/origin/main', 'main'])
  await run('git', ['-C', repo, 'update-ref', `refs/remotes/origin/${branch}`, branch])
  await run('git', ['-C', repo, 'config', `branch.${branch}.remote`, 'origin'])
  await run('git', ['-C', repo, 'config', `branch.${branch}.merge`, `refs/heads/${branch}`])
}

// Create pull request over that branch: a reviewer, an assignee, two labels and
// a linked issue picked. The choices are faked — no server.
async function openCreatePrShot(page, repoPaths, app) {
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('hosting:prPickerOptions')
    const people = [
      { id: 'alex', login: 'alex', name: 'Alex Moreno' },
      { id: 'sam', login: 'sam', name: 'Sam Lee' },
      { id: 'riley', login: 'riley', name: 'Riley Chen' }
    ]
    ipcMain.handle('hosting:prPickerOptions', () => ({
      supports: { reviewers: true, assignees: true, labels: true },
      reviewers: people,
      assignees: people,
      labels: [
        { id: 'bug', name: 'bug', color: '#d73a4a' },
        { id: 'documentation', name: 'documentation', color: '#0075ca' },
        { id: 'enhancement', name: 'enhancement', color: '#a2eeef' }
      ],
      failed: []
    }))
    // The issue picker reads a number through the hover card's summaries.
    ipcMain.removeHandler('hosting:getReferenceSummaries')
    ipcMain.handle('hosting:getReferenceSummaries', (_e, _repo, _remote, _tokens, queries) =>
      queries.map((q) => ({
        ...q,
        available: true,
        kind: 'issue',
        title: 'awesome() crashes on an empty list',
        state: 'open'
      }))
    )
  })
  const repo = repoPaths['pr-ready-branch']
  await page.evaluate((p) => {
    const s = window.__shot
    const r = s.repo.getState().repos[p]
    const origin = r.remotes.find((x) => x.name === 'origin') ?? r.remotes[0]
    s.ui.getState().openModal({
      kind: 'create-pr',
      repoPath: p,
      remoteUrl: origin && origin.url,
      source: 'feat/awesome-feature',
      target: 'main',
      defaultTitle: 'feat: add awesome feature',
      defaultBody: '- add awesome() helper\n- wire awesome() into app\n- document awesome feature'
    })
  }, repo)
  const pick = async (field, typed) => {
    // Focus, not click: the previous field's list stays open over the next one.
    const input = page.locator('.prmeta-field').nth(field).locator('input')
    await input.focus()
    await input.fill(typed)
    await input.press('Enter')
  }
  await page.locator('.prmeta-field').first().waitFor()
  await pick(0, 'sam')
  await pick(1, 'alex')
  await pick(2, 'enh')
  await pick(2, 'doc')
  await pick(3, '42')
  await page.locator('.wip-chip').first().waitFor()
  // Close the last list by pressing outside it, not Escape (which would close the dialog).
  // Inside the dialog: a press on the backdrop would close it.
  await page.locator('.modal h3').first().click()
  await page.waitForTimeout(400)
}

const PR_UPDATES_REMOTE = 'https://dev.azure.com/example/studio/_git/catalog'
const PR_UPDATES_FAKE = (() => {
  const sha = (tag) => tag.padEnd(40, '0')
  const c = (tag, subject, authorName, authoredAt) => ({
    sha: sha(tag), shortSha: tag.slice(0, 7), subject, authorName, authoredAt, parents: 1
  })
  const index = [
    '@@ -1,6 +1,9 @@',
    " import { readCatalog } from './read'",
    '',
    '-export async function loadIndex(): Promise<Index> {',
    '-  return buildIndex(await readCatalog())',
    '+let cached: Index | null = null',
    '+',
    '+export async function loadIndex(): Promise<Index> {',
    '+  // Built once per process: the catalog does not change while it runs.',
    '+  cached ??= buildIndex(await readCatalog())',
    '+  return cached',
    ' }'
  ].join('\n')
  return {
    detail: {
      number: 118, title: 'Cache the catalog index', author: 'Rita Moreau', source: 'cache-index', target: 'main',
      body: 'Keep the catalog index between requests instead of rebuilding it each time.',
      state: 'open', draft: false, merged: false, mergeable: true,
      url: 'https://dev.azure.com/example/studio/_git/catalog/pullrequest/118',
      comments: [], reviews: [], reviewThreads: [], commits: 5, changedFiles: 2, additions: 41, deletions: 6
    },
    updates: {
      truncated: false,
      grouping: 'native',
      updates: [
        {
          id: '1', index: 1, iteration: 1, kind: 'opened', createdAt: '2026-11-19T09:14:00Z', pusher: 'Rita Moreau',
          headSha: sha('5be0c21'), fromSha: sha('a0a0a0a'), removed: [],
          added: [
            c('31d8e04', 'feat(index): keep the built index in memory', 'Rita Moreau', '2026-11-19T08:50:00Z'),
            c('5be0c21', 'test(index): cover a second request', 'Rita Moreau', '2026-11-19T09:05:00Z')
          ]
        },
        {
          id: '2', index: 2, iteration: 2, kind: 'push', createdAt: '2026-11-20T14:31:00Z', pusher: 'Rita Moreau',
          headSha: sha('7c1f9ab'), fromSha: sha('5be0c21'), removed: [],
          added: [c('7c1f9ab', 'fix(index): rebuild after the catalog file changes', 'Rita Moreau', '2026-11-20T14:20:00Z')]
        },
        {
          id: '3', index: 3, iteration: 3, kind: 'rewrite', createdAt: '2026-11-21T16:02:00Z', pusher: 'Rita Moreau',
          headSha: sha('e4b27d0'), fromSha: sha('7c1f9ab'), removed: [],
          added: [
            c('9a63f10', 'feat(index): keep the built index in memory', 'Rita Moreau', '2026-11-21T15:58:00Z'),
            c('e4b27d0', 'test(index): cover a second request', 'Rita Moreau', '2026-11-21T15:59:00Z')
          ]
        },
        {
          id: '4', index: 4, iteration: 4, kind: 'push', createdAt: '2026-11-24T10:47:00Z', pusher: 'Tomás Ibarra',
          headSha: sha('f05d6c8'), fromSha: sha('e4b27d0'), removed: [],
          added: [c('f05d6c8', 'perf(index): skip the stat call on a warm cache', 'Tomás Ibarra', '2026-11-24T10:40:00Z')]
        }
      ]
    },
    files: [
      { filename: 'src/catalog/index.ts', status: 'modified', additions: 7, deletions: 2, patch: index },
      {
        filename: 'src/catalog/index.test.ts', status: 'modified', additions: 6, deletions: 0,
        patch: [
          '@@ -12,3 +12,9 @@',
          " it('builds the index', async () => {",
          '   expect(await loadIndex()).toBeDefined()',
          ' })',
          '+',
          "+it('reuses the index on a second request', async () => {",
          '+  const first = await loadIndex()',
          '+  expect(await loadIndex()).toBe(first)',
          '+})',
          '+'
        ].join('\n')
      }
    ]
  }
})()

/** The CI host both CI runs shots talk to, faked in main: a page of runs, each
 *  run's jobs (with the runner that ran them), a failed job's 12,000-line log
 *  and a running job's log that grows on every ask. No network, no account. */
async function fakeCiHost(app) {
  await app.evaluate(({ ipcMain }) => {
    for (const m of ['ciRuns', 'ciRunJobs', 'ciJobLogFull']) ipcMain.removeHandler('hosting:' + m)
    const now = Date.now()
    const min = 60_000
    const run = (id, over) => ({
      id: String(id), name: 'CI', title: '', number: id, branch: 'main', sha: 'a1b2c3d4e5f6a7b8c9d0',
      event: 'push', actor: 'sam', phase: 'completed', outcome: 'success', url: 'https://github.com/example/pr-ready-branch/actions',
      workflowId: '7', ...over
    })
    // A finished run `ago` minutes back that took `took` minutes.
    const done = (ago, took) => ({ createdAt: now - ago * min, startedAt: now - ago * min, finishedAt: now - (ago - took) * min })
    const older = [
      ['Tidy the session store', 'success', 'pull_request'], ['Fix a typo in the README', 'failure', 'pull_request'],
      ['Cache the avatar lookups', 'success', 'push'], ['Extract the mailer', 'success', 'pull_request'],
      ['Upgrade the router', 'success', 'push'], ['Log slow queries', 'cancelled', 'pull_request'],
      ['Rename the config keys', 'success', 'push']
    ].map(([title, outcome, event], i) =>
      run(145 - i, { title, outcome, event, actor: i % 2 ? 'alex' : 'sam', sha: `${'0123456'.slice(i)}abcdef9876543210`.slice(0, 20), ...done(3 * 60 + i * 90, 3.8 + (i % 3) * 0.3) }))
    const runs = [
      run(148, { title: 'Add password reset form', branch: 'feature/password-reset', phase: 'running', outcome: null,
        createdAt: now - 3 * min, startedAt: now - 2.62 * min, sha: 'f00dbabe12345678deadbeef' }),
      run(147, { title: 'Validate email before sign-up', branch: 'feature/signup-email', event: 'pull_request', outcome: 'failure',
        pullRequest: 52, sha: 'c0ffee98a7b6c5d4e3f2a1b0', createdAt: now - 26 * min, startedAt: now - 25.8 * min, finishedAt: now - 21.4 * min }),
      run(146, { title: 'Bump test runner', actor: 'alex', sha: 'beadfeed43210987abcdef12', ...done(120, 5) }),
      ...older,
      ...[0, 1, 2].map((i) => run(31 - i, { name: 'Release', title: `Release 2.${4 - i}.0`, branch: `v2.${4 - i}.0`, event: 'release',
        workflowId: '9', sha: `deadc0de${i}678abcdef0123`, ...done(5 * 60 + 8 + i * 2 * 24 * 60, 8) })),
      ...['success', 'failure'].map((outcome, i) => run(90 - i, { name: 'Nightly', title: 'Nightly', event: 'schedule',
        actor: null, outcome, workflowId: '11', sha: `0ddba11${i}afe0123456789`, ...done(14 * 60 + i * 24 * 60, 3) }))
    ]
    ipcMain.handle('hosting:ciRuns', () => ({
      supported: true, runs, capabilities: { rerun: true, rerunFailed: true, cancel: true, dispatch: true }
    }))

    const at = (t0, from, took) => ({ startedAt: t0 + from * 1000, finishedAt: t0 + (from + took) * 1000 })
    const step = (t0, name, outcome, from, took) => ({ name, phase: 'completed', outcome, ...at(t0, from, took) })
    const failedT0 = now - 25.8 * min
    const liveT0 = now - 158e3
    const passing = (r) => {
      const t0 = r.startedAt ?? now
      const ok = (id, name, from, took) => ({ id, name, phase: 'completed', outcome: r.outcome === 'failure' && name === 'test' ? 'failure' : 'success',
        ...at(t0, from, took), url: '', hasLog: true, runner: 'GitHub Actions 4', steps: [] })
      return [ok(`${r.id}1`, 'lint', 0, 50), ok(`${r.id}2`, 'test', 0, 180), ok(`${r.id}3`, 'build', 180, 40)]
    }
    ipcMain.handle('hosting:ciRunJobs', (_e, _repo, _remote, _tokens, runId) => {
      if (runId === '147') {
        return [
          { id: '9001', name: 'lint', phase: 'completed', outcome: 'success', ...at(failedT0, 0, 58), url: '', hasLog: true, runner: 'GitHub Actions 2',
            steps: [step(failedT0, 'Set up job', 'success', 0, 2), step(failedT0, 'Run npm run lint', 'success', 2, 56)] },
          { id: '9002', name: 'test (node 20)', phase: 'completed', outcome: 'failure', ...at(failedT0, 0, 264),
            url: 'https://github.com/example/pr-ready-branch/actions/runs/147/job/9002', hasLog: true, runner: 'GitHub Actions 7',
            steps: [
              step(failedT0, 'Set up job', 'success', 0, 2), step(failedT0, 'Checkout', 'success', 2, 3),
              step(failedT0, 'Install dependencies', 'success', 5, 41), step(failedT0, 'Run tests', 'failure', 46, 192),
              { name: 'Upload coverage', phase: 'completed', outcome: 'skipped' },
              step(failedT0, 'Post Checkout', 'success', 238, 1), step(failedT0, 'Complete job', 'success', 239, 0.4)
            ] },
          { id: '9003', name: 'build', phase: 'completed', outcome: 'skipped', url: '', hasLog: false, steps: [] }
        ]
      }
      if (runId === '148') {
        return [
          { id: '9100', name: 'lint', phase: 'completed', outcome: 'success', ...at(liveT0, 0, 41), url: '', hasLog: true, runner: 'GitHub Actions 3',
            steps: [step(liveT0, 'Set up job', 'success', 0, 2), step(liveT0, 'Run npm run lint', 'success', 2, 39)] },
          { id: '9101', name: 'e2e (chromium)', phase: 'running', outcome: null, startedAt: liveT0, url: '', hasLog: true, runner: 'GitHub Actions 5',
            steps: [
              step(liveT0, 'Set up job', 'success', 0, 2), step(liveT0, 'Install dependencies', 'success', 2, 48),
              { name: 'Run e2e tests', phase: 'running', outcome: null, startedAt: liveT0 + 50e3 },
              { name: 'Upload report', phase: 'queued', outcome: null }, { name: 'Complete job', phase: 'queued', outcome: null }
            ] },
          { id: '9102', name: 'deploy preview', phase: 'queued', outcome: null, url: '', hasLog: false, steps: [] }
        ]
      }
      const listed = runs.find((r) => r.id === runId)
      return listed ? passing(listed) : []
    })

    const stamp = (t0) => new Date(t0).toISOString().replace(/\.\d+Z$/, '.0000000Z')
    const pkgs = ['react', 'zod', 'vitest', 'typescript', 'eslint', 'vite', 'esbuild', 'rollup', 'postcss', 'undici', 'semver', 'chalk']
    const ok = (s) => ` \u001b[32m✓\u001b[0m ${s}`
    const failedLog = [
      'Current runner version: \'2.320.0\'', '##[group]Operating System', 'Ubuntu', '24.04.1', 'LTS', '##[endgroup]',
      '##[group]Run actions/checkout@v4', 'with:', '  repository: example/signup', '##[endgroup]', 'Syncing repository: example/signup',
      '##[group]Run npm ci', ...Array.from({ length: 12_410 }, (_, i) =>
        `\u001b[90mnpm http fetch\u001b[0m GET 200 https://registry.npmjs.org/${pkgs[i % pkgs.length]}/-/${pkgs[i % pkgs.length]}-${1 + (i % 9)}.${i % 13}.${i % 7}.tgz ${8 + (i % 40)}ms (cache hit)`),
      'added 812 packages in 41s', '##[endgroup]',
      '##[group]Run npm test',
      '\u001b[36m> signup@2.4.0 test\u001b[0m', '\u001b[36m> vitest run\u001b[0m', '',
      ok('src/email/normalize.test.ts \u001b[90m(14 tests) 38ms\u001b[0m'), ok('src/email/domain.test.ts \u001b[90m(9 tests) 21ms\u001b[0m'),
      ok('src/signup/form.test.ts \u001b[90m(22 tests) 114ms\u001b[0m'), ok('src/session/cookie.test.ts \u001b[90m(31 tests) 64ms\u001b[0m'),
      ' \u001b[31m✗\u001b[0m src/signup/signup.test.ts (6 tests | 1 failed) 35ms',
      '   \u001b[31m× rejects an address without a domain\u001b[0m', '',
      '⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯', '',
      ' FAIL  src/signup/signup.test.ts > rejects an address without a domain',
      '\u001b[31mAssertionError: expected true to be false\u001b[0m',
      ' ❯ src/signup/signup.test.ts:48:31',
      '     46|   it(\'rejects an address without a domain\', () => {',
      '     47|     const result = validateEmail(\'ana@\')',
      '  \u001b[31m   48|     expect(result.ok).toBe(false)\u001b[0m', '',
      '⚠ 3 tests used a deprecated matcher (toBeTruthy on a Result)',
      ' Test Files  \u001b[31m1 failed\u001b[0m | \u001b[32m11 passed\u001b[0m (12)',
      '      Tests  \u001b[31m1 failed\u001b[0m | \u001b[32m212 passed\u001b[0m (213)',
      '##[error]Process completed with exit code 1.',
      'Post job cleanup.', '[command]/usr/bin/git version', 'git version 2.47.1',
      'Cleaning up orphan processes'
    ]
    const failedText = failedLog.map((l) => `${stamp(failedT0)} ${l}`).join('\n') + '\n'
    const specs = ['checkout.spec.ts › pays with a saved card', 'checkout.spec.ts › applies a coupon', 'profile.spec.ts › changes the avatar',
      'profile.spec.ts › keeps the language after reload', 'search.spec.ts › finds an order by number', 'cart.spec.ts › removes the last item']
    const liveHead = ['Current runner version: \'2.320.0\'', 'Syncing repository: example/signup',
      '##[group]Run npm ci',
      ...Array.from({ length: 1140 }, (_, i) => `\u001b[90mnpm http fetch\u001b[0m GET 200 https://registry.npmjs.org/pkg-${i % 97}/-/pkg-${i % 97}-1.${i % 9}.0.tgz ${6 + (i % 30)}ms (cache hit)`),
      'added 1204 packages in 48s', '##[endgroup]', '##[group]Run npx playwright test --project=chromium',
      'Running 96 tests using 4 workers']
    let asked = 0
    ipcMain.handle('hosting:ciJobLogFull', (_e, _repo, _remote, _tokens, _runId, jobId) => {
      if (jobId === '9101') {
        const tests = 60 + asked * 12
        asked++
        const lines = [...liveHead, ...Array.from({ length: tests }, (_, i) =>
          `  \u001b[32m✓\u001b[0m ${specs[i % specs.length]} \u001b[90m(${(1.2 + (i % 17) / 5).toFixed(1)}s)\u001b[0m`)]
        return { text: lines.map((l, i) => `${stamp(liveT0 + Math.min(i, 1200) * 40)} ${l}`).join('\n') + '\n', startLine: 0, truncated: false }
      }
      if (jobId === '9002') return { text: failedText, startLine: 0, truncated: false }
      return { text: ['##[group]Run npm run lint', '> eslint .', 'All files pass.', '##[endgroup]'].map((l) => `${stamp(now - 3 * min)} ${l}`).join('\n') + '\n', startLine: 0, truncated: false }
    })
  })
}

export const shots = [
  {
    out: 'repo-groups',
    kind: 'group',
    repos: ['octopus-merge', 'merge-conflict', 'tags-and-releases', 'deep-history-monorepo'],
    groupLanding: true,
    themes: ['light'],
    recents: ['multi-remote', 'collaborators', 'reflog-recovery']
  },
  {
    out: 'graph',
    // The hero shot (README, website, share card): a repo built to show lanes,
    // merges and tags on the first screen, not a single-lane scenario.
    repos: ['graph-showcase'],
    themes: ['light', 'dark']
  },
  {
    out: 'reset-to-commit',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['octopus-merge']
      await page.evaluate((p) => {
        window.__shot.ui.getState().openModal({
          kind: 'reset-to-commit',
          repoPath: p,
          sha: '0123456789abcdef',
          shortSha: '0123456',
          branch: 'main',
          dirty: true,
          onReset: () => {}
        })
      }, repo)
      await page.waitForTimeout(500)
    }
  },
  {
    out: 'conflict-resolver',
    repos: ['merge-conflict'],
    themes: ['light'],
    // The scenario leaves the repo on main; start the merge so conflicts exist.
    // Reset first so re-runs (which leave the repo mid-merge) stay idempotent.
    // greeting.txt is settled before the shot, so the strip shows a resolved
    // chip and the progress bar has moved.
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['merge-conflict']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', repo, 'merge', 'feature'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '--theirs', '--', 'greeting.txt'])
      await run('git', ['-C', repo, 'add', '--', 'greeting.txt'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['merge-conflict']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        s.repo.getState().select(repoPath, { type: 'wip' })
        s.ui.getState().setConflictView({ repoPath, file: 'app.js' })
      }, repo)
      await page.waitForSelector('.crb-card', { timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(800)
    }
  },
  {
    // Files settled in another editor while the app is open: saved, not staged.
    // The edit happens during the shot on purpose — the watcher has to notice.
    out: 'conflict-outside',
    repos: ['merge-conflict'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['merge-conflict']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', repo, 'merge', 'feature'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['merge-conflict']
      await page.evaluate((repoPath) => {
        const s = window.__shot
        s.repo.getState().select(repoPath, { type: 'wip' })
        s.ui.getState().setConflictView({ repoPath, file: 'app.js' })
      }, repo)
      await page.waitForSelector('.crb-card', { timeout: 5000 })
      for (const file of ['app.js', 'greeting.txt']) {
        const text = await readFile(join(repo, file), 'utf8')
        await writeFile(join(repo, file), text.replace(/^<{7}.*\n[\s\S]*?^={7}\n([\s\S]*?)^>{7}.*\n/gm, '$1'))
      }
      await page.waitForSelector('.cw-settled', { timeout: 8000 })
      await page.waitForTimeout(800)
    }
  },
  {
    // A file one side deleted and the other changed: no text to merge, so a
    // card says who did what instead of three panes with one of them empty.
    out: 'conflict-deleted',
    repos: ['merge-conflict'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['merge-conflict']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', repo, 'merge', 'feature'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['merge-conflict']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        s.repo.getState().select(repoPath, { type: 'wip' })
        s.ui.getState().setConflictView({ repoPath, file: 'units_service.dart' })
      }, repo)
      await page.waitForSelector('.cpc-card', { timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(600)
      await page.locator('.cpc-actions .cpc-btn[aria-expanded]').click().catch(() => {})
      await page.waitForTimeout(400)
    }
  },
  {
    // The finish line, reached through the real UI: every file answered with
    // the cards, the segmented whole-file switch and the modify/delete card,
    // so the summary counts what was actually chosen.
    out: 'conflict-done',
    repos: ['merge-conflict'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['merge-conflict']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', repo, 'merge', 'feature'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['merge-conflict']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        s.repo.getState().select(repoPath, { type: 'wip' })
        s.ui.getState().setConflictView({ repoPath, file: 'app.js' })
      }, repo)
      // The workspace moves to the next file on its own after each one.
      const answers = [
        async () => page.locator('.crb-act.ours').first().click(),
        async () => page.locator('.cw-seg button').nth(1).click(),
        async () => {
          const cards = page.locator('.crb-card .crb-act:not(.ours):not(.theirs)')
          await cards.nth(0).click()
          await page.locator('.crb-card.open .crb-act.theirs').first().click().catch(() => {})
        },
        async () => page.locator('.cw-seg button').nth(0).click()
      ]
      for (let i = 0; i < 5; i++) {
        await page.waitForSelector('.crb-card, .cpc-card', { timeout: 8000 }).catch(() => {})
        await page.waitForTimeout(900)
        if (await page.locator('.cpc-card.done').count()) break
        if (await page.locator('.cpc-card.warn').count()) {
          await page.locator('.cpc-btn.ours').first().click()
          continue
        }
        await answers[Math.min(i, answers.length - 1)]().catch(() => {})
        await page.waitForTimeout(300)
        await page.locator('.cw-result-foot .btn.primary').click().catch(() => {})
      }
      await page.waitForSelector('.cpc-card.done', { timeout: 8000 }).catch(() => {})
      await page.waitForTimeout(800)
    }
  },
  {
    out: 'conflict-lockfile',
    repos: ['xcode-project'],
    themes: ['light'],
    // `pods` bumps Alamofire, main bumps SnapKit — a Podfile.lock collision.
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['xcode-project']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', repo, 'merge', 'pods'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['xcode-project']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        s.repo.getState().select(repoPath, { type: 'wip' })
        s.ui.getState().setConflictView({ repoPath, file: 'Podfile.lock' })
      }, repo)
    }
  },
  {
    out: 'preview-plist',
    repos: ['xcode-project'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['xcode-project']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        s.repo.getState().select(repoPath, { type: 'wip' })
        s.ui.getState().setFileView({
          repoPath,
          file: 'Demo/Info.plist',
          source: { type: 'tree' },
          mode: 'preview'
        })
      }, repo)
    }
  },
  {
    out: 'preview-xcodeproj',
    repos: ['xcode-project'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['xcode-project']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        s.repo.getState().select(repoPath, { type: 'wip' })
        s.ui.getState().setFileView({
          repoPath,
          file: 'Demo.xcodeproj/project.pbxproj',
          source: { type: 'tree' },
          mode: 'preview'
        })
      }, repo)
    }
  },
  {
    out: 'conflict-pbxproj',
    repos: ['xcode-project'],
    themes: ['light'],
    // Merge `feature` into main so the project.pbxproj conflicts. Reset first so
    // re-runs (which leave the repo mid-merge) stay idempotent.
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['xcode-project']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', repo, 'merge', 'feature'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['xcode-project']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        s.repo.getState().select(repoPath, { type: 'wip' })
        s.ui.getState().setConflictView({ repoPath, file: 'Demo.xcodeproj/project.pbxproj' })
      }, repo)
    }
  },
  {
    out: 'image-diff',
    // A throwaway repo with two commits of the same image, so the diff shows a
    // real before/after (the mascot illustrations in ./assets) instead of a
    // tiny generated swatch.
    repos: ['image-showcase'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['image-showcase']
      await run('rm', ['-rf', repo])
      await run('git', ['init', '-q', repo])
      await run('git', ['-C', repo, 'config', 'user.email', 'team@githuttbr.dev'])
      await run('git', ['-C', repo, 'config', 'user.name', 'GitHuttBr'])
      await run('cp', [join(ASSETS, 'hero-before.png'), join(repo, 'mascot.png')])
      await run('git', ['-C', repo, 'add', '-A'])
      await run('git', ['-C', repo, 'commit', '-qm', 'feat: add mascot illustration'])
      await run('cp', [join(ASSETS, 'hero-after.png'), join(repo, 'mascot.png')])
      await run('git', ['-C', repo, 'add', '-A'])
      await run('git', ['-C', repo, 'commit', '-qm', 'design: neon capybara mascot redesign'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['image-showcase']
      await page.evaluate((repoPath) => {
        const s = window.__shot
        const head = s.repo.getState().repos[repoPath].commits[0] // the redesign commit
        s.ui.getState().setFileView({
          repoPath,
          file: 'mascot.png',
          source: { type: 'commit', hash: head.hash },
          mode: 'diff'
        })
      }, repo)
    }
  },
  {
    out: 'markdown-preview',
    repos: ['binary-images-unicode'],
    themes: ['light'],
    // A README with the sections a real project has, so the preview shows what
    // it renders — headings, a table, lists, code — not three lines.
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['binary-images-unicode']
      await writeFile(join(repo, 'README.md'), MARKDOWN_README)
      await run('git', ['-C', repo, 'add', 'README.md'])
      await run('git', ['-C', repo, 'commit', '-qm', 'docs: a README worth reading'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['binary-images-unicode']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        const head = s.repo.getState().repos[repoPath]?.commits?.[0]
        s.ui.getState().setFileView({
          repoPath,
          file: 'README.md',
          source: { type: 'commit', hash: head.hash },
          mode: 'preview'
        })
      }, repo)
    }
  },
  {
    // The size-cap refusal: a file past the in-memory cap shows its size and
    // an opt-in "Load anyway" instead of silently allocating hundreds of MB.
    out: 'file-too-large',
    repos: ['binary-images-unicode'],
    themes: ['dark'],
    prepare: async ({ repoPaths }) => {
      // ~20MB of plausible log text, untracked — past the 16MB text cap.
      const line = '2026-08-20T10:00:00Z info request handled in 12ms path=/api/health status=200\n'
      await writeFile(join(repoPaths['binary-images-unicode'], 'server.log'), line.repeat(260000))
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['binary-images-unicode']
      await page.evaluate(async (repoPath) => {
        const s = window.__shot
        await s.waitForRepo(repoPath)
        s.ui.getState().setFileView({ repoPath, file: 'server.log', source: { type: 'tree' }, mode: 'file' })
      }, repo)
      await page.waitForTimeout(600)
    }
  },
  {
    // Empty repository chat: the header pills (model, capabilities, approval),
    // the starter requests and the config-wizard wand, before anything is asked.
    out: 'repo-chat-empty',
    repos: ['deep-history-monorepo'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await seedChatAI(page)
      await page.evaluate(async (path) => {
        const shot = window.__shot
        await shot.waitForRepo(path)
        shot.ui.getState().openChatPanel()
      }, repo)
      await page.waitForSelector('.ai-ask-chip')
      await page.locator('.repo-chat-pill .repo-chat-dot.ready').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The capabilities pill open: the chat's permission switches, written to
    // the same settings as Settings → AI → Repository chat.
    out: 'repo-chat-capabilities',
    repos: ['deep-history-monorepo'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await seedChatAI(page)
      await page.evaluate(async (path) => {
        const shot = window.__shot
        await shot.waitForRepo(path)
        shot.ui.getState().openChatPanel()
      }, repo)
      await page.locator('.repo-chat-pill .repo-chat-dot.ready').waitFor()
      await page.click('.repo-chat-pill.caps')
      await page.waitForSelector('.repo-chat-pop.caps')
      await page.waitForTimeout(300)
    }
  },
  {
    // Repository chat with a finished exchange and pinned context. The reply is
    // seeded through the store on purpose: a shot must never call a provider,
    // and a screenshot of a real answer would change on every capture.
    out: 'repo-chat',
    repos: ['deep-history-monorepo'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await seedChatAI(page)
      await page.evaluate(async (path) => {
        const shot = window.__shot
        await shot.waitForRepo(path)
        const head = shot.repo.getState().repos[path]?.commits?.[0]
        shot.chat.setState({
          threads: {
            [path]: {
              pending: false,
              error: null,
              skipped: [],
              attachments: [
                { kind: 'file', path: 'packages/api/src/index.ts' },
                ...(head ? [{ kind: 'commit', hash: head.hash }] : [])
              ],
              messages: [
                {
                  id: 1,
                  role: 'user',
                  content: 'Where does the API service read its configuration, and what did the last commit change?',
                  attachments: [{ kind: 'file', path: 'packages/api/src/index.ts' }]
                },
                {
                  id: 2,
                  role: 'assistant',
                  content:
                    'The API reads its configuration at start-up in `packages/api/src/index.ts`, before the server is bound — so a missing value fails fast rather than on the first request.\n\nThe last commit only touched `infra/docker-compose.yml`; it does not change how the value is read.',
                  sources: [
                    { id: 'E1', path: 'packages/api/src/index.ts', startLine: 1, endLine: 24 },
                    { id: 'E2', path: 'infra/docker-compose.yml', startLine: 1, endLine: 18 }
                  ]
                }
              ]
            }
          }
        })
        shot.ui.getState().openChatPanel()
      }, repo)
      await page.waitForTimeout(500)
    }
  },
  {
    // A chat reply proposing git actions, waiting for approval: the card with
    // its Run/Dismiss footer. Seeded through the store — a shot never calls a
    // provider, and the proposal must be byte-stable.
    out: 'repo-chat-actions',
    repos: ['deep-history-monorepo'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await seedChatAI(page)
      await page.evaluate(async (path) => {
        const shot = window.__shot
        await shot.waitForRepo(path)
        shot.chat.setState({
          threads: {
            [path]: {
              pending: false,
              error: null,
              skipped: [],
              attachments: [],
              messages: [
                { id: 1, role: 'user', content: 'Stage the docs changes and commit them as a docs fix.' },
                {
                  id: 2,
                  role: 'assistant',
                  content:
                    'Two steps: stage the changed documentation files, then commit them with a conventional message. Review and run below.',
                  sources: [],
                  actions: [
                    {
                      type: 'stage',
                      files: ['docs/guide.md', 'docs/setup.md'],
                      description: 'Stage the two changed documentation files'
                    },
                    {
                      type: 'commit',
                      message: 'docs: clarify setup guide',
                      description: 'Commit the staged documentation changes'
                    }
                  ],
                  actionsState: 'pending'
                }
              ]
            }
          }
        })
        shot.ui.getState().openChatPanel()
      }, repo)
      await page.waitForSelector('.repo-chat-actions')
      await page.waitForTimeout(400)
    }
  },
  {
    // A plan that reaches the network: the push and pull-request widgets under
    // their action rows. Seeded like the card above — the widgets read the
    // repository's own branches and remote, so the picture is real even though
    // the proposal is planted.
    out: 'repo-chat-remote-actions',
    repos: ['pr-ready-branch'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['pr-ready-branch']
      await seedChatAI(page, { repoChatRemoteActions: true })
      await page.evaluate(async (path) => {
        const shot = window.__shot
        await shot.waitForRepo(path)
        shot.chat.setState({
          threads: {
            [path]: {
              pending: false,
              error: null,
              skipped: [],
              attachments: [],
              messages: [
                { id: 1, role: 'user', content: 'Push this branch and open a pull request against main.' },
                {
                  id: 2,
                  role: 'assistant',
                  content:
                    'Two steps: publish the branch to origin, then open a pull request onto main. Review and run below.',
                  sources: [],
                  actions: [
                    {
                      type: 'push',
                      remote: 'origin',
                      description: 'Publish the feature branch to origin'
                    },
                    {
                      type: 'open_pr',
                      title: 'feat: add the awesome helper',
                      body: 'Adds the helper and its call site.',
                      target: 'main',
                      draft: true,
                      description: 'Open a draft pull request onto main'
                    }
                  ],
                  actionsState: 'pending'
                }
              ]
            }
          }
        })
        shot.ui.getState().openChatPanel()
      }, repo)
      await page.waitForSelector('.action-widget-pr')
      await page.waitForTimeout(400)
    }
  },
  {
    // The chat image hover preview: an answer that mentions a committed image
    // (mascot.png in the image-showcase repo), with the popup open over it.
    out: 'repo-chat-image-hover',
    repos: ['image-showcase'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['image-showcase']
      await seedChatAI(page)
      await page.evaluate(async (path) => {
        const shot = window.__shot
        await shot.waitForRepo(path)
        shot.chat.setState({
          threads: {
            [path]: {
              pending: false,
              error: null,
              skipped: [],
              attachments: [],
              messages: [
                { id: 1, role: 'user', content: 'Which file holds the mascot illustration?' },
                {
                  id: 2,
                  role: 'assistant',
                  content:
                    'The mascot lives in mascot.png at the repository root — the last commit replaced it with the neon capybara redesign.',
                  sources: []
                }
              ]
            }
          }
        })
        shot.ui.getState().openChatPanel()
      }, repo)
      await page.hover('.repo-chat-img-ref')
      await page.waitForSelector('.repo-chat-img-pop img')
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → AI → Start: the three ways to begin, for whoever has none set up.
    out: 'ai-start',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate(() => {
        const settings = window.__shot.settings.getState()
        settings.update((s) => ({ ...s, ai: { ...s.ai, accounts: [], defaultAccountId: '' } }))
        settings.openPageTab({ type: 'settings', page: 'ai' })
      })
      await page.locator('.ai-start-open').click()
      await page.locator('.ai-start').waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    out: 'ai-subscription',
    clipTo: '.subscription-setup',
    clipPad: 0,
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai' }))
      await page.getByRole('button', { name: 'Use my subscription' }).click()
      await page.getByRole('button', { name: 'Test connection' }).waitFor()
    }
  },
  {
    // The provider list as it reads with more than one: the one in use marked,
    // the others with "Use" beside their status — ready, not checked, no key,
    // not responding — and each card's second line saying what it uses. The
    // ready ones are a fake OpenAI-shaped server started here on loopback,
    // never a provider on the capturing machine; the failing one is a port
    // nothing listens on. The subscription card has a typed CLI path, so it
    // reads "Not checked" without running or even looking for a CLI.
    out: 'settings-ai',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      const port = await serveFakeModels()
      await page.evaluate((port) => {
        window.__shot.settings.getState().update((s) => {
          const local = {
            id: 'ollama',
            label: 'Local models',
            provider: 'ollama',
            endpoint: `http://127.0.0.1:${port}/v1`,
            apiKey: '',
            model: 'llama3.2'
          }
          const plan = {
            ...local,
            id: 'cli',
            label: 'Claude (subscription)',
            provider: 'cli',
            endpoint: '',
            cli: 'claude',
            cliPath: '/opt/demo/bin/claude',
            subscription: true,
            model: 'sonnet'
          }
          // A hosted provider pointed at the same loopback server, so its card
          // shows the listed-model count; the key is a placeholder.
          const gateway = { ...local, id: 'openrouter', label: 'OpenRouter', provider: 'openrouter', apiKey: 'demo-key' }
          // Keyless, so it reads "No key" without a request: the seeded demo
          // key would send a real one to the provider's API.
          const hosted = { ...local, id: 'openai', label: 'OpenAI', provider: 'openai', endpoint: '', model: 'gpt-4o-mini' }
          const lab = { ...local, id: 'custom', label: 'Lab server', provider: 'custom', endpoint: 'http://127.0.0.1:9/v1' }
          return { ...s, ai: { ...s.ai, accounts: [local, plan, gateway, hosted, lab], defaultAccountId: 'ollama' } }
        })
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai' })
      }, port)
      await page.locator('.ai-accounts-item .ai-status.ready').first().waitFor()
      await page.locator('.ai-accounts-item .ai-status.failing').waitFor()
      await page.waitForTimeout(300)
      // From the section title, so the hint above the list is in the shot too.
      await page.evaluate(() => {
        const list = document.querySelector('.ai-accounts-list')
        list?.previousElementSibling?.previousElementSibling?.scrollIntoView({ block: 'start' })
      })
      await page.waitForTimeout(300)
    }
  },
  {
    // Settings as a page tab: six areas on the left, the area's pages as tabs.
    out: 'settings-page',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'security' }))
      await page.locator('.settings-tab.active').waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // The live preview wearing a theme the pointer rests on, not the one in use.
    out: 'settings-preview',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'themes' }))
      await page.locator('.appearance-preview').waitFor()
      await page.locator('.theme-card').nth(3).hover()
      await page.waitForTimeout(400)
    }
  },
  {
    // Notifications with one host answering and Azure DevOps not: which one is
    // missing is said above the rows. Both answers are made up.
    out: 'notifications-host-failed',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        const hoursAgo = (h) => Math.floor(Date.now() / 1000) - h * 3600
        const row = (id, title, reason, number, h) => ({
          id,
          title,
          reason,
          number,
          type: 'PullRequest',
          repoFullName: 'acme/web',
          repoUrl: 'https://github.com/acme/web',
          unread: true,
          updatedAt: hoursAgo(h),
          url: `https://github.com/acme/web/pull/${number}`,
          host: 'github'
        })
        ipcMain.removeHandler('hosting:listNotifications')
        ipcMain.handle('hosting:listNotifications', () => ({
          items: [
            row('1', 'Cache the session lookup', 'review_requested', 214, 1),
            row('2', 'Fix the date in the export', 'mention', 209, 5)
          ],
          failed: []
        }))
      })
      await page.evaluate(
        ({ path }) => {
          window.__shot.settings.getState().update((s) => ({
            ...s,
            profiles: s.profiles.map((p) => ({ ...p, githubToken: 'demo', azureToken: 'demo' }))
          }))
          window.__shot.settings.getState().openPageTab({ type: 'notifications' })
          return window.__shot.waitForRepo(path)
        },
        { path: repos['octopus-merge'] }
      )
      // After the load's own pull request read, which would clear it.
      await page.waitForTimeout(1500)
      await page.evaluate(
        ({ path }) =>
          window.__shot.repo.getState().patch(path, {
            prFailure: { host: 'azure', kind: 'list', reason: 'Azure DevOps API error (503)' }
          }),
        { path: repos['octopus-merge'] }
      )
      await page.locator('.notif-failure').waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // The title bar's plan ring with its panel open.
    out: 'plan-limits',
    clipTo: '.plan-limits-panel',
    clipPad: 52,
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, _repos, app) => {
      await fakePlanLimits(app, page)
      await page.locator('.plan-limits-btn').click()
      await page.locator('.plan-limits-panel .plan-limit').first().waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // One subscription account open: how it pays, and what is left of the plan.
    out: 'ai-pay-with',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, _repos, app) => {
      await fakePlanLimits(app, page)
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai' }))
      await page.locator('.ai-account .plan-limit').first().waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → AI → Usage & limits. The ledger is made up: the real one says
    // what this machine's owner used AI for, and with which accounts.
    out: 'settings-ai-usage',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, _repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        const d = new Date()
        const two = (n) => String(n).padStart(2, '0')
        const date = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
        const stat = (requests, promptTokens, completionTokens, cost) => ({
          requests,
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
          cost
        })
        const account = (label, provider, billing, s, extra = {}) => ({
          ...s,
          label,
          provider,
          billing,
          unpriced: 0,
          unmetered: 0,
          ...extra
        })
        const total = stat(214, 1_904_000, 221_000, 8.62)
        ipcMain.removeHandler('analytics:get')
        ipcMain.handle('analytics:get', () => ({
          since: d.getTime(),
          retentionDays: 365,
          days: [
            {
              date,
              events: {},
              ai: total,
              aiAccounts: {
                a: account('OpenAI', 'openai', 'api', stat(96, 812_000, 94_000, 5.3)),
                b: account('Claude (subscription)', 'cli', 'plan', stat(71, 690_000, 88_000, 0)),
                c: account('Grok', 'xai', 'api', stat(29, 322_000, 31_000, 3.32)),
                d: account('Local models', 'ollama', 'local', stat(18, 80_000, 8_000, 0))
              },
              aiFeatures: {
                reviewPR: stat(24, 802_000, 71_000, 4.1),
                repoChatAnswer: stat(58, 610_000, 83_000, 2.9),
                commitMessage: stat(103, 301_000, 32_000, 0.9),
                explainCode: stat(21, 120_000, 24_000, 0.5),
                resolveConflict: stat(8, 71_000, 11_000, 0.22)
              }
            }
          ],
          aiTotal: total,
          aiByModel: {},
          aiByFeature: {},
          aiMonth: { month: date.slice(0, 7), cost: 8.62 }
        }))
      })
      await fakePlanLimits(app, page)
      await page.evaluate(() => {
        window.__shot.settings.getState().update((s) => ({ ...s, aiMonthlyLimit: 20 }))
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'usage' })
      })
      await page.locator('.ai-usage-table').waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // The AI reviews page: the history, and a finished second round open.
    out: 'ai-reviews',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: (page, repos, app) => openAIReviewShot(page, app, repos['octopus-merge'], { reviewId: 'demo2-00000002' })
  },
  {
    // Starting one: what to review, the model, and the language the project asks for.
    out: 'ai-review-new',
    repos: ['octopus-merge'],
    themes: ['light'],
    prepare: async ({ repoPaths }) => {
      await writeFile(join(repoPaths['octopus-merge'], 'CLAUDE.md'), 'Always respond in English.\n')
    },
    drive: async (page, repos, app) => {
      await openAIReviewShot(page, app, repos['octopus-merge'], { create: { kind: 'uncommitted' } })
      await page.getByText('Asked for by CLAUDE.md').waitFor()
      // The language is read by now, and other shots use this repository.
      await rm(join(repos['octopus-merge'], 'CLAUDE.md'))
    }
  },
  {
    // The same page while a review runs: its parts, and the status bar following it.
    out: 'ai-review-running',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: (page, repos, app) => openAIReviewShot(page, app, repos['octopus-merge'], { reviewId: 'demo3-00000003' })
  },
  {
    // Publishing: the comments as they will read, and how they go.
    out: 'ai-review-publish',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, repos, app) => {
      await openPrAIReviewShot(page, app, repos['octopus-merge'])
      await page.getByRole('button', { name: 'Check and publish' }).click()
      await page.locator('.air-comment').first().waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // A pull request's AI reviews tab: its rounds, and the newest one whole.
    out: 'pr-ai-reviews',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, repos, app) => {
      await openPrAIReviewShot(page, app, repos['octopus-merge'])
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → AI → Review: the models, and what one of them holds.
    out: 'settings-ai-review',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai-review' }))
      await page.locator('.air-model').first().waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // The same page on its format card: the fields as buttons, and the preview beside the text.
    out: 'settings-ai-review-format',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai-review' }))
      await page.locator('.air-format-columns').waitFor()
      await page.evaluate(() => document.querySelector('.settings-card:has(.air-format-columns)').scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Git & sync: the auto-fetch and Mission Control refresh side by side.
    out: 'settings-git-sync',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'git' }))
      await page.waitForTimeout(600)
    }
  },
  {
    // Settings → Theme, scrolled to Release note colors: four ranges, the
    // fourth given a custom colour so the picked swatch shows.
    out: 'settings-release-colors',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate(() =>
        window.__shot.settings.getState().update((s) => ({
          ...s,
          missionReleaseTiers: { limits: [5, 20, 50], tones: ['muted', 'yellow', 'red', '#c084fc'] }
        }))
      )
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'themes' }))
      await page.waitForTimeout(600)
      await page.evaluate(() =>
        document.querySelector('[data-setting="settings.missionReleaseTiers"]')?.scrollIntoView({ block: 'center' })
      )
      await page.waitForTimeout(300)
    }
  },
  {
    // Settings → AI → Writing, at Commit messages: the style cards with their
    // sample lines, the two switches, the extra rules and the static preview.
    out: 'settings-ai-commits',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai-writing' }))
      await page.waitForTimeout(400)
      await page.evaluate(() => {
        const heading = [...document.querySelectorAll('.settings-card h4')].find((el) =>
          /commit messages/i.test(el.textContent ?? '')
        )
        heading?.closest('.settings-card')?.scrollIntoView({ block: 'start' })
      })
      await page.waitForTimeout(400)
    }
  },
  {
    // The status bar's AI button, opened: a profile with its own AI — the case
    // the popover exists for — and one provider in each state. Every endpoint
    // is local: the fake model server answers, port 9 refuses, and the keyless
    // OpenAI row reads "No key" without a request (its endpoint is port 9 too,
    // so nothing leaves the machine even if it were asked).
    out: 'statusbar-ai',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      const port = await serveFakeModels()
      await page.evaluate((port) => {
        const store = window.__shot.settings
        store.getState().update((s) => {
          const local = {
            id: 'ollama',
            label: 'Local models',
            provider: 'ollama',
            endpoint: `http://127.0.0.1:${port}/v1`,
            apiKey: '',
            model: 'llama3.2'
          }
          const gateway = { ...local, id: 'custom', label: 'Team gateway', provider: 'custom', endpoint: 'http://127.0.0.1:9/v1', model: 'gpt-4o' }
          const hosted = { ...local, id: 'openai', label: 'OpenAI', provider: 'openai', endpoint: 'http://127.0.0.1:9/v1', model: 'gpt-4o-mini' }
          const own = { ...s.ai, accounts: [local, gateway, hosted], defaultAccountId: 'ollama' }
          const base = s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]
          const work = { ...base, id: 'work', name: 'Work', ownAI: true, ai: own }
          return { ...s, profiles: [...s.profiles.filter((p) => p.id !== 'work'), work], activeProfileId: 'work' }
        })
        // The fake settings hold no stored keys, so they count as loaded: that
        // is what lets the keyless row say "No key" rather than "Not checked".
        store.setState({ unlocked: true })
      }, port)
      await page.locator('.status-ai-btn').click()
      await page.locator('.ai-chip-row .ai-chip-dot.ready').waitFor()
      await page.locator('.ai-chip-row .ai-chip-dot.failing').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // A new provider is a draft until "Test and save" passes. Pointed at a
    // local port nothing listens on — not Ollama's, which may be running on the
    // capturing machine and would put its real model list in the shot — the
    // test fails without a request leaving the machine, and the card shows the
    // reason, "Nothing was saved" and "Save anyway".
    out: 'ai-provider-draft',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai' }))
      await page.locator('.ai-accounts-bar .btn', { hasText: 'Add provider' }).click()
      await page.locator('.ai-account.draft select').first().selectOption('custom')
      await page.locator('.ai-account-name').fill('Local server')
      await page.locator('.ai-account.draft input[placeholder="https://api.openai.com/v1"]').fill('http://127.0.0.1:9/v1')
      await page.locator('.ai-account.draft .btn.primary').click()
      await page.locator('.ai-account-error').waitFor()
      await page.evaluate(() => document.querySelector('.ai-account-editor')?.scrollIntoView({ block: 'start' }))
      await page.waitForTimeout(400)
    }
  },
  {
    // Editing a saved provider: the address changed and not yet saved, so the
    // card has its amber edge, the "Unsaved changes" banner and "· changed" on
    // the field. The saved address is a port nothing listens on — its row
    // in the list reads "Not responding" without a request leaving the machine.
    out: 'ai-provider-editing',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => {
        window.__shot.settings.getState().update((s) => {
          const local = {
            id: 'ollama',
            label: 'Local models',
            provider: 'ollama',
            endpoint: 'http://127.0.0.1:9/v1',
            apiKey: '',
            model: 'llama3.2'
          }
          const hosted = { ...local, id: 'openai', label: 'OpenAI', provider: 'openai', endpoint: '', model: 'gpt-4o-mini' }
          return { ...s, ai: { ...s.ai, accounts: [local, hosted], defaultAccountId: 'ollama' } }
        })
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai' })
      })
      // The status lives on the provider's row in the list now, not in the editor's header.
      await page.locator('.ai-accounts-item.failing').first().waitFor()
      await page.locator('.ai-account-editor input[placeholder="http://localhost:11434/v1"]').fill('http://127.0.0.1:11435/v1')
      // Out of the field, or its focus ring hides the amber "changed" edge.
      await page.evaluate(() => document.activeElement?.blur())
      await page.locator('.ai-account-banner').waitFor()
      await page.evaluate(() => document.querySelector('.ai-account-editor')?.scrollIntoView({ block: 'start' }))
      await page.waitForTimeout(400)
    }
  },
  {
    // The one-time notice an upgraded install sees, explaining that the single
    // provider and key it had is now the first AI account.
    out: 'ai-accounts-notice',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.ui.getState().openModal({ kind: 'ai-accounts-notice' }))
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → AI → Repository chat: the switch in its
    // header, the sentence summing up what the AI may do, the permission rows,
    // the approval cards and the privacy box.
    out: 'settings-repo-chat',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ai-chat' }))
      await page.waitForTimeout(400)
      await page.evaluate(() => {
        // The section has no id of its own — its heading is the only handle;
        // its card is scrolled to, so the switch in the header stays in view.
        const heading = [...document.querySelectorAll('.settings-card h4')].find((el) =>
          /repository chat/i.test(el.textContent ?? '')
        )
        heading?.closest('.settings-card')?.scrollIntoView({ block: 'start' })
      })
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Fonts & icons: each option drawn in its own font, with a
    // code font picked so the selected state shows.
    out: 'settings-fonts',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate(() =>
        window.__shot.settings.getState().update((s) => ({ ...s, codeFont: 'jetbrains-mono-nl' }))
      )
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'fonts' }))
      await page.waitForTimeout(600)
      await page.evaluate(() =>
        document.querySelector('[data-setting="settings.uiFont"]')?.scrollIntoView({ block: 'center' })
      )
      await page.waitForTimeout(400)
    }
  },
  {
    out: 'settings-themes',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'themes' }))
    }
  },
  {
    // Settings search: one word typed, matches from several pages at once,
    // and the sidebar dimming the pages that hold none.
    out: 'settings-search',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'general' }))
      await page.waitForTimeout(400)
      await page.locator('.settings-search input').fill('terminal')
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Graph, scrolled to its drawing controls: lane palette, line
    // corners, density, thickness, with the live mini-graph preview.
    out: 'settings-graph',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'graph' }))
      await page.locator('.graph-style-controls').waitFor()
      await page.evaluate(() => document.querySelector('.graph-style-controls')?.scrollIntoView({ block: 'start' }))
      await page.mouse.move(8, 500)
      await page.waitForTimeout(400)
    }
  },

  {
    // The title-bar profile avatar wearing its cross face. Cropped, because the
    // whole point is a 26px control: in a full 1440px window it is a speck, and
    // a shot nobody can read is worse than no shot.
    out: 'avatar-mood',
    repos: ['merge-conflict'],
    themes: ['dark'],
    clipTo: '.profile-switcher',
    clipPad: 14,
    // Same dance as the conflict resolver: the scenario leaves the repo on main,
    // so start the merge to get live conflicts, and reset first so re-runs (which
    // leave it mid-merge) stay idempotent.
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['merge-conflict']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', repo, 'merge', 'feature'], { allowFail: true })
    },
    drive: async (page) => {
      await page.evaluate(() => {
        window.__shot.settings.getState().update((s) => ({
          ...s,
          // Never photograph the machine. The default profile carries this
          // computer's git identity, and a Gravatar hit on it would bake a real
          // person's face and address into a committed screenshot. Off means the
          // generated blob, offline, every time — which is the subject anyway.
          commitAvatars: false,
          // Stills disable animations, but a static blob is also the cheaper DOM
          // and one less thing to differ between runs.
          avatarMotion: false,
          profiles: s.profiles.map((p, i) =>
            i === 0 ? { ...p, name: 'Ada Lovelace', gitEmail: 'ada@example.com' } : p
          )
        }))
      })
      await page.waitForTimeout(300)
    }
  },

  {
    // Settings → General with the language dropdown open, so the shot shows the
    // flags and the endonyms rather than one closed field.
    out: 'languages',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() =>
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'general' })
      )
      await page.waitForTimeout(400)
      await page.click('.langpick-btn').catch(() => {})
      await page.waitForTimeout(400)
    }
  },
  {
    // The licences tab with one package expanded: the list alone looks like a
    // manifest, and the point of the page is the text underneath a row.
    out: 'licenses',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'licenses' }))
      await page.waitForTimeout(500)
      await page.click('.licenses-row-btn').catch(() => {})
      await page.waitForTimeout(400)
    }
  },
  {
    // Every known repository on one page: the open tabs, recents and the full list.
    out: 'repositories',
    // A group tab, so every repository is open — a repo tab holds only the first.
    kind: 'group',
    repos: ['file-nav', 'host-remotes', 'octopus-merge', 'stacked-branches', 'conflict-radar', 'gitflow'],
    themes: ['light'],
    recents: ['collaborators', 'multi-remote', 'insights', 'tags-and-releases', 'time-machine', 'pr-ready-branch'],
    drive: async (page, repoPaths) => {
      // Two favourites, so that section is not an empty heading either.
      await page.evaluate(
        (favs) => window.__shot.settings.getState().update((s) => ({ ...s, favouriteRepos: favs })),
        [repoPaths['octopus-merge'], repoPaths['gitflow']]
      )
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'repositories' }))
      await page.waitForTimeout(900)
    }
  },
  {
    // The Scanned repositories dialog over the playground: the folder editor
    // closed, one repository greyed as already open, two ticked to open.
    out: 'scanned-repos',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      // Real folders, not the demo root: that one is links into the playground,
      // and a scan lists a linked repository by its real path — the machine's.
      const root = join(tmpdir(), 'githuttbr-demo-workspace')
      rmSync(root, { recursive: true, force: true })
      for (const [name, branch] of [
        ['api', 'main'],
        ['billing-service', 'develop'],
        ['design-system', 'main'],
        ['docs', 'main'],
        ['infra', 'main'],
        ['mobile-app', 'release/2.4'],
        ['web', 'main']
      ]) {
        mkdirSync(join(root, name), { recursive: true })
        execFileSync('git', ['init', '-q', '-b', branch, join(root, name)])
      }
      await page.evaluate((path) => {
        window.__shot.settings.getState().update((s) => ({ ...s, repoScanRoots: [{ path, depth: 1 }] }))
        window.__shot.ui.getState().openModal({ kind: 'scanned-repos', from: 'launcher' })
      }, root)
      const rows = page.locator('.scanned-row:not(.scanned-taken)')
      await rows.nth(1).waitFor()
      await rows.nth(0).click()
      await rows.nth(2).click()
      await page.waitForTimeout(400)
    }
  },
  {
    // The CI runs page: the runs on the left with the newest failed one
    // selected, its jobs as a strip, and the failed job's 12,000-line log on
    // its steps — the failed step open at its exit code and first error, the
    // failed test above it. Every host answer is faked in main — no network,
    // no account.
    out: 'ci-runs',
    repos: ['pr-ready-branch'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await fakeCiHost(app)
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({ type: 'ci-runs', repoPath }), repos['pr-ready-branch'])
      // The newest failed run opens by itself, on its failed job and step.
      await page.locator('.cis-card.selected[data-run-id="147"]').waitFor()
      await page.locator('.cil-step-head.fail').first().waitFor()
      await page.locator('.cil-line.err').first().waitFor()
      await page.locator('.cij-failures .pck-failure').first().waitFor()
      await page.locator('.cis-dots .cis-dot').nth(6).waitFor()
      await page.waitForTimeout(600)
    }
  },
  {
    // A running run selected: its jobs moving in the strip, and the running
    // job's log followed with Live tail as the fake host's log grows.
    out: 'ci-runs-live',
    repos: ['pr-ready-branch'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await fakeCiHost(app)
      await page.evaluate(
        (repoPath) => window.__shot.settings.getState().openPageTab({ type: 'ci-runs', repoPath, runId: '148' }),
        repos['pr-ready-branch']
      )
      await page.locator('.cis-card.selected[data-run-id="148"]').waitFor()
      await page.locator('.cil-line').first().waitFor()
      await page.locator('.cij-toggle.live.on').waitFor()
      // A second answer from the host, so the tail has moved once.
      await page.waitForTimeout(6000)
    }
  },
  {
    out: 'pull-request-page',
    // The conversation as a timeline: pushes, a line thread still open with its
    // lines, a change request, what is new since the last visit, an approval and
    // a resolved thread folded to one line. Faked in main — fictional people.
    repos: ['octopus-merge'],
    drive: async (page, repos, app) => {
      await openPrTimelineShot(page, app, repos['octopus-merge'], prTimelineFake({ full: true, comments: [] }))
      // The timeline opens on Comments, which hides the pushes — the shot shows everything.
      await page.locator('.prt-seg button').last().click()
      await page.locator('.prt-new-divider').waitFor()
      await page.locator('.prt-push').first().waitFor()
      await page.locator('.prt-resolved').waitFor()
      // From the push down: the line thread, the review round, the new-since line,
      // the approval and the folded thread — that last one must stay in frame.
      await page.locator('.prt-push').first().evaluate((el) => {
        const body = el.closest('.prp-body')
        el.scrollIntoView({ block: 'start' })
        // Below the sticky filter bar, not under it.
        body.scrollTop -= 44
        const resolved = body.querySelector('.prt-resolved')
        const over = resolved.getBoundingClientRect().bottom + 12 - body.getBoundingClientRect().bottom
        if (over > 0) body.scrollTop += over
      })
      await page.waitForTimeout(300)
    }
  },
  {
    // The pull requests page as Mission Control opens it: triaged into what waits
    // on your review, yours and the others, each row with its size, where every
    // reviewer stands, its checks, and a dot where it moved since your last
    // visit. Every host answer is faked in main — a fictional GitHub repository,
    // no network, no account.
    out: 'pull-requests',
    repos: ['octopus-merge'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['octopus-merge']
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/example/payments.git'])
    },
    drive: async (page, repos, app) => {
      await fakePullRequestHost(app)
      const repo = repos['octopus-merge']
      await page.evaluate(async (p) => {
        const h = 3600_000
        const now = Date.now()
        // The last visits: #479 and #482 changed since, the rest did not.
        const web = 'https://github.com/example/payments#'
        const seen = { 479: 20, 482: 12, 475: 1, 477: 1, 469: 1, 468: 1, 466: 1, 458: 1 }
        const prVisits = Object.fromEntries(Object.entries(seen).map(([n, ago]) => [web + n, now - ago * h]))
        window.__shot.settings.getState().update((s) => ({ ...s, prVisits }))
        await window.__shot.repo.getState().refreshPRs(p, { silent: true })
        window.__shot.settings.getState().openPageTab({ type: 'pull-requests', repoPath: p, from: 'mission' })
      }, repo)
      await page.locator('.prl-row', { hasText: 'Retry confirmations' }).first().waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // A pull request opened from that filtered list: ‹ 1 of 4 › in its header,
    // the filters it came from, and the keys that step through them.
    out: 'pull-request-nav',
    repos: ['octopus-merge'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['octopus-merge']
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/example/payments.git'])
    },
    drive: async (page, repos, app) => {
      await fakePullRequestHost(app)
      const repo = repos['octopus-merge']
      await page.evaluate(async (p) => {
        await window.__shot.repo.getState().refreshPRs(p, { silent: true })
        window.__shot.settings.getState().openPageTab({ type: 'pull-requests', repoPath: p })
      }, repo)
      await page.locator('.prl-row', { hasText: 'Retry confirmations' }).first().waitFor()
      await page.fill('.prl-search input', 'main')
      await page.waitForTimeout(300)
      // button.prl-row: the column legend above the lists is a .prl-row too, and not clickable.
      await page.locator('.prl-card button.prl-row').first().click()
      await page.locator('.prn-pos').waitFor()
      await page.locator('.prp-head h2').waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // A Data Center pull request a merge check vetoes: the veto in the server's
    // own words beside the reviewers, and Merge off. Faked detail — no server.
    out: 'bitbucket-merge-blocked',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 118, title: 'Retry failed webhook deliveries', author: 'sam', source: 'webhook-retry', target: 'main',
          body: 'Retries a failed delivery three times, with backoff.', state: 'open', draft: false, merged: false,
          mergeable: true, mergeBlockers: ['Requires 2 approvals — You still need 1 more approval.'],
          url: 'https://bitbucket.example.corp/bitbucket/projects/PLAT/repos/hooks/pull-requests/118',
          comments: [], reviews: [{ author: 'alex', state: 'APPROVED', body: '', submittedAt: '2026-11-20T10:00:00Z' }],
          reviewThreads: [], requestedReviewers: [{ login: 'jordan' }], commits: 2, changedFiles: 3, additions: 41, deletions: 6
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://bitbucket.example.corp/bitbucket/scm/plat/hooks.git', number: 118,
        title: 'Retry failed webhook deliveries'
      }), repos['octopus-merge'])
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-merge').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // A GitHub pull request blocked by unmet requirements, seen by someone
    // allowed to bypass them: the box ticked, Merge turned into the override.
    // Faked detail — a fictional repository, no network.
    out: 'pr-bypass-rules',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 87, title: 'Hotfix: expire stale sessions', author: 'sam', source: 'hotfix/sessions', target: 'main',
          body: 'Sessions older than a day are dropped on the next request.', state: 'open', draft: false, merged: false,
          mergeable: true, requirementsUnmet: true, canBypassRules: true,
          url: 'https://github.com/example/workspace/pull/87',
          comments: [], reviews: [], reviewThreads: [], requestedReviewers: [{ login: 'jordan' }],
          commits: 1, changedFiles: 2, additions: 18, deletions: 3
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 87,
        title: 'Hotfix: expire stale sessions'
      }), repos['octopus-merge'])
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-bypass input[type=checkbox]').check()
      await page.waitForTimeout(300)
    }
  },
  {
    // The sidebar's Branches field with the target being changed: the pencil
    // turned into a picker listing the host's other branches. Faked detail —
    // a fictional repository, no network; the remote branches are plain refs.
    out: 'pr-change-target',
    repos: ['octopus-merge'],
    themes: ['dark'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['octopus-merge']
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/example/workspace.git'])
      for (const branch of ['main', 'develop', 'release/2.4', 'release/2.5', 'feat/session-store']) {
        await run('git', ['-C', repo, 'update-ref', `refs/remotes/origin/${branch}`, 'HEAD'])
      }
    },
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 91, title: 'feat: keep sessions in the session store', author: 'sam', source: 'feat/session-store',
          target: 'main', body: 'Moves session state out of memory.', state: 'open', draft: false, merged: false,
          mergeable: true, url: 'https://github.com/example/workspace/pull/91',
          comments: [], reviews: [], reviewThreads: [], requestedReviewers: [{ login: 'jordan' }],
          commits: 3, changedFiles: 4, additions: 120, deletions: 18
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 91,
        title: 'feat: keep sessions in the session store'
      }), repos['octopus-merge'])
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-target-edit').click()
      const field = page.locator('.prp-target-picker input')
      await field.fill('')
      await field.press('ArrowDown')
      await page.waitForTimeout(300)
    }
  },
  {
    // The Files tab with a comment being written on a changed line: the
    // composer open under it, and an earlier thread drawn under its own line.
    // Faked detail and diff — a fictional GitHub repository, no network.
    out: 'pr-line-comment',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 42, title: 'Add workspace search', author: 'sam', source: 'workspace-search', target: 'main',
          body: 'Search filenames across open repositories from the command palette.',
          state: 'open', draft: false, merged: false, mergeable: true, url: 'https://github.com/example/workspace/pull/42',
          comments: [], reviews: [],
          reviewThreads: [{
            path: 'src/search.ts', line: 6, side: 'new', diffHunk: '', rootId: 901,
            comments: [{ id: 901, author: 'alex', body: 'Could this ignore case too?', createdAt: '2026-11-20T10:00:00Z' }]
          }],
          commits: 3, changedFiles: 1, additions: 8, deletions: 2
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ revision: { headSha: 'c0ffee42' }, files: [{
          filename: 'src/search.ts', status: 'modified', additions: 8, deletions: 2,
          patch: [
            '@@ -1,5 +1,11 @@',
            " import { listFiles } from './files'",
            '',
            '-export function search(query: string): string[] {',
            '-  return listFiles().filter((f) => f.includes(query))',
            '+export function search(query: string, limit = 50): string[] {',
            '+  const q = query.trim()',
            '+  if (!q) return []',
            '+  const hits = listFiles().filter((f) => f.includes(q))',
            '+  // The palette shows one screen of results; more is noise.',
            '+  return hits.slice(0, limit)',
            ' }',
            '+',
            '+export const SEARCH_LIMIT = 50'
          ].join('\n')
        }] }))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 42, title: 'Add workspace search'
      }), repos['octopus-merge'])
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-tab').nth(3).click()
      await page.locator('.prp-line-threads').waitFor()
      const row = page.locator('.diff-line.add', { hasText: 'hits.slice' })
      await row.hover()
      await row.locator('.diff-comment-btn').click()
      await page.locator('.prp-line-composer textarea').fill('Worth a test for the limit — 50 is easy to break.')
      await row.hover()
      await page.waitForTimeout(300)
    }
  },
  {
    // A review in progress: two line comments held under their lines as
    // Pending, the banner counting them, and a third being written. Faked
    // detail and diff — a fictional GitHub repository, no network.
    out: 'pr-pending-review',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 42, title: 'Add workspace search', author: 'sam', source: 'workspace-search', target: 'main',
          body: 'Search filenames across open repositories from the command palette.',
          state: 'open', draft: false, merged: false, mergeable: true, url: 'https://github.com/example/workspace/pull/42',
          comments: [], reviews: [], reviewThreads: [], commits: 3, changedFiles: 1, additions: 8, deletions: 2
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ revision: { headSha: 'c0ffee42' }, files: [{
          filename: 'src/search.ts', status: 'modified', additions: 8, deletions: 2,
          patch: [
            '@@ -1,5 +1,11 @@',
            " import { listFiles } from './files'",
            '',
            '-export function search(query: string): string[] {',
            '-  return listFiles().filter((f) => f.includes(query))',
            '+export function search(query: string, limit = 50): string[] {',
            '+  const q = query.trim()',
            '+  if (!q) return []',
            '+  const hits = listFiles().filter((f) => f.includes(q))',
            '+  // The palette shows one screen of results; more is noise.',
            '+  return hits.slice(0, limit)',
            ' }',
            '+',
            '+export const SEARCH_LIMIT = 50'
          ].join('\n')
        }] }))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 42, title: 'Add workspace search'
      }), repos['octopus-merge'])
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-tab').nth(3).click()
      const queue = async (text, words) => {
        const row = page.locator('.diff-line.add', { hasText: text })
        await row.hover()
        await row.locator('.diff-comment-btn').click()
        await page.locator('.prp-line-composer textarea').fill(words)
        await page.locator('.prp-line-composer button', { hasText: /review/i }).first().click()
      }
      await queue('limit = 50', 'Could the limit come from SEARCH_LIMIT below?')
      await queue('const q = query.trim()', 'Lowercase it here too, so the search ignores case.')
      await page.locator('.prp-pending-comment').nth(1).waitFor()
      const row = page.locator('.diff-line.add', { hasText: 'hits.slice' })
      await row.hover()
      await row.locator('.diff-comment-btn').click()
      await page.locator('.prp-line-composer textarea').fill('Worth a test for the limit.')
      await page.waitForTimeout(300)
    }
  },
  {
    // Picking pull requests to copy as a list: the checkboxes in selection
    // mode, two picked, and the bar with the format and Copy. Faked host.
    out: 'pr-select-copy',
    repos: ['octopus-merge'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['octopus-merge']
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/example/payments.git'])
    },
    drive: async (page, repos, app) => {
      await fakePullRequestHost(app)
      const repo = repos['octopus-merge']
      await page.evaluate(async (p) => {
        await window.__shot.repo.getState().refreshPRs(p, { silent: true })
        window.__shot.settings.getState().openPageTab({ type: 'pull-requests', repoPath: p })
      }, repo)
      await page.locator('.prl-row', { hasText: 'Retry confirmations' }).first().waitFor()
      await page.locator('.prl-btn[aria-pressed]').click()
      await page.locator('.prl-select-bar').waitFor()
      await page.locator('[role="checkbox"]', { hasText: 'Retry confirmations' }).first().click()
      await page.locator('[role="checkbox"]', { hasText: 'Export the ledger' }).first().click()
      await page.waitForTimeout(300)
    }
  },
  {
    // Closing several at once: the question names each one. Faked host.
    out: 'pr-select-close',
    repos: ['octopus-merge'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['octopus-merge']
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/example/payments.git'])
    },
    drive: async (page, repos, app) => {
      await fakePullRequestHost(app)
      const repo = repos['octopus-merge']
      await page.evaluate(async (p) => {
        await window.__shot.repo.getState().refreshPRs(p, { silent: true })
        window.__shot.settings.getState().openPageTab({ type: 'pull-requests', repoPath: p })
      }, repo)
      await page.locator('.prl-row', { hasText: 'Retry confirmations' }).first().waitFor()
      await page.locator('.prl-btn[aria-pressed]').click()
      for (const title of ['Retry confirmations', 'Export the ledger', 'Bump the HTTP client'])
        await page.locator('[role="checkbox"]', { hasText: title }).first().click()
      await page.locator('.prl-select-bar .prl-btn.danger').click()
      await page.locator('.prl-bulk-list').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // Closing several at once: the bar and the rows while they go. Faked host; the third one never answers.
    out: 'pr-select-progress',
    repos: ['octopus-merge'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['octopus-merge']
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'origin', 'https://github.com/example/payments.git'])
    },
    drive: async (page, repos, app) => {
      await fakePullRequestHost(app)
      const repo = repos['octopus-merge']
      await page.evaluate(async (p) => {
        await window.__shot.repo.getState().refreshPRs(p, { silent: true })
        window.__shot.settings.getState().openPageTab({ type: 'pull-requests', repoPath: p })
      }, repo)
      await page.locator('.prl-row', { hasText: 'Retry confirmations' }).first().waitFor()
      await page.locator('.prl-btn[aria-pressed]').click()
      for (const title of ['Retry confirmations', 'Export the ledger', 'Bump the HTTP client'])
        await page.locator('[role="checkbox"]', { hasText: title }).first().click()
      await page.locator('.prl-select-bar .prl-btn.danger').click()
      await app.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('hosting:prSetState')
        let calls = 0
        ipcMain.handle('hosting:prSetState', () => (++calls === 3 ? new Promise(() => {}) : undefined))
      })
      await page.locator('.prl-bulk-list').waitFor()
      await page.locator('.btn.danger').last().click()
      await page.locator('.prl-row-changing').waitFor()
      await page.locator('.prl-row-changed').nth(1).waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // A pull request the host says conflicts: the count in the sidebar,
    // the files marked in the list, and both sides' lines above the diff. Faked host.
    out: 'pr-conflicts',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles', 'getPrConflicts']) ipcMain.removeHandler('hosting:' + method)
        const headSha = 'c0ffee42'
        ipcMain.handle('hosting:prDetail', () => ({
          number: 42, title: 'Add workspace search', author: 'sam', source: 'workspace-search', target: 'main',
          body: 'Search filenames across open repositories from the command palette.',
          state: 'open', draft: false, merged: false, mergeable: false, url: 'https://github.com/example/workspace/pull/42',
          comments: [], reviews: [], reviewThreads: [], commits: 3, changedFiles: 3, additions: 11, deletions: 3
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ revision: { headSha }, files: [
          { filename: 'src/search.ts', status: 'modified', additions: 3, deletions: 2, patch: [
            '@@ -1,5 +1,6 @@', " import { listFiles } from './files'", '',
            '-export function search(query: string): string[] {', '-  return listFiles().filter((f) => f.includes(query))',
            '+export function search(query: string, limit = 50): string[] {', '+  const q = query.trim()',
            '+  return listFiles().filter((f) => f.includes(q)).slice(0, limit)', ' }'
          ].join('\n') },
          { filename: 'src/palette.ts', status: 'modified', additions: 7, deletions: 0, patch: '@@ -1 +1 @@\n-a\n+b' },
          { filename: 'src/legacy/find.ts', status: 'modified', additions: 1, deletions: 1, patch: '@@ -1 +1 @@\n-a\n+b' }
        ] }))
        ipcMain.handle('hosting:getPrConflicts', () => ({ status: 'conflicts', headSha, targetSha: 'decade00', files: [
          { path: 'src/search.ts', kinds: ['contents'], inSource: true, inTarget: true, blockCount: 1, blocks: [{
            source: ['export function search(query: string, limit = 50): string[] {', '  const q = query.trim()'],
            target: ['export function search(query: string): string[] {', '  const q = query.toLowerCase()'],
            sourceMore: 0, targetMore: 0, sourceLine: 3
          }] },
          { path: 'src/legacy/find.ts', kinds: ['modify/delete'], inSource: true, inTarget: false, blockCount: 0, blocks: [] }
        ] }))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 42, title: 'Add workspace search'
      }), repos['octopus-merge'])
      await page.locator('.prc-summary button').first().click()
      await page.locator('.prc-detail').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The sidebar's Labels field open for editing: what is on the pull request as
    // chips, and the choices under it. Faked host, no network.
    out: 'pr-edit-labels',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles', 'getPrMeta', 'prPickerOptions']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 42, title: 'Add workspace search', author: 'sam', source: 'workspace-search', target: 'main',
          body: 'Search filenames across open repositories from the command palette.',
          state: 'open', draft: false, merged: false, mergeable: true, url: 'https://github.com/example/workspace/pull/42',
          comments: [], reviews: [], reviewThreads: [], commits: 3, changedFiles: 3, additions: 11, deletions: 3,
          requestedReviewers: [{ login: 'ana' }], assignees: [{ login: 'sam' }], labels: [{ name: 'feature', color: 'a2eeef' }]
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ revision: { headSha: 'c0ffee42' }, files: [] }))
        ipcMain.handle('hosting:getPrMeta', () => ({
          reviewers: [{ id: 'ana', login: 'ana' }], assignees: [{ id: 'sam', login: 'sam' }],
          labels: [{ id: 'feature', name: 'feature', color: '#a2eeef' }], authorId: 'sam'
        }))
        ipcMain.handle('hosting:prPickerOptions', () => ({
          supports: { reviewers: true, assignees: true, labels: true }, freeLabels: true, failed: [],
          reviewers: [{ id: 'ana', login: 'ana' }], assignees: [{ id: 'sam', login: 'sam' }],
          labels: [['bug', '#d73a4a'], ['documentation', '#0075ca'], ['feature', '#a2eeef'], ['search', '#7057ff']]
            .map(([name, color]) => ({ id: name, name, color }))
        }))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 42, title: 'Add workspace search'
      }), repos['octopus-merge'])
      await page.locator('.prp-field:has(.issue-labels) .prp-target-edit').click()
      await page.locator('.prp-meta-edit input').click()
      await page.locator('.prmeta-pop').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The Files tab in Tree view: a PR's files under their folders, each folder
    // with its summed +/- and viewed count, one folder folded and fully viewed,
    // another partly viewed; above them the viewed progress, "next unviewed"
    // and the filter; a file with a review conversation and one a push changed
    // since it was viewed. Faked detail and files — a fictional GitHub
    // repository, no network.
    out: 'pr-files-tree',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles']) ipcMain.removeHandler('hosting:' + method)
        const patch = [
          '@@ -1,5 +1,11 @@',
          " import { listFiles } from './files'",
          " import { rankHits } from './rank'",
          '',
          '-export function search(query: string): string[] {',
          '-  return listFiles().filter((f) => f.includes(query))',
          '+export function search(query: string, limit = 50): string[] {',
          '+  const q = query.trim()',
          '+  if (!q) return []',
          '+  const hits = listFiles().filter((f) => f.includes(q))',
          '+  return rankHits(hits, q).slice(0, limit)',
          ' }'
        ].join('\n')
        const files = [
          { filename: 'src/search/index.ts', status: 'modified', additions: 5, deletions: 2, patch },
          { filename: 'src/search/rank.ts', status: 'added', additions: 42, deletions: 0, patch: '@@ -0,0 +1 @@\n+export {}' },
          { filename: 'src/search/rank.test.ts', status: 'added', additions: 57, deletions: 0, patch: '@@ -0,0 +1 @@\n+export {}' },
          { filename: 'src/palette/SearchResults.tsx', status: 'modified', additions: 12, deletions: 4, patch: '@@ -1 +1 @@\n-a\n+b' },
          { filename: 'src/palette/styles.css', status: 'modified', additions: 6, deletions: 1, patch: '@@ -1 +1 @@\n-a\n+b' },
          { filename: 'src/legacy/find.ts', status: 'removed', additions: 0, deletions: 31, patch: '@@ -1 +0,0 @@\n-a' },
          { filename: 'docs/guide/search.md', status: 'added', additions: 18, deletions: 0, patch: '@@ -0,0 +1 @@\n+a' },
          { filename: 'docs/guide/palette.md', status: 'modified', additions: 3, deletions: 1, patch: '@@ -1 +1 @@\n-a\n+b' },
          { filename: 'package.json', status: 'modified', additions: 1, deletions: 1, patch: '@@ -1 +1 @@\n-a\n+b' }
        ]
        ipcMain.handle('hosting:prDetail', () => ({
          number: 42, title: 'Add workspace search', author: 'sam', source: 'workspace-search', target: 'main',
          body: 'Search filenames across open repositories from the command palette.',
          state: 'open', draft: false, merged: false, mergeable: true, url: 'https://github.com/example/workspace/pull/42',
          comments: [], reviews: [],
          // One conversation on index.ts: its speech-bubble count in the tree, and the card under its line.
          reviewThreads: [{
            path: 'src/search/index.ts', line: 4, side: 'new', diffHunk: '', rootId: 902,
            comments: [{
              id: 902, author: 'kalani', createdAt: '2026-11-25T10:00:00Z',
              body: 'Should 50 come from the setting the description promises, rather than a literal here?'
            }]
          }],
          commits: 3, changedFiles: files.length, additions: 144, deletions: 40
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ revision: { headSha: 'c0ffee42' }, files }))
      })
      await page.evaluate((repoPath) => {
        window.__shot.settings.getState().update((s) => ({ ...s, fileListView: 'tree' }))
        // Viewed ticks live in the renderer's storage. The path-only list is the
        // old format, migrated on load at each file's current version; the mark
        // below holds a version that no longer matches — a file a push changed.
        const pr = 'https://github.com/example/workspace.git#42'
        localStorage.setItem(
          `githuttbr-pr-viewed:${pr}`,
          JSON.stringify(['src/search/rank.ts', 'src/search/rank.test.ts', 'docs/guide/search.md', 'docs/guide/palette.md'])
        )
        localStorage.setItem(`githuttbr-pr-viewed-marks:${pr}`, JSON.stringify({ 'src/palette/styles.css': 'stale' }))
        window.__shot.settings.getState().openPageTab({
          type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 42, title: 'Add workspace search'
        })
      }, repos['octopus-merge'])
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-tab').nth(3).click()
      await page.locator('.prp-folder-row', { hasText: 'docs/guide' }).click()
      await page.locator('.prp-file-row', { hasText: 'index.ts' }).click()
      await page.waitForTimeout(300)
    }
  },
  {
    // The Files tab previewing an image the pull request changed: the commit
    // view's before/after, side by side. Faked detail, files, commits and image
    // bytes — two small fictional icons from ./assets; the shas exist nowhere,
    // so the bytes come through the host path, as they would for a fresh clone.
    out: 'pr-image-diff',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      const dataUrl = (name) => `data:image/png;base64,${readFileSync(join(ASSETS, name)).toString('base64')}`
      const images = { before: dataUrl('pr-image-before.png'), after: dataUrl('pr-image-after.png') }
      await app.evaluate(({ ipcMain }, images) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles', 'prDiffCommits', 'prFileContent']) ipcMain.removeHandler('hosting:' + method)
        const base = 'b'.repeat(40)
        const head = 'c'.repeat(40)
        const files = [
          { filename: 'assets/icons/search.png', status: 'modified', additions: 0, deletions: 0 },
          { filename: 'src/search/index.ts', status: 'modified', additions: 5, deletions: 2, patch: '@@ -1 +1 @@\n-a\n+b' },
          { filename: 'src/palette/SearchResults.tsx', status: 'modified', additions: 12, deletions: 4, patch: '@@ -1 +1 @@\n-a\n+b' }
        ]
        ipcMain.handle('hosting:prDetail', () => ({
          number: 42, title: 'Refresh the search icon', author: 'sam', source: 'search-icon', target: 'main',
          body: 'A brighter icon for the command palette search.',
          state: 'open', draft: false, merged: false, mergeable: true, url: 'https://github.com/example/workspace/pull/42',
          comments: [], reviews: [], reviewThreads: [],
          commits: 1, changedFiles: files.length, additions: 17, deletions: 6
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ revision: { headSha: head }, files }))
        ipcMain.handle('hosting:prDiffCommits', () => ({ baseSha: base, headSha: head }))
        ipcMain.handle('hosting:prFileContent', (_e, _repo, _remote, _tokens, sha) => ({
          status: 'ok',
          dataUrl: sha === base ? images.before : images.after
        }))
      }, images)
      await page.evaluate((repoPath) => {
        window.__shot.settings.getState().update((s) => ({ ...s, fileListView: 'path' }))
        window.__shot.settings.getState().openPageTab({
          type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 42, title: 'Refresh the search icon'
        })
      }, repos['octopus-merge'])
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-tab').nth(3).click()
      await page.locator('.prp-file-row', { hasText: 'search.png' }).click()
      await page.locator('.imgd-side img').nth(1).waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The Commits tab: the summary line with its type chips, the commits grouped
    // by day with their type chip, +/− and files, CI dot and "View diff", and
    // one this clone does not have — its row offering the branch fetch. Faked
    // detail, commits and CI — a fictional GitHub repository, no network.
    out: 'pr-commits',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      const local = execFileSync('git', ['-C', repos['octopus-merge'], 'rev-list', '--no-merges', '-n', '4', '--all'], {
        encoding: 'utf8'
      }).trim().split('\n')
      await app.evaluate(({ ipcMain }, local) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles', 'prListCommits', 'ciStatuses']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 42, title: 'Add workspace search', author: 'sam', source: 'workspace-search', target: 'main',
          body: 'Search filenames across open repositories from the command palette.',
          state: 'open', draft: false, merged: false, mergeable: true, url: 'https://github.com/example/workspace/pull/42',
          comments: [], reviews: [], reviewThreads: [],
          commits: 5, changedFiles: 3, additions: 64, deletions: 9
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
        // Four real commits of the playground repo, so their +/− and file counts come
        // from git; the fourth listed is a sha this clone does not have — its row
        // offers the branch fetch.
        const [a, b, c3, e] = local
        const c = (sha, subject, authorName, authorLogin, authoredAt, body) => ({
          sha: sha.padEnd(40, '0'), shortSha: sha.slice(0, 7), subject, authorName, authorLogin, authoredAt,
          parents: 1, ...(body ? { body } : {})
        })
        const ci = (state) => ({ state, jobs: [] })
        ipcMain.handle('hosting:ciStatuses', () => ({
          [a]: ci('success'), [b]: ci('success'), [c3]: ci('failure'), ['d2a7f63'.padEnd(40, '0')]: ci('pending')
        }))
        ipcMain.handle('hosting:prListCommits', () => ({
          truncated: false, kept: 'oldest',
          commits: [
            c(a, 'feat(search): list files across open repositories', 'Sam Rivera', 'sam', '2026-11-18T09:12:00Z',
              'The palette asks every open repository for its tracked files once,\nthen filters in memory as you type.'),
            c(b, 'test(search): cover an empty query', 'Sam Rivera', 'sam', '2026-11-18T15:40:00Z'),
            c(c3, 'fix(search): trim the query before matching', 'Alex Chen', 'alex', '2026-11-19T10:05:00Z',
              'A trailing space from the palette matched nothing.\n\nTrim once, up front, so every repository sees the same query.'),
            c('d2a7f63', 'perf(search): stop at one screen of results', 'Sam Rivera', 'sam', '2026-11-20T08:30:00Z'),
            c(e, 'docs(search): mention the result limit', 'Alex Chen', 'alex', '2026-11-20T11:47:00Z')
          ]
        }))
      }, local)
      // Last seen before the 20th: the two commits of that day sit under the
      // "New since your last visit" divider.
      await page.evaluate(({ repoPath, remoteUrl, key, at }) => {
        const settings = window.__shot.settings.getState()
        settings.update((s) => ({ ...s, prVisits: { ...(s.prVisits ?? {}), [key]: at } }))
        settings.openPageTab({ type: 'pr', repoPath, remoteUrl, number: 42, title: 'Add workspace search' })
      }, {
        repoPath: repos['octopus-merge'], remoteUrl: PR_TIMELINE_REMOTE, key: PR_TIMELINE_VISIT_KEY,
        at: Date.parse('2026-11-19T18:00:00Z')
      })
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-tab').nth(1).click()
      await page.locator('.prc-commit').first().waitFor()
      await page.locator('.prt-new-divider').waitFor()
      await page.locator('.prc-commit .prc-ci').first().waitFor()
      await page.locator('.prc-commit', { hasText: 'list files across' }).locator('.prc-meta', { hasText: '+' }).waitFor()
      await page.mouse.move(0, 0)
      await page.waitForTimeout(300)
    }
  },
  {
    // The Updates tab: a pull request's pushes newest first, Azure-like — the
    // opening, two plain pushes and a force push marked "history rewritten",
    // with the newest pushed since the last visit badged New (the seen mark is
    // planted in the renderer's storage). Faked detail and updates — a
    // fictional Azure DevOps project, no network.
    out: 'pr-updates',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }, fake) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles', 'prListUpdates', 'prUpdateFiles']) {
          ipcMain.removeHandler('hosting:' + method)
        }
        ipcMain.handle('hosting:prDetail', () => fake.detail)
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
        ipcMain.handle('hosting:prListUpdates', () => fake.updates)
        ipcMain.handle('hosting:prUpdateFiles', () => ({ files: fake.files, fromMergeBase: false }))
      }, PR_UPDATES_FAKE)
      await page.evaluate(({ repoPath, remoteUrl }) => {
        localStorage.setItem(
          `githuttbr-pr-updates-seen:${remoteUrl}#118`,
          JSON.stringify({ id: '3', at: '2026-11-21T16:02:00Z' })
        )
        window.__shot.settings.getState().openPageTab({ type: 'pr', repoPath, remoteUrl, number: 118, title: 'Cache the catalog index' })
      }, { repoPath: repos['octopus-merge'], remoteUrl: PR_UPDATES_REMOTE })
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-tab-new').waitFor()
      await page.locator('.prp-tab').nth(2).click()
      await page.locator('.prp-update').first().waitFor()
      await page.mouse.move(0, 0)
      await page.waitForTimeout(300)
    }
  },
  {
    // "View changes in this update": the Files tab on one push alone, under
    // the banner naming the update and what it is compared with. The shas
    // exist nowhere, so the faked host compare answers. Fictional data.
    out: 'pr-update-diff',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }, fake) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles', 'prListUpdates', 'prUpdateFiles']) {
          ipcMain.removeHandler('hosting:' + method)
        }
        ipcMain.handle('hosting:prDetail', () => fake.detail)
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
        ipcMain.handle('hosting:prListUpdates', () => fake.updates)
        ipcMain.handle('hosting:prUpdateFiles', () => ({ files: fake.files, fromMergeBase: false }))
      }, PR_UPDATES_FAKE)
      await page.evaluate(({ repoPath, remoteUrl }) => {
        window.__shot.settings.getState().openPageTab({ type: 'pr', repoPath, remoteUrl, number: 118, title: 'Cache the catalog index' })
      }, { repoPath: repos['octopus-merge'], remoteUrl: PR_UPDATES_REMOTE })
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-tab').nth(2).click()
      await page.locator('.prp-update').first().locator('.prp-update-view').click()
      await page.locator('.prp-update-banner').waitFor()
      await page.locator('.prp-file-row', { hasText: 'index.ts' }).click()
      await page.mouse.move(0, 0)
      await page.waitForTimeout(300)
    }
  },
  {
    // The comment editor on a PR's conversation: Write / Preview, the
    // formatting toolbar, and the @mention list open on a name being typed.
    // The viewer is sam, so sam's own (edited) comment shows Edit and Delete.
    // Faked detail — a fictional GitHub repository and people, no network.
    out: 'comment-editor',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 42, title: 'Add workspace search', author: 'sam', source: 'workspace-search', target: 'main',
          body: 'Search filenames across open repositories from the command palette.',
          state: 'open', draft: false, merged: false, mergeable: true, url: 'https://github.com/example/workspace/pull/42',
          viewer: 'sam',
          comments: [
            { author: 'alex', body: 'Works well here. Could the limit be a setting?', createdAt: '2026-11-20T10:00:00Z',
              handle: { id: 501, kind: 'conversation' } },
            { author: 'sam', body: 'The limit is 50 for now; the palette shows one screen.', createdAt: '2026-11-20T10:40:00Z',
              handle: { id: 502, kind: 'conversation' }, edited: true },
            { author: 'alba', body: 'Agreed — 50 is a lot on a small screen.', createdAt: '2026-11-20T11:30:00Z',
              handle: { id: 503, kind: 'conversation' } }
          ],
          reviews: [], reviewThreads: [], requestedReviewers: [{ login: 'kalani' }],
          commits: 3, changedFiles: 2, additions: 84, deletions: 12
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://github.com/example/workspace.git', number: 42, title: 'Add workspace search'
      }), repos['octopus-merge'])
      // The box is folded to one line until someone wants to write.
      await page.locator('.prp-composer-closed').click()
      const box = page.locator('.prp-composer textarea')
      await box.waitFor()
      await box.click()
      await box.pressSequentially('Thanks both. **Making it a setting** in the next commit, @al')
      await page.locator('.mde-ac [role="option"]').first().waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // Comments rendered as Markdown: a task list, a table, a highlighted fence,
    // and an image from a site other than the host held back behind its
    // placeholder. Faked detail — a fictional GitHub repository and people, no
    // network; the held image is never requested.
    out: 'pr-rendered-comment',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      const fence = '`'.repeat(3)
      const comments = [
        {
          ...PR_TIMELINE_TIMINGS,
          body: [
            PR_TIMELINE_TIMINGS.body,
            '',
            '![Flame graph of the first query](https://perf.example.net/flame/search-42.png)',
            '',
            `${fence}ts`,
            'const results = index.search(query, { limit: 50 })',
            fence
          ].join('\n')
        },
        {
          author: 'sam', h: 23, handle: { id: 502, kind: 'conversation' },
          body: 'Thanks — `limit` becomes a setting in the next commit. @alex the follow-up is #43.'
        }
      ]
      await openPrTimelineShot(page, app, repos['octopus-merge'], prTimelineFake({ full: false, comments }))
      await page.locator('.md-remote-img-blocked').waitFor()
      await page.locator('.md-remote pre code.hljs').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The card a work item reference opens on hover: its type, title and
    // state. An Azure DevOps pull request whose comments name work items; the
    // detail and the titles are faked in main — a fictional organization and
    // people, no network.
    out: 'reference-card',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles', 'getReferenceSummaries']) {
          ipcMain.removeHandler('hosting:' + method)
        }
        ipcMain.handle('hosting:prDetail', () => ({
          number: 318, title: 'Round invoice totals per line', author: 'Sam Rivera', source: 'feature/4821-rounding',
          target: 'main', body: 'Implements AB#4821. Totals now round per line, then sum.',
          state: 'open', draft: false, merged: false, mergeable: true,
          url: 'https://dev.azure.com/example-org/billing/_git/invoices/pullrequest/318',
          comments: [
            { author: 'Alex Chen', body: 'Does this also close AB#4790, or is that a separate fix?',
              createdAt: '2026-11-20T10:00:00Z', handle: { id: 7, kind: 'conversation', threadId: 3 } }
          ],
          reviews: [], reviewThreads: [], requestedReviewers: [{ login: 'Alba Ortiz' }],
          commits: 2, changedFiles: 4, additions: 52, deletions: 18
        }))
        ipcMain.handle('hosting:prChecks', () => [])
        ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
        const items = {
          4821: { title: 'Invoice totals are off by a cent on multi-line orders', type: 'Bug', state: 'Active' },
          4790: { title: 'Show tax per line on the invoice PDF', type: 'User Story', state: 'Resolved' }
        }
        ipcMain.handle('hosting:getReferenceSummaries', (_e, _repo, _remote, _tokens, queries) =>
          queries.map((q) => {
            const w = items[q.id]
            return w
              ? { ...q, available: true, kind: 'workItem', title: w.title, stateName: w.state, workItemType: w.type }
              : { ...q, available: false }
          })
        )
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://dev.azure.com/example-org/billing/_git/invoices', number: 318,
        title: 'Round invoice totals per line'
      }), repos['octopus-merge'])
      const ref = page.locator('.prp-card-body .ref-link', { hasText: 'AB#4790' })
      await ref.waitFor()
      await ref.hover()
      await page.locator('.ref-card .ref-card-title').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The Checks tab: the summary, a failed Forgejo Actions job with the test its log names, and the log.
    out: 'pr-check-log',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        for (const method of ['prDetail', 'prChecks', 'prFiles', 'prCheckLog']) ipcMain.removeHandler('hosting:' + method)
        ipcMain.handle('hosting:prDetail', () => ({
          number: 7, title: 'Cache the catalog index', author: 'sam', source: 'catalog-cache', target: 'main',
          body: 'Keeps the index between requests.', state: 'open', draft: false, merged: false, mergeable: true,
          url: 'https://forge.example.org/studio/catalog/pulls/7', comments: [], reviews: [], reviewThreads: []
        }))
        const job = (n) => `https://forge.example.org/studio/catalog/actions/runs/12/jobs/${n}`
        // Finished twelve minutes ago: 36 s of lint, 1 min 12 s of tests.
        const end = Date.now() - 12 * 60_000
        const sha = 'a41c9e2b7d0f5c3e8a1b6d4f2c9e7a5b3d1f0e8c'
        ipcMain.handle('hosting:prChecks', () => [
          { name: 'ci / lint', status: 'completed', conclusion: 'success', url: job(0), hasLog: true, startedAt: end - 36_000 - 40_000, finishedAt: end - 40_000, sha },
          { name: 'ci / test', status: 'completed', conclusion: 'failure', url: job(1), hasLog: true, startedAt: end - 72_000, finishedAt: end, sha }
        ])
        ipcMain.handle('hosting:prFiles', () => ({
          files: [
            { filename: 'src/cache.ts', status: 'modified', additions: 14, deletions: 3, patch: '@@ -1,3 +1,4 @@\n+export const index = new Map()\n' },
            { filename: 'src/cache.test.ts', status: 'modified', additions: 9, deletions: 0, patch: '@@ -20,3 +20,4 @@\n+  expect(calls).toBe(1)\n' }
          ],
          revision: null
        }))
        const R = '\u001b[31m', G = '\u001b[32m', D = '\u001b[2m', X = '\u001b[0m'
        ipcMain.handle('hosting:prCheckLog', () => [
          `${D}Run npm test${X}`,
          '> catalog@1.4.0 test',
          '> vitest run',
          '',
          ` ${G}✓${X} src/index.test.ts (12 tests) 41ms`,
          ` ${G}✓${X} src/search.test.ts (8 tests) 22ms`,
          ` ${R}✗${X} src/cache.test.ts (3 tests | 1 failed) 18ms`,
          `   ${R}× keeps the index between requests${X}`,
          `     AssertionError: expected 2 to be 1 // Object.is equality`,
          `      ${D}❯ src/cache.test.ts:27:35${X}`,
          '',
          ` Test Files  ${R}1 failed${X} | ${G}2 passed${X} (3)`,
          `      Tests  ${R}1 failed${X} | ${G}22 passed${X} (23)`,
          `${R}Error: Process completed with exit code 1.${X}`
        ].join('\n'))
      })
      await page.evaluate((repoPath) => window.__shot.settings.getState().openPageTab({
        type: 'pr', repoPath, remoteUrl: 'https://forge.example.org/studio/catalog.git', number: 7, title: 'Cache the catalog index'
      }), repos['octopus-merge'])
      await page.locator('.prp-head h2').waitFor()
      await page.locator('.prp-tab').nth(4).click()
      // The failed check opens on its own, log and failed test included.
      await page.locator('.pck-failures').waitFor()
      await page.locator('.pck-log pre').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The 👁 on pull requests waiting for your review.
    out: 'pr-awaiting-review',
    repos: ['stacked-branches'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['stacked-branches']
      await page.evaluate((p) => {
        const pr = (id, head, title, extra = {}) => ({
          id, title, author: 'sam', sourceBranch: head, targetBranch: 'main',
          url: `https://forge.example.org/studio/app/pulls/${id}`, isDraft: false, state: 'open', ...extra
        })
        window.__shot.repo.getState().patch(p, {
          prProvider: 'forgejo',
          prs: [
            pr(31, 'search-filters', 'feat: filter search by folder', { awaitingYou: true, requestedReviewers: ['you'] }),
            pr(30, 'fix-empty-state', 'fix: keep the empty state centred', { author: 'alex' }),
            pr(28, 'docs-install', 'docs: install on Linux', { author: 'alex', awaitingYou: true, requestedReviewers: ['you'] })
          ]
        })
      }, repo)
      await page.waitForTimeout(300)
      const section = page.locator('.sb-header', { hasText: 'PULL REQUESTS' }).first()
      if (await section.count()) {
        await section.click()
        await page.waitForTimeout(300)
      }
    }
  },
  {
    // Branch from an Azure Boards work item: the item looked up, the branch name built.
    out: 'work-item-branch',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('hosting:workItem')
        ipcMain.handle('hosting:workItem', () => ({ id: 1234, title: 'Login fails after the password reset', type: 'Bug', state: 'Active' }))
      })
      await page.evaluate((path) => window.__shot.ui.getState().openModal({
        kind: 'work-item-branch', path, remoteUrl: 'https://dev.azure.com/example-org/Web/_git/site'
      }), repos['octopus-merge'])
      const input = page.locator('.modal-input').first()
      await input.waitFor()
      await input.fill('1234')
      await input.press('Enter')
      await page.locator('.work-item-card').waitFor()
      await page.waitForTimeout(250)
    }
  },
  {
    // npm run suggestions at the terminal's cursor.
    out: 'terminal-script-suggest',
    repos: ['deep-history-monorepo'],
    themes: ['dark'],
    appTheme: 'midnight',
    env: neutralShell(),
    settings: { terminalShell: DEMO_SHELL },
    drive: async (page, repoPaths, app) => {
      await app.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('term:completions')
        ipcMain.handle('term:completions', (_e, _id, kind) =>
          kind === 'scripts'
            ? { items: { dev: 'vite', build: 'vite build', 'build:web': 'vite build --mode web', test: 'vitest run', 'test:watch': 'vitest', LOCAL_SERVER: 'node scripts/serve.mjs --port 4000' } }
            : null
        )
      })
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(300)
      await page.evaluate((p) => {
        const ui = window.__shot.ui.getState()
        if (!ui.terminalOpenByRepo[p]) ui.toggleTerminal(p)
      }, repo)
      await page.waitForTimeout(1200)
      await page.click('.xterm').catch(() => {})
      await page.keyboard.type('npm run ')
      await page.locator('.term-suggest:not([hidden])').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The Tests tab of the Problems dock: a suite with one failure unfolded.
    out: 'tests-panel',
    repos: ['test-suite'],
    themes: ['dark'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('tests:detect')
        ipcMain.removeHandler('tests:run')
        ipcMain.handle('tests:detect', () => ({ runner: 'vitest', installed: true }))
        const ok = (name, ms) => ({ name, status: 'passed', ms })
        ipcMain.handle('tests:run', () => ({
          runner: 'vitest', passed: 9, failed: 1, skipped: 1, ms: 2840,
          files: [
            { file: 'src/cache.test.ts', status: 'failed', tests: [
              { name: 'cache › keeps the index between requests', status: 'failed', ms: 18, line: 27,
                message: 'AssertionError: expected 2 to be 1 // Object.is equality\n\n- Expected\n+ Received\n\n- 1\n+ 2\n\n ❯ src/cache.test.ts:27:35' },
              ok('cache › evicts the oldest entry', 4),
              ok('cache › survives a restart', 9)
            ] },
            { file: 'src/search.test.ts', status: 'passed', tests: [
              ok('search › matches a folder', 6), ok('search › ranks exact names first', 3), ok('search › ignores case', 2),
              { name: 'search › fuzzy matching', status: 'skipped', ms: 0 }
            ] },
            { file: 'src/index.test.ts', status: 'passed', tests: [
              ok('index › builds from scratch', 41), ok('index › updates one file', 12), ok('index › drops a deleted file', 8), ok('index › handles an empty folder', 1)
            ] }
          ]
        }))
      })
      const repo = repos['test-suite']
      await page.evaluate(async (p) => {
        const problems = window.__shot.problems.getState()
        problems.setMode('tests')
        window.__shot.ui.getState().setProblemsOpen(p, true)
        await problems.runTests(p)
      }, repo)
      await page.locator('.prob-row').first().click()
      await page.locator('.test-message').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // GIT MISSING — the red band across the top when start-up finds no git, with
    // the install command, Download Git, Check again and Environment. The machine
    // has git: GITHUTTBR_SHOT_NO_GIT (honoured only under --shot) stands in for a
    // missing one, as Windows, the platform with the most to say.
    out: 'git-missing',
    repos: ['merge-conflict'],
    themes: ['dark'],
    env: { GITHUTTBR_SHOT_NO_GIT: 'win32' },
    drive: async (page) => {
      await page.waitForSelector('.git-missing-band', { timeout: 10000 })
      await page.waitForTimeout(400)
    }
  },
  {
    out: 'settings-environment',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, _repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('env:check')
        ipcMain.removeHandler('env:checkNetwork')
        ipcMain.handle('env:check', () => [
          { id: 'git', status: 'ok', actual: '2.51.0' },
          { id: 'lfs', status: 'ok', actual: '3.7.0' },
          { id: 'terminal', status: 'ok' },
          { id: 'credentialHelper', status: 'ok', actual: 'libsecret' }
        ])
        ipcMain.handle('env:checkNetwork', () => [
          { id: 'gh', status: 'warn', actual: 'repo', fix: 'gh auth refresh -h github.com -s workflow' }
        ])
      })
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'environment' }))
      await page.locator('.env-check-row').nth(4).waitFor()
    }
  },
  {
    // Settings → About: previous versions and the settings copies. Every
    // version, date and copy is made up — the real list is GitHub's, the real
    // copies are this machine's — and the app is told it is an AppImage so the
    // buttons show as they do in an installed build.
    out: 'settings-rollback',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, _repos, app) => {
      await fakeRollbackData(app)
      await page.evaluate(() => {
        window.__shot.rollback.setState({ appVersion: '4.52.0', support: { supported: true, kind: 'appimage' } })
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'about' })
      })
      await page.locator('.rollback-row').nth(2).waitFor()
      await page.locator('.backup-row').nth(1).waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // The confirmation before going back, stacked over Settings → About.
    out: 'rollback-confirm',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, _repos, app) => {
      await fakeRollbackData(app)
      await page.evaluate(() => {
        window.__shot.rollback.setState({ appVersion: '4.52.0', support: { supported: true, kind: 'appimage' } })
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'about' })
      })
      await page.locator('.rollback-row').first().waitFor()
      await page.evaluate(() =>
        window.__shot.ui
          .getState()
          .openDialog({ kind: 'version-rollback', target: '4.51.2', current: '4.52.0', kindOfInstall: 'appimage' })
      )
      await page.locator('.rollback-confirm').waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Shortcuts tab (rebindable shortcut editor).
    out: 'settings-shortcuts',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'shortcuts' }))
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Terminal → Terminal shell on macOS/Linux. The detected shell and
    // the /etc/shells list are faked: the real ones describe this machine.
    out: 'settings-terminal-shell',
    repos: ['octopus-merge'],
    themes: ['light'],
    clipTo: '.terminal-shell-field',
    drive: async (page, _repoPaths, app) => {
      await app.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('term:shells')
        ipcMain.handle('term:shells', () => ({
          system: '/opt/homebrew/bin/fish',
          shells: ['/bin/bash', '/bin/dash', '/bin/ksh', '/bin/sh', '/bin/tcsh', '/bin/zsh', '/opt/homebrew/bin/fish']
        }))
      })
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'terminal' }))
      await page.locator('.terminal-shell-field select').waitFor()
      // Below the fold on a roomy page: the clip would cut the picker in half.
      await page.locator('.terminal-shell-field').evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Confirmations: the status strip and the "ask before something
    // dangerous" block.
    out: 'settings-security',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'security' }))
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Data → Export: a file protected with a password — both fields
    // filled, the no-recovery warning acknowledged, Export enabled. The
    // password lives in the export dialog, stacked over Settings.
    out: 'settings-export-password',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => {
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'data' })
        window.__shot.ui.getState().openDialog({ kind: 'settings-export' })
      })
      const protect = page.locator('.export-opt', { hasText: 'Protect with a password' })
      await protect.waitFor()
      await protect.locator('input').check()
      const fields = page.locator('.settings-export-password input[type="password"]')
      await fields.nth(0).fill('correct horse battery staple')
      await fields.nth(1).fill('correct horse battery staple')
      await page.locator('.settings-export-ack input').check()
      await page.locator('.settings-export-norecovery').scrollIntoViewIfNeeded()
      await page.waitForTimeout(300)
    }
  },
  {
    out: 'remote-sign-in',
    repos: ['octopus-merge'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['octopus-merge']
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'origin', 'git@forge.example.org:studio/catalog.git'])
    },
    drive: async (page, repos) => {
      await page.evaluate((path) => window.__shot.ui.getState().openModal({ kind: 'remoteAuth', path }), repos['octopus-merge'])
      await page.locator('.remote-auth-card').waitFor()
    }
  },
  {
    // An old clone with a token in its remote URL: the confirmation that takes it
    // out. The token is fake and the host fictional; the dialog names neither.
    out: 'remote-url-token',
    repos: ['octopus-merge'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['octopus-merge']
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', [
        '-C',
        repo,
        'remote',
        'add',
        'origin',
        'https://studio-bot:fake-token-for-shots@forge.example.org/studio/catalog.git'
      ])
    },
    drive: async (page, repos) => {
      const path = repos['octopus-merge']
      await page.evaluate((p) => window.__shot.repoActions.confirmRemoveRemoteUrlCredentials(p, 'origin'), path)
      await page.locator('.modal-actions').first().waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    out: 'forgejo-integration',
    repos: ['octopus-merge'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'integrations' }))
      await page.getByRole('button', { name: 'Forgejo', exact: true }).click()
      await page.locator('input[aria-required="true"]').fill('https://forge.example.org')
    }
  },
  {
    // A Forgejo address that is not https: the reason in red under it, and the
    // token field below shut with a line saying why.
    out: 'forgejo-address-needed',
    repos: ['octopus-merge'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'integrations' }))
      await page.getByRole('button', { name: 'Forgejo', exact: true }).click()
      await page.locator('input[aria-required="true"]').fill('http://forge.example.org')
      await page.waitForTimeout(300)
    }
  },
  {
    // The amber "could not check" note: a token typed for a Forgejo whose address
    // can never resolve (`.invalid`, RFC 6761), so the check fails on DNS — the
    // same picture offline or on. A refusal needs a live server, so it is not shot.
    out: 'token-check-unreachable',
    repos: ['octopus-merge'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'integrations' }))
      await page.getByRole('button', { name: 'Forgejo', exact: true }).click()
      await page.locator('input[aria-required="true"]').fill('https://forge.example.invalid')
      // Main honours an address only once the profile holding it is saved.
      await page.waitForTimeout(1500)
      await page.locator('input[type="password"]').first().fill('0123456789abcdef0123456789abcdef01234567')
      await page.locator('.token-check-unreachable').waitFor({ timeout: 15000 })
    }
  },
  {
    // GitHub Enterprise Server list on the GitHub tab: one fake server added
    // (no token, so nothing is ever asked of it), and a plain-http address
    // typed to show the refusal. `.example.corp` resolves nowhere.
    out: 'github-enterprise',
    repos: ['octopus-merge'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'integrations' }))
      const field = page.getByPlaceholder('github.example.corp')
      await field.fill('github.example.corp')
      await page.getByRole('button', { name: 'Add server' }).click()
      await field.fill('http://ghe.legacy.example.corp')
      await page.locator('.ghes-section').scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Integrations → GitLab: two self-managed servers added (no token,
    // so nothing is ever asked of them — `.example.corp` and `.example.org`
    // resolve nowhere), one under a relative URL root, and a plain-http address
    // typed to show the refusal.
    out: 'gitlab-servers',
    repos: ['octopus-merge'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'integrations' }))
      await page.getByRole('button', { name: 'GitLab', exact: true }).click()
      const field = page.getByPlaceholder('gitlab.example.corp — or with a path, example.com/gitlab')
      for (const server of ['gitlab.example.corp', 'git.example.org/gitlab']) {
        await field.fill(server)
        await page.getByRole('button', { name: 'Add server' }).click()
      }
      await field.fill('http://gitlab.legacy.example.corp')
      await page.locator('.ghes-section').scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
    }
  },
  {
    // Bitbucket Data Center list on the Bitbucket tab: one fake server under a
    // context path (no token, so nothing is ever asked of it), and a plain-http
    // address typed to show the refusal. `.example.corp` resolves nowhere.
    out: 'bitbucket-data-center',
    repos: ['octopus-merge'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'integrations' }))
      await page.locator('.remote-tab', { hasText: 'Bitbucket' }).click()
      const field = page.getByPlaceholder('bitbucket.example.corp/bitbucket')
      await field.fill('bitbucket.example.corp/bitbucket')
      await page.getByRole('button', { name: 'Add server' }).click()
      await field.fill('http://stash.legacy.example.corp')
      await page.locator('.bbs-section').scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
    }
  },
  {
    // Connected accounts with the keychain off — the default every shot launches with
    // (`keychain` unset) — so the notice under the token field says the token
    // lasts until quit, with its Enable button.
    out: 'token-keychain-notice',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'integrations' }))
      await page.waitForTimeout(500)
    }
  },

  // ── Features added since v0.12 ──────────────────────────────────────────────
  {
    // Signature column + verified/unverified/unsigned badges in the graph.
    out: 'signed-commits',
    repos: ['signed-commits'],
    themes: ['light', 'dark']
  },
  {
    // Short names: the group's shared words left out of its tabs, and the
    // +N listing the tabs scrolled out of sight (fixed tab sizing overflows).
    out: 'group-tabs-short',
    kind: 'group',
    repos: ['force-push', 'force-push-teammate', 'octopus-merge', 'merge-conflict', 'tags-and-releases', 'deep-history-monorepo', 'multi-remote', 'collaborators', 'reflog-recovery', 'stash-picking', 'cherry-pick', 'signed-commits'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate((style) => {
        const st = window.__shot.settings.getState()
        st.update((s) => {
          const g = s.tabs.find((t) => t.kind === 'group')
          const force = g.repos.slice(0, 2)
          const rest = g.repos.slice(2)
          const forceGroup = { id: 'shot-force', kind: 'group', name: 'Force', repos: force, activeRepoPath: force[0].path, color: '#e0663a' }
          return { ...s, groupTabStyle: style, tabSizing: 'fixed', tabs: [forceGroup, { ...g, name: 'Platform', repos: rest, activeRepoPath: rest[0].path }], activeTabId: 'shot-force' }
        })
      }, 'short')
      await page.waitForTimeout(1200)
      await page.locator('.tab-overflow').click()
      await page.waitForTimeout(500)
    }
  },
  {
    // A group showing three repositories and counting the rest in its chip, with
    // the picker it opens when the pointer rests on it.
    out: 'group-tabs-picker',
    kind: 'group',
    repos: ['force-push', 'force-push-teammate', 'octopus-merge', 'merge-conflict', 'tags-and-releases', 'deep-history-monorepo', 'multi-remote', 'collaborators', 'reflog-recovery', 'stash-picking', 'cherry-pick', 'signed-commits'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate((style) => {
        const st = window.__shot.settings.getState()
        st.update((s) => {
          const g = s.tabs.find((t) => t.kind === 'group')
          const force = g.repos.slice(0, 2)
          const rest = g.repos.slice(2)
          const forceGroup = { id: 'shot-force', kind: 'group', name: 'Force', repos: force, activeRepoPath: force[0].path, color: '#e0663a' }
          return { ...s, groupTabStyle: style, tabs: [forceGroup, { ...g, name: 'Platform', repos: rest, activeRepoPath: rest[0].path }], activeTabId: 'shot-force' }
        })
      }, 'hover')
      await page.waitForTimeout(1200)
      // The tabs finish their entry animation first, so the chip stays under the pointer.
      await page.waitForTimeout(600)
      await page.locator('.tab-group-chip', { hasText: 'Platform' }).hover()
      await page.waitForTimeout(1400)
    }
  },
  {
    // The reflog, in the Time Machine on its Reflog filter — checkout / branch /
    // reset from any past HEAD move sit under the inspector.
    out: 'reflog',
    repos: ['reflog-recovery'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['reflog-recovery']
      await page.evaluate(
        (p) => window.__shot.settings.getState().openPageTab({ type: 'time-machine', repoPath: p, view: 'reflog' }),
        repo
      )
      await page.waitForTimeout(1200)
    }
  },
  {
    // Guided git bisect.
    out: 'bisect',
    repos: ['bisect-bug'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['bisect-bug']
      await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'bisect', repoPath: p }), repo)
      await page.waitForTimeout(500)
    }
  },
  {
    // Git hooks manager (active / disabled / sample + framework banner).
    out: 'hooks',
    repos: ['hooks'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['hooks']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'hooks', repoPath: p }), repo)
      await page.waitForTimeout(700)
    }
  },
  {
    // Git LFS manager — the files as a tree with sizes, one folder ticked and a
    // pointer-only file open in the detail column.
    out: 'lfs',
    repos: ['lfs-assets'],
    themes: ['light'],
    settings: { fileListView: 'tree' },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['lfs-assets']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'lfs', repoPath: p }), repo)
      await page.waitForSelector('.lfs-tree .file-item')
      await page.locator('.lfs-tree input[aria-label$="assets/art"]').first().check()
      await page.locator('.lfs-tree .file-item', { hasText: 'character-sheet.psd' }).first().click()
      await page.waitForTimeout(500)
    }
  },
  {
    // Cone-mode sparse-checkout editor.
    out: 'sparse-checkout',
    repos: ['deep-history-monorepo'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'sparse', repoPath: p }), repo)
      await page.waitForTimeout(700)
    }
  },
  {
    // Create-PR form, prefilled from a branch's commits.
    out: 'create-pr',
    repos: ['pr-ready-branch'],
    themes: ['light'],
    prepare: pushReadyBranch,
    drive: openCreatePrShot
  },
  {
    // The same form in two columns, with the comment for the linked issue beside the description.
    out: 'create-pr-comment',
    repos: ['pr-ready-branch'],
    themes: ['light'],
    prepare: pushReadyBranch,
    drive: async (page, repoPaths, app) => {
      await page.evaluate(() => window.__shot.settings.getState().update((s) => ({ ...s, createPrLayout: 'columns' })))
      await openCreatePrShot(page, repoPaths, app)
      await page.locator('.cpr-item-comment input[type="checkbox"]').first().check()
      await page.locator('.cpr-main.columns').waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Git & sync → Pull request review: the comment's template beside its preview.
    out: 'settings-item-comment',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'review' }))
      await page.locator('.item-comment-template').waitFor()
      await page.evaluate(() => document.querySelector('[data-setting="itemComment.template"]')?.scrollIntoView({ block: 'end' }))
      await page.mouse.move(8, 500)
      await page.waitForTimeout(400)
    }
  },
  {
    // Settings → Theme: the Create pull request window in the live preview, for the layout rested on.
    out: 'settings-create-pr-layout',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'themes' }))
      const columns = page.locator('.cpr-layout-drawing.columns')
      await columns.scrollIntoViewIfNeeded()
      // Off the theme cards, which would show their own theme.
      await page.mouse.move(8, 500)
      // By focus: taking the picture moves the pointer away.
      await page.locator('.layout-seg-btn', { has: columns }).focus()
      await page.locator('.ap-create-pr.columns').waitFor()
      await page.waitForTimeout(500)
    }
  },
  {
    // .gitignore chooser — pattern type × which .gitignore.
    out: 'gitignore-chooser',
    repos: ['gitignore-untrack'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['gitignore-untrack']
      await page.evaluate(
        (p) =>
          window.__shot.ui
            .getState()
            .openModal({ kind: 'ignore', repoPath: p, targetPath: 'build/bundle.js', isFolder: false }),
        repo
      )
      await page.waitForTimeout(300)
    }
  },
  {
    // Discard everything, asking over a mixed tree that includes a staged new
    // file — the confirm now says new files go too, and that Undo brings it back.
    out: 'discard-all-undo',
    repos: ['change-summary'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      await run('git', ['-C', repoPaths['change-summary'], 'add', 'src/http/cache.js'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['change-summary']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForSelector('.composer .discard-btn:not([disabled])', { timeout: 10000 })
      await page.click('.composer .discard-btn')
      await page.waitForTimeout(500)
    }
  },
  {
    // Commit composer prefilled from commit.template (.gitmessage).
    out: 'commit-template',
    repos: ['commit-template'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['commit-template']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(500)
    }
  },
  {
    // Generate with AI names who answers, and ▾ picks another account or model
    // for this one generation. The shot profile's only account is the demo
    // OpenAI one, so the flyout lists that provider's bundled models.
    out: 'commit-ai-generate',
    repos: ['commit-template'],
    themes: ['light'],
    // Something staged, or there is nothing to generate from and ▾ stays off.
    prepare: async ({ repoPaths, run }) => {
      await run('git', ['-C', repoPaths['commit-template'], 'add', 'app.js'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['commit-template']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForSelector('.commit-ai-target:not([disabled])', { timeout: 10000 })
      await page.click('.commit-ai-target')
      await page.locator('.context-menu .menu-item', { hasText: 'OpenAI' }).first().hover()
      await page.waitForSelector('.context-menu.submenu', { timeout: 5000 })
      await page.waitForTimeout(300)
    }
  },
  {
    // A finished generation: the text in the fields, and Undo / Generate again
    // as coloured icons beside the account. The local account answers from the
    // loopback fake server, so no provider is called.
    out: 'commit-ai-generated',
    repos: ['commit-template'],
    themes: ['dark'],
    prepare: async ({ repoPaths, run }) => {
      await run('git', ['-C', repoPaths['commit-template'], 'add', 'app.js'])
    },
    drive: async (page, repoPaths) => {
      await seedChatAI(page)
      const repo = repoPaths['commit-template']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForSelector('.commit-ai-main:not([disabled])', { timeout: 10000 })
      await page.click('.commit-ai-main')
      await page.waitForSelector('.commit-ai-icon.undo', { timeout: 15000 })
      await page.waitForTimeout(300)
    }
  },
  {
    // Gitmoji + Conventional: the subject carries both, and the picker beside it
    // is open on a search, so the shot shows the style and the 75-entry list.
    out: 'gitmoji-picker',
    repos: ['commit-template'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['commit-template']
      // On the AI the profile reads it from — the general one unless the profile has its own.
      await page.evaluate(() => {
        const settings = window.__shot.settings.getState()
        settings.saveAIFor(settings.activeProfile().id, { commitStyle: 'gitmoji-conventional' })
      })
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(500)
      await page.fill('.commit-summary', '🐛 fix(graph): keep the commits below a signed one')
      await page.click('.commit-gitmoji')
      await page.waitForTimeout(200)
      await page.fill('.gitmoji-search', 'fix')
      await page.waitForTimeout(300)
    }
  },
  {
    // Integrated terminal — a real PTY (xterm + node-pty) in the default layout:
    // under the graph column, opened by the app itself when the repository opened.
    out: 'terminal',
    repos: ['deep-history-monorepo'],
    themes: ['dark'],
    appTheme: 'midnight',
    env: neutralShell(),
    settings: { openTerminalOnRepoOpen: true, terminalShell: DEMO_SHELL },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.locator('.terminal-pane .xterm').waitFor()
      await page.waitForTimeout(1200)
      // Type a command so the shot shows real output, not a bare prompt.
      await page.click('.xterm').catch(() => {})
      await page.keyboard.type('git log --oneline -8')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(900)
    }
  },
  {
    // Files tab — the working-tree project browser (FolderTree) beside a preview.
    out: 'file-tree',
    repos: ['project-tree'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['project-tree']
      // Switch the sidebar to its Files tab (local state → click the tab button).
      await page.click('.sb-tabs .sb-tab:nth-child(2)').catch(() => {})
      await page.waitForTimeout(300)
      // Open a source file in the preview pane so the right side isn't empty.
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({
          repoPath: p,
          file: 'src/app.ts',
          source: { type: 'tree' },
          mode: 'file'
        })
      }, repo)
      await page.waitForTimeout(500)
    }
  },
  {
    // Interactive rebase — drag to reorder, squash, fixup, reword or drop.
    out: 'interactive-rebase',
    repos: ['interactive-rebase'],
    themes: ['dark'],
    appTheme: 'solarized',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['interactive-rebase']
      await page.evaluate(
        (p) =>
          window.__shot.ui.getState().openModal({
            kind: 'interactive-rebase',
            repoPath: p,
            base: 'main',
            baseSubject: 'initial commit'
          }),
        repo
      )
      await page.waitForTimeout(800)
    }
  },
  {
    // Command palette (⌘K) — fuzzy jump to branches / commits / files / actions.
    out: 'command-palette',
    repos: ['command-palette'],
    themes: ['dark'],
    appTheme: 'nord',
    drive: async (page) => {
      await page.evaluate(() => window.__shot.ui.getState().toggleCommandPalette())
      await page.waitForTimeout(300)
      await page.fill('.cmdp-input', 'feat').catch(() => {})
      await page.waitForTimeout(400)
    }
  },
  {
    // Repository switcher (⌘J). Opens several tabs and visits them so the list
    // shows its real order: most recently used first, the current one dimmed.
    out: 'repo-switcher',
    repos: ['merge-conflict'],
    recents: ['line-staging', 'octopus-merge', 'tags-and-releases', 'deep-history-monorepo', 'code-search', 'insights'],
    themes: ['light'],
    drive: async (page, paths) => {
      const order = ['insights', 'code-search', 'deep-history-monorepo', 'tags-and-releases', 'octopus-merge', 'line-staging']
      await page.evaluate(async ({ paths, order }) => {
        const s = window.__shot
        for (const name of order) s.settings.getState().openRepoTab({ path: paths[name], name })
        // Visit them oldest first, ending on merge-conflict, to build the recency list.
        const tabs = s.settings.getState().settings.tabs
        for (const name of [...order, 'merge-conflict']) {
          const tab = tabs.find((t) => t.kind === 'repo' && t.activeRepoPath === paths[name])
          s.settings.getState().setActiveTab(tab.id)
          await s.waitForRepo(paths[name]).catch(() => {})
          await new Promise((r) => setTimeout(r, 150))
        }
      }, { paths, order })
      await page.waitForTimeout(600)
      await page.evaluate(() => window.__shot.ui.getState().setRepoSwitcher(true))
      await page.locator('.repo-switcher-row').first().waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // In-app code search (⌘⇧F) — git grep across the working tree.
    out: 'code-search',
    repos: ['code-search'],
    themes: ['dark'],
    appTheme: 'dracula',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['code-search']
      await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'code-search', repoPath: p }), repo)
      await page.waitForTimeout(300)
      // A term that runs through the whole code base: a page of hits, not two.
      await page.fill('.codesearch-input', 'export').catch(() => {})
      await page.waitForTimeout(600)
    }
  },
  {
    // Branch stack — dependent branches with restack.
    // The sidebar's pull-request list with a stack in it. A real host cannot be
    // reached from a shot, so the PRs are seeded straight into the store — the
    // grouping and the rail are what is being photographed, and both are pure
    // renderer work over that list.
    out: 'pr-stack-list',
    repos: ['stacked-branches'],
    themes: ['light'],
    // Room in the sidebar for the section this shot is about.
    settings: { sidebarHideEmpty: true },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['stacked-branches']
      await page.evaluate((p) => {
        const pr = (id, head, base, title, extra = {}) => ({
          id,
          title,
          author: 'you',
          sourceBranch: head,
          targetBranch: base,
          url: `https://github.com/acme/app/pull/${id}`,
          isDraft: false,
          stackNumber: 12,
          state: 'open',
          ...extra
        })
        window.__shot.repo.getState().patch(p, {
          prs: [
            pr(16, 'chore-4', 'chore-3', 'chore: polish the empty state', {
              ci: 'pending',
              ciSummary: '2 passed · 1 running'
            }),
            pr(15, 'chore-3', 'chore-2', 'chore: extract the row component', {
              ci: 'failure',
              ciSummary: '2 passed · 1 failing'
            }),
            pr(14, 'chore-2', 'chore-1', 'chore: type the api client', { ci: 'success', ciSummary: '3 passed' }),
            pr(13, 'chore-1', 'choremain', 'chore: scaffold the settings page', {
              state: 'closed',
              ci: 'success',
              ciSummary: '3 passed'
            }),
            {
              ...pr(9, 'docs/readme', 'main', 'docs: rewrite the getting started page', {
                ci: 'success',
                ciSummary: '1 passed'
              }),
              stackNumber: undefined
            }
          ]
        })
      }, repo)
      await page.waitForTimeout(300)
      const section = page.locator('.sb-header', { hasText: 'PULL REQUESTS' }).first()
      if (await section.count()) {
        await section.click()
        await page.waitForTimeout(250)
      }
      const stackRow = page.locator('.pr-stack-head').first()
      if (await stackRow.count()) {
        await stackRow.click()
        await page.waitForTimeout(400)
      }
    }
  },
  {
    // A fork's pull requests on its parent. The checkout gets an origin (the
    // fork) and an upstream (the parent) on GitHub; neither can be reached from
    // a shot, so the two lists are seeded straight into the store.
    out: 'fork-upstream-prs',
    repos: ['pr-ready-branch'],
    themes: ['light'],
    // Room in the sidebar for the section this shot is about.
    settings: { sidebarHideEmpty: true },
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['pr-ready-branch']
      await run('git', ['-C', repo, 'remote', 'set-url', 'origin', 'https://github.com/you/pr-ready-branch.git'])
      await run('git', ['-C', repo, 'remote', 'remove', 'upstream'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'upstream', 'https://github.com/example/pr-ready-branch.git'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['pr-ready-branch']
      // Let the load's own PR refresh fail against the unreachable host first,
      // so it cannot clear the seeded lists afterwards.
      await page.waitForTimeout(1500)
      await page.evaluate((p) => {
        const pr = (id, owner, head, title, extra = {}) => ({
          id,
          title,
          author: 'you',
          sourceBranch: head,
          targetBranch: 'main',
          url: `https://github.com/${owner}/pr-ready-branch/pull/${id}`,
          isDraft: false,
          state: 'open',
          headRepo: 'you/pr-ready-branch',
          ...extra
        })
        window.__shot.repo.getState().patch(p, {
          prs: [pr(3, 'you', 'try/experiment', 'wip: try the new parser on my fork', { isDraft: true })],
          upstreamPrs: [
            pr(128, 'example', 'feat/awesome-feature', 'feat: add the awesome feature', {
              ci: 'success',
              ciSummary: '4 passed'
            }),
            pr(131, 'example', 'fix/typo', 'docs: fix a typo in the README', {
              ci: 'pending',
              ciSummary: '3 passed · 1 running'
            })
          ]
        })
      }, repo)
      await page.waitForTimeout(300)
      const section = page.locator('.sb-header', { hasText: 'PULL REQUESTS' }).first()
      if (await section.count()) {
        await section.click()
        await page.waitForTimeout(400)
      }
    }
  },
  {
    // The submit screen, on its plan step: what a submit is about to open, and
    // against what. The result step needs a live host, so this is the half that
    // can be photographed deterministically.
    out: 'stack-submit',
    repos: ['stacked-branches'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['stacked-branches']
      await page.evaluate(
        (p) =>
          window.__shot.ui.getState().openModal({
            kind: 'stack-submit',
            repoPath: p,
            create: 2,
            retarget: 0,
            lines: ['feature/ui → feature/api', 'feature/api → main']
          }),
        repo
      )
      await page.waitForTimeout(600)
    }
  },
  {
    out: 'branch-stack',
    repos: ['stacked-branches'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['stacked-branches']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'stack', repoPath: p }), repo)
      await page.waitForTimeout(700)
      // Open one stop's picker: the list is what the route is edited with, and
      // it escapes the dialog, which a closed field cannot show.
      const pick = page.locator('.stack-row .refpick-toggle').first()
      if (await pick.count()) {
        await pick.click()
        await page.waitForTimeout(400)
      }
    }
  },
  {
    // Branch dropdown — right-click a local branch for rename / copy / worktree /
    // merge / delete. The picker stays open behind the menu on purpose.
    out: 'branch-dropdown-local-context-menu',
    repos: ['force-push'],
    themes: ['dark'],
    drive: async (page) => {
      await page.click('.repo-pill[aria-haspopup="menu"]')
      await page.waitForSelector('.branch-picker-popover')
      await page.click('.branch-picker-item:has(.branch-picker-name:text-is("feature/login"))', {
        button: 'right'
      })
      await page.waitForSelector('.context-menu')
      await page.waitForTimeout(400)
    }
  },
  {
    // The repository and branch pickers with names too long for the toolbar:
    // each value truncates with an ellipsis and the chevron stays beside it.
    // Cropped, because the detail is a few pixels in a 1440px window.
    out: 'toolbar-picker-chevron',
    repos: ['pr-ready-branch'],
    themes: ['light'],
    clipTo: '.toolbar-left',
    clipPad: 10
  },
  {
    // The same menu on a remote branch — rename drops out and delete targets
    // the remote after its own confirmation.
    out: 'branch-dropdown-remote-context-menu',
    repos: ['force-push'],
    themes: ['dark'],
    drive: async (page) => {
      await page.click('.repo-pill[aria-haspopup="menu"]')
      await page.waitForSelector('.branch-picker-popover')
      await page.click('.branch-picker-item:has(.branch-picker-name:text-is("origin/feature/login"))', {
        button: 'right'
      })
      await page.waitForSelector('.context-menu')
      await page.waitForTimeout(400)
    }
  },
  {
    // A commit's right-click menu in the graph: every row with its icon, coloured
    // by the family of its action. Opened near the top so the long menu fits.
    out: 'commit-context-menu',
    repos: ['force-push'],
    themes: ['dark'],
    drive: async (page) => {
      await page.waitForSelector('.graph-row[draggable="true"]')
      const at = await page.evaluate(() => {
        const row = document.querySelectorAll('.graph-row[draggable="true"]')[1]
        if (!row) return null
        const r = row.getBoundingClientRect()
        return { x: r.left + r.width * 0.35, y: r.top + r.height / 2 }
      })
      if (!at) return
      await page.mouse.click(at.x, at.y, { button: 'right' })
      await page.waitForSelector('.context-menu')
      await page.waitForTimeout(400)
    }
  },
  {
    // WIP snapshots — uncommitted-work safety net. Select a snapshot and a
    // file so the shot shows the whole story: list, kinds, file list, diff.
    out: 'snapshots',
    repos: ['snapshots'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['snapshots']
      await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'snapshots', repoPath: p }), repo)
      await page.waitForTimeout(700)
      await page.locator('.snapshot-row').first().click()
      await page.waitForTimeout(400)
      await page.locator('.snapshot-files-pane [data-file-path]').first().click()
      await page.waitForTimeout(600)
    }
  },
  {
    // Local CI — the guided-setup state is the honest shot: enabled, act not
    // installed, the page walking the user through it. Workflows listed, and
    // the range tab previewed (Preview is pure git, so it needs no act).
    out: 'local-ci',
    repos: ['local-ci'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['local-ci']
      await page.evaluate(() => {
        const s = window.__shot.settings.getState()
        s.update((cur) => ({ ...cur, localCiEnabled: true }))
      })
      // A page of the repository now; a `rev` opens it on the range tab.
      await page.evaluate(
        (p) => window.__shot.settings.getState().openPageTab({ type: 'local-ci', repoPath: p, rev: 'HEAD~6..' }),
        repo
      )
      await page.waitForTimeout(900)
      await page.fill('input[placeholder="main..HEAD"]', 'HEAD~6..')
      // Run the whole range, not only its newest commit: the list is the point.
      await page.fill('input.localci-budget', '6')
      await page.click('.lci-range button:has-text("Preview")')
      await page.waitForTimeout(600)
    }
  },
  {
    // Local-CI verdicts pinned to commits — seeded git notes make the flask
    // badges real without act installed. No modal: the graph is the shot.
    out: 'local-ci-verdicts',
    repos: ['local-ci'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => {
        const s = window.__shot.settings.getState()
        s.update((cur) => ({ ...cur, localCiEnabled: true }))
      })
      await page.waitForTimeout(1500)
    }
  },
  {
    // Edit any commit — pick the README commit mid-history, reword it, edit its
    // file and run the cascade preview, so the shot shows the whole promise:
    // the edited message, the changed file and the preview's two actions
    // (the branch is pushed to a throwaway bare remote first, so the apply
    // confirm would name the force push).
    out: 'commit-edit',
    repos: ['bisect-bug'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['bisect-bug']
      const origin = join(tmpdir(), 'githuttbr-demo-remotes', 'bisect-bug.git')
      await run('rm', ['-rf', origin])
      await run('git', ['init', '-q', '--bare', origin])
      await run('git', ['-C', repo, 'remote', 'remove', 'origin'], { allowFail: true })
      await run('git', ['-C', repo, 'remote', 'add', 'origin', origin])
      await run('git', ['-C', repo, 'push', '-q', '-u', 'origin', 'main'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['bisect-bug']
      await page.waitForFunction((p) => (window.__shot.repo.getState().repos[p]?.commits ?? []).length > 0, repo)
      await page.evaluate((p) => {
        const commits = window.__shot.repo.getState().repos[p].commits
        const c = commits.find((x) => x.subject.toLowerCase().includes('readme')) ?? commits[Math.floor(commits.length / 2)]
        window.__shot.ui.getState().setCommitEditView({ repoPath: p, sha: c.hash, subject: c.subject })
      }, repo)
      // Conventional, as the mockup: the README commit's "docs:" sits on the type button.
      // On the AI the profile reads it from — the general one unless the profile has its own.
      await page.evaluate(() => {
        const settings = window.__shot.settings.getState()
        settings.saveAIFor(settings.activeProfile().id, { commitStyle: 'conventional' })
      })
      await page.waitForTimeout(900)
      const summary = page.locator('#commitedit-summary')
      await summary.fill((await summary.inputValue()) + ' and a test command')
      await page.locator('.commitedit-message textarea').first().fill(
        'Steps for git bisect, and the node command that tests each step.'
      )
      await page.locator('.commitedit-files .file-item').first().click()
      await page.waitForTimeout(500)
      await page.locator('.commitedit-editor .code-editor-area').fill(
        (await page.locator('.commitedit-editor .code-editor-area').inputValue()) + '\nEdited three weeks later.\n'
      )
      await page.locator('.commitedit-impact-preview').click()
      await page.waitForTimeout(1500)
    }
  },
  {
    // The same edit, with the files card switched to "Compare with original":
    // the file's diff between what the commit holds and the edited buffer.
    out: 'commit-edit-compare',
    repos: ['bisect-bug'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['bisect-bug']
      await page.waitForFunction((p) => (window.__shot.repo.getState().repos[p]?.commits ?? []).length > 0, repo)
      await page.evaluate((p) => {
        const commits = window.__shot.repo.getState().repos[p].commits
        const c = commits.find((x) => x.subject.toLowerCase().includes('readme')) ?? commits[Math.floor(commits.length / 2)]
        window.__shot.ui.getState().setCommitEditView({ repoPath: p, sha: c.hash, subject: c.subject })
      }, repo)
      await page.waitForTimeout(900)
      await page.locator('.commitedit-files .file-item').first().click()
      await page.waitForTimeout(500)
      const area = page.locator('.commitedit-editor .code-editor-area')
      const text = await area.inputValue()
      await area.fill(
        text.replace('git bisect start', 'git bisect start main~6') + '\nRun the test command at every step.\n'
      )
      await page.locator('.commitedit-seg button').nth(1).click()
      await page.waitForTimeout(800)
    }
  },
  {
    // Commit editing across merges: the oldest commit of a history that
    // carries real merge commits, reworded with the Conventional type picker and
    // previewed, so the shot shows the merges banner, the message tools and the
    // merge steps replaying with their recorded resolutions.
    out: 'commit-edit-merges',
    repos: ['collaborators'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['collaborators']
      await page.waitForFunction((p) => (window.__shot.repo.getState().repos[p]?.commits ?? []).length > 0, repo)
      await page.evaluate((p) => {
        const commits = window.__shot.repo.getState().repos[p].commits
        const c = commits[commits.length - 1] // the root — every merge sits above it
        window.__shot.ui.getState().setCommitEditView({ repoPath: p, sha: c.hash, subject: c.subject })
      }, repo)
      await page.waitForTimeout(900)
      // Preview arms only once something changed — a reword is enough. It is
      // done with the composer's own tools: the Conventional type picked from
      // the type button, so the shot shows the editor has them too.
      // On the AI the profile reads it from — the general one unless the profile has its own.
      await page.evaluate(() => {
        const settings = window.__shot.settings.getState()
        settings.saveAIFor(settings.activeProfile().id, { commitStyle: 'conventional' })
      })
      await page.locator('.commitedit-message .commit-cc-type').click()
      await page.locator('.context-menu .menu-item', { hasText: /^build$/ }).click()
      await page.waitForTimeout(300)
      await page.locator('.commitedit-impact-preview').click()
      await page.waitForTimeout(1500)
    }
  },
  {
    // Teammate radar — origin, compare with and destination on top, the branches on the left,
    // and the first one against the origin, file by file, on the right.
    out: 'teammate-radar',
    repos: ['teammate-radar'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['teammate-radar']
      await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'teammate-radar', repoPath: p }), repo)
      await page.waitForTimeout(1400)
      await page.locator('.teamradar-row').first().click()
      await page.waitForTimeout(900)
    }
  },
  {
    // Conventional-commit changelog generator.
    out: 'changelog-gen',
    repos: ['changelog'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['changelog']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'changelog-gen', repoPath: p }), repo)
      await page.waitForTimeout(1200)
    }
  },
  {
    // Keyboard shortcut cheatsheet (rebindable).
    out: 'cheatsheet',
    repos: ['command-palette'],
    themes: ['dark'],
    appTheme: 'monokai',
    drive: async (page) => {
      await page.evaluate(() => window.__shot.ui.getState().openModal({ kind: 'cheatsheet' }))
      await page.waitForTimeout(500)
    }
  },
  {
    // Graph filtered by a path — non-matching commits dimmed.
    out: 'graph-path-filter',
    repos: ['insights'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.ui.getState().setPathFilter('src/core.js'))
      await page.waitForTimeout(700)
    }
  },
  {
    // Repository settings — the summary header, the grouped side nav and the
    // General page's rows. A small `.githuttbr.json` is written so the banner
    // that points at Project configuration shows; the repo-config shot later
    // overwrites it with its fuller file.
    out: 'repo-settings',
    repos: ['deep-history-monorepo'],
    themes: ['light'],
    prepare: async ({ repoPaths }) => {
      const repo = repoPaths['deep-history-monorepo']
      await writeFile(join(repo, '.githuttbr.json'), `${JSON.stringify({ version: 1, protect: ['main'] }, null, 2)}\n`)
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate(async (p) => {
        // The config is read on refresh; refresh first so the banner is there.
        await window.__shot.repo.getState().refresh(p)
        window.__shot.ui.getState().openModal({ kind: 'repo-settings', repoPath: p, tab: 'general' })
      }, repo)
      await page.waitForSelector('.repo-settings-row', { timeout: 10000 })
      await page.waitForTimeout(900)
    }
  },
  {
    // Side-by-side (split) diff with word-level highlighting.
    out: 'split-diff',
    repos: ['word-diff'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['word-diff']
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: 'config.ts', source: { type: 'wip', staged: false, untracked: false }, mode: 'diff' })
      }, repo)
      await page.waitForTimeout(500)
      // By label, not by position: the first toggle is Whitespace, and this shot
      // spent a while photographing a unified diff because of it.
      await page.click('.diff-toggles button:has-text("Split")').catch(() => {})
      await page.waitForTimeout(500)
    }
  },
  {
    // Moved code: parseConfig cut from the top of utils.ts and pasted at the
    // bottom, tinted blue at both ends with arrows pointing at each other,
    // beside an ordinary one-line edit that stays red and green.
    out: 'moved-code',
    repos: ['moved-code'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['moved-code']
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: 'utils.ts', source: { type: 'wip', staged: false, untracked: false }, mode: 'diff' })
      }, repo)
      await page.locator('.diff-line.moved').first().waitFor()
      await page.waitForTimeout(500)
    }
  },
  {
    // A one-word edit inside a ~118,000-character minified line. Word-level
    // marking used to exhaust the renderer's memory here and leave a black window.
    out: 'huge-line-diff',
    repos: ['huge-line'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['huge-line']
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: 'index.min.html', source: { type: 'wip', staged: false, untracked: false }, mode: 'diff' })
      }, repo)
      await page.waitForSelector('mark.word-add', { timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(500)
    }
  },
  {
    // The same minified line in the unified view with Wrap on: it folds under
    // itself inside the pane instead of running off to the right.
    out: 'diff-wrap',
    repos: ['huge-line'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['huge-line']
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: 'index.min.html', source: { type: 'wip', staged: false, untracked: false }, mode: 'diff' })
      }, repo)
      await page.waitForSelector('mark.word-add', { timeout: 15000 }).catch(() => {})
      // By label, as the split shot does: the toggles' order changes with the diff.
      await page.click('.diff-toggles button:has-text("Wrap")').catch(() => {})
      await page.waitForTimeout(500)
    }
  },
  {
    // File view's change gutter (colored bars next to edited lines) plus the
    // minimap toggle, opened on the same modified file the word-diff shot uses.
    out: 'change-gutter',
    repos: ['word-diff'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['word-diff']
      await page.evaluate(() => {
        window.__shot.settings.getState().update((s) => ({ ...s, showMinimap: true }))
      })
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: 'config.ts', source: { type: 'wip', staged: false, untracked: false }, mode: 'file' })
      }, repo)
      await page.waitForTimeout(500)
      await page.locator('.code-gutter.mod').first().click()
      await page.waitForTimeout(400)
    }
  },
  {
    // An open diff keeping up with git: config.ts is opened on its Unstaged
    // diff, then staged from outside the app, as a terminal or an agent would.
    // The viewer follows it to the Staged side instead of reporting no changes.
    out: 'file-follows-git',
    repos: ['word-diff'],
    themes: ['light'],
    // Start from the unstaged edit even if an earlier run left it staged.
    prepare: async ({ repoPaths, run }) => {
      await run('git', ['-C', repoPaths['word-diff'], 'reset', '-q', '--', 'config.ts'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['word-diff']
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: 'config.ts', source: { type: 'wip', staged: false, untracked: false }, mode: 'diff' })
      }, repo)
      await page.waitForTimeout(600)
      execFileSync('git', ['-C', repo, 'add', '--', 'config.ts'])
      await page.evaluate((p) => window.__shot.repo.getState().refresh(p), repo)
      await page.waitForTimeout(800)
      // Coming back to the window from the terminal re-reads the open file.
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      await page.waitForTimeout(1000)
    }
  },
  {
    // Local vault — OS-keychain-encrypted secrets, per-repo + global.
    out: 'vault',
    repos: ['secrets'],
    themes: ['light'],
    // Writes and reads real vault entries, so this one needs the keychain.
    keychain: true,
    drive: async (page, repoPaths) => {
      const repo = repoPaths['secrets']
      await page.evaluate(async (r) => {
        await window.api.vault.upsert('global', '', { key: 'OPENAI_API_KEY', value: 'sk-demo-abc123def456', note: 'shared across repos' })
        await window.api.vault.upsert('global', '', { key: 'NPM_TOKEN', value: 'npm_demoTokenValue', note: '' })
        await window.api.vault.upsert('repo', r, { key: 'DATABASE_URL', value: 'postgres://user:pass@db/app', note: 'staging' })
        await window.api.vault.upsert('repo', r, { key: 'STRIPE_SECRET', value: 'sk_test_demo', note: '' })
        await window.api.vault.upsert('global', '', { key: 'GITHUB_TOKEN', value: 'ghp_demoTokenValue000', note: 'CLI and scripts' })
        await window.api.vault.upsert('global', '', { key: 'SENTRY_AUTH_TOKEN', value: 'sntrys_demo', note: 'source map uploads' })
        await window.api.vault.upsert('global', '', { key: 'SLACK_WEBHOOK_URL', value: 'https://hooks.slack.example/demo', note: 'deploy notices' })
        await window.api.vault.upsert('repo', r, { key: 'REDIS_URL', value: 'redis://cache:6379/0', note: 'staging' })
        await window.api.vault.upsert('repo', r, { key: 'JWT_SIGNING_KEY', value: 'demo-signing-key', note: 'rotate every 90 days' })
        await window.api.vault.upsert('repo', r, { key: 'S3_BUCKET', value: 'app-uploads-staging', note: '' })
        await window.api.vault.upsert('repo', r, { key: 'SMTP_PASSWORD', value: 'demo-smtp-pass', note: 'transactional email' })
        window.__shot.settings.getState().openPageTab({ type: 'vault', repoPath: r })
      }, repo)
      await page.waitForTimeout(900)
    }
  },
  {
    // Repository insights — churn, hotspots, contributors.
    out: 'insights',
    repos: ['insights'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['insights']
      await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'insights', repoPath: p }), repo)
      await page.waitForTimeout(1200)
      // The playground's commits carry fixed dates that age out of the default
      // 90 days: the whole history shows what the page is for.
      await page.locator('.insights .codesearch-tab').last().click()
      await page.waitForTimeout(1800)
    }
  },
  {
    // The wiki read back from the repository's docs/wiki — exported elsewhere,
    // never stored on this machine — with the folder icon beside Export. Two
    // page chips on the repository's tab, the open one hovered: its ✕ opens
    // beside it, and the repository's own ✕ is gone while pages are open.
    out: 'repo-wiki',
    repos: ['repo-wiki'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['repo-wiki']
      await page.evaluate((p) => {
        const settings = window.__shot.settings.getState()
        settings.openPageTab({ type: 'insights', repoPath: p })
        settings.openPageTab({ type: 'wiki', repoPath: p })
      }, repo)
      await page.locator('.wiki-nav-item').first().waitFor()
      await page.locator('.wiki-stack-group').first().waitFor()
      // The ✕ slides open on hover; capture once it has, not mid-transition.
      await page.hover('.tab-page-chip.active .tab-page-num')
      await page.waitForFunction(() => {
        const x = document.querySelector('.tab-page-chip.active .tab-page-close')
        return !!x && getComputedStyle(x).opacity === '1' && x.getBoundingClientRect().width >= 15
      })
      await page.waitForTimeout(300)
    }
  },
  {
    // A repository with more pages open than its tab has room for: the chips
    // scroll sideways inside a capped strip, the left edge fades over the ones
    // scrolled away, and the "+N" after them lists every open page — the one on
    // screen checked, each with its ✕. Insights is opened last so the page on
    // screen is local; the pull requests and CI runs are only chips, never fetched.
    out: 'tab-page-overflow',
    repos: ['pr-ready-branch'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['pr-ready-branch']
      await page.evaluate((p) => {
        const settings = window.__shot.settings.getState()
        const remoteUrl = 'https://github.com/example/pr-ready-branch'
        settings.openPageTab({ type: 'pr', repoPath: p, remoteUrl, number: 6291, title: 'Add password reset form' })
        settings.openPageTab({ type: 'pull-requests', repoPath: p })
        settings.openPageTab({ type: 'ci-runs', repoPath: p })
        settings.openPageTab({ type: 'pr', repoPath: p, remoteUrl, number: 6288, title: 'Cache the avatar lookups' })
        settings.openPageTab({ type: 'pr', repoPath: p, remoteUrl, number: 6297, title: 'Tidy the session store' })
        settings.openPageTab({ type: 'pr', repoPath: p, remoteUrl, number: 6304, title: 'Validate email before sign-up' })
        // Pages are full-width sub-tabs now, so it takes a working day's worth to overflow.
        settings.openPageTab({ type: 'pr', repoPath: p, remoteUrl, number: 6310, title: 'Rate-limit the password reset endpoint' })
        settings.openPageTab({ type: 'pr', repoPath: p, remoteUrl, number: 6312, title: 'Move session tokens to HttpOnly cookies' })
        settings.openPageTab({ type: 'pr', repoPath: p, remoteUrl, number: 6315, title: 'Show the reset link expiry in the email' })
        settings.openPageTab({ type: 'pr', repoPath: p, remoteUrl, number: 6319, title: 'Audit log for sign-in attempts' })
        settings.openPageTab({ type: 'wiki', repoPath: p })
        settings.openPageTab({ type: 'insights', repoPath: p })
      }, repo)
      await page.locator('.tab-page-more').waitFor()
      // The strip glides the page on screen into view; capture once it has settled.
      await page.waitForTimeout(700)
      await page.locator('.tab-page-more').click()
      await page.locator('.context-menu .menu-item.current').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // WIKI page being edited — the page's Markdown open in place in the shared
    // editor, Save and Cancel under it, as when editing a pull request comment.
    out: 'repo-wiki-edit',
    repos: ['repo-wiki'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['repo-wiki']
      await page.evaluate((p) => {
        window.__shot.settings.getState().openPageTab({ type: 'wiki', repoPath: p })
      }, repo)
      await page.locator('.wiki-nav-item').first().waitFor()
      await page.locator('.wiki-nav-item').nth(1).click()
      await page.locator('.wiki-page-tools .icon-btn').click()
      await page.locator('.wiki-edit textarea').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // LAUNCH picker — runs a .vscode/launch.json config in the integrated
    // terminal, with the floating debug toolbar (pause / restart / stop).
    out: 'launch-configs',
    repos: ['launch-configs'],
    themes: ['dark'],
    appTheme: 'midnight',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['launch-configs']
      await page.evaluate(async (p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        const launch = s.launch.getState()
        await launch.discover(p)
        const groups = s.launch.getState().groupsByRepo[p] ?? []
        const root = groups.find((g) => g.isRoot) ?? groups[0]
        const watch = root?.configs.find((c) => /watch/i.test(c.name)) ?? root?.configs[0]
        if (root && watch) await launch.run(p, root, watch)
      }, repo)
      // Let the watcher stream a few ticks into the terminal.
      await page.waitForTimeout(2600)
      // Surface the launch picker so both the dropdown and a live run are shown.
      await page.click('.sb-tab-launch').catch(() => {})
      await page.waitForTimeout(500)
    }
  },
  {
    // Bookmarks in the sidebar. Seeded through the store bridge, because a
    // bookmark is a per-machine note and the playground repos carry none.
    out: 'bookmarks',
    repos: ['analyzer-problems'],
    themes: ['dark'],
    appTheme: 'midnight',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['analyzer-problems']
      await page.evaluate((p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        const settings = s.settings.getState()
        settings.addBookmark(p, {
          file: 'src/cart.ts',
          line: 8,
          snippet: '  const discount = COUPONS[code]',
          note: 'COUPONS is never defined — start here'
        })
        settings.addBookmark(p, {
          file: 'src/checkout.ts',
          line: 5,
          snippet: '  if (amount == 0) return { ok: false }'
        })
        settings.addBookmark(p, {
          file: 'src/index.ts',
          line: 3,
          snippet: "const unused = 'left over from the refactor'",
          note: 'delete once the refactor lands'
        })
      }, repo)
      // Open one of them, so the shot carries the gutter mark as well as the list.
      await page.waitForTimeout(700)
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({
          repoPath: p,
          file: 'src/cart.ts',
          source: { type: 'tree' },
          mode: 'file',
          line: 8
        })
      }, repo)
      await page.waitForTimeout(1200)
    }
  },
  {
    // The Problems dock: what the project's own analyzers said, grouped by
    // file. The playground repo ships stand-in tsc / eslint binaries in
    // node_modules/.bin, so the shot exercises the real detect → run → parse
    // path and prints the same diagnostics every time.
    out: 'problems',
    repos: ['analyzer-problems'],
    themes: ['dark'],
    appTheme: 'midnight',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['analyzer-problems']
      await page.evaluate((p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        s.ui.getState().setProblemsOpen(p, true)
      }, repo)
      // The sweep spawns both analyzers; give them a moment to answer.
      await page.waitForTimeout(2600)
    }
  },
  {
    // The TODOs tab of the same dock, grouped by owner — the shot has to show
    // that `TODO(cgm)` and `todo (ana)` land in named piles, which a grouping
    // by file would hide.
    out: 'code-todos',
    repos: ['analyzer-problems'],
    themes: ['dark'],
    appTheme: 'midnight',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['analyzer-problems']
      await page.evaluate((p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        s.problems.getState().setMode('todos')
        s.problems.getState().setGroupBy('owner')
        s.ui.getState().setProblemsOpen(p, true)
        // Taller than the default dock: the shot exists to show three named
        // piles, and two of them below the fold proves nothing.
        s.ui.getState().setLayout({ problemsHeight: 330 })
      }, repo)
      // One `git grep`, but it is still a process.
      await page.waitForTimeout(1400)
    }
  },
  {
    // Run target — the device picker next to the LAUNCH tab.
    //
    // Driven by a fake SDK tree rather than the real `flutter` / `adb` /
    // `simctl`: a documentation shot must not photograph whichever phone is
    // plugged into the machine that captured it, and the list has to be the
    // same every time. GITHUTTBR_DEVICE_BIN is only honoured under --shot.
    out: 'launch-device',
    repos: ['launch-configs'],
    themes: ['dark'],
    appTheme: 'midnight',
    env: { GITHUTTBR_DEVICE_BIN: DEMO_SDK },
    prepare: async ({ repoPaths }) => {
      // A pubspec.yaml is what makes GitHuttBr ask the (fake) Flutter CLI at all.
      await writeFile(join(repoPaths['launch-configs'], 'pubspec.yaml'), 'name: demo_app\n')
      await rm(DEMO_SDK, { recursive: true, force: true })
      await mkdir(DEMO_SDK, { recursive: true })
      const devices = [
        { name: 'iPhone 16 Pro', id: 'A1B2C3D4-1111-2222-3333-444455556666', targetPlatform: 'ios', emulator: true, sdk: 'iOS 18.0' },
        { name: 'Pixel 8', id: '39121FDJG0018Z', targetPlatform: 'android-arm64', emulator: false, sdk: 'Android 14 (API 34)' },
        { name: 'macOS', id: 'macos', targetPlatform: 'darwin', emulator: false, sdk: 'macOS 15.0' },
        { name: 'Chrome', id: 'chrome', targetPlatform: 'web-javascript', emulator: false, sdk: 'Google Chrome 129' }
      ]
      const flutter = [
        '#!/usr/bin/env node',
        `const devices = ${JSON.stringify(devices)}`,
        "const emulators = ['apple_ios_simulator • iOS Simulator • Apple • ios', 'Pixel_7_API_34 • Pixel 7 API 34 • Google • android']",
        "if (process.argv[2] === 'devices') console.log(JSON.stringify(devices, null, 2))",
        "else if (process.argv[2] === 'emulators') console.log('2 available emulators:\\n\\n' + emulators.join('\\n'))",
        ''
      ].join('\n')
      // The real adb / emulator / xcrun must be shadowed too, or the machine's
      // own devices would leak into the shot.
      const silent = '#!/usr/bin/env node\n'
      for (const [name, body] of [['flutter', flutter], ['adb', silent], ['emulator', silent], ['xcrun', silent]]) {
        await writeFile(join(DEMO_SDK, name), body)
        await chmod(join(DEMO_SDK, name), 0o755)
      }
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['launch-configs']
      await page.evaluate((p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        void s.launch.getState().discover(p)
      }, repo)
      // The SDK sweep is async; give it a moment before opening the menu.
      await page.waitForTimeout(2500)
      await page.click('.sb-tab-device').catch(() => {})
      await page.waitForTimeout(600)
    }
  },
  {
    // DevTools embedded in a page tab. The playground's stand-in `flutter`
    // serves a placeholder that says so and announces it the way the real CLI
    // does — the shot is of GitHuttBr's panel, not a fabricated product page.
    out: 'devtools',
    repos: ['launch-configs'],
    themes: ['dark'],
    appTheme: 'midnight',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['launch-configs']
      await page.evaluate(async (p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        const launch = s.launch.getState()
        await launch.discover(p)
        const groups = s.launch.getState().groupsByRepo[p] ?? []
        const root = groups.find((g) => g.isRoot) ?? groups[0]
        const flutter = root?.configs.find((c) => /flutter/i.test(c.name))
        if (root && flutter) await launch.run(p, root, flutter)
      }, repo)
      // Wait for the session to announce its DevTools address, then open it.
      await page.waitForTimeout(2600)
      await page.evaluate((p) => {
        const s = window.__shot
        const session = s.launch.getState().sessions.find((x) => x.repoPath === p && x.devToolsUrl)
        if (session) {
          s.settings.getState().openPageTab({
            type: 'devtools',
            repoPath: p,
            launchId: session.launchId,
            url: session.devToolsUrl,
            label: session.configName
          })
        }
      }, repo)
      await page.waitForTimeout(2200)
    }
  },
  {
    // Hot actions — the toolbar reads `flutter run` off the command line and
    // offers the keys that CLI already listens for. The shot is taken right
    // after a hot reload, so the button flash and the reload line line up.
    out: 'launch-hot',
    repos: ['launch-configs'],
    themes: ['dark'],
    appTheme: 'midnight',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['launch-configs']
      await page.evaluate(async (p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        const launch = s.launch.getState()
        await launch.discover(p)
        const groups = s.launch.getState().groupsByRepo[p] ?? []
        const root = groups.find((g) => g.isRoot) ?? groups[0]
        const flutter = root?.configs.find((c) => /flutter/i.test(c.name))
        if (root && flutter) await launch.run(p, root, flutter)
      }, repo)
      // Let the fake `flutter run` print its key-command banner.
      await page.waitForTimeout(2200)
      // Hot reload: the first hot button is `r`.
      await page.click('.debug-btn.hot')
      // Long enough for the reload line, short enough that the flash is still on.
      await page.waitForTimeout(300)
    }
  },
  {
    // Compound launch — one click spawns both member configs as *parallel*
    // sessions (VS Code parity), each with its own terminal; the debug toolbar
    // shows "compound › member" and Stop takes all of them down (stopAll).
    out: 'launch-compound',
    repos: ['launch-configs'],
    themes: ['dark'],
    appTheme: 'midnight',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['launch-configs']
      await page.evaluate(async (p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        const launch = s.launch.getState()
        await launch.discover(p)
        const groups = s.launch.getState().groupsByRepo[p] ?? []
        const root = groups.find((g) => g.isRoot) ?? groups[0]
        const compound = root?.configs.find((c) => Array.isArray(c.compound))
        if (root && compound) await launch.run(p, root, compound)
      }, repo)
      // Both services stream a few heartbeats into their own terminals.
      await page.waitForTimeout(3200)
      // Open the session switcher so the two parallel sessions are visible.
      await page.click('.debug-switcher').catch(() => {})
      await page.waitForTimeout(400)
    }
  },
  {
    // ${input:…} prompt — a pickString renders as a real picker (default
    // preselected, arrow keys, click to choose), VS Code-style.
    out: 'launch-input',
    repos: ['launch-configs'],
    themes: ['dark'],
    appTheme: 'midnight',
    clipTo: '.modal',
    clipPad: 28,
    drive: async (page, repoPaths) => {
      const repo = repoPaths['launch-configs']
      await page.evaluate(async (p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        const launch = s.launch.getState()
        await launch.discover(p)
        const groups = s.launch.getState().groupsByRepo[p] ?? []
        const root = groups.find((g) => g.isRoot) ?? groups[0]
        const def = root?.inputs.find((i) => i.type === 'pickString')
        if (def) {
          s.ui.getState().openModal({ kind: 'launch-input', input: def, step: 2, total: 2, onSubmit: () => {} })
        }
      }, repo)
      await page.waitForSelector('.launch-input-options', { timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(400)
    }
  },
  {
    // The Conflict radar page, one branch against main: a high, two medium and
    // two safe files, the repo stopped mid-merge so cart.ts has live markers.
    out: 'conflict-radar',
    repos: ['conflict-radar-pair'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['conflict-radar-pair']
      await page.evaluate(
        (p) =>
          window.__shot.settings
            .getState()
            .openPageTab({ type: 'conflict-radar', repoPath: p, source: 'feature/checkout-flow', target: 'main' }),
        repo
      )
      // The standard file list, the worst file picked, its side-by-side view (the first tab).
      await page.waitForSelector('.crp-rows .file-item', { timeout: 15000 })
      await page.waitForTimeout(1400)
    }
  },
  {
    // Every branch against main: one verdict each, and the contested files.
    out: 'conflict-radar-overview',
    repos: ['conflict-radar'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['conflict-radar']
      await page.evaluate(
        (p) => window.__shot.settings.getState().openPageTab({ type: 'conflict-radar', repoPath: p, target: 'main' }),
        repo
      )
      // One merge-tree per branch, plus a single-ref retry for the orphan branch.
      await page.waitForSelector('.crp-branch-row', { timeout: 15000 })
      await page.waitForTimeout(1200)
    }
  },
  {
    // The simulate dialog on the rebase side, stopped on the commit that conflicts.
    out: 'conflict-radar-simulate',
    repos: ['conflict-radar-pair'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['conflict-radar-pair']
      await page.evaluate(
        (p) =>
          window.__shot.settings
            .getState()
            .openPageTab({ type: 'conflict-radar', repoPath: p, source: 'feature/checkout-flow', target: 'main' }),
        repo
      )
      await page.waitForSelector('.crp-rows .file-item', { timeout: 15000 })
      await page.waitForTimeout(500)
      await page.locator('.crp-head .btn.primary').click()
      await page.locator('.crp-sim-choice').nth(1).click()
      await page.locator('.crp-sim .modal-actions .btn.primary').click()
      await page.waitForSelector('.crp-sim-result', { timeout: 10000 })
      await page.waitForTimeout(600)
    }
  },
  {
    // A commit with a description: it shows under the subject, a long one
    // collapsed to its first lines, and the trailers git keeps at the end as
    // chips. The commit is made here, on the playground's own identity.
    out: 'commit-body',
    repos: ['commit-template'],
    themes: ['dark'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['commit-template']
      await run('git', ['-C', repo, 'add', 'app.js'])
      await run('git', [
        '-C',
        repo,
        '-c',
        'user.name=Playground',
        '-c',
        'user.email=playground@example.com',
        'commit',
        '-m',
        'fix(app): greet the visitor again after a dropped connection',
        '-m',
        'What: the greeting kept the last name only in memory, so a dropped\nconnection in the middle of a session greeted the visitor as a stranger.',
        '-m',
        'Why: visitors on an unstable network saw "Hello, there" after every\nreconnect.',
        '-m',
        'How:\n- the name is saved on every confirmed greeting;\n- a reconnect reads it back before greeting;\n- a name older than a day is dropped.',
        '-m',
        'Co-authored-by: Sam Example <sam@example.com>\nRefs: APP-42'
      ])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['commit-template']
      await page.evaluate((p) => {
        const s = window.__shot
        const commit = s.repo.getState().repos[p].commits.find((c) => c.subject.startsWith('fix(app)'))
        if (commit) s.repo.getState().select(p, { type: 'commit', hash: commit.hash })
      }, repo)
      await page.waitForSelector('.commit-body', { timeout: 10000 })
      await page.waitForTimeout(400)
    }
  },
  {
    out: 'semantic-diff',
    repos: ['semantic-diff'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['semantic-diff']
      await page.evaluate((p) => {
        const s = window.__shot
        // The refactor commit is the tip: rename + signature change + move.
        const commit = s.repo.getState().repos[p].commits[0]
        s.repo.getState().select(p, { type: 'commit', hash: commit.hash })
        s.ui.getState().setFileView({
          repoPath: p,
          file: 'src/app.ts',
          source: { type: 'commit', hash: commit.hash },
          mode: 'diff'
        })
      }, repo)
      // tree-sitter parses both sides before the strip appears.
      await page.waitForSelector('.sem-row', { timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(600)
    }
  },
  {
    // The What changed since page on the range-review playground: a branch
    // rebased, reset and then force-updated, so the reflog track shows every
    // kind of move and the list every kind of pair. It opens on the first pair
    // that needs a review, the rewritten "retry queue" (code and message), on
    // its Interdiff tab.
    out: 'range-diff',
    repos: ['range-review'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['range-review']
      await page.evaluate(
        (p) => window.__shot.settings.getState().openPageTab({ type: 'range-diff', repoPath: p, branch: 'feature/offline-sync' }),
        repo
      )
      await page.waitForSelector('.rdp-row', { timeout: 15000 }).catch(() => {})
      await page.locator('.rdp-row.modified .rdp-row-main').first().click().catch(() => {})
      await page.locator('.rdp-tabs button').first().click().catch(() => {})
      // The side commits' dates arrive a moment after the pair is selected.
      await page.waitForSelector('.rdp-interdiff', { timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(700)
    }
  },
  {
    // The same page on its Full diff tab: the changed files beside the diffs,
    // drawn as a folder tree (the app-wide Path / Tree choice).
    out: 'range-diff-files',
    repos: ['range-review'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['range-review']
      await page.evaluate(() =>
        window.__shot.settings.getState().update((s) => ({ ...s, fileListView: 'tree' }))
      )
      await page.evaluate(
        (p) => window.__shot.settings.getState().openPageTab({ type: 'range-diff', repoPath: p, branch: 'feature/offline-sync' }),
        repo
      )
      await page.waitForSelector('.rdp-row', { timeout: 15000 }).catch(() => {})
      await page.locator('.rdp-row.modified .rdp-row-main').first().click().catch(() => {})
      await page.locator('.rdp-tabs button').last().click().catch(() => {})
      await page.waitForSelector('.rdp-full-files .file-path', { timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(700)
    }
  },
  {
    out: 'absorb',
    repos: ['absorb'],
    themes: ['dark'],
    // Absorb works on the index, so the review fixes have to be staged first.
    prepare: async ({ repoPaths, run }) => {
      await run('git', ['-C', repoPaths['absorb'], 'add', '-A'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['absorb']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'absorb', repoPath: p }), repo)
      await page.waitForSelector('.ab-target', { timeout: 15000 }).catch(() => {})
      await page.waitForTimeout(600)
    }
  },
  {
    out: 'time-machine',
    repos: ['time-machine-events'],
    themes: ['dark'],
    // The page on the stash: the track's four colours, the list with reflog
    // entries in it, and a side-by-side diff of the stashed experiment vs HEAD.
    drive: async (page, repoPaths) => {
      const repo = repoPaths['time-machine-events']
      await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'time-machine', repoPath: p }), repo)
      await page.waitForSelector('.tm-row', { timeout: 15000 }).catch(() => {})
      await page.fill('.tm-jump input', 'stash@{0}')
      await page.press('.tm-jump input', 'Enter')
      await page.waitForSelector('.tm-diff .diff-viewer', { timeout: 15000 }).catch(() => {})
      await page.mouse.move(0, 0)
      await page.waitForTimeout(700)
    }
  },
  {
    out: 'time-machine-file',
    repos: ['time-machine-events'],
    themes: ['dark'],
    // File history on the accented file, raw view at its first version.
    drive: async (page, repoPaths) => {
      const repo = repoPaths['time-machine-events']
      await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'time-machine', repoPath: p }), repo)
      await page.waitForSelector('.tm-row', { timeout: 15000 }).catch(() => {})
      await page.click('.tm-modes .tm-seg-btn:first-child')
      await page.waitForSelector('.tm-tracking input', { timeout: 15000 }).catch(() => {})
      // The picker only takes a path once the tracked-file list has loaded.
      await page.waitForTimeout(600)
      await page.fill('.tm-tracking input', 'docs/relatório.md')
      await page.waitForTimeout(900)
      await page.focus('.tm-range')
      await page.keyboard.press('Home')
      await page.click('.tm-stage .tm-seg-btn:nth-child(3)')
      await page.waitForSelector('.tm-raw-code', { timeout: 15000 }).catch(() => {})
      await page.mouse.move(0, 0)
      await page.waitForTimeout(700)
    }
  },
  {
    out: 'timelapse',
    repos: ['deep-history-monorepo'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'timelapse', repoPath: p }), repo)
      // Let it play far enough in that the canvas has a world on it rather
      // than three lonely dots.
      await page.waitForTimeout(4500)
    }
  },
  {
    out: 'mission-control',
    kind: 'group',
    repos: [
      'absorb', 'merge-conflict', 'time-machine', 'force-push', 'deep-history-monorepo',
      'octopus-merge', 'collaborators', 'stacked-branches', 'pr-ready-branch'
    ],
    themes: ['dark'],
    // One repo mid-merge and one with staged work, so the dashboard shows the
    // ordering it exists for instead of five identical clean rows.
    prepare: async ({ repoPaths, run }) => {
      const conflict = repoPaths['merge-conflict']
      await run('git', ['-C', conflict, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', conflict, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', conflict, 'merge', 'feature'], { allowFail: true })
      await run('git', ['-C', repoPaths['absorb'], 'add', '-A'], { allowFail: true })
    },
    drive: async (page) => {
      await page.evaluate(() => window.__shot.ui.getState().setMissionOpen(true))
      await page.waitForSelector('.mc-row', { timeout: 15000 }).catch(() => {})
      // As the approved mockup draws it: every row collapsed.
      await page.waitForTimeout(900)
    }
  },
  {
    // Blame — the collaborators repo has several authors, so the gutter shows
    // real name/date variety instead of one block of the same commit.
    out: 'blame',
    repos: ['collaborators'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['collaborators']
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: 'auth.js', source: { type: 'tree' }, mode: 'blame' })
      }, repo)
      await page.waitForTimeout(1200)
    }
  },
  {
    // File history — the same file's commits over time, the other half of the
    // blame page.
    out: 'file-history',
    repos: ['collaborators'],
    themes: ['dark'],
    appTheme: 'nord',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['collaborators']
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: 'api.js', source: { type: 'tree' }, mode: 'history' })
      }, repo)
      await page.waitForTimeout(1200)
    }
  },
  {
    // Line staging — an unstaged diff with the per-line gutter controls visible.
    out: 'line-staging',
    repos: ['line-staging'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['line-staging']
      await page.evaluate((p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        s.ui.getState().setFileView({
          repoPath: p,
          file: 'config.js',
          source: { type: 'wip', staged: false, untracked: false },
          mode: 'diff'
        })
      }, repo)
      await page.waitForTimeout(800)
      // Hover a changed line so its stage-this-line affordance is in the frame.
      await page.hover('.diff-line.add').catch(() => {})
      await page.waitForTimeout(400)
    }
  },
  {
    // Hunk and line actions — two lines selected (the bar offers Stage and
    // Discard for just those), Stage hunk + Discard hunk on the hunk bar, and
    // the right-click menu on a selected line.
    out: 'hunk-line-actions',
    repos: ['line-staging'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['line-staging']
      await page.evaluate((p) => {
        const s = window.__shot
        s.repo.getState().select(p, { type: 'wip' })
        s.ui.getState().setFileView({
          repoPath: p,
          file: 'config.js',
          source: { type: 'wip', staged: false, untracked: false },
          mode: 'diff'
        })
      }, repo)
      await page.locator('.diff-hunk-actions').first().waitFor()
      await page.waitForTimeout(400)
      await page.locator('.diff-line.add', { hasText: 'debug' }).click()
      await page.locator('.diff-line.add', { hasText: 'tls' }).click()
      await page.locator('.diff-select-bar').waitFor()
      await page.locator('.diff-line.add', { hasText: 'tls' }).click({ button: 'right' })
      await page.waitForTimeout(400)
    }
  },
  {
    // Partial stash — pick which files go into the stash.
    out: 'stash-partial',
    repos: ['stash-picking'],
    themes: ['light'],
    // The scenario ends by stashing everything, so the tree it leaves behind is
    // clean and the modal would render "nothing to stash". Dirty it again, with
    // a mix of edits and a new file, so there is something to pick from.
    prepare: async ({ repoPaths }) => {
      const repo = repoPaths['stash-picking']
      await writeFile(join(repo, 'alpha.txt'), 'alpha v3 — a fix worth keeping out of the stash\n')
      await writeFile(join(repo, 'beta.txt'), 'beta v3 — half-finished, stash this one\n')
      await writeFile(join(repo, 'src/gamma.txt'), 'gamma v3 — experiment, stash it\n')
      await writeFile(join(repo, 'epsilon-untracked.txt'), 'a brand new file the stash can capture\n')
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['stash-picking']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'stash-partial', repoPath: p }), repo)
      await page.waitForTimeout(800)
    }
  },
  {
    // Tag creation — lightweight / annotated / signed, and whether to push.
    out: 'create-tag',
    repos: ['tags-and-releases'],
    themes: ['dark'],
    appTheme: 'dracula',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['tags-and-releases']
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'create-tag', repoPath: p }), repo)
      await page.waitForTimeout(700)
    }
  },
  {
    // Branch comparison, all changes — the commits unique to each side, the
    // file list and one file's diff, as a page of the repository. Branch names come from
    // the loaded repo so the shot survives scenario edits.
    out: 'branch-compare',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      await openCompareShot(page, repoPaths['octopus-merge'], 'all')
    }
  },
  {
    // The same comparison by commit: one commit's files and diff.
    out: 'branch-compare-commit',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      await openCompareShot(page, repoPaths['octopus-merge'], 'commit')
    }
  },
  {
    // Preview a pull request locally, as a page of the repository: the open
    // pull requests the host reported (seeded here — the playground has no
    // host), one chosen and resolved against the refs/pull/<n>/head the
    // scenario's origin publishes, and pr/3 as an earlier preview.
    out: 'pr-preview',
    repos: ['pr-preview'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['pr-preview']
      await page.evaluate((p) => {
        const s = window.__shot
        const pr = (id, title, author, sourceBranch, ci, extra) => ({
          id, title, author, sourceBranch, targetBranch: 'main', url: `https://example.com/pull/${id}`,
          isDraft: false, ci, ...extra
        })
        s.repo.getState().patch(p, {
          prs: [
            pr(12, 'Export notes as Markdown', 'dana', 'export-markdown', 'pending', {}),
            pr(7, 'Search notes by title', 'bruno', 'search', 'success', { headRepo: 'bruno/notes-app' }),
            pr(3, 'Sort notes by title', 'ana', 'sort-notes', 'failure', { isDraft: true })
          ]
        })
        s.settings.getState().openPageTab({ type: 'pr-preview', repoPath: p, number: 7, remote: 'origin' })
      }, repo)
      await page.waitForTimeout(1500)
    }
  },
  {
    // The diverged-branch guard: the dialog that appears instead of silently
    // picking a strategy when local and remote have both moved.
    out: 'diverged-checkout',
    repos: ['diverged-checkout'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => {
        window.__shot.ui.getState().openModal({
          kind: 'diverged-checkout',
          localName: 'feature/pricing',
          fullName: 'origin/feature/pricing',
          ahead: 3,
          behind: 5,
          onResolve: () => {}
        })
      })
      await page.waitForTimeout(600)
    }
  },
  {
    // The ahead-only guard: asked for the remote branch, but the local copy
    // carries commits the remote has never seen.
    out: 'ahead-checkout',
    repos: ['diverged-checkout'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => {
        window.__shot.ui.getState().openModal({
          kind: 'ahead-checkout',
          localName: 'feature/pricing',
          fullName: 'origin/feature/pricing',
          ahead: 3,
          onKeepLocal: () => {},
          onReset: () => {}
        })
      })
      await page.waitForTimeout(600)
    }
  },
  {
    // Settings → Profile & identity: the header card, the git identity (the
    // playground repository commits as its own made-up "Playground" author, so
    // the apply hint shows fake data), and the connected accounts summary — the
    // seeded profile holds no token, so every host reads Not connected.
    out: 'settings-profiles',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'profile' }))
      await page.waitForTimeout(600)
    }
  },
  {
    // Open repository: the screen the tab strip's "+" and ⌘T lead to.
    out: 'open-repository',
    repos: ['octopus-merge'],
    recents: ['stacked-branches', 'absorb', 'conflict-radar'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.ui.getState().setLauncherOpen(true))
      await page.locator('.welcome-card-group').waitFor()
      await page.waitForTimeout(800)
    }
  },
  {
    // Importing a settings file from another machine: profiles and preferences
    // come, repositories only through a path translation. The file is a made-up
    // Mac export; its paths are translated onto the capture's demo folder of
    // playground links, so no path of this machine is shown.
    out: 'settings-import',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      const from = '/Users/dev/Workspace'
      const names = ['octopus-merge', 'stacked-branches', 'absorb', 'attributes', 'bisect-bug', 'branch-grouping', 'legacy-billing', 'old-prototype']
      const repos = names.map((name) => ({ path: `${from}/${name}`, name }))
      await page.evaluate(({ repos, from }) => {
        const tab = { id: 'imp-tab', kind: 'repos', name: 'Work', repos, activeRepoPath: repos[0].path }
        const settings = {
          profiles: [
            { id: 'p-work', name: 'Work' },
            { id: 'p-personal', name: 'Personal' },
            { id: 'p-oss', name: 'Open source' },
            // Same name as the demo's own profile, under another id: shows "Update".
            { id: 'p-octo-linux', name: 'Octocat' }
          ],
          activeProfileId: 'p-work',
          theme: 'githuttbr',
          language: 'en',
          tabs: [tab],
          activeTabId: 'imp-tab',
          recentRepos: repos,
          favouriteRepos: [repos[0].path, repos[1].path],
          repoAliases: { [repos[0].path]: 'mobile-app' },
          repoScanRoots: [{ path: from, depth: 2 }],
          terminalShell: '/bin/zsh',
          defaultOpenApp: { name: 'Code', path: '/Applications/Visual Studio Code.app' }
        }
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'data' })
        window.__shot.ui.getState().openDialog({ kind: 'settings-import', settings, bundle: null })
      }, { repos, from })
      const parts = page.locator('.import-part input[type="checkbox"]')
      await parts.nth(2).waitFor()
      await page.waitForTimeout(600)
      if (!(await parts.nth(2).isChecked())) await parts.nth(2).click()
      // "In the file" is editable too; "On this computer" is the second field.
      const to = page.locator('.import-remap-input').nth(1)
      await to.waitFor()
      await to.fill('/tmp/githuttbr-demo')
      await page.waitForTimeout(900)
    }
  },
  {
    // Settings → Data → Export: the same four parts as the import, chosen
    // before the file is written. "Another computer" ticks Profiles and
    // Preferences — the green note says the file names no path of this
    // machine — and the manifest lists what goes in and what is left out.
    // Counts come from the capture's own settings; the dialog shows no path.
    out: 'settings-export',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => {
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'data' })
        window.__shot.ui.getState().openDialog({ kind: 'settings-export' })
      })
      const preset = page.locator('.export-preset').nth(1)
      await preset.waitFor()
      await preset.click()
      await page.locator('.export-manifest').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // Avatar from a repository: a mobile project bound to the profile, whose
    // icons are drawn here — real PNGs, no machine data — laid out the way an
    // iOS + Android project keeps them, dependencies and smaller sizes included.
    out: 'profile-avatar-repo',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      const root = join(tmpdir(), 'githuttbr-demo-mobile')
      rmSync(root, { recursive: true, force: true })
      mkdirSync(root, { recursive: true })
      execFileSync('git', ['init', '-q', '-b', 'main', root])
      const png = await page.evaluate(() => {
        const draw = (from, to, round) => {
          const c = document.createElement('canvas')
          c.width = c.height = 256
          const g = c.getContext('2d')
          const grad = g.createLinearGradient(0, 0, 256, 256)
          grad.addColorStop(0, from)
          grad.addColorStop(1, to)
          g.fillStyle = grad
          if (round) {
            g.beginPath()
            g.arc(128, 128, 120, 0, Math.PI * 2)
            g.fill()
          } else g.fillRect(0, 0, 256, 256)
          g.fillStyle = '#ffffff'
          g.beginPath()
          g.moveTo(72, 180)
          g.lineTo(128, 72)
          g.lineTo(184, 180)
          g.closePath()
          g.fill()
          g.fillStyle = from
          g.beginPath()
          g.arc(128, 152, 18, 0, Math.PI * 2)
          g.fill()
          return c.toDataURL('image/png').split(',')[1]
        }
        return {
          app: draw('#0ea5e9', '#6366f1', false),
          ios: draw('#22c1ee', '#5b5ff0', false),
          android: draw('#0ea5e9', '#0284c7', true),
          logo: draw('#6366f1', '#a855f7', true),
          dep: draw('#94a3b8', '#64748b', false)
        }
      })
      const put = (file, data) => {
        mkdirSync(dirname(join(root, file)), { recursive: true })
        writeFileSync(join(root, file), typeof data === 'string' ? Buffer.from(data, 'base64') : data)
      }
      put('Resources/icon.png', png.app)
      for (const size of ['Icon-20.png', 'Icon-60@3x.png', 'Icon-1024.png'])
        put(`ios/MyApp/Images.xcassets/AppIcon.appiconset/${size}`, png.ios)
      put('android/app/src/main/res/mipmap-mdpi/ic_launcher.png', png.android)
      put('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', png.android)
      put('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', Buffer.from('<adaptive-icon/>\n'))
      put('assets/images/logo.png', png.logo)
      put('ios/Pods/SomeKit/Assets/icon.png', png.dep)
      await page.evaluate((path) => {
        window.__shot.settings.getState().update((s) => ({
          ...s,
          repoProfiles: { ...s.repoProfiles, [path]: s.activeProfileId },
          repoAliases: { ...s.repoAliases, [path]: 'my-app' }
        }))
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'profile' })
      }, root)
      await page.click('.settings-profile-avatar-btn')
      // The suggestion appears on "Automatic"; "Choose another" opens the list.
      const suggestion = page.locator('.repo-avatar-suggest')
      await suggestion.waitFor()
      await suggestion.locator('button').nth(1).click()
      await page.locator('.repo-avatar-candidate').first().waitFor()
      await page.locator('.repo-avatar-thumb img').first().waitFor()
      await page.evaluate(() => document.querySelector('.profile-avatar-settings')?.scrollIntoView({ block: 'start' }))
      await page.waitForTimeout(500)
    }
  },
  {
    // A profile's AI as one line — general or its own, what answers, and the
    // way to the AI page, where all of its options live.
    out: 'settings-profile-ai',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'profile' }))
      await page.waitForTimeout(400)
      // The block is now the last thing on the Profile page, so the page can only
      // scroll far enough to show it at the bottom.
      await page.evaluate(() => {
        document.querySelector('.settings-ai-mode')?.scrollIntoView({ block: 'end' })
      })
      await page.waitForTimeout(400)
    }
  },
  {
    // Editing a profile the app is not using: the amber band, and Connected accounts
    // naming that profile on the link button — the moment accounts went astray.
    out: 'settings-profile-band',
    repos: ['octopus-merge'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => {
        const st = window.__shot.settings.getState()
        const inUse = st.settings.activeProfileId
        st.addProfile('Work')
        st.setActiveProfile(inUse)
        window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'integrations' })
      })
      const picker = page.locator('.settings-profile-bar select')
      await picker.waitFor()
      const work = await picker.locator('option', { hasText: 'Work' }).getAttribute('value')
      await picker.selectOption(work)
      await page.waitForTimeout(600)
    }
  },
  {
    // Profile avatar — an icon picked over the generated face, so the shot shows
    // the source switch, the icon grid and the colours. The seeded profile has
    // no integration, so "From integration" is the disabled one, as it should be.
    out: 'profile-avatar',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate(() =>
        window.__shot.settings.getState().update((s) => ({
          ...s,
          profiles: s.profiles.map((p, i) => (i === 0 ? { ...p, avatar: { source: 'icon', icon: 'rocket', color: '#0ea5e9' } } : p))
        }))
      )
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'profile' }))
      // The editor stays closed until the profile picture opens it.
      await page.click('.settings-profile-avatar-btn')
      await page.waitForTimeout(600)
    }
  },
  {
    // Secure share — an encrypted bundle of settings/vault entries for another
    // machine.
    out: 'secure-share',
    repos: ['secure-share'],
    themes: ['dark'],
    appTheme: 'midnight',
    // The export lists the vault section it can pack, which needs the keychain.
    keychain: true,
    drive: async (page, repoPaths) => {
      const repo = repoPaths['secure-share']
      await page.evaluate(
        (p) => window.__shot.ui.getState().openModal({ kind: 'secure-share', repoPath: p, initialMode: 'export' }),
        repo
      )
      await page.waitForTimeout(700)
    }
  },
  {
    // The whole-workspace variant of the same bundle.
    out: 'secure-workspace',
    repos: ['workspace-share'],
    themes: ['light'],
    keychain: true,
    drive: async (page) => {
      await page.evaluate(() => window.__shot.ui.getState().openModal({ kind: 'secure-workspace', initialMode: 'export' }))
      await page.waitForTimeout(700)
    }
  },
  {
    // Pinned branches — the sidebar with favourites held at the top.
    out: 'pinned-branches',
    repos: ['pinned-branches'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['pinned-branches']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(700)
    }
  },
  {
    // An empty repository — what Getting started actually opens on.
    out: 'empty-repo',
    repos: ['empty-repo'],
    themes: ['light'],
    drive: async (page) => {
      await page.waitForTimeout(800)
    }
  },
  {
    // Split terminals — two panels side by side in one group, which is the part
    // a single-pane terminal shot cannot show.
    out: 'terminal-split',
    repos: ['deep-history-monorepo'],
    themes: ['dark'],
    appTheme: 'midnight',
    env: neutralShell(),
    settings: { terminalShell: DEMO_SHELL },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate((p) => {
        const ui = window.__shot.ui.getState()
        if (!ui.terminalOpenByRepo[p]) ui.toggleTerminal(p)
      }, repo)
      await page.waitForTimeout(1400)
      await page.evaluate((p) => {
        const t = window.__shot.terminals.getState()
        const active = t.byRepo[p]?.activeGroupId
        if (active) t.splitGroup(p, active, p)
      }, repo)
      await page.waitForTimeout(1600)
      await page.click('.xterm').catch(() => {})
      await page.keyboard.type('git status -sb')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(900)
    }
  },
  {
    // Secret masking — a .env previewed with its values hidden, which is the
    // security page's central claim.
    out: 'secret-masking',
    repos: ['secrets'],
    themes: ['light'],
    // A .env as long as a real service's, so the masking is shown on a page of
    // values rather than two. Working tree only: the preview reads the file.
    prepare: async ({ repoPaths }) => {
      await appendFile(join(repoPaths['secrets'], '.env'), SECRETS_ENV_TAIL)
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['secrets']
      await page.evaluate((p) => {
        window.__shot.ui.getState().setFileView({ repoPath: p, file: '.env', source: { type: 'tree' }, mode: 'file' })
      }, repo)
      await page.waitForTimeout(900)
    }
  },
  {
    // Worktrees and submodules — the two sidebar sections that only have
    // something in them in a repo set up for it.
    out: 'worktrees',
    repos: ['submodules-worktrees'],
    themes: ['light'],
    // Room in the sidebar for the section this shot is about.
    settings: { sidebarHideEmpty: true },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['submodules-worktrees']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      // Both sections are defaultOpen={false} and their open state is local
      // component state, so it has to be clicked open. Sections share one class
      // — the title is what tells them apart.
      await openSections(page, ['WORKTREES', 'SUBMODULES'])
      await page.waitForTimeout(900)
    }
  },
  {
    // A linked worktree opened as its own tab beside the main repository: the
    // fork icon tells the two apart, and the tab's menu offers the main one.
    // Opened without a worktreeRoot tag, as Open repository would, so the
    // shot also proves the icon comes from git, not from how it was opened.
    out: 'worktree-tab',
    repos: ['submodules-worktrees'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['submodules-worktrees']
      await page.evaluate(
        (p) =>
          window.__shot.settings
            .getState()
            .openRepoTab({ path: `${p}.wt-release`, name: 'submodules-worktrees · release/1.x' }),
        repo
      )
      await page.waitForTimeout(1200)
      await page.locator('.tab', { hasText: 'release/1.x' }).first().click({ button: 'right' })
      await page.waitForTimeout(500)
    }
  },
  {
    // Worktree care — uncommitted work and commits ahead, a lock, a missing
    // folder with the "forget" eraser in the header. Each row's counts come
    // from a git status inside that worktree, so give them time to land.
    out: 'worktree-care',
    repos: ['worktree-care'],
    themes: ['dark'],
    // Room in the sidebar for the section this shot is about.
    settings: { sidebarHideEmpty: true },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['worktree-care']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await openSections(page, ['WORKTREES'])
      await page.waitForTimeout(1200)
    }
  },
  {
    // Submodule states — behind, modified, uninitialised, each with its badge.
    out: 'submodule-states',
    repos: ['submodule-states'],
    themes: ['dark'],
    // Room in the sidebar for the section this shot is about.
    settings: { sidebarHideEmpty: true },
    appTheme: 'nord',
    drive: async (page, repoPaths) => {
      const repo = repoPaths['submodule-states']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await openSections(page, ['SUBMODULES'])
      await page.waitForTimeout(900)
    }
  },
  {
    // Subfolders inside a group tab: repositories filed into nested folders
    // rather than one flat list.
    out: 'nested-folders',
    kind: 'group',
    repos: ['nested-folders', 'octopus-merge', 'merge-conflict', 'code-search', 'insights'],
    groupLanding: true,
    themes: ['light'],
    drive: async (page, repoPaths) => {
      await page.evaluate((paths) => {
        const store = window.__shot.settings
        // The zustand state wraps the settings object — tabs live under
        // `.settings`, not at the top level.
        const tabs = () => store.getState().settings.tabs ?? []
        const foldersOf = (id) => tabs().find((t) => t.id === id)?.folders ?? []
        const tab = tabs().find((t) => t.kind === 'group')
        if (!tab) return

        // Build a small tree, then file the repos into it — the point of the
        // shot is the nesting, which empty folders cannot show. `update` sets
        // state synchronously, so each folder is readable straight after.
        store.getState().createFolder(tab.id, 'Services', null)
        store.getState().createFolder(tab.id, 'Frontend', null)
        const services = foldersOf(tab.id).find((f) => f.name === 'Services')
        const frontend = foldersOf(tab.id).find((f) => f.name === 'Frontend')
        if (services) {
          store.getState().createFolder(tab.id, 'Internal', services.id)
          store.getState().moveRepoToFolder(tab.id, paths['octopus-merge'], services.id)
          store.getState().moveRepoToFolder(tab.id, paths['merge-conflict'], services.id)
        }
        if (frontend) store.getState().moveRepoToFolder(tab.id, paths['code-search'], frontend.id)
      }, repoPaths)
      await page.waitForTimeout(1000)
    }
  },
  {
    // New group dialog: name and colour asked together, colour preselected.
    out: 'new-group-dialog',
    repos: ['octopus-merge'],
    themes: ['dark'],
    drive: async (page) => {
      await page.evaluate(() =>
        window.__shot.ui.getState().openModal({ kind: 'new-group', onCreate: () => {} })
      )
      await page.waitForSelector('.group-color-swatches')
      await page.keyboard.type('Services')
      await page.waitForTimeout(400)
    }
  },
  {
    // Group chip menu: the colour row sits in the menu, Ungroup below it.
    out: 'group-color-menu',
    kind: 'group',
    repos: ['octopus-merge', 'merge-conflict'],
    themes: ['dark'],
    drive: async (page) => {
      await page.click('.tab-group-chip', { button: 'right' })
      await page.waitForSelector('.context-menu')
      await page.waitForTimeout(400)
    }
  },
  {
    // Repository-scoped context menu — same entries on a grouped chip as on a
    // standalone tab. Alias, worktrees, copy, GitHub, terminal, reveal, editor,
    // remove.
    out: 'repo-context-menu',
    kind: 'group',
    repos: ['octopus-merge', 'merge-conflict'],
    themes: ['dark'],
    drive: async (page) => {
      await page.click('.tab.in-group', { button: 'right' })
      await page.waitForSelector('.context-menu')
      await page.waitForTimeout(400)
    }
  },
  {
    // A standalone repository tab's menu ends in Close this repo and Close
    // others instead of Remove. Three tabs, so Close others has work to do.
    out: 'repo-tab-close-others',
    repos: ['octopus-merge', 'merge-conflict', 'code-search'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      await page.evaluate((paths) => {
        const extra = ['merge-conflict', 'code-search'].map((name) => ({
          id: `shot-${name}`,
          kind: 'repo',
          name,
          repos: [{ path: paths[name], name }],
          activeRepoPath: paths[name]
        }))
        window.__shot.settings.getState().update((s) => ({ ...s, tabs: [...s.tabs, ...extra] }))
      }, repoPaths)
      await page.waitForTimeout(1200)
      await page.click('.tab:has-text("merge-conflict")', { button: 'right' })
      await page.waitForSelector('.context-menu')
      await page.waitForTimeout(400)
    }
  },
  {
    // Toolbar repository dropdown — right-click a row for the same repository
    // menu as a tab chip. The picker stays open behind the menu on purpose.
    out: 'repo-dropdown-context-menu',
    kind: 'group',
    repos: ['octopus-merge', 'merge-conflict'],
    themes: ['dark'],
    drive: async (page) => {
      await page.click('.repo-pill[aria-haspopup="listbox"]')
      await page.waitForSelector('.repo-picker-popover')
      await page.click('.repo-picker-popover .branch-picker-item', { button: 'right' })
      await page.waitForSelector('.context-menu')
      await page.waitForTimeout(400)
    }
  },
  {
    // Branch grouping — slash-separated prefixes folded into a tree.
    out: 'branch-grouping',
    repos: ['branch-grouping'],
    themes: ['light'],
    // Room in the sidebar for the section this shot is about.
    settings: { sidebarHideEmpty: true },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['branch-grouping']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(900)
    }
  },
  {
    // The one sidebar filter at work: every section narrowed at once, headers
    // counting "matched of total", the empty ones folded into the line at the
    // bottom, and a branch row hovered to show its Checkout / Create PR actions.
    out: 'sidebar-filter',
    repos: ['branch-grouping'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['branch-grouping']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(700)
      await page.fill('.sb-filter input', 'pay')
      await page.waitForTimeout(700)
      await page.hover('.sidebar [data-kbkind="local"][data-kbid="feature/payments/stripe"]').catch(() => {})
      await page.waitForTimeout(400)
    }
  },
  {
    // Status badges on the project tree: which files are modified, added or
    // ignored, without leaving the file browser.
    out: 'tree-badges',
    repos: ['tree-badges'],
    themes: ['light'],
    drive: async (page) => {
      // Files tab — the tree lives beside the preview pane.
      await page.click('.sb-tabs .sb-tab:nth-child(2)').catch(() => {})
      await page.waitForTimeout(900)
    }
  },
  {
    // Push branches…: every state the dialog tells apart, from a scenario that
    // builds them against a local bare remote — ahead, new, up to date, behind,
    // diverged, and one tracking a branch of another name (unticked, with its warning).
    out: 'push-branches',
    repos: ['multi-branch-push'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['multi-branch-push']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(600)
      await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'push-branches', repoPath: p }), repo)
      await page.locator('.push-branch-row').first().waitFor()
      // The list scrolls: bring the tracks-another-name row, with its choice, fully into view.
      await page.locator('.push-branch-row[data-branch="release/2.4"]').scrollIntoViewIfNeeded()
      await page.waitForTimeout(500)
    }
  },
  {
    // The cleanup page's Worktrees section: merged pull requests still checked
    // out in linked worktrees — two ticked with their branches, one keeping a
    // branch with an unpushed commit, one held by uncommitted changes, one
    // locked — and Forget for the folder deleted by hand.
    out: 'branch-cleanup-worktrees',
    repos: ['worktree-cleanup'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['worktree-cleanup']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(600)
      await page.evaluate(
        (p) => window.__shot.settings.getState().openPageTab({ type: 'branch-cleanup', repoPath: p }),
        repo
      )
      await page.locator('.wtc-row').first().waitFor()
      // No worktree opened in the inspector: it prints the worktree's real folder,
      // which git keeps as the machine's absolute path — the demo symlinks only
      // cover the repositories themselves.
      await page.waitForTimeout(600)
    }
  },
  {
    // Clean up local branches, the repository page: the squash check run so the
    // squash-merged PR is ticked, stale branches listed, and the first row — the
    // unpushed work, held back — selected, its inspector saying why.
    out: 'branch-cleanup',
    repos: ['branch-cleanup'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['branch-cleanup']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(600)
      await page.evaluate(
        (p) => window.__shot.settings.getState().openPageTab({ type: 'branch-cleanup', repoPath: p }),
        repo
      )
      await page.locator('.bcp-row').first().waitFor()
      await page.locator('.branch-cleanup-include-stale').check()
      // The opt-in squash check: the squash-merged PR earns its chip and its tick.
      await page.locator('.branch-cleanup-squash-btn').click()
      await page.locator('.bcp-chip.cleanup-squash').first().waitFor()
      await page.locator('.bcp-row[data-branch="wip/export-csv"]').click()
      await page.locator('.bcp-lost .bcp-commit').first().waitFor()
      await page.waitForTimeout(500)
    }
  },
  {
    // The cleanup's confirm with work that exists only here ticked by hand: the
    // three counts, the red box naming the branch and its commits, the git it
    // amounts to.
    out: 'branch-cleanup-confirm',
    repos: ['branch-cleanup'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['branch-cleanup']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(600)
      await page.evaluate(
        (p) => window.__shot.settings.getState().openPageTab({ type: 'branch-cleanup', repoPath: p }),
        repo
      )
      await page.locator('.bcp-row').first().waitFor()
      await page.locator('.branch-cleanup-squash-btn').click()
      await page.locator('.bcp-chip.cleanup-squash').first().waitFor()
      await page.locator('.bcp-row[data-branch="wip/export-csv"] input[type="checkbox"]').check()
      await page.locator('.branch-cleanup-submit').click()
      await page.locator('.bcp-confirm').waitFor()
      await page.waitForTimeout(500)
    }
  },
  {
    // A force-push that would rewrite what the remote has: the guard fires
    // before anything leaves the machine.
    out: 'force-push-guard',
    repos: ['force-push'],
    themes: ['dark'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['force-push']
      await page.evaluate((p) => window.__shot.repo.getState().select(p, { type: 'wip' }), repo)
      await page.waitForTimeout(600)
      // The copy here is the reference locale's real guard text
      // (`confirm.protectedForcePush.*` / `confirm.forcePush.ok`) with {branch}
      // filled in. Inventing wording would put a dialog in the handbook that
      // nobody can find in the app.
      await page.evaluate(() => {
        window.__shot.ui.getState().openModal({
          kind: 'confirm',
          title: 'Force-push a protected branch?',
          message:
            '"main" is a protected branch. Force-pushing rewrites history others may have pulled. Continue?',
          confirmLabel: 'Force push',
          danger: true,
          onConfirm: () => {}
        })
      })
      await page.waitForTimeout(600)
    }
  },
  {
    // Git flow: the layout, starting a branch, and finishing the release branch.
    out: 'gitflow',
    repos: ['gitflow'],
    themes: ['dark'],
    prepare: async ({ repoPaths, run }) => {
      // Sit on the release branch, so the dialog shows the finish half too.
      await run('git', ['-C', repoPaths['gitflow'], 'checkout', '-q', 'release/1.1.0'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['gitflow']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'gitflow', repoPath: r }), repo)
      await page.waitForSelector('.gf-map')
      await page.waitForTimeout(800)
    }
  },
  {
    // The same release finished through the host: push, then two pull requests.
    out: 'gitflow-finish-pr',
    repos: ['gitflow'],
    themes: ['dark'],
    prepare: async ({ repoPaths, run }) => {
      await run('git', ['-C', repoPaths['gitflow'], 'checkout', '-q', 'release/1.1.0'])
    },
    clipTo: '.gf-finish',
    clipPad: 16,
    drive: async (page, repoPaths) => {
      const repo = repoPaths['gitflow']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'gitflow', repoPath: r }), repo)
      await page.waitForSelector('.gf-finish')
      await page.locator('.gf-finish .cis-seg-btn').nth(1).click()
      await page.waitForTimeout(500)
    }
  },
  {
    // First visit: the layout to set up, with the names it will produce.
    out: 'gitflow-setup',
    repos: ['gitflow'],
    themes: ['dark'],
    prepare: async ({ repoPaths, run }) => {
      const r = repoPaths['gitflow']
      for (const key of ['gitflow.branch.master', 'gitflow.branch.develop']) {
        await run('git', ['-C', r, 'config', '--unset', key], { allowFail: true })
      }
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['gitflow']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'gitflow', repoPath: r }), repo)
      await page.waitForSelector('.gf-setup')
      await page.waitForTimeout(600)
    }
  },
  {
    // Subtrees: a vendored directory, discovered from history.
    out: 'subtree',
    repos: ['subtree'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['subtree']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'subtree', repoPath: r }), repo)
      await page.waitForTimeout(800)
    }
  },
  {
    // The Tools menu, open: everything ⌘K reaches that belongs to a repository,
    // with the long tail folded into groups.
    out: 'tools-menu',
    repos: ['deep-history-monorepo'],
    themes: ['light'],
    drive: async (page) => {
      // The button is the one carrying the tools label; click it and let the
      // context menu settle before the shot.
      await page.locator('.tool-btn.split', { hasText: 'Tools' }).click()
      await page.waitForTimeout(700)
    }
  },
  {
    // Replace & graft: an existing graft, and the form that made it.
    out: 'replace',
    repos: ['deep-history-monorepo'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['deep-history-monorepo']
      // Idempotent: re-runs would otherwise stack replacements.
      await run('bash', ['-c', `cd "${repo}" && git replace -l | xargs -r git replace -d`], { allowFail: true })
      await run('bash', ['-c', `cd "${repo}" && git replace --graft HEAD~5`], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'replace', repoPath: r }), repo)
      await page.waitForTimeout(1200)
    }
  },
  {
    // Credential helpers. Points git at a throwaway HOME: the real one holds
    // this machine's global config and, possibly, a live ~/.git-credentials —
    // neither belongs in a screenshot.
    out: 'credentials',
    repos: ['multi-remote'],
    themes: ['light'],
    env: { HOME: DEMO_HOME },
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['multi-remote']
      await rm(DEMO_HOME, { recursive: true, force: true })
      await mkdir(DEMO_HOME, { recursive: true })
      await writeFile(
        join(DEMO_HOME, '.gitconfig'),
        ['[user]', '\tname = Octocat', '\temail = octocat@example.com', '[credential]', '\thelper = osxkeychain', ''].join('\n')
      )
      // Two fake entries, so the plaintext warning has something to count.
      await writeFile(
        join(DEMO_HOME, '.git-credentials'),
        'https://octocat:not-a-real-token@example.com\nhttps://octocat:also-fake@git.example.org\n'
      )
      await run('git', ['-C', repo, 'remote', 'set-url', 'origin', 'https://github.com/example/demo.git'], {
        allowFail: true
      })
      await run('git', ['-C', repo, 'config', '--local', 'credential.https://github.com.username', 'octocat'], {
        allowFail: true
      })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['multi-remote']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'credentials', repoPath: r }), repo)
      await page.waitForTimeout(1200)
    }
  },
  {
    // .gitattributes: the rules a repository already carries, the presets, and
    // the clean/smudge filter dry run. Points git at a throwaway HOME so this
    // machine's global config (a real git-lfs filter, say) stays out of frame.
    out: 'attributes',
    repos: ['attributes'],
    themes: ['light'],
    env: { HOME: DEMO_HOME },
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['attributes']
      await rm(DEMO_HOME, { recursive: true, force: true })
      await mkdir(DEMO_HOME, { recursive: true })
      // A tracked secret-looking file gives the filter dry run something real
      // to test against.
      await writeFile(join(repo, 'deploy.secret'), 'api_key=demo-not-a-real-key\n')
      await run('git', ['-C', repo, 'add', 'deploy.secret'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['attributes']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'attributes', repoPath: r }), repo)
      await page.waitForTimeout(1200)
      // Fill the filter form and run the dry run, so the shot shows the
      // roundtrip verdict — the point of the feature.
      await page.fill('input[placeholder="*.secret"]', '*.secret')
      await page.fill('input[placeholder="vault"]', 'vault')
      await page.fill('input[placeholder*="clean command"]', "sed 's/api_key=.*/api_key=REDACTED/'")
      await page.click('button:has-text("Dry run")')
      await page.waitForTimeout(900)
      await page.evaluate(() => {
        document.querySelector('.attrs-check')?.scrollIntoView({ block: 'center' })
      })
      await page.waitForTimeout(300)
    }
  },
  {
    // The stale-driver badge: a converter an AppImage build of 4.37 wrote into
    // .git/config, pointing at a per-launch /tmp mount that no longer exists.
    // The path is fake and never created — the badge is decided from the
    // string alone. A healthy driver sits beside it for contrast.
    out: 'attributes-stale-driver',
    repos: ['attributes'],
    themes: ['light'],
    env: { HOME: DEMO_HOME },
    // The whole dialog is already the `attributes` shot; this one is the badge.
    clipTo: '.attrs-section:has(.attrs-driver)',
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['attributes']
      await rm(DEMO_HOME, { recursive: true, force: true })
      await mkdir(DEMO_HOME, { recursive: true })
      const stale = '"/tmp/.mount_GitcitXYZ/resources/cli/githuttbr-textconv"'
      await run('git', ['-C', repo, 'config', '--local', 'diff.word.textconv', stale])
      await run('git', ['-C', repo, 'config', '--local', 'diff.pdf.textconv', 'pdftotext -layout - -'])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['attributes']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'attributes', repoPath: r }), repo)
      await page.waitForTimeout(1200)
      await page.evaluate(() => {
        document.querySelector('.attrs-driver')?.scrollIntoView({ block: 'center' })
      })
      await page.waitForTimeout(300)
    }
  },
  {
    // Automated bisect: the command box mid-run, with git's output streaming.
    out: 'bisect-run',
    repos: ['bisect-bug'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['bisect-bug']
      await run('git', ['-C', repo, 'bisect', 'reset'], { allowFail: true })
      // Seed the range so the dialog opens on the narrowing step, where the
      // automation lives. The last-known-good commit is found by its subject,
      // since fixture shas change every time the playground is regenerated.
      await run('bash', [
        '-c',
        `cd "${repo}" && git bisect start && git bisect bad && ` +
          `git bisect good "$(git log --format=%H -1 --grep='feat: discount function')"`
      ])
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['bisect-bug']
      await page.evaluate((r) => window.__shot.settings.getState().openPageTab({ type: 'bisect', repoPath: r }), repo)
      await page.waitForTimeout(900)
      await page.locator('.bisect-auto-row .modal-input').fill('npm test')
      await page.waitForTimeout(600)
    }
  },
  {
    // Object explorer: main's commit — the trail from the branch, what it points
    // to, who made it, and where a commit sits in the model.
    out: 'objects',
    repos: ['object-model'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['object-model']
      await page.evaluate((r) => window.__shot.settings.getState().openPageTab({ type: 'objects', repoPath: r }), repo)
      await page.locator('.obj-pointer').first().waitFor()
      await page.waitForTimeout(800)
    }
  },
  {
    // Object explorer: walked from the commit into src/ — every kind of tree
    // entry, its mode spelled out.
    out: 'objects-tree',
    repos: ['object-model'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['object-model']
      await page.evaluate((r) => window.__shot.settings.getState().openPageTab({ type: 'objects', repoPath: r }), repo)
      await page.locator('.obj-pointer').first().click()
      await page.locator('.obj-row', { hasText: 'src/' }).click()
      await page.locator('.obj-row', { hasText: 'ui-kit' }).waitFor()
      // The pointer would leave the first row in its hover tint.
      await page.mouse.move(5, 5)
      await page.waitForTimeout(800)
    }
  },
  {
    // Object explorer: one step further, the blob — and the tree that named it.
    out: 'objects-blob',
    repos: ['object-model'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['object-model']
      await page.evaluate((r) => window.__shot.settings.getState().openPageTab({ type: 'objects', repoPath: r }), repo)
      await page.locator('.obj-pointer').first().click()
      await page.locator('.obj-row', { hasText: 'src/' }).click()
      await page.locator('.obj-row', { hasText: 'app.ts' }).click()
      await page.locator('.obj-named').waitFor()
      await page.mouse.move(5, 5)
      await page.waitForTimeout(800)
    }
  },
  {
    // Merge options: the switches, with the git command they build underneath.
    out: 'merge-options',
    repos: ['merge-conflict'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['merge-conflict']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['merge-conflict']
      await page.evaluate(
        (r) => window.__shot.ui.getState().openModal({ kind: 'merge-options', repoPath: r, source: 'feature' }),
        repo
      )
      await page.waitForTimeout(500)
      // Set the two options the page is really about, so the command line below
      // shows something worth reading.
      await page.selectOption('.mergeopt-modal select >> nth=1', 'ours')
      await page.selectOption('.mergeopt-modal select >> nth=2', 'change')
      await page.waitForTimeout(600)
    }
  },
  {
    // The commits behind a conflict — `git log --merge`, per side.
    out: 'conflict-why',
    repos: ['merge-conflict'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['merge-conflict']
      await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
      await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
      await run('git', ['-C', repo, 'merge', 'feature'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['merge-conflict']
      await page.evaluate((repoPath) => {
        const s = window.__shot
        const file = s.repo.getState().repos[repoPath]?.status?.conflicted?.[0]?.path
        s.repo.getState().select(repoPath, { type: 'wip' })
        if (file) s.ui.getState().setConflictView({ repoPath, file })
      }, repo)
      // A background refresh remounts the resolver and closes the strip again,
      // so keep asking until it stays open rather than guessing at a delay.
      await page.waitForTimeout(1500)
      await page.locator('.conflict-global-actions .btn.tiny').first().click()
      await page.waitForSelector('.conflict-why', { timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(1600)

    }
  },
  {
    // Maintenance: the size readout only says something with all three kinds of
    // object present, so the prepare step abandons a commit and expires the
    // reflog to make some genuinely unreachable.
    out: 'maintenance',
    repos: ['deep-history-monorepo'],
    themes: ['light'],
    prepare: async ({ repoPaths, run }) => {
      const repo = repoPaths['deep-history-monorepo']
      await run('git', ['-C', repo, 'reset', '--hard'], { allowFail: true })
      await run('bash', ['-c', `echo "abandoned work" > "${repo}/abandoned.txt"`])
      await run('git', ['-C', repo, 'add', '-A'])
      await run('git', ['-C', repo, 'commit', '-m', 'work that gets abandoned'], { allowFail: true })
      await run('git', ['-C', repo, 'reset', '--hard', 'HEAD~1'], { allowFail: true })
      await run('git', ['-C', repo, 'reflog', 'expire', '--expire=now', '--all'], { allowFail: true })
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'maintenance', repoPath: r }), repo)
      // Counting unreachable objects is a reachability walk; give it time.
      await page.waitForTimeout(2000)
    }
  },
  {
    // Bundling a repository into one file — shown on the range scope, which is
    // the option that needs explaining.
    out: 'export',
    repos: ['tags-and-releases'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['tags-and-releases']
      await page.evaluate(
        (r) => window.__shot.ui.getState().openModal({ kind: 'export', repoPath: r, tab: 'bundle' }),
        repo
      )
      await page.waitForTimeout(500)
      // Pick "A range of commits" — the third radio — so both ref fields show.
      await page.evaluate(() => {
        const radios = document.querySelectorAll('.export-scope input[type=radio]')
        radios[2]?.click()
      })
      await page.waitForTimeout(300)
      // Fill the starting ref, so the shot shows a bundle ready to write rather
      // than a disabled button over an empty field.
      await page.locator('.export-field .refpick-input').first().fill('v1.0.0')
      await page.locator('.export-modal h3').click()
      await page.waitForTimeout(600)
    }
  },
  {
    // Removing untracked files: the dry run, with ignored paths kept apart.
    out: 'clean',
    repos: ['untracked-mess'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['untracked-mess']
      await page.evaluate((r) => window.__shot.ui.getState().openModal({ kind: 'clean', repoPath: r }), repo)
      // The dialog scans and sizes on open; wait for the list rather than the sizes.
      await page.waitForTimeout(1200)
    }
  },
  {
    // Removing a file from history, measured: the damage before agreeing to it.
    out: 'history-purge',
    repos: ['leaked-secret'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['leaked-secret']
      await page.evaluate(
        (r) =>
          window.__shot.ui
            .getState()
            .openModal({ kind: 'history-purge', repoPath: r, initialPath: 'config/credentials.env' }),
        repo
      )
      // The dialog measures on open; give the preview time to land.
      await page.waitForTimeout(1400)
    }
  },
  {
    // The path picker: every path ever committed, heaviest first, deleted ones
    // marked — the thing a file dialog cannot show.
    out: 'history-purge-browse',
    repos: ['leaked-secret'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['leaked-secret']
      await page.evaluate(
        (r) => window.__shot.ui.getState().openModal({ kind: 'history-purge', repoPath: r }),
        repo
      )
      await page.waitForTimeout(500)
      // Press "Browse history" by its label, since the list is loaded on demand.
      await page.evaluate(() => {
        const button = [...document.querySelectorAll('.purge-modal button')].find((b) =>
          /browse|explorar/i.test(b.textContent ?? '')
        )
        button?.click()
      })
      await page.waitForTimeout(1500)
    }
  },
  {
    // SSH keys: the list, and whether the agent is holding each one.
    //
    // Generated into a throwaway directory rather than photographing the real
    // ~/.ssh: a fingerprint and the email in a key comment are exactly the kind
    // of thing that should not end up in documentation. GITHUTTBR_SSH_DIR is only
    // honoured under --shot.
    out: 'ssh-keys',
    repos: ['multi-remote'],
    themes: ['light'],
    env: { GITHUTTBR_SSH_DIR: DEMO_SSH },
    prepare: async ({ run }) => {
      const dir = DEMO_SSH
      await rm(dir, { recursive: true, force: true })
      await mkdir(dir, { recursive: true, mode: 0o700 })
      // -N '' → no passphrase, so generation never waits on a prompt.
      await run('ssh-keygen', ['-q', '-t', 'ed25519', '-C', 'you@example.com', '-N', '', '-f', join(dir, 'id_ed25519')])
      await run('ssh-keygen', ['-q', '-t', 'rsa', '-b', '4096', '-C', 'old-laptop', '-N', '', '-f', join(dir, 'id_rsa')])
    },
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'ssh' }))
      await page.locator('.ssh-key-head').first().click()
      await page.locator('.ssh-key-body').waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // A host tab with several repositories ticked: the batch list replaces the
    // folder-name field. The list is a stubbed `hosting:listRepos`, so the shot
    // never reaches a real account and shows no one's repositories.
    out: 'clone-multi-select',
    repos: ['merge-conflict'],
    themes: ['light'],
    drive: async (page, repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('hosting:listRepos')
        const repo = (name, extra = {}) => ({ name, url: `https://github.com/${name}.git`, ...extra })
        ipcMain.handle('hosting:listRepos', () => [
          repo('studio/api', { private: true }),
          repo('studio/web'),
          repo('studio/worker', { private: true }),
          repo('studio/design-tokens'),
          repo('studio/infra', { private: true }),
          repo('octocat/dotfiles')
        ])
      })
      await page.evaluate(() => window.__shot.settings.getState().update((s) => ({ ...s, lastClonePath: '/home/you/code' })))
      await page.evaluate(() => window.__shot.ui.getState().openModal({ kind: 'clone', onClone: () => {} }))
      await page.locator('.remote-tab', { hasText: 'GitHub' }).click()
      const checks = page.locator('.repo-row-check')
      await checks.first().waitFor()
      for (const i of [0, 1, 2]) await checks.nth(i).check()
      await page.locator('.clone-batch-list').waitFor()
      await page.waitForTimeout(300)
    }
  },
  {
    // The corner tray mid-batch: three clones at different stages, a fourth
    // waiting for a slot. Seeded straight into the clones store — a real clone
    // of a local playground repo is over before a frame could catch it.
    out: 'clone-tray',
    repos: ['merge-conflict'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => {
        const task = (name, progress, extra = {}) => ({
          id: `shot-${name}`, name, url: `https://github.com/studio/${name}.git`, progress,
          queued: false, cancelling: false, attached: false, ...extra
        })
        window.__shot.clones.setState({
          tasks: [
            task('api', { stage: 'receiving', progress: 64, processed: 6400, total: 10000 }),
            task('web', { stage: 'resolving', progress: 91, processed: 910, total: 1000 }),
            task('worker', { stage: 'counting', progress: 0, processed: 0, total: 0 }),
            task('infra', null, { queued: true })
          ]
        })
      })
      await page.locator('.clone-tray-item').nth(3).waitFor()
      await page.waitForTimeout(400)
    }
  },
  {
    // Clone with the Advanced section open: shallow, partial, branch picker.
    out: 'clone-advanced',
    repos: ['merge-conflict'],
    themes: ['light'],
    drive: async (page) => {
      await page.evaluate(() => window.__shot.ui.getState().openModal({ kind: 'clone', onClone: () => {} }))
      await page.waitForTimeout(500)
      await page.evaluate(() => {
        document.querySelector('.clone-advanced-toggle')?.click()
      })
      await page.waitForTimeout(600)
    }
  },
  {
    // The repository's own rules — `.githuttbr.json` and the doctor that checks
    // them. Written in `prepare` rather than shipped in a scenario so the shot
    // shows a mixed verdict on purpose: Node passing, a hooks path and a
    // missing `.env` failing with a repair offered.
    out: 'repo-config',
    repos: ['deep-history-monorepo'],
    themes: ['light'],
    prepare: async ({ repoPaths }) => {
      const repo = repoPaths['deep-history-monorepo']
      await writeFile(join(repo, '.env.example'), 'API_URL=https://staging.example.com\nAPI_TOKEN=replace-me\n')
      await writeFile(
        join(repo, '.githuttbr.json'),
        `${JSON.stringify(
          {
            version: 1,
            protect: ['main', 'release/*'],
            links: {
              tickets: [
                { match: '\\b[A-Z][A-Z0-9]+-\\d+\\b', url: 'https://tracker.example.com/browse/$0', label: 'Jira' }
              ]
            },
            commit: { scopes: ['api', 'web', 'infra'], ticketFromBranch: true, trailers: ['Refs: {ticket}'] },
            requires: {
              node: '>=20',
              hooksPath: '.husky',
              files: [{ path: '.env', from: '.env.example', why: 'API base URL and a dev token' }]
            },
            checklist: { push: ['Run the integration suite against staging'] }
          },
          null,
          2
        )}\n`
      )
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate(
        (p) => window.__shot.ui.getState().openModal({ kind: 'repo-settings', repoPath: p, tab: 'config' }),
        repo
      )
      await page.waitForSelector('.rc-section', { timeout: 10000 })
      // The link preview defaults to a real commit subject from this repo, which
      // carries no ticket key — type one so the preview shows what it is for.
      await page.locator('.rc-preview .rc-input').fill('ABC-451: retry budget is per-request, not per-batch')
      await page.waitForTimeout(900)
    }
  },
  {
    // The Pull requests section of the same tab: the word that links an issue to
    // a pull request. Set to Closes so the shot shows a choice, not the default.
    out: 'repo-config-pr',
    repos: ['deep-history-monorepo'],
    themes: ['light'],
    prepare: async ({ repoPaths }) => {
      const repo = repoPaths['deep-history-monorepo']
      await writeFile(
        join(repo, '.githuttbr.json'),
        `${JSON.stringify(
          {
            version: 1,
            protect: ['main', 'release/*'],
            commit: { scopes: ['api', 'web', 'infra'], ticketFromBranch: true, trailers: ['Refs: {ticket}'] },
            pr: { issueKeyword: 'closes' }
          },
          null,
          2
        )}\n`
      )
    },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['deep-history-monorepo']
      await page.evaluate(
        (p) => window.__shot.ui.getState().openModal({ kind: 'repo-settings', repoPath: p, tab: 'config' }),
        repo
      )
      await page.waitForSelector('#rc-issue-keyword', { timeout: 10000 })
      // Focus the choice (the dialog would otherwise wear the focus ring), then centre its
      // section, so the commit rules above it give context.
      await page.locator('#rc-issue-keyword').focus()
      await page.evaluate(() => document.querySelector('#rc-issue-keyword')?.closest('.rc-section')?.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(600)
    }
  },
  {
    // Todos — the private per-repository checklist. The list with one todo
    // open: this is where a todo is written, filtered and given its detail.
    out: 'todos',
    repos: ['untracked-mess'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['untracked-mess']
      await seedTodos(page, repo)
      await page.waitForTimeout(300)
      await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'todos', repoPath: p }), repo)
      await page.waitForSelector('.todo-row', { timeout: 10000 })
      await page.locator('.todo-row').first().click()
      await page.waitForTimeout(500)
    }
  },
  {
    // `githuttbr --wait` — what git gets instead of vim. Driven through the same
    // IPC payload the shim sends, with a realistic COMMIT_EDITMSG (subject,
    // body, and git's own comment block) so the counter and hints have
    // something true to say.
    out: 'cli-edit',
    repos: ['untracked-mess'],
    themes: ['light'],
    drive: async (page, repoPaths) => {
      const repo = repoPaths['untracked-mess']
      await page.evaluate((p) => {
        const content = [
          'feat(api): return a typed error for an unknown revision.',
          '',
          'Callers were parsing the message to tell "no such commit" from a real',
          'failure. Return null instead so the difference survives the boundary.',
          '',
          '# Please enter the commit message for your changes. Lines starting',
          "# with '#' will be ignored, and an empty message aborts the commit.",
          '#',
          '# On branch main',
          '# Changes to be committed:',
          '#\tmodified:   src/main/git.ts',
          ''
        ].join('\n')
        window.__shot.ui.getState().openModal({
          kind: 'cli-edit',
          file: `${p}/.git/COMMIT_EDITMSG`,
          sentinel: '/tmp/githuttbr-wait.example',
          content
        })
      }, repo)
      await page.waitForSelector('.cliedit-area', { timeout: 10000 })
      await page.waitForTimeout(500)
    }
  },
  {
    // The same repo with nothing open: the three markers that carry the feature
    // when you are not looking for it — tab ring, sidebar section, status chip.
    // A dirty working tree on purpose, so the todo ring reads as *different*
    // from the uncommitted-changes dot sitting next to it.
    out: 'todos-markers',
    repos: ['untracked-mess'],
    themes: ['light'],
    // Room in the sidebar for the section this shot is about.
    settings: { sidebarHideEmpty: true },
    drive: async (page, repoPaths) => {
      const repo = repoPaths['untracked-mess']
      await seedTodos(page, repo)
      // Expand through the store rather than clicking the header: the section's
      // open state is persisted per repo, so this holds whatever it defaulted to.
      await page.evaluate(
        (p) =>
          window.__shot.settings
            .getState()
            .updateRepoLayout(p, (l) => ({ ...l, sidebarExpanded: { ...(l.sidebarExpanded ?? {}), todos: true } })),
        repo
      )
      await page.waitForTimeout(600)
    }
  },
  {
    // A restored tab whose folder has gone. 'my-project' is not a playground
    // repo, so its demo path never exists — the tab opens straight onto the
    // "not found" card with Locate… and Retry, no repo moved on disk.
    out: 'missing-repository',
    repos: ['my-project'],
    themes: ['light'],
    drive: async (page) => {
      await page.waitForSelector('.missing-repository', { timeout: 10000 })
      await page.waitForTimeout(300)
    }
  },
  {
    // Settings → Graph with a value below the range still being typed: the
    // field is flagged, not clamped, until it is left. Typed for real and never
    // blurred — leaving the field would snap it to 50 and lose the state.
    out: 'number-field-range',
    repos: ['octopus-merge'],
    themes: ['light'],
    clipTo: '.settings-page',
    drive: async (page) => {
      await page.evaluate(() => window.__shot.settings.getState().openPageTab({ type: 'settings', page: 'graph' }))
      await page.waitForTimeout(400)
      const input = page
        .locator('.settings-field', { has: page.locator('.settings-field-label', { hasText: 'Initial commits loaded' }) })
        .locator('input')
      await input.scrollIntoViewIfNeeded()
      await input.click()
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.type('20')
      await page.waitForSelector('.number-field-error', { timeout: 5000 })
    }
  },
  {
    // The boot screen for a settings file that does not parse: a hand edit
    // cut off mid-profile. Nothing loads, nothing is overwritten.
    out: 'settings-damaged',
    repos: ['octopus-merge'],
    // Light whatever is asked: the theme is a setting, and none could be read.
    themes: ['light'],
    // The screen is a short paragraph and two buttons in an empty window.
    clipTo: '.boot-error',
    clipPad: 48,
    userData: async (dir) => {
      await writeFile(join(dir, 'githuttbr-settings.json'), '{\n  "onboardingCompleted": true,\n  "profiles": [\n    { "name": "Work",\n')
    },
    drive: async (page) => {
      await page.waitForSelector('.boot-error', { timeout: 15000 })
      await page.waitForTimeout(400)
    }
  },
  {
    // First run, on the AI step: a subscription CLI found on this machine and
    // tested. Both answers are faked in main — which CLI, its version, and a
    // test that takes under three seconds — so the shot shows the same thing on
    // every machine, never whatever happens to be installed on the one running it.
    out: 'onboarding-ai',
    repos: ['octopus-merge'],
    themes: ['dark'],
    settings: {
      onboardingCompleted: false,
      profiles: [
        {
          id: 'default',
          name: 'Default',
          gitName: '',
          gitEmail: '',
          githubToken: '',
          azureToken: '',
          gitlabToken: '',
          bitbucketToken: '',
          ai: { enabled: true, provider: 'openai', endpoint: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' }
        }
      ]
    },
    drive: async (page, _repos, app) => {
      await app.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('ai:detectCli')
        ipcMain.removeHandler('ai:testSubscription')
        ipcMain.handle('ai:detectCli', () => [
          { binary: 'claude', label: 'Claude Code', path: '/usr/local/bin/claude', version: '2.1.0' }
        ])
        ipcMain.handle('ai:testSubscription', () => new Promise((resolve) => setTimeout(() => resolve('connected'), 2700)))
      })
      const primary = page.locator('.onboarding-footer .btn.primary')
      await page.locator('.onboarding-start-btn').click()
      // Identity filled, accounts left empty: the stepper shows both a check and a skip.
      const fields = page.locator('.onboarding-body input.modal-input')
      await fields.nth(1).fill('Sam Example')
      await fields.nth(2).fill('sam@example.com')
      await primary.click()
      await page.locator('.onboarding-step.current').filter({ hasText: 'Accounts' }).waitFor()
      await primary.click()
      await page.locator('.onboarding-ai-choice').first().click()
      await page.locator('.onboarding-ai-found .onboarding-ai-result.ok').waitFor({ timeout: 15000 })
    }
  }
]
// ── Animated clips (GIF) ──────────────────────────────────────────────────────
// Captured by sampling screenshots at a steady fps, so GIF playback stays
// proportional to real time. Each clip loads a repo then runs `drive(page)`;
// `durationMs` is the total clip length (drive + hold on the final frame).
/** @type {Shot[]} */
export const clips = [
  {
    // Staging by line, start to finish: every changed line but the debug one is
    // picked, staged and committed; the debug line stays behind, unstaged.
    out: 'clip-line-staging',
    repos: ['line-staging'],
    themes: ['dark'],
    // Reset first, so a second recording does not start from the first one's commit.
    prepare: resetLineStaging,
    gif: {
      durationMs: 11000,
      width: 1200,
      drive: async (page, repoPaths) => {
        const repo = repoPaths['line-staging']
        await showPointer(page)
        await page.evaluate((p) => {
          const s = window.__shot
          s.repo.getState().select(p, { type: 'wip' })
          s.ui.getState().setFileView({
            repoPath: p,
            file: 'config.js',
            source: { type: 'wip', staged: false, untracked: false },
            mode: 'diff'
          })
        }, repo)
        await page.locator('.diff-hunk-actions').first().waitFor()
        await page.waitForTimeout(900)
        const lines = [
          page.locator('.diff-line.del', { hasText: 'localhost' }),
          page.locator('.diff-line.add', { hasText: 'api.example.com' }),
          page.locator('.diff-line.add', { hasText: 'tls' })
        ]
        for (const line of lines) {
          await glideAndClick(page, line)
          await page.waitForTimeout(350)
        }
        await glideAndClick(page, page.locator('.diff-select-bar .btn.primary'))
        await page.waitForTimeout(1300)
        await glideAndClick(page, page.locator('input[placeholder="Commit summary"]').first())
        await page.keyboard.type('Point the client at production', { delay: 35 })
        await page.waitForTimeout(500)
        await glideAndClick(page, page.getByRole('button', { name: /^Commit 1 file/ }))
        await page.waitForTimeout(2200)
      }
    }
  },
  {
    // A conflict settled block by block, down to the file marked as resolved.
    out: 'clip-conflict-resolve',
    repos: ['merge-conflict'],
    themes: ['dark'],
    prepare: startPlaygroundMerge,
    gif: {
      durationMs: 7500,
      width: 1200,
      drive: async (page, repoPaths) => {
        const repo = repoPaths['merge-conflict']
        await showPointer(page)
        await page.evaluate((repoPath) => {
          const s = window.__shot
          s.repo.getState().select(repoPath, { type: 'wip' })
          s.ui.getState().setConflictView({ repoPath, file: 'app.js' })
        }, repo)
        await page.locator('.crb-card').first().waitFor()
        await page.waitForTimeout(1100)
        await glideAndClick(page, page.locator('.crb-card').getByRole('button', { name: 'Use theirs' }))
        await page.waitForTimeout(1300)
        await glideAndClick(page, page.getByRole('button', { name: /^Mark app\.js/ }))
        await page.waitForTimeout(2400)
      }
    }
  },
  {
    // Writing a commit note, start to finish: the affordance, the typing, and
    // the note landing beside the commit. A still of this only ever catches one
    // of the three, which is why the first attempt showed an empty panel.
    out: 'clip-commit-note',
    repos: ['cherry-pick'],
    themes: ['light'],
    gif: {
      durationMs: 9000,
      drive: async (page, repoPaths) => {
        const repo = repoPaths['cherry-pick']
        // Annotate whatever the graph is showing first — no repo mutation, so
        // the note and the commit it lands on cannot drift apart.
        const hash = await page.evaluate((r) => window.__shot.repo.getState().repos[r].commits[0].hash, repo)
        await page.evaluate(
          ({ r, hash }) => window.__shot.repo.getState().select(r, { type: 'commit', hash }),
          { r: repo, hash }
        )
        await page.waitForTimeout(1200)

        await page.click('.commit-note-add')
        await page.waitForTimeout(600)
        // Typed rather than set: the point of a clip is the act, not the result.
        await page.type('.commit-note-input', 'Reviewed by Ana on the release call.', { delay: 45 })
        await page.waitForTimeout(400)
        await page.keyboard.press('Enter')
        await page.type('.commit-note-input', 'Shipped in build 412 — see the incident doc.', { delay: 45 })
        await page.waitForTimeout(700)

        await page.click('.commit-note-actions .btn.primary')
        // Hold on the saved note: that is the frame people will scrub back to.
        await page.waitForTimeout(2200)
      }
    }
  },
  {
    // Dragging one ref onto another: the gesture a still cannot show. Playwright
    // drives real mouse events so the drop target's highlight is captured too.
    out: 'clip-branch-drop',
    repos: ['merge-conflict'],
    themes: ['light'],
    gif: {
      durationMs: 5200,
      drive: async (page) => {
        const rowOf = async (name) =>
          page.evaluate((wanted) => {
            const row = [...document.querySelectorAll('.sb-item')].find(
              (el) => el.querySelector('.sb-name')?.textContent?.trim() === wanted
            )
            if (!row) return null
            const r = row.getBoundingClientRect()
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
          }, name)

        const from = await rowOf('feature')
        const to = await rowOf('main')
        if (!from || !to) return
        await page.mouse.move(from.x, from.y)
        await page.mouse.down()
        // Move in steps: a single jump gives the drop target no time to light up.
        for (let i = 1; i <= 12; i++) {
          await page.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12)
          await page.waitForTimeout(60)
        }
        await page.waitForTimeout(700)
        await page.mouse.up()
        // The drop opens the menu of what it could mean — that is the payoff frame.
        await page.waitForTimeout(1600)
      }
    }
  },
  {
    // A commit dragged from the graph onto a branch badge: the menu of what the drop can do.
    out: 'clip-commit-drop',
    repos: ['merge-conflict'],
    themes: ['light'],
    gif: {
      durationMs: 5200,
      drive: async (page) => {
        const from = await page.evaluate(() => {
          // Not the first row: that commit is where `feature` already is, and dropping it there offers nothing.
          const row = document.querySelectorAll('.graph-row[draggable="true"]')[2]
          if (!row) return null
          const r = row.getBoundingClientRect()
          return { x: r.left + r.width * 0.6, y: r.top + r.height / 2 }
        })
        const to = await page.evaluate(() => {
          const badge = [...document.querySelectorAll('.ref-badge.ref-local')].find((b) => b.textContent?.includes('feature'))
          if (!badge) return null
          const r = badge.getBoundingClientRect()
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
        })
        if (!from || !to) return
        await page.mouse.move(from.x, from.y)
        await page.mouse.down()
        for (let i = 1; i <= 14; i++) {
          await page.mouse.move(from.x + ((to.x - from.x) * i) / 14, from.y + ((to.y - from.y) * i) / 14)
          await page.waitForTimeout(60)
        }
        await page.waitForTimeout(700)
        await page.mouse.up()
        await page.waitForTimeout(1600)
      }
    }
  },
  {
    out: 'clip-commit-details',
    repos: ['octopus-merge'],
    themes: ['light'],
    gif: {
      durationMs: 4200,
      drive: async (page, repoPaths) => {
        const repo = repoPaths['octopus-merge']
        // Walk down a few commits so the details panel animates in and updates.
        const hashes = await page.evaluate(
          (p) => window.__shot.repo.getState().repos[p].commits.slice(0, 5).map((c) => c.hash),
          repo
        )
        for (const hash of hashes) {
          await page.evaluate(
            ({ p, hash }) => window.__shot.repo.getState().select(p, { type: 'commit', hash }),
            { p: repo, hash }
          )
          await page.waitForTimeout(700)
        }
      }
    }
  },
  {
    out: 'clip-themes',
    repos: ['octopus-merge'],
    themes: ['light'],
    gif: {
      durationMs: 5000,
      // Start on GitHuttBr light, swap to Nord dark, then back — shows both the
      // light/dark switch and a different built-in theme in one clip.
      drive: async (page) => {
        const steps = [
          { appThemeId: 'githuttbr', codeThemeId: 'githuttbr', themeMode: 'light' },
          { appThemeId: 'nord', codeThemeId: 'nord', themeMode: 'dark' },
          { appThemeId: 'githuttbr', codeThemeId: 'githuttbr', themeMode: 'light' }
        ]
        for (const patch of steps) {
          await page.evaluate(
            (p) => window.__shot.settings.getState().update((s) => ({ ...s, ...p })),
            patch
          )
          await page.waitForTimeout(1300)
        }
      }
    }
  },
  {
    out: 'clip-time-machine',
    repos: ['time-machine-events'],
    themes: ['dark'],
    gif: {
      durationMs: 7000,
      // The timelapse: the handle walks the track from the oldest point and
      // the list, the readout and the diff follow it.
      drive: async (page, repoPaths) => {
        const repo = repoPaths['time-machine-events']
        await page.evaluate((p) => window.__shot.settings.getState().openPageTab({ type: 'time-machine', repoPath: p }), repo)
        await page.waitForSelector('.tm-row', { timeout: 15000 }).catch(() => {})
        await page.focus('.tm-range')
        await page.keyboard.press('Home')
        await page.waitForTimeout(500)
        await page.click('.tm-play')
        await page.mouse.move(0, 0)
        await page.waitForTimeout(6300)
      }
    }
  },
  {
    out: 'clip-timelapse',
    repos: ['deep-history-monorepo'],
    themes: ['dark'],
    gif: {
      durationMs: 7000,
      // Opens playing at the default speed; the clip is simply the animation.
      drive: async (page, repoPaths) => {
        const repo = repoPaths['deep-history-monorepo']
        await page.evaluate((p) => window.__shot.ui.getState().openModal({ kind: 'timelapse', repoPath: p }), repo)
        await page.waitForTimeout(6500)
      }
    }
  },
  {
    out: 'clip-conflict-radar',
    repos: ['conflict-radar-pair'],
    themes: ['dark'],
    gif: {
      durationMs: 10500,
      // Every branch against main, then one branch file by file: the conflict,
      // a nearby clean edit, and the commit trail.
      drive: async (page, repoPaths) => {
        const repo = repoPaths['conflict-radar-pair']
        await page.waitForTimeout(500)
        await page.evaluate(
          (p) => window.__shot.settings.getState().openPageTab({ type: 'conflict-radar', repoPath: p, target: 'main' }),
          repo
        )
        await page.waitForSelector('.crp-branch-row', { timeout: 15000 })
        await page.waitForTimeout(1400)
        await page.locator('.crp-branch-row', { hasText: 'feature/checkout-flow' }).click()
        // One branch opens on the standard file list (the redesign), worst file first.
        await page.waitForSelector('.crp-rows .file-item', { timeout: 15000 })
        await page.waitForTimeout(1800)
        await page.locator('.crp-rows .file-item', { hasText: 'pricing.ts' }).first().click()
        await page.waitForTimeout(1600)
        // The inspector's tabs, when the layout has them: the commit trail last.
        const tabs = page.locator('.crp-inspector-head .prp-tab')
        if ((await tabs.count()) > 2) {
          await tabs.nth(2).click()
          await page.waitForTimeout(1400)
        }
      }
    }
  }
]

/**
 * A fictional GitHub repository's pull requests, answered by main without a
 * network: the open list (signed in as "you"), the merged/closed one, and any
 * PR's detail. Used by the pull requests page's shots.
 */
async function fakePullRequestHost(app) {
  await app.evaluate(({ ipcMain }) => {
    const channels = ['listPRs', 'listFinishedPRs', 'prDetail', 'prChecks', 'prFiles', 'ciStatuses']
    for (const m of channels) ipcMain.removeHandler('hosting:' + m)
    const now = Date.now()
    const h = 3600_000
    const counts = (passed, failed = 0, pending = 0) => ({ passed, failed, pending, skipped: 0, cancelled: 0, unknown: 0 })
    const pr = (id, author, head, base, title, ago, extra = {}) => ({
      id, title, author, sourceBranch: head, targetBranch: base, isDraft: false, state: 'open',
      url: `https://github.com/example/payments/pull/${id}`, headSha: `c0ffee${id}`,
      updatedAt: new Date(now - ago).toISOString(), requestedReviewers: [], ...extra
    })
    // Comments written `hoursAgo` ago, for the "N new comments" since the visit the shot records.
    const said = (author, ...hoursAgo) => hoursAgo.map((x) => ({ at: new Date(now - x * h).toISOString(), author }))
    const size = (additions, deletions, changedFiles) => ({ additions, deletions, changedFiles })
    const prs = [
      pr(479, 'ana', 'fix/timeout', 'main', 'fix: Retry confirmations that time out', 5 * h, {
        ci: 'failure', ciCounts: counts(5, 1), requestedReviewers: ['you'], awaitingYou: true,
        reviews: [{ login: 'bruno', verdict: 'approved' }], ...size(48, 12, 4),
        commentCount: 3, recentComments: said('bruno', 30, 28, 27)
      }),
      pr(475, 'bruno', 'feat/ledger-csv', 'main', 'feat: Export the ledger as CSV', 26 * h, {
        ci: 'success', ciCounts: counts(6), requestedReviewers: ['you'], awaitingYou: true, reviews: [], ...size(120, 3, 6),
        commentCount: 0, recentComments: []
      }),
      pr(482, 'you', 'feat/qr', 'main', 'feat: Payments with a dynamic QR code', 2 * h, {
        ci: 'success', ciCounts: counts(6), reviews: [{ login: 'ana', verdict: 'changes' }], ...size(210, 40, 9),
        commentCount: 5, recentComments: [...said('bruno', 40, 39, 38), ...said('ana', 3, 2)]
      }),
      pr(477, 'carla', 'chore/http-client', 'main', 'chore(deps): Bump the HTTP client to 5.2', 9 * h, {
        ci: 'success', ciCounts: counts(6), reviews: [], ...size(14, 14, 2)
      }),
      pr(469, 'you', 'fix/refund', 'release/2.4', 'fix: Partial refunds', 3 * 24 * h, {
        isDraft: true, ci: 'failure', ciCounts: counts(5, 1), reviews: [], ...size(18, 7, 2)
      }),
      pr(468, 'carla', 'feat/webhooks', 'main', 'feat: Sign outgoing webhooks', 4 * 24 * h, {
        ci: 'success', ciCounts: counts(6), reviews: [{ login: 'bruno', verdict: 'approved' }], ...size(96, 11, 5)
      }),
      pr(466, 'you', 'docs/errors', 'main', 'docs: Document the error codes', 6 * 24 * h, {
        ci: 'success', ciCounts: counts(2), reviews: [{ login: 'ana', verdict: 'approved' }], readyToMerge: true,
        ...size(64, 0, 1)
      }),
      pr(458, 'bruno', 'feat/card-tokens', 'main', 'feat: Store card tokens per merchant', 8 * 24 * h, {
        isDraft: true, ci: 'success', ciCounts: counts(6), reviews: [], ...size(230, 18, 11)
      })
    ]
    ipcMain.handle('hosting:listPRs', () => ({ provider: 'github', prs, me: 'you' }))
    ipcMain.handle('hosting:listFinishedPRs', () => ({
      provider: 'github', truncated: false,
      prs: [
        pr(455, 'ana', 'feat/ledger', 'main', 'feat: Keep a ledger of every charge', 10 * 24 * h, { state: 'merged' }),
        pr(451, 'carla', 'spike/crypto', 'main', 'Spike: crypto payouts', 12 * 24 * h, { state: 'closed' })
      ]
    }))
    ipcMain.handle('hosting:ciStatuses', () => ({}))
    ipcMain.handle('hosting:prDetail', (_e, _repo, _remote, _tokens, number) => {
      const p = prs.find((x) => x.id === number) ?? prs[0]
      return {
        number: p.id, title: p.title, author: p.author, source: p.sourceBranch, target: p.targetBranch,
        body: 'Generates a dynamic QR code per charge and confirms the payment through the webhook.',
        state: 'open', draft: p.isDraft, merged: false, mergeable: true, url: p.url,
        comments: [], reviews: [{ author: 'ana', state: 'APPROVED' }], reviewThreads: [],
        requestedReviewers: [{ login: 'bruno' }], labels: [{ name: 'payments', color: '84c5dd' }],
        commits: 4, changedFiles: 9, additions: 312, deletions: 40,
        createdAt: new Date(now - 2 * 24 * h).toISOString(), updatedAt: p.updatedAt
      }
    })
    ipcMain.handle('hosting:prChecks', () => [])
    ipcMain.handle('hosting:prFiles', () => ({ files: [], revision: null }))
  })
}

/** A pointer drawn in the page: a clip's frames are page screenshots, which leave the real one out. */
async function showPointer(page) {
  await page.evaluate(() => {
    const dot = document.createElement('div')
    dot.style.cssText =
      'position:fixed;left:0;top:0;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;z-index:2147483647;' +
      'pointer-events:none;background:rgba(255,255,255,.35);border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.5);' +
      'transition:scale .12s'
    document.body.append(dot)
    const follow = (e) => {
      dot.style.translate = `${e.clientX}px ${e.clientY}px`
    }
    addEventListener('mousemove', follow, true)
    addEventListener('mousedown', () => (dot.style.scale = '.6'), true)
    addEventListener('mouseup', () => (dot.style.scale = '1'), true)
  })
}

/** Moves to an element in visible steps, then clicks it. */
async function glideAndClick(page, locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('glideAndClick: the element is not on screen')
  await page.mouse.move(box.x + Math.min(box.width / 2, 160), box.y + box.height / 2, { steps: 14 })
  await page.waitForTimeout(180)
  await page.mouse.down()
  await page.waitForTimeout(90)
  await page.mouse.up()
}

/** The line-staging scenario as generated: its first commits, and the three edits unstaged. */
async function resetLineStaging({ repoPaths, run }) {
  const repo = repoPaths['line-staging']
  const edited = [
    'const config = {',
    "  host: 'api.example.com',",
    '  port: 3000,',
    '  retries: 3,',
    '  timeout: 1000,',
    '  debug: true,',
    '  tls: true,',
    '}',
    'module.exports = config',
    ''
  ].join('\n')
  // The scenario's own commit, by its subject: a recording adds one on top.
  // On a branch of its own: main is protected, and the commit would stop to ask.
  await run('git', ['-C', repo, 'checkout', '-q', '-f', '-B', 'feat/client-config', ':/^init: config'])
  await writeFile(join(repo, 'config.js'), edited)
}

/** Leaves merge-conflict in the middle of merging `feature`, however the last shot left it. */
async function startPlaygroundMerge({ repoPaths, run }) {
  const repo = repoPaths['merge-conflict']
  await run('git', ['-C', repo, 'merge', '--abort'], { allowFail: true })
  await run('git', ['-C', repo, 'checkout', '-f', 'main'], { allowFail: true })
  await run('git', ['-C', repo, 'merge', 'feature'], { allowFail: true })
}
