import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { join } from 'node:path'

/**
 * The installer ships `dependencies` only: main and preload leave node_modules
 * external, so a package they load that sits in devDependencies is missing
 * from the packaged app — and fails there, not in dev or in this suite. The
 * renderer's libraries are bundled by Vite and belong in devDependencies,
 * which keeps them out of the installer twice over. This holds the line.
 */
const ROOT = join(__dirname, '..')
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>
  optionalDependencies?: Record<string, string>
}
const shipped = new Set([...Object.keys(pkg.dependencies), ...Object.keys(pkg.optionalDependencies ?? {})])
const builtin = new Set([...builtinModules, 'electron'])

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.(ts|tsx|mjs|js)$/.test(name) ? [path] : []
  })
}

/** Package names a file loads at runtime: static imports (not `import type`), `import('x')` and `require('x')`. */
function runtimePackages(source: string): string[] {
  const specs: string[] = []
  for (const m of source.matchAll(/(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/g)) {
    if (!m[1]) specs.push(m[2])
  }
  for (const m of source.matchAll(/\b(?:import|require)\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.push(m[1])
  return specs
    .filter((s) => !/^[./]/.test(s) && !s.startsWith('node:'))
    .map((s) => (s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0]))
    .filter((name) => !builtin.has(name))
}

function missingFrom(files: string[]): string[] {
  const out = new Set<string>()
  for (const file of files) {
    for (const name of runtimePackages(readFileSync(file, 'utf8'))) {
      if (!shipped.has(name)) out.add(`${name} (${file.slice(ROOT.length + 1)})`)
    }
  }
  return [...out].sort()
}

describe('runtime dependencies', () => {
  it('main, preload and shared load only packages the installer ships', () => {
    const files = ['src/main', 'src/preload', 'src/shared'].flatMap((d) => sources(join(ROOT, d)))
    expect(missingFrom(files)).toEqual([])
  })

  it('the website generator loads only production packages — its CI installs with --omit=dev', () => {
    expect(missingFrom([join(ROOT, 'scripts/build-site.mjs'), join(ROOT, 'scripts/docs-check.mjs')])).toEqual([])
  })
})
