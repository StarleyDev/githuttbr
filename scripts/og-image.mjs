#!/usr/bin/env node
/**
 * Rebuilds the website's share cards — docs/og-image.jpg (English) and
 * docs/og-image-pt-BR.jpg — from scripts/og-image/card.html: the mascot, the
 * name and the tagline beside the commit graph screenshot.
 *
 *   npm run og-image
 *
 * Renders with the project's own Electron (offscreen), so it needs no browser
 * download; ffmpeg turns the PNGs into JPEG, the format every link-preview
 * scraper agrees on. The graph comes from docs/screenshots/graph-dark.webp, so
 * retake that first when the graph should change. The taglines live in the
 * card, beside the site's own hero copy they repeat.
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const work = mkdtempSync(join(tmpdir(), 'githuttbr-og-'))

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] })
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} exited ${r.status}`)
}

try {
  copyFileSync(join(ROOT, 'scripts/og-image/card.html'), join(work, 'card.html'))
  copyFileSync(join(ROOT, 'docs/githuttbr-mark.png'), join(work, 'mark.png'))
  copyFileSync(join(ROOT, 'docs/screenshots/graph-dark.webp'), join(work, 'graph.webp'))

  // An editor's terminal (VS Code, Cursor) exports ELECTRON_RUN_AS_NODE, which
  // would start Electron as plain Node.
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const electron = spawnSync('npx', ['electron', join(ROOT, 'scripts/og-image/render.cjs'), work], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'ignore', 'inherit']
  })
  if (electron.status !== 0) throw new Error(`electron exited ${electron.status}`)

  for (const [locale, out] of [
    ['en', 'docs/og-image.jpg'],
    ['pt-BR', 'docs/og-image-pt-BR.jpg']
  ]) {
    run('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(work, `og-${locale}.png`), '-q:v', '3', join(ROOT, out)])
    console.log(`✔ ${out}`)
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
