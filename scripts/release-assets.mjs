// What a GitHub release must carry before it goes public, and what the macOS
// half must carry before it is uploaded. electron-updater reads latest*.yml and
// then downloads the files those name, so the check is "every yml is there and
// every file it names is there" — no file name is hard-coded except the ymls.
//
// Usage:
//   node scripts/release-assets.mjs gate <assets.json> <dir-with-ymls>
//       assets.json = `gh release view TAG --json assets`; the ymls downloaded
//       into <dir>. Exit 1 with the missing names when Linux or Windows is not
//       complete.
//   node scripts/release-assets.mjs mac-upload <dist-dir> <version>
//       Prints the files to upload, one per line, latest-mac.yml last. Exit 1
//       when the yml names a file the build did not produce, or another version.
//   node scripts/release-assets.mjs mac-upload-check <assets.json>
//       Prints `upload`, or `skip: <reason>` when latest-mac.yml is already
//       attached by another run.
//   node scripts/release-assets.mjs upload <dist-dir> <version> <latest.yml|latest-linux.yml>
//       Prints the Linux or Windows files to upload, the yml last. Exit 1 when
//       the yml names a file the build did not produce, or another version.
//   node scripts/release-assets.mjs has-mac <assets.json>
//       Prints `yes` or `no`.

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const PUBLISH_YMLS = ['latest.yml', 'latest-linux.yml']
export const MAC_YML = 'latest-mac.yml'

/**
 * The few fields of an electron-builder update file we need. It is flat YAML
 * written by js-yaml; reading `url:` and `version:` lines keeps this script
 * free of dependencies, which matters in a job that has not run npm ci.
 * @param {string} text
 * @returns {{ version: string | null; urls: string[] }}
 */
export function parseUpdateInfo(text) {
  const unquote = (s) => s.trim().replace(/^(['"])(.*)\1$/, '$2')
  let version = null
  const urls = []
  for (const line of text.split(/\r?\n/)) {
    const v = /^version:\s*(.+)$/.exec(line)
    if (v) version = unquote(v[1])
    const u = /^\s*(?:-\s*)?url:\s*(.+)$/.exec(line)
    if (u) urls.push(unquote(u[1]))
  }
  return { version, urls: [...new Set(urls)] }
}

/** @param {{ assets?: Array<{ name: string }> } | Array<{ name: string }>} payload */
export function assetNames(payload) {
  const list = Array.isArray(payload) ? payload : (payload.assets ?? [])
  return list.map((a) => a.name)
}

/**
 * Linux and Windows are complete: both ymls are attached and every file they
 * point at is attached too.
 * @param {string[]} names asset names on the release
 * @param {Record<string, string | undefined>} ymls yml name -> its text, when downloaded
 * @returns {{ ok: boolean; missing: string[] }}
 */
export function publishGate(names, ymls) {
  const have = new Set(names)
  const missing = []
  for (const y of PUBLISH_YMLS) {
    if (!have.has(y) || ymls[y] == null) {
      missing.push(y)
      continue
    }
    const { urls } = parseUpdateInfo(ymls[y] ?? '')
    if (!urls.length) missing.push(`${y} (names no file)`)
    for (const u of urls) if (!have.has(u)) missing.push(u)
  }
  return { ok: missing.length === 0, missing }
}

/** @param {string[]} names */
export function hasMac(names) {
  return names.includes(MAC_YML)
}

/**
 * Whether a macOS build should upload, decided from the release's assets read
 * right before uploading. latest-mac.yml goes up last, so its presence means
 * another run already finished a complete upload for this tag (assets belong
 * to one release, so one version): clobbering that run's zips now would leave
 * its yml's sha512 pointing at different bytes. Binaries without the yml are
 * a half-finished upload, and finishing it with --clobber is safe.
 * @param {string[]} names asset names on the release
 * @returns {{ upload: true } | { upload: false; reason: string }}
 */
export function macUploadCheck(names) {
  if (hasMac(names)) return { upload: false, reason: `${MAC_YML} is already attached; another run uploaded macOS` }
  return { upload: true }
}

/**
 * The macOS files to upload from a `--publish never` build, the yml last so an
 * updater never reads a latest-mac.yml whose zip is not there yet.
 * @param {string[]} files names in the dist directory
 * @param {string | null} ymlText latest-mac.yml, or null when the build wrote none
 * @param {string} version package.json version the tag is for
 * @returns {{ ok: true; upload: string[] } | { ok: false; error: string }}
 */
export function macUploadPlan(files, ymlText, version) {
  if (ymlText == null) return { ok: false, error: `${MAC_YML} was not written by the build` }
  const info = parseUpdateInfo(ymlText)
  if (info.version !== version) {
    return { ok: false, error: `${MAC_YML} is for ${info.version ?? 'no version'}, expected ${version}` }
  }
  const have = new Set(files)
  const absent = info.urls.filter((u) => !have.has(u))
  if (absent.length) return { ok: false, error: `${MAC_YML} names files the build did not produce: ${absent.join(', ')}` }
  // Both architectures, or an Intel (or Apple silicon) user is left behind.
  for (const arch of ['arm64', 'x64']) {
    if (!info.urls.some((u) => u.endsWith(`-${arch}.zip`))) {
      return { ok: false, error: `${MAC_YML} has no ${arch} zip` }
    }
  }
  const binaries = files
    .filter((f) => f.includes(`-${version}-`) && /\.(dmg|zip)(\.blockmap)?$/.test(f))
    .sort()
  return { ok: true, upload: [...binaries, MAC_YML] }
}

/**
 * The Linux or Windows files to upload from a `--publish never` build — the
 * same rule as macOS: every file the yml names must exist, the yml goes last.
 * Linux also ships a .deb its yml does not name; every installer of this
 * version is uploaded, with the blockmaps differential updates read.
 * @param {string[]} files names in the dist directory
 * @param {string} yml `latest.yml` (Windows) or `latest-linux.yml`
 * @param {string | null} ymlText that file, or null when the build wrote none
 * @param {string} version package.json version the tag is for
 * @returns {{ ok: true; upload: string[] } | { ok: false; error: string }}
 */
export function desktopUploadPlan(files, yml, ymlText, version) {
  if (!PUBLISH_YMLS.includes(yml)) return { ok: false, error: `${yml} is not a Linux or Windows update file` }
  if (ymlText == null) return { ok: false, error: `${yml} was not written by the build` }
  const info = parseUpdateInfo(ymlText)
  if (info.version !== version) {
    return { ok: false, error: `${yml} is for ${info.version ?? 'no version'}, expected ${version}` }
  }
  if (!info.urls.length) return { ok: false, error: `${yml} names no file` }
  const have = new Set(files)
  const absent = info.urls.filter((u) => !have.has(u))
  if (absent.length) return { ok: false, error: `${yml} names files the build did not produce: ${absent.join(', ')}` }
  const exts = yml === 'latest.yml' ? /\.exe(\.blockmap)?$/ : /\.(AppImage|deb)(\.blockmap)?$/
  const binaries = files.filter((f) => f.includes(version) && exts.test(f)).sort()
  return { ok: true, upload: [...binaries, yml] }
}

// pathToFileURL, not `file://${argv[1]}`: on Windows the two spellings never match
// (file:///D:/a/… against file://D:\a\…), and the command would silently do nothing.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, a, b] = process.argv.slice(2)
  const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'))
  if (cmd === 'gate') {
    const names = assetNames(readJson(a))
    /** @type {Record<string, string | undefined>} */
    const ymls = {}
    for (const y of PUBLISH_YMLS) if (existsSync(join(b, y))) ymls[y] = readFileSync(join(b, y), 'utf8')
    const g = publishGate(names, ymls)
    if (!g.ok) {
      console.log(`missing: ${g.missing.join(', ')}`)
      process.exit(1)
    }
    console.log('complete')
  } else if (cmd === 'mac-upload') {
    const yml = join(a, MAC_YML)
    const plan = macUploadPlan(readdirSync(a), existsSync(yml) ? readFileSync(yml, 'utf8') : null, b)
    if (!plan.ok) {
      console.error(plan.error)
      process.exit(1)
    }
    for (const f of plan.upload) console.log(join(a, f))
  } else if (cmd === 'upload') {
    // upload <dist-dir> <version> <latest.yml | latest-linux.yml>
    const yml = process.argv[5]
    const path = join(a, yml ?? '')
    const plan = desktopUploadPlan(readdirSync(a), yml, yml && existsSync(path) ? readFileSync(path, 'utf8') : null, b)
    if (!plan.ok) {
      console.error(plan.error)
      process.exit(1)
    }
    for (const f of plan.upload) console.log(join(a, f))
  } else if (cmd === 'has-mac') {
    console.log(hasMac(assetNames(readJson(a))) ? 'yes' : 'no')
  } else if (cmd === 'mac-upload-check') {
    const c = macUploadCheck(assetNames(readJson(a)))
    console.log(c.upload ? 'upload' : `skip: ${c.reason}`)
  } else {
    console.error('usage: release-assets.mjs gate|upload|mac-upload|mac-upload-check|has-mac …')
    process.exit(2)
  }
}
