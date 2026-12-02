// Upload release files to one GitHub release, named by its id.
//
// Why an id and not the tag: a draft is not found by tag right after it is
// created, so anything that looks it up by tag may decide it does not exist
// and create another. electron-builder's own --publish did exactly that for
// v4.76.0 — Linux and Windows each made their own draft (Windows two), and the
// publish job found the first one empty. The draft job creates the one draft
// and hands its id to every job that uploads.
//
// Usage (GH_TOKEN in the environment):
//   node scripts/release-upload.mjs <owner/repo> <release-id> <file>...
// Files go up in the order given — put the update yml last, so no updater
// reads a yml whose installer is not there yet. A file already attached under
// the same name is replaced, so a re-run job finishes instead of failing.

import { readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'
import { pathToFileURL } from 'node:url'

const API = 'https://api.github.com'
const UPLOADS = 'https://uploads.github.com'

/**
 * Which attached assets a run must delete first: the ones sharing a name
 * with a file about to go up.
 * @param {Array<{ id: number; name: string }>} assets on the release now
 * @param {string[]} names the files' names
 * @returns {number[]} asset ids
 */
export function assetsToReplace(assets, names) {
  const wanted = new Set(names)
  return assets.filter((a) => wanted.has(a.name)).map((a) => a.id)
}

/** @param {string} repo @param {string} id */
export function checkTarget(repo, id) {
  // An owner is letters, digits and hyphens; a name may hold dots but is never . or ..
  if (!/^[A-Za-z0-9-]+\/(?!\.\.?$)[A-Za-z0-9_.-]+$/.test(repo)) return `not an owner/repo: ${repo}`
  if (!/^\d+$/.test(id)) return `not a release id: ${id}`
  return null
}

async function call(url, init, token) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', ...(init.headers ?? {}) }
    })
    // A 5xx from the upload host is usually a hiccup: two more tries, then give up.
    if (res.status >= 500 && attempt < 3) {
      await new Promise((r) => setTimeout(r, attempt * 5000))
      continue
    }
    return res
  }
}

async function main() {
  const [repo, id, ...files] = process.argv.slice(2)
  const token = process.env.GH_TOKEN
  const bad = checkTarget(repo ?? '', id ?? '')
  if (bad || !files.length || !token) {
    console.error(bad ?? (token ? 'no files to upload' : 'GH_TOKEN is not set'))
    console.error('usage: release-upload.mjs <owner/repo> <release-id> <file>...')
    process.exit(2)
  }
  const rel = await call(`${API}/repos/${repo}/releases/${id}`, {}, token)
  if (!rel.ok) throw new Error(`release ${id}: ${rel.status} ${await rel.text()}`)
  const { assets = [] } = await rel.json()
  for (const assetId of assetsToReplace(assets, files.map((f) => basename(f)))) {
    const del = await call(`${API}/repos/${repo}/releases/assets/${assetId}`, { method: 'DELETE' }, token)
    if (!del.ok && del.status !== 404) throw new Error(`delete asset ${assetId}: ${del.status}`)
  }
  for (const file of files) {
    const name = basename(file)
    const body = readFileSync(file)
    const res = await call(
      `${UPLOADS}/repos/${repo}/releases/${id}/assets?name=${encodeURIComponent(name)}`,
      { method: 'POST', body, headers: { 'content-type': 'application/octet-stream', 'content-length': String(statSync(file).size) } },
      token
    )
    if (!res.ok) throw new Error(`upload ${name}: ${res.status} ${await res.text()}`)
    console.log(`uploaded ${name}`)
  }
}

// pathToFileURL, not `file://${argv[1]}`: on Windows the two spellings never match.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err))
    process.exit(1)
  })
}
