#!/usr/bin/env node
/**
 * Adds the "- " items of each changelog entry's commit body under that entry.
 *
 * The conventional-changelog writer prints only a commit's subject. GitHuttBr
 * merges a feature into main with one commit whose body lists what the
 * release brings, so without this the in-app "What's new" page and the
 * GitHub release notes (cut from CHANGELOG.md at the tag) show one line per
 * version. Run by release-it before the release commit (`before:git:release`),
 * so the tag carries the full entry. release-it has already staged its files by
 * then, so the hook stages CHANGELOG.md itself (`… && git add CHANGELOG.md`) —
 * without it v4.58.0 was tagged with the one-line entry.
 *
 *   node scripts/enrich-changelog.mjs          # the newest version only
 *   node scripts/enrich-changelog.mjs --all    # every version (backfill)
 *
 * A hand-written `## Unreleased` section lists what is coming before the version
 * exists. At release, each of its entries gives its items to the generated entry
 * with the same title and leaves; one that matches none stays, with a warning.
 *
 * Idempotent: an entry that already has a sub-list is left alone. Trailers
 * (Co-Authored-By and the like) and prose paragraphs are never copied. A `#`
 * followed by a digit gets a word joiner after it, because GitHub would link
 * `#123` in release notes as an issue reference.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ENTRY = /^\* .*\(\[[0-9a-f]{7,40}\]\([^)]*\/commit\/([0-9a-f]{40})\)\)\s*$/
const WORD_JOINER = '⁠'

/** The "- " items of a commit body, each joined onto one line. */
export function bodyItems(body) {
  const items = []
  let current = null
  for (const raw of body.split('\n')) {
    const line = raw.replace(/\s+$/, '')
    if (line.startsWith('- ')) {
      if (current) items.push(current)
      current = line.slice(2).trim()
    } else if (current !== null && /^\s+\S/.test(line)) {
      // A wrapped item is indented; a trailer never is, so a continuation line
      // that happens to read like one ("purpose: …") stays part of the item.
      current += ' ' + line.trim()
    } else {
      if (current) items.push(current)
      current = null
    }
  }
  if (current) items.push(current)
  return items.map((item) => item.replace(/#(\d)/g, `#${WORD_JOINER}$1`))
}

/**
 * The changelog with each entry's body items added under it. `getBody` maps a
 * full commit sha to its body; `all` widens the pass from the newest version
 * to every version.
 */
export function enrichChangelog(text, getBody, { all = false } = {}) {
  const lines = text.split('\n')
  const out = []
  let versions = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    out.push(line)
    if (line.startsWith('## ')) versions++
    if (!all && versions > 1) continue
    const match = ENTRY.exec(line)
    if (!match) continue
    // Already enriched (a re-run, or edited by hand): leave it.
    if ((lines[i + 1] ?? '').startsWith('  - ')) continue
    let body = ''
    try {
      body = getBody(match[1])
    } catch {
      continue
    }
    for (const item of bodyItems(body)) out.push(`  - ${item}`)
  }
  return out.join('\n')
}

/** An entry's title, without the commit link or the `(#12)` a squash merge adds to the subject. */
const TITLE = /^\* (.*?)(?: \(\[?#\d+[^)]*\)?\)?)?(?: \(\[[0-9a-f]{7,40}\]\(.*)?$/

/**
 * Moves the `## Unreleased` entries into the newest version's. Returns the new
 * text and the titles that matched nothing, which stay where they were. Without
 * a version above the section there is no release to move them to.
 */
export function foldUnreleased(text) {
  const lines = text.split('\n')
  const headings = lines.flatMap((line, i) => (line.startsWith('## ') ? [i] : []))
  const at = headings.findIndex((i) => /^## Unreleased\s*$/.test(lines[i]))
  if (at !== 1) return { text, unmatched: [] }
  const start = headings[1]
  const end = headings[2] ?? lines.length

  const entries = []
  let heading = ''
  for (const line of lines.slice(start + 1, end)) {
    if (line.startsWith('### ')) heading = line
    else if (line.startsWith('* ')) entries.push({ heading, title: TITLE.exec(line)[1], lines: [line] })
    else if (line.startsWith('  ') && entries.length) entries.at(-1).lines.push(line)
  }

  const release = lines.slice(0, start).flatMap((line) => {
    const found = line.startsWith('* ') ? entries.find((e) => !e.used && e.title === TITLE.exec(line)[1]) : undefined
    if (!found) return [line]
    found.used = true
    return [line, ...found.lines.slice(1)]
  })
  const left = entries.filter((e) => !e.used)
  const kept = left.length ? ['## Unreleased', ''] : []
  for (const h of new Set(left.map((e) => e.heading))) {
    if (h) kept.push(h, '')
    kept.push(...left.filter((e) => e.heading === h).flatMap((e) => e.lines), '')
  }
  return { text: [...release, ...kept, ...lines.slice(end)].join('\n'), unmatched: left.map((e) => e.title) }
}

function gitBody(sha) {
  return execFileSync('git', ['log', '-1', '--format=%b', sha], { encoding: 'utf8' })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = 'CHANGELOG.md'
  const all = process.argv.includes('--all')
  const before = readFileSync(file, 'utf8')
  const { text, unmatched } = foldUnreleased(before)
  for (const title of unmatched) console.warn(`CHANGELOG.md: still under Unreleased, no commit has this title: ${title}`)
  const after = enrichChangelog(text, gitBody, { all })
  if (after !== before) writeFileSync(file, after)
}
