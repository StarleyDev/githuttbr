import { describe, it, expect, afterEach } from 'vitest'
import { execFileSync } from 'node:child_process'
import { cpSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { repoPath } from '../helpers'
import { en, type TranslationKey } from '../../src/renderer/src/i18n/en'
import { ptBR } from '../../src/renderer/src/i18n/pt-BR'
import { interp } from '../../src/renderer/src/i18n/interp'
import { startApp, visibleCopy, type RunningApp, type StartOptions } from './app'
import { captureFirstFrame } from './firstFrame'

// Smoke tests against the real built app — the checks every change used to end
// with as "someone open the app and look". Each case launches its own instance
// on a private copy of a playground repo (see app.ts for what is isolated).

let running: RunningApp | null = null

async function start(opts?: StartOptions): Promise<RunningApp> {
  running = await startApp(opts)
  return running
}

afterEach(async () => {
  await running?.close()
  running = null
})

/** Toolbar labels present on every repo view, whose wording differs per locale. */
const TOOLBAR: TranslationKey[] = ['toolbar.undo', 'toolbar.redo', 'toolbar.tools', 'toolbar.settings']

const git = (repo: string, ...args: string[]): string =>
  execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim()

/** Text of the toolbar's buttons, one entry per button. */
/** Script chunks the window fetched whose file name starts with `prefix`. */
const chunksLoaded = async (r: RunningApp, prefix: string): Promise<string[]> =>
  r.requests().filter((u) => u.split('/').pop()!.startsWith(prefix) && u.endsWith('.js'))

const toolbarText = (r: RunningApp): Promise<string[]> =>
  r.page.locator('.toolbar button').allInnerTexts().then((all) => all.map((s) => s.trim()).filter(Boolean))

describe('e2e smoke', () => {
  it('boots on a playground repo and draws its commits, with a clean console', async () => {
    const r = await start()
    const subjects = git(r.repo, 'log', '--all', '--format=%s').split('\n')
    expect(subjects.length).toBeGreaterThan(3)

    // One graph row per commit, each carrying its subject.
    await r.page.locator('.graph-row').nth(subjects.length - 1).waitFor()
    const rows = await r.page.locator('.graph-row').allInnerTexts()
    expect(rows).toHaveLength(subjects.length)
    for (const s of subjects) expect(rows.some((row) => row.includes(s)), s).toBe(true)

    // The store agrees with git about what it loaded.
    const loaded = await r.page.evaluate((p) => window.__shot!.repo.getState().repos[p]?.commits.length, r.repo)
    expect(loaded).toBe(subjects.length)

    // No error boundary anywhere, nothing logged at error level, and nothing
    // tried to leave the machine other than the avatar lookups.
    expect(await r.page.locator('.error-boundary, .root-error-reload').count()).toBe(0)
    expect(r.errors()).toEqual([])
    const unexpected = r.externalRequests().filter((u) => !u.startsWith('https://gravatar.com/avatar/'))
    expect(unexpected).toEqual([])
  })

  it('shows the GitHub picture of a noreply author, from the CDN only', async () => {
    const email = '583231+octocat@users.noreply.github.com'
    // A 1×1 PNG: enough for the <img> to load rather than fall back.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    )
    const r = await start({
      prepare: (repo) =>
        execFileSync(
          'git',
          ['-C', repo, '-c', 'user.name=GitHuttBr E2E', '-c', 'user.email=e2e@example.invalid', 'commit', '--allow-empty',
            '-m', 'feat: noreply author', '--author', `Octo Cat <${email}>`],
          { encoding: 'utf8' }
        ),
      routes: [{ url: /^https:\/\/avatars\.githubusercontent\.com\//, contentType: 'image/png', body: png }]
    })
    const img = r.page.locator('.node-ava img[src^="https://avatars.githubusercontent.com/u/583231?s="]')
    await img.first().waitFor()
    expect(await img.first().evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBe(1)
    // A noreply address is GitHub's own: nothing about it went to Gravatar.
    const { createHash } = await import('node:crypto')
    const hash = createHash('sha256').update(email).digest('hex')
    expect(r.externalRequests().filter((u) => u.includes(hash))).toEqual([])
    // And no API call: without a token, and for a noreply address, only the image is fetched.
    expect(r.externalRequests().filter((u) => /api\.github\.com/.test(u))).toEqual([])
    expect(r.errors()).toEqual([])
  })

  it('cold-starts in Portuguese with no English on the first frame', async () => {
    const r = await start({ language: 'pt-BR' })
    const frame = await captureFirstFrame(r.page)
    const lines = frame.text.split('\n').map((l) => l.trim())
    for (const key of TOOLBAR) {
      expect(ptBR[key]).not.toBe(en[key])
      expect(lines, `first frame shows ${key} in Portuguese`).toContain(ptBR[key])
      expect(lines, `first frame shows ${key} in English`).not.toContain(en[key])
    }
    expect(frame.lang).toBe('pt-BR')
    expect(r.errors()).toEqual([])
  })

  it('switches language at runtime without showing raw keys', async () => {
    const r = await start()
    expect(await toolbarText(r)).toContain(en['toolbar.settings'])

    // Only English and Portuguese ship (no right-to-left locale any more), so the switch is to pt-BR.
    await r.page.evaluate(() => window.__shot!.settings.getState().update((s) => ({ ...s, language: 'pt-BR' })))
    // The Portuguese chunk loads on demand; wait for it to land in the toolbar.
    await expect
      .poll(() => toolbarText(r), { timeout: 10_000 })
      .toContain(ptBR['toolbar.settings'])
    const labels = await toolbarText(r)
    for (const key of TOOLBAR) {
      if (ptBR[key] === en[key]) continue
      expect(labels).toContain(ptBR[key])
      expect(labels).not.toContain(en[key])
    }
    expect(await r.page.evaluate(() => document.documentElement.lang)).toBe('pt-BR')

    // `t()` falls back to the key itself only when even English lacks it, so a
    // visible string equal to a key is a key that reached the screen raw.
    const keys = new Set(Object.keys(en))
    const copy = await visibleCopy(r.page)
    expect(copy.filter((s) => keys.has(s))).toEqual([])
    // A placeholder `interp` was never given renders as `{name}`.
    expect(copy.filter((s) => /\{[a-zA-Z]+\}/.test(s))).toEqual([])
    expect(r.errors()).toEqual([])
  })

  it('loads the lazy 3D cosmos view and the licenses page', async () => {
    const r = await start()
    // Neither chunk is part of startup — that is the point of making them lazy.
    expect(await chunksLoaded(r, 'CosmosScene-')).toEqual([])
    expect(await chunksLoaded(r, 'LicensesPage-')).toEqual([])

    // Cosmos: the three.js chunk arrives with the overlay, from file://.
    await r.page.evaluate((p) => window.__shot!.ui.getState().openCosmos(p), r.repo)
    await r.page.locator('.cosmos-canvas canvas').waitFor({ timeout: 15_000 })
    await r.page.locator('.cosmos-caption').waitFor()
    expect(await r.page.locator('.cosmos-error').count()).toBe(0)
    expect(await chunksLoaded(r, 'CosmosScene-')).toEqual([expect.stringMatching(/^file:\/\//)])
    await r.page.evaluate(() => window.__shot!.ui.getState().closeCosmos())
    await r.page.locator('.cosmos-overlay').waitFor({ state: 'detached' })

    // Licenses: a page tab whose module (and ~1 MB of notices) loads on open.
    await r.page.evaluate(() => window.__shot!.settings.getState().openPageTab({ type: 'licenses' }))
    await r.page.locator('.licenses-list').waitFor({ timeout: 15_000 })
    expect(await r.page.locator('.licenses-row-btn').count()).toBeGreaterThan(50)
    expect(await r.page.locator('.licenses-header h1').innerText()).toBe(en['licenses.title'])
    expect(await chunksLoaded(r, 'LicensesPage-')).toEqual([expect.stringMatching(/^file:\/\//)])

    expect(await r.page.locator('.error-boundary, .root-error-reload').count()).toBe(0)
    expect(r.errors()).toEqual([])
  })

  it('opens and closes the notifications from the bell, back to what was on screen', async () => {
    const r = await start()
    const bell = r.page.locator('.notif-bell')
    const isOpen = (key: 'missionOpen' | 'launcherOpen'): Promise<boolean> =>
      r.page.evaluate((k) => window.__shot!.ui.getState()[k], key)

    await bell.click()
    await expect.poll(() => bell.getAttribute('aria-pressed')).toBe('true')
    await bell.click()
    await r.page.locator('.graph-row').first().waitFor()
    expect(await bell.getAttribute('aria-pressed')).toBe('false')

    // Mission control and the Open repository screen have no tab: App closes them on any tab change.
    for (const [key, open] of [['missionOpen', 'setMissionOpen'], ['launcherOpen', 'setLauncherOpen']] as const) {
      await r.page.evaluate((fn) => window.__shot!.ui.getState()[fn](true), open)
      await bell.click()
      await expect.poll(() => isOpen(key)).toBe(false)
      await bell.click()
      await r.page.waitForTimeout(300)
      expect(await isOpen(key), key).toBe(true)
    }
    expect(r.errors()).toEqual([])
  })

  it('renders seeded tasks in the clone tray', async () => {
    const r = await start()
    await r.page.evaluate(() => {
      const task = (name: string, progress: unknown, extra = {}): Record<string, unknown> => ({
        id: `e2e-${name}`,
        name,
        url: `https://example.invalid/studio/${name}.git`,
        progress,
        queued: false,
        cancelling: false,
        attached: false,
        ...extra
      })
      window.__shot!.clones.setState({
        tasks: [
          task('api', { stage: 'receiving', progress: 64, processed: 6400, total: 10000 }),
          task('web', { stage: 'resolving', progress: 91, processed: 910, total: 1000 }),
          task('infra', null, { queued: true })
        ]
      } as never)
    })
    const items = r.page.locator('.clone-tray-item')
    await items.nth(2).waitFor()
    expect(await items.count()).toBe(3)
    expect(await r.page.locator('.clone-tray-name').allInnerTexts()).toEqual(
      ['api', 'web', 'infra'].map((name) => interp(en['clone.trayTitle'], { name }))
    )
    expect(await items.nth(0).locator('.clone-progress-pct').innerText()).toBe('64%')
    expect(await items.nth(2).innerText()).toContain(en['clone.queued'])
    expect(r.errors()).toEqual([])
  })

  it('pushes several branches to the remote in one go', async () => {
    const r = await start({ scenario: 'multi-branch-push' })
    // The scenario's remote is a sibling bare repo (`../multi-branch-push-origin.git`);
    // copy it next to the private clone so the push is real, local and offline.
    const origin = join(dirname(r.repo), 'multi-branch-push-origin.git')
    cpSync(join(dirname(repoPath('multi-branch-push')), 'multi-branch-push-origin.git'), origin, { recursive: true })

    await r.page.evaluate((p) => window.__shot!.ui.getState().openModal({ kind: 'push-branches', repoPath: p }), r.repo)
    const rows = r.page.locator('.push-branch-row')
    await rows.first().waitFor()
    const states = Object.fromEntries(
      await rows.evaluateAll((els) => els.map((el) => [el.getAttribute('data-branch'), el.getAttribute('data-state')]))
    )
    expect(states['agent/billing-fix']).toBe('diverged')
    expect(await rows.locator('[data-state="diverged"] input, [data-state="behind"] input').count()).toBe(0)
    const ticked = await r.page
      .locator('.push-branch-row.selected')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-branch')))
    expect(ticked).toEqual(expect.arrayContaining(['agent/auth-refresh', 'agent/flaky-tests', 'agent/perf-cache']))
    expect(ticked).not.toContain('agent/billing-fix')
    // Tracks a branch of another name: unticked, warned about, and aimed at its own name.
    const renamed = r.page.locator('.push-branch-row[data-branch="feature/old-name"]')
    expect(ticked).not.toContain('feature/old-name')
    expect(await renamed.getAttribute('data-dest')).toBe('feature/old-name')
    expect(await renamed.locator('.push-branch-tracks').count()).toBe(1)
    const newNameBefore = git(origin, 'rev-parse', 'refs/heads/feature/new-name')

    await r.page.locator('.push-branches-submit').click()
    const results = r.page.locator('.push-result')
    await results.first().waitFor({ timeout: 20_000 })
    const outcome = Object.fromEntries(
      await results.evaluateAll((els) => els.map((el) => [el.getAttribute('data-branch'), el.getAttribute('data-status')]))
    )
    for (const b of ticked) expect(['pushed', 'created']).toContain(outcome[b as string])

    // The remote really has them now, at the local tips — and nothing diverged was forced.
    for (const b of ticked) {
      expect(git(origin, 'rev-parse', `refs/heads/${b}`)).toBe(git(r.repo, 'rev-parse', `refs/heads/${b}`))
    }
    expect(git(origin, 'rev-parse', 'refs/heads/agent/billing-fix')).not.toBe(
      git(r.repo, 'rev-parse', 'refs/heads/agent/billing-fix')
    )
    expect(git(origin, 'rev-parse', 'refs/heads/feature/new-name')).toBe(newNameBefore)

    // The explicit choice: push feature/old-name onto its upstream's name — only after a confirm.
    await r.page.locator('.push-branches-modal .modal-actions .btn.ghost').click()
    const row = r.page.locator('.push-branch-row[data-branch="feature/old-name"]')
    await row.waitFor()
    // Untick everything, then choose the upstream for the one row (which ticks it).
    if (await r.page.locator('.push-branch-row.selected').count()) {
      for (const el of await r.page.locator('.push-branch-row.selected input').all()) await el.click()
    }
    await row.locator('.push-branch-upstream-toggle').click()
    expect(await row.getAttribute('data-dest')).toBe('feature/new-name')
    expect(await row.getAttribute('data-state')).toBe('ahead')
    await r.page.locator('.push-branches-submit').click()
    const confirm = r.page.locator('[role="alertdialog"]')
    await confirm.waitFor()
    expect(await confirm.locator('.modal-message').innerText()).toContain('feature/old-name → origin/feature/new-name')
    expect(git(origin, 'rev-parse', 'refs/heads/feature/new-name')).toBe(newNameBefore) // nothing yet
    await confirm.locator('.modal-actions button').last().click()
    await r.page.locator('.push-result[data-branch="feature/old-name"]').waitFor({ timeout: 20_000 })
    expect(git(origin, 'rev-parse', 'refs/heads/feature/new-name')).toBe(
      git(r.repo, 'rev-parse', 'refs/heads/feature/old-name')
    )
    expect(r.errors()).toEqual([])
  })
  it('opens the terminal under the graph when a repository opens, once per session', async () => {
    // A settings file from before the option existed: neither key is stored.
    const r = await start({ settings: { openTerminalOnRepoOpen: undefined } })
    const pane = r.page.locator('.terminal-pane.terminal-pane--center')
    await pane.locator('.xterm').waitFor({ timeout: 15_000 })
    // The pane spawned a shell session for this repository.
    await expect
      .poll(() => r.page.evaluate((p) => window.__shot!.terminals.getState().byRepo[p]?.groups.length ?? 0, r.repo))
      .toBeGreaterThan(0)

    // Closed by the user, it stays closed when the tab comes back.
    await r.page.evaluate((p) => window.__shot!.ui.getState().setTerminalOpen(p, false), r.repo)
    await pane.waitFor({ state: 'detached' })
    await r.page.evaluate(() => window.__shot!.settings.getState().openPageTab({ type: 'licenses' }))
    await r.page.locator('.licenses-list').waitFor({ timeout: 15_000 })
    await r.page.evaluate(() => window.__shot!.settings.getState().setActiveTab('e2e-tab'))
    await r.page.locator('.graph-row').first().waitFor()
    await r.page.waitForTimeout(500)
    expect(await r.page.locator('.terminal-pane').count()).toBe(0)
    expect(r.errors()).toEqual([])
  })
})
