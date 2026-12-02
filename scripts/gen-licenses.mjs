#!/usr/bin/env node
/**
 * Bundles the licence of every dependency that actually ships.
 *
 * Attribution is a shipping requirement, not a nicety: MIT, BSD and Apache all
 * ask that their notice travels with the binary. Reading `node_modules` at
 * runtime is not an option — it does not exist inside a packaged app — so the
 * texts are collected here, at build time, into a JSON the renderer imports.
 *
 * Scope is the production tree (every lockfile entry not flagged `dev`, the set
 * `npm ls --omit=dev --all` shows) plus Electron, which ships as the runtime
 * even though npm files it under devDeps, the tree-sitter grammars, whose
 * .wasm ships in resources/tree-sitter although their packages are devDeps, and
 * every devDependency the renderer imports (with what it depends on): Vite
 * bundles those into out/renderer, so they ship without being in node_modules.
 *
 * Run by `npm run build`; the result is committed so typecheck and tests work
 * on a fresh clone without a generate step.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'src/renderer/src/licenses.generated.json')

/** Files a package may keep its licence text in, in preference order. */
const LICENSE_FILE = /^(licen[cs]e|copying|notice)(\.(md|txt|markdown))?$/i

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

/** The licence text a package ships, if it ships one. */
function licenseText(dir) {
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return null
  }
  const hits = names.filter((n) => LICENSE_FILE.test(n)).sort()
  for (const name of hits) {
    try {
      const text = readFileSync(join(dir, name), 'utf8').trim()
      // Some packages ship a stub pointing elsewhere; a one-liner is not a text.
      if (text.length > 40) return text
    } catch {
      /* unreadable — try the next candidate */
    }
  }
  return null
}

/** Packages whose manifest only says "SEE LICENSE IN …": the SPDX id their licence
 *  file states. None ships today; the map stays for the next one that does. */
const LICENSE_FROM_FILE = {}

/** npm records `license`, older packages `licenses: [{type}]`. */
function licenseId(pkg) {
  if (LICENSE_FROM_FILE[pkg.name]) return LICENSE_FROM_FILE[pkg.name]
  if (typeof pkg.license === 'string') return pkg.license
  if (pkg.license?.type) return pkg.license.type
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => l.type ?? l).join(' OR ')
  return 'UNKNOWN'
}

function homepage(pkg) {
  if (pkg.homepage) return pkg.homepage
  const repo = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url
  if (!repo) return null
  return repo
    .replace(/^git\+/, '')
    .replace(/\.git$/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^github:/, 'https://github.com/')
}

/**
 * Every package that ships, read from the lockfile: each `node_modules/...` key
 * not flagged `dev`. That is the set `npm ls --omit=dev` prints — devOptional
 * and optional entries included — without parsing a printed path. npm 12 masks
 * hex- and UUID-looking path segments as `***` in that output, so a checkout
 * under such a directory resolved to nothing and the list silently shrank to
 * Electron alone; and a symlinked node_modules made npm call every dev package
 * extraneous and list it. The lockfile has neither problem.
 *
 * Returns `{ path, optional }` with `path` relative to the project root,
 * hoisted packages before nested ones. That order is what the output's stable
 * sort by name falls back on when two versions share a name (tslib, argparse),
 * so it decides the bytes of the committed file. Exported for the test suite.
 */
export function productionPackages(lock) {
  if (!lock || typeof lock.packages !== 'object' || lock.packages === null) {
    throw new Error('package-lock.json has no `packages` map (lockfileVersion 2 or later is required)')
  }
  const out = []
  for (const [key, entry] of Object.entries(lock.packages)) {
    // '' is the project itself; anything outside node_modules is a workspace or a link target.
    if (!key.startsWith('node_modules/') && !key.includes('/node_modules/')) continue
    if (entry.dev) continue
    out.push({ path: key, optional: Boolean(entry.optional || entry.devOptional) })
  }
  const depth = (p) => p.split('node_modules/').length
  return out.sort((a, b) => depth(a.path) - depth(b.path) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}

/**
 * The packages one source file loads at runtime, by name: `import … from 'x'`,
 * `import 'x/y.css'`, `export … from 'x'`, a lazy `import('x')`, and the
 * `url(@scope/pkg/…)` a stylesheet points at.
 * Relative paths are not packages, and `import type` ships nothing.
 * Exported for the test suite.
 */
export function importedPackages(source) {
  const names = new Set()
  const add = (spec) => names.add(spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0])
  for (const m of source.matchAll(/(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/g)) {
    if (!m[1] && !/^[./]/.test(m[2])) add(m[2])
  }
  for (const m of source.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    if (!/^[./]/.test(m[1])) add(m[1])
  }
  for (const m of source.matchAll(/url\(\s*['"]?([^'")\s]+)/g)) {
    if (/^(@[\w.-]+\/)?[\w.-]+\//.test(m[1]) && !/^[./]|^[a-z]+:/i.test(m[1])) add(m[1])
  }
  return names
}

/**
 * `roots` and every package they depend on, as lockfile paths. Each dependency
 * resolves the way Node does: nested under the package that asks for it first,
 * then one level up, up to the hoisted copy. Exported for the test suite.
 */
export function packageClosure(lock, roots) {
  const seen = new Set()
  const resolve = (from, name) => {
    for (let base = from; ; ) {
      const path = `${base}/node_modules/${name}`
      if (lock.packages[path]) return path
      const up = base.lastIndexOf('/node_modules/')
      if (up < 0) break
      base = base.slice(0, up)
    }
    return lock.packages[`node_modules/${name}`] ? `node_modules/${name}` : null
  }
  const visit = (path) => {
    if (!path || seen.has(path)) return
    seen.add(path)
    const entry = lock.packages[path]
    for (const dep of Object.keys({ ...entry.dependencies, ...entry.optionalDependencies })) visit(resolve(path, dep))
  }
  for (const name of roots) visit(lock.packages[`node_modules/${name}`] ? `node_modules/${name}` : null)
  return [...seen].sort()
}

/** Every file under `dir` the renderer is built from. */
function rendererSources(dir) {
  const out = []
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, f.name)
    if (f.isDirectory()) out.push(...rendererSources(path))
    else if (/\.(tsx?|css)$/.test(f.name)) out.push(path)
  }
  return out
}

/** Fail the build rather than ship an attribution list with holes in it. */
function fail(message) {
  console.error(`licenses: ${message}`)
  process.exit(1)
}

function entryFor(dir) {
  const pkg = readJson(join(dir, 'package.json'))
  return {
    name: pkg.name,
    version: pkg.version ?? '',
    license: licenseId(pkg),
    homepage: homepage(pkg),
    text: licenseText(dir)
  }
}

async function main() {
  const lock = readJson(join(ROOT, 'package-lock.json'))
  const manifest = readJson(join(ROOT, 'package.json'))
  const packages = productionPackages(lock)

  // devDependencies the renderer imports ship inside out/renderer (fonts first):
  // they and everything they pull in get attribution like any production package.
  const imported = new Set()
  for (const file of rendererSources(join(ROOT, 'src/renderer/src'))) {
    for (const name of importedPackages(readFileSync(file, 'utf8'))) imported.add(name)
  }
  const bundledDev = Object.keys(manifest.devDependencies ?? {}).filter((n) => imported.has(n))
  const known = new Set(packages.map((p) => p.path))
  for (const path of packageClosure(lock, bundledDev)) {
    if (!known.has(path)) packages.push({ path, optional: Boolean(lock.packages[path].optional) })
  }

  // Every direct dependency must be in the lockfile; one that is not means the
  // lockfile is stale, and the list would be too.
  const listed = new Set(packages.map((p) => p.path))
  const stale = Object.keys(manifest.dependencies ?? {}).filter((n) => !listed.has(`node_modules/${n}`))
  if (stale.length) fail(`not in package-lock.json: ${stale.join(', ')} — run npm install`)

  const entries = new Map()
  const missing = []
  for (const { path, optional } of packages) {
    const dir = join(ROOT, path)
    if (!existsSync(join(dir, 'package.json'))) {
      // An optional package for another platform is legitimately absent, as in `npm ls`.
      if (!optional) missing.push(path)
      continue
    }
    const entry = entryFor(dir)
    if (!entry.name) fail(`${path}/package.json has no name`)
    entries.set(`${entry.name}@${entry.version}`, entry)
  }
  if (missing.length) {
    fail(`${missing.length} production package(s) not installed, e.g. ${missing.slice(0, 5).join(', ')} — run npm ci`)
  }

  // Electron is a devDependency by convention but is the runtime the app ships.
  const electron = join(ROOT, 'node_modules', 'electron')
  if (!existsSync(join(electron, 'package.json'))) fail('node_modules/electron is not installed — run npm ci')
  const e = entryFor(electron)
  entries.set(`${e.name}@${e.version}`, e)

  // Imported here, not at the top: the broken-install test runs a lone copy of
  // this script, which must still reach the `missing` failure above.
  const { GRAMMARS, grammarSource } = await import('./grammars.mjs')
  for (const dir of new Set(GRAMMARS.map((g) => join(ROOT, grammarSource(g))))) {
    if (!existsSync(join(dir, 'package.json'))) fail(`${dir.slice(ROOT.length + 1)} is not installed — run npm ci`)
    const g = entryFor(dir)
    entries.set(`${g.name}@${g.version}`, g)
  }

  const list = [...entries.values()].sort((a, b) => a.name.localeCompare(b.name))
  writeFileSync(OUT, `${JSON.stringify(list, null, 2)}\n`)

  const withText = list.filter((x) => x.text).length
  console.log(`licenses: ${list.length} packages (${withText} with full text) → ${OUT.replace(`${ROOT}/`, '')}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
