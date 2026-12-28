#!/usr/bin/env node
// Screenshot + motion-clip capture harness for GitHuttBr.
//
//   node examples/screenshots/capture.mjs            # all stills (WebP)
//   node examples/screenshots/capture.mjs graph      # only shots matching "graph"
//   node examples/screenshots/capture.mjs --clips    # also render animated WebP clips
//   node examples/screenshots/capture.mjs --clips-only conflict
//   node examples/screenshots/capture.mjs --jobs=6   # concurrent still captures
//
// How it works: builds the app if needed, ensures the deterministic playground
// repos exist, then for each shot launches the built Electron app with `--shot`
// (which enables the in-app `__shot` store bridge), seeds a throwaway settings
// file pointing at the right repos, drives the UI into the target state and
// screenshots it. Motion clips are recorded via a Chromium screencast and
// stitched into animated WebP with ffmpeg.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, writeFile, rm, readdir, symlink } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir, cpus } from 'node:os'
import { join } from 'node:path'
import { shots, clips } from './shots.config.mjs'
import { ROOT, MAIN, makeUserDataDir, seedProfile, launchApp, dismissKeychainConsent } from './harness.mjs'

const PLAYGROUND = join(ROOT, 'examples', 'playground')
const OUT_DIR = join(ROOT, 'docs', 'screenshots')

// Repos are loaded through neutral symlinks so screenshots show a clean,
// username-free path (e.g. /tmp/githuttbr-demo/octopus-merge) instead of the
// real checkout location.
const DEMO_ROOT = join('/tmp', 'githuttbr-demo')

// Fixed content size for crisp, consistent shots regardless of the host OS chrome.
const WIDTH = 1440
const HEIGHT = 900

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const filters = args.filter((a) => !a.startsWith('--'))
// `--gif`/`--gif-only` stay as aliases: the output is WebP now, but the flags
// predate that and are baked into muscle memory and older docs.
const clipsOnly = flags.has('--clips-only') || flags.has('--gif-only')
const wantGif = clipsOnly || flags.has('--clips') || flags.has('--gif')
const gifOnly = clipsOnly

// Stills run several Electron instances at once; each is a full app, so the
// ceiling is memory and CPU contention, not core count. 4 is a comfortable
// default on a dev laptop — raise it with --jobs=N on beefier machines.
const jobsArg = args.find((a) => a.startsWith('--jobs='))
const JOBS = jobsArg ? Math.max(1, Number(jobsArg.split('=')[1]) || 1) : Math.min(4, Math.max(1, cpus().length - 2))

function sh(cmd, cmdArgs, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, cmdArgs, { stdio: 'inherit', cwd: ROOT, ...opts })
    p.on('exit', (code) => (code === 0 || opts.allowFail ? resolve(code) : reject(new Error(`${cmd} exited ${code}`))))
    p.on('error', reject)
  })
}

function hasFfmpeg() {
  return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0
}

async function ensurePrereqs() {
  // Stills are transcoded to WebP, so ffmpeg is required for every run now —
  // not just the ones rendering clips.
  if (!hasFfmpeg()) {
    console.error('✖ ffmpeg not found — required to encode shots as WebP (brew install ffmpeg)')
    process.exit(1)
  }
  // Always rebuild so screenshots/GIFs reflect the latest source, not a stale
  // out/ from a previous run. Pass --no-build to reuse the existing bundle.
  if (flags.has('--no-build')) {
    if (!existsSync(MAIN)) {
      console.log('▶ building app (out/ missing)…')
      await sh('npm', ['run', 'build'])
    }
  } else {
    console.log('▶ building app…')
    await sh('npm', ['run', 'build'])
  }
  // Shots seed with background history under every scenario, so no screen reads
  // empty (examples/lib/showcase-history.py); the test suite regenerates plain
  // fixtures when it finds these.
  const seedEnv = { env: { ...process.env, PLAYGROUND_SHOWCASE: '1' } }
  // Always reseed the full playground (unless --no-seed): partial runs of
  // setup-playground.sh wipe the dir and leave only one repo, which would make
  // most shots capture a "directory does not exist" error.
  if (flags.has('--no-seed')) {
    // The suite reseeds plain fixtures, without the history that fills a screen.
    if (!existsSync(join(PLAYGROUND, 'MANIFEST.tsv')) || !existsSync(join(PLAYGROUND, '.showcase-stream'))) {
      console.log('▶ seeding playground repos…')
      await sh('bash', ['examples/setup-playground.sh'], seedEnv)
    }
  } else {
    console.log('▶ seeding playground repos (full)…')
    await sh('bash', ['examples/setup-playground.sh'], seedEnv)
  }
  await mkdir(OUT_DIR, { recursive: true })
  await linkDemoRepos()
}

// Symlink every playground repo into DEMO_ROOT so the app displays neutral paths.
async function linkDemoRepos() {
  await rm(DEMO_ROOT, { recursive: true, force: true })
  await mkdir(DEMO_ROOT, { recursive: true })
  for (const entry of await readdir(PLAYGROUND, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    await symlink(join(PLAYGROUND, entry.name), join(DEMO_ROOT, entry.name)).catch(() => {})
  }
}

function repoPathsFor(shot) {
  const map = {}
  for (const name of [...shot.repos, ...(shot.recents ?? [])]) map[name] = join(DEMO_ROOT, name)
  return map
}

// Build a partial settings file; the app's loader fills in every other default.
function seedSettings(shot, theme) {
  const repoPaths = repoPathsFor(shot)
  const ref = (name) => ({ path: repoPaths[name], name })
  const repos = shot.repos.map(ref)
  const tab =
    shot.kind === 'group'
      ? {
          id: 'shot-tab',
          kind: 'group',
          name: 'My Project',
          repos,
          activeRepoPath: shot.groupLanding ? null : repos[0].path,
          color: '#6366f1'
        }
      : { id: 'shot-tab', kind: 'repo', name: repos[0].name, repos: [repos[0]], activeRepoPath: repos[0].path }

  return {
    profiles: [
      {
        id: 'default',
        name: 'Octocat',
        gitName: 'Octocat',
        gitEmail: 'octocat@example.com',
        githubToken: '',
        azureToken: '',
        gitlabToken: '',
        bitbucketToken: '',
        ai: {
          enabled: true,
          provider: 'openai',
          endpoint: 'https://api.openai.com/v1',
          apiKey: 'sk-demo-xxxxxxxxxxxxxxxxxxxxxxxx',
          model: 'gpt-4o-mini',
          commitStyle: 'conventional',
          explainStyle: 'normal',
          conflictStyle: 'clean',
          branchNamingStyle: 'prefix/description',
          customInstructions: '',
          generateDescription: true,
          coAuthor: true
        }
      }
    ],
    activeProfileId: 'default',
    tabs: [tab],
    activeTabId: 'shot-tab',
    recentRepos: (shot.recents ?? []).map(ref),
    // Pinned, not the app's default: the install default (Capivara) can change
    // without retaking every shot, and a terminal left to the default would
    // otherwise wear a different family from the app around it.
    appThemeId: shot.appTheme ?? 'githuttbr',
    codeThemeId: shot.appTheme ?? 'githuttbr',
    terminalThemeId: 'githuttbr',
    themeMode: theme,
    onboardingCompleted: true,
    // A terminal opening on its own would change every shot that is not about it.
    openTerminalOnRepoOpen: false,
    ...shot.settings
  }
}

async function launch(shot, theme) {
  const userDataDir = await makeUserDataDir()
  const repoPaths = repoPathsFor(shot)

  if (shot.prepare) await shot.prepare({ repoPaths, run: (c, a, o) => sh(c, a, o) })

  // The seeded profile carries a demo AI key; the keychain answer written with
  // it keeps the consent explainer out of every shot (see harness.mjs). Only
  // shots that actually need a readable vault opt in with `keychain: true`.
  await seedProfile(userDataDir, seedSettings(shot, theme), { keychain: !!shot.keychain })
  // A shot of what the app does with its own files in some state (a damaged
  // settings file, say) writes them here, over the seeded ones.
  if (shot.userData) await shot.userData(userDataDir)

  // `shot.env` lets an entry redirect something machine-specific at a
  // throwaway copy — the SSH key list, say, which must never photograph the
  // real one. Honoured by the app only under --shot.
  const { app, page } = await launchApp({ userDataDir, env: shot.env ?? {}, width: WIDTH, height: HEIGHT }).catch(
    async (e) => {
      await rm(userDataDir, { recursive: true, force: true }).catch(() => {})
      throw e
    }
  )

  const activePath = shot.groupLanding ? null : repoPaths[shot.repos[0]]
  if (activePath) {
    await page.evaluate((p) => window.__shot.waitForRepo(p), activePath).catch(() => {})
  }
  await dismissKeychainConsent(page)

  // Freeze caret, scrollbars, animations and transitions for clean, deterministic frames.
  await page.addStyleTag({
    content:
      '::-webkit-scrollbar{display:none!important}' +
      '*{caret-color:transparent!important;animation-play-state:paused!important;transition:none!important;transition-duration:0s!important}'
  })
  await page.evaluate(() => document.fonts.ready)

  return { app, page, userDataDir }
}

async function settle(page, ms = 800) {
  await page.waitForTimeout(ms)
}

// Some shots drive a live subprocess (e.g. launch-configs spawns a real PTY via
// a .vscode/launch.json config); the Electron renderer can occasionally crash
// mid-drive ("Target page has been closed"). Retry so one flaky native crash
// doesn't lose the shot — and, crucially, doesn't abort the whole run.
// In-place progress bar pinned to the bottom of the terminal; completed-shot
// and warning lines scroll above it via logLine(). Disabled off-TTY so CI logs
// stay one plain line per shot.
const isTTY = Boolean(process.stdout.isTTY) && !process.env.CI
let progress = null

function startProgress(total, emoji) {
  progress = isTTY ? { total, done: 0, label: '', emoji } : null
}

function drawProgress() {
  if (!progress) return
  const width = 28
  const filled = Math.round((progress.done / progress.total) * width)
  const bar = '█'.repeat(filled) + '░'.repeat(width - filled)
  process.stdout.write(`\r\x1b[K${progress.emoji} ${bar} ${progress.done}/${progress.total}  ${progress.label}`)
}

function endProgress() {
  if (progress) process.stdout.write('\r\x1b[K')
  progress = null
}

// Print a line without corrupting the bar: clear it, print, redraw.
function logLine(line, { err = false } = {}) {
  if (progress) process.stdout.write('\r\x1b[K')
  ;(err ? console.error : console.log)(line)
  drawProgress()
}

const SHOT_ATTEMPTS = 3

async function withRetry(label, fn) {
  let lastErr
  for (let attempt = 1; attempt <= SHOT_ATTEMPTS; attempt++) {
    try {
      return await fn()
    } catch (e) {
      lastErr = e
      const msg = String(e?.message ?? e).split('\n')[0]
      if (attempt < SHOT_ATTEMPTS) logLine(`  ↻ ${label}: ${msg} — retry ${attempt + 1}/${SHOT_ATTEMPTS}`, { err: true })
    }
  }
  throw lastErr
}

/**
 * The region to shoot, for a shot that only makes sense cropped.
 *
 * Aimed with a selector rather than pixel coordinates: hard-coded numbers go
 * stale the first time anything above the target moves, and they go stale
 * silently — the shot still renders, just of the wrong thing. Returns undefined
 * for a normal full-window shot.
 */
async function clipFor(page, shot) {
  if (!shot.clipTo) return undefined
  const box = await page.locator(shot.clipTo).first().boundingBox()
  if (!box) throw new Error(`${shot.out}: clipTo "${shot.clipTo}" matched nothing`)
  const pad = shot.clipPad ?? 12
  return {
    x: Math.max(0, box.x - pad),
    y: Math.max(0, box.y - pad),
    width: box.width + pad * 2,
    height: box.height + pad * 2
  }
}

async function capturePngTheme(shot, theme) {
  const { app, page, userDataDir } = await launch(shot, theme)
  try {
    if (shot.drive) await shot.drive(page, repoPathsFor(shot), app)
    await settle(page)
    const suffix = (shot.themes ?? ['dark']).length > 1 ? `-${theme}` : ''
    const file = join(OUT_DIR, `${shot.out}${suffix}.webp`)
    // Shoot PNG (Playwright's only lossless option) then transcode. WebP q90 is
    // ~a quarter of the PNG's bytes with no visible difference on UI text at 2x
    // zoom, and these ship in the repo, in the app bundle and on the website.
    const raw = await page.screenshot({ animations: 'disabled', clip: await clipFor(page, shot) })
    const tmpPng = join(userDataDir, 'shot.png')
    await writeFile(tmpPng, raw)
    await sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmpPng, '-c:v', 'libwebp', '-q:v', '90', file])
    logLine(`  ✓ ${file.replace(ROOT + '/', '')}`)
  } finally {
    // A crashed app makes close()/rm() throw too — never let cleanup mask the
    // real error or bubble past the retry boundary.
    await app.close().catch(() => {})
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {})
  }
}

async function capturePng(shot) {
  for (const theme of shot.themes ?? ['dark']) {
    const suffix = (shot.themes ?? ['dark']).length > 1 ? ` (${theme})` : ''
    await withRetry(`${shot.out}${suffix}`, () => capturePngTheme(shot, theme))
  }
}

async function captureGif(shot) {
  if (!hasFfmpeg()) {
    logLine(`  ⚠ skipping ${shot.out}: ffmpeg not found (brew install ffmpeg)`, { err: true })
    return
  }
  await withRetry(shot.out, () => captureGifOnce(shot))
}

async function captureGifOnce(shot) {
  const theme = (shot.themes ?? ['dark'])[0]
  const { app, page, userDataDir } = await launch(shot, theme)
  const framesDir = await mkdtemp(join(tmpdir(), 'githuttbr-frames-'))
  const fps = 12
  try {
    await settle(page, 600)

    // Sample frames at a steady wall-clock rate. A CDP screencast only emits
    // frames on visual change, so static holds (e.g. dwelling on a theme)
    // collapse to a couple of frames while transitions burst — and since
    // ffmpeg replays every frame at a fixed fps, real dwell time is lost and
    // swaps look instant. Grabbing one screenshot per 1/fps tick instead keeps
    // GIF playback proportional to how long each state was actually on screen.
    const frames = []
    const frameMs = 1000 / fps
    let capturing = true
    const captureStart = Date.now()
    const sampler = (async () => {
      while (capturing) {
        const t0 = Date.now()
        try {
          frames.push(await page.screenshot({ type: 'png' }))
        } catch {
          // page closing mid-shot — stop quietly
          break
        }
        const rest = frameMs - (Date.now() - t0)
        // The page can close under the wait too (a drive step failed and the app
        // was torn down): stop quietly, so the drive's own error is what surfaces
        // instead of an unhandled rejection from here that kills the whole run.
        if (rest > 0) {
          try {
            await page.waitForTimeout(rest)
          } catch {
            break
          }
        }
      }
    })()

    // durationMs is the total clip length: drive runs inside it, then we hold
    // on the final frame for whatever time is left (if any).
    const driveStart = Date.now()
    await shot.gif.drive(page, repoPathsFor(shot))
    const tail = shot.gif.durationMs - (Date.now() - driveStart)
    if (tail > 0) await page.waitForTimeout(tail)
    capturing = false
    await sampler
    const elapsedSec = (Date.now() - captureStart) / 1000

    // Write captured frames. page.screenshot rarely sustains a full `fps`, so
    // feed ffmpeg the *actual* capture rate as the input framerate — that sets
    // each frame's real duration so the clip runs at true speed — then resample
    // to a steady `fps` for smooth playback without changing total length.
    let i = 0
    for (const buf of frames) await writeFile(join(framesDir, `f${String(i++).padStart(4, '0')}.png`), buf)
    if (!frames.length) {
      logLine(`  ⚠ ${shot.out}: no frames captured`, { err: true })
      return
    }
    const inputFps = elapsedSec > 0 ? frames.length / elapsedSec : fps
    // Animated WebP, not GIF: a UI clip is full-colour, and GIF's 256-entry
    // palette both dithers the gradients and costs ~8x the bytes. Every target
    // renders it — GitHub markdown, the site, and the in-app Chromium.
    const out = join(OUT_DIR, `${shot.out}.webp`)
    // 900 px reads fine for a gesture; a clip whose point is in the text asks for more.
    const vf = `fps=${fps},scale=${shot.gif.width ?? 900}:-1:flags=lanczos`
    await sh('ffmpeg', [
      '-y', '-framerate', String(inputFps), '-i', join(framesDir, 'f%04d.png'),
      '-vf', vf, '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '70',
      '-compression_level', '5', '-loop', '0', '-an', out
    ])
    logLine(`  ✓ ${out.replace(ROOT + '/', '')} (${frames.length} frames)`)
  } finally {
    await app.close().catch(() => {})
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {})
    await rm(framesDir, { recursive: true, force: true }).catch(() => {})
  }
}

// Plain concurrency limiter: at most `n` tasks in flight, the rest queue.
function makeLimiter(n) {
  let active = 0
  const queue = []
  const pump = () => {
    if (active >= n || queue.length === 0) return
    active++
    const { fn, resolve, reject } = queue.shift()
    fn()
      .then(resolve, reject)
      .finally(() => {
        active--
        pump()
      })
  }
  return (fn) => new Promise((resolve, reject) => {
    queue.push({ fn, resolve, reject })
    pump()
  })
}

/**
 * Run shots concurrently, but never two shots touching the same repo at once.
 *
 * A shot's `prepare` mutates the playground repo on disk and that state leaks
 * into every later shot of the same repo — under the old serial runner that
 * ordering was implicit. Chaining each shot behind the previous one that uses
 * any of its repos preserves exactly the serial per-repo order, so parallel
 * runs produce the same pixels; shots on disjoint repos overlap freely.
 */
async function runPool(todo, fn) {
  const limit = makeLimiter(JOBS)
  const repoTail = new Map()
  await Promise.all(
    todo.map((shot) => {
      const keys = [...shot.repos, ...(shot.recents ?? [])]
      const ready = Promise.all(keys.map((k) => repoTail.get(k)))
      // run() never rejects (failures are collected), so the chain never breaks.
      const done = ready.then(() => limit(() => fn(shot)))
      for (const k of keys) repoTail.set(k, done)
      return done
    })
  )
}

async function main() {
  await ensurePrereqs()
  // A filter matches part of a name (`graph` takes graph, settings-graph and
  // graph-path-filter); `--exact` takes only the shot by that name.
  const exact = flags.has('--exact')
  const match = (s) => filters.length === 0 || filters.some((f) => (exact ? s.out === f : s.out.includes(f)))

  // Never let one shot's failure abort the whole regeneration — capture what we
  // can, report the rest at the end.
  const failures = []
  const run = async (shot, fn) => {
    if (progress) {
      progress.label = shot.out
      drawProgress()
    } else {
      console.log(`▶ ${shot.out}`)
    }
    try {
      await fn(shot)
    } catch (e) {
      failures.push(shot.out)
      logLine(`  ✗ ${shot.out}: ${String(e?.message ?? e).split('\n')[0]}`, { err: true })
    }
    if (progress) {
      progress.done++
      drawProgress()
    }
  }

  if (!gifOnly) {
    const todo = shots.filter(match)
    console.log(`\n📸 ${todo.length} still(s), ${JOBS} at a time`)
    startProgress(todo.length, '📸')
    await runPool(todo, (shot) => run(shot, capturePng))
    endProgress()
  }

  if (wantGif) {
    // Clips stay strictly serial: frames are sampled on wall-clock time, so a
    // CPU fighting other Electron instances would stutter the recording.
    const todo = clips.filter(match)
    console.log(`\n🎬 ${todo.length} GIF clip(s)`)
    startProgress(todo.length, '🎬')
    for (const shot of todo) await run(shot, captureGif)
    endProgress()
  }

  if (failures.length) {
    console.error(`\n⚠ ${failures.length} shot(s) failed after ${SHOT_ATTEMPTS} attempts: ${failures.join(', ')}`)
    process.exit(1)
  }
  console.log('\n✅ done')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
