import { describe, expect, it } from 'vitest'
// @ts-expect-error — a plain .mjs script, no type declarations
import { bodyItems, enrichChangelog, foldUnreleased } from '../scripts/enrich-changelog.mjs'

const SHA_A = 'a'.repeat(40)
const SHA_B = 'b'.repeat(40)

const changelog = [
  '## [2.1.0](https://example.test/compare/v2.0.0...v2.1.0) (2026-01-02)',
  '',
  '### Features',
  '',
  `* **pr:** a new tab ([aaaaaaa](https://example.test/commit/${SHA_A}))`,
  '',
  '## [2.0.0](https://example.test/compare/v1.0.0...v2.0.0) (2026-01-01)',
  '',
  '### Features',
  '',
  `* **ui:** an older thing ([bbbbbbb](https://example.test/commit/${SHA_B}))`,
  ''
].join('\n')

const bodies: Record<string, string> = {
  [SHA_A]: [
    '- The tab lists every push, newest first, with its',
    '  date and author.',
    '- A New badge marks what arrived since your last visit.',
    '',
    'Co-Authored-By: Someone <someone@example.test>'
  ].join('\n'),
  [SHA_B]: '- Older item one.\n- Older item two.\n'
}

describe('enrich-changelog', () => {
  it('joins wrapped items and drops trailers', () => {
    expect(bodyItems(bodies[SHA_A])).toEqual([
      'The tab lists every push, newest first, with its date and author.',
      'A New badge marks what arrived since your last visit.'
    ])
  })

  it('keeps a wrapped line that reads like a trailer inside its item', () => {
    expect(bodyItems('- It has no undo on\n  purpose: undoing would write it back.\n')).toEqual([
      'It has no undo on purpose: undoing would write it back.'
    ])
  })

  it('ignores prose paragraphs and keeps only "- " items', () => {
    expect(bodyItems('Some prose about why.\n\n- One item.\n')).toEqual(['One item.'])
  })

  it('keeps GitHub from linking a hash-number as an issue', () => {
    const [item] = bodyItems('- Fixes the case in #12.')
    expect(item).not.toMatch(/#\d/)
    expect(item.replace(/⁠/g, '')).toBe('Fixes the case in #12.')
  })

  it('enriches only the newest version by default', () => {
    const out = enrichChangelog(changelog, (sha: string) => bodies[sha])
    expect(out).toContain('  - The tab lists every push, newest first, with its date and author.')
    expect(out).not.toContain('  - Older item one.')
  })

  it('enriches every version with all, and is idempotent', () => {
    const once = enrichChangelog(changelog, (sha: string) => bodies[sha], { all: true })
    expect(once).toContain('  - Older item two.')
    const twice = enrichChangelog(once, (sha: string) => bodies[sha], { all: true })
    expect(twice).toBe(once)
  })

  it('leaves an entry alone when its commit cannot be read', () => {
    const out = enrichChangelog(
      changelog,
      () => {
        throw new Error('unknown revision')
      },
      { all: true }
    )
    expect(out).toBe(changelog)
  })
})

describe('foldUnreleased', () => {
  const [release, older] = [changelog.slice(0, changelog.indexOf('## [2.0.0]')), changelog.slice(changelog.indexOf('## [2.0.0]'))]
  const unreleased = (...entries: string[]): string => ['## Unreleased', '', '### Features', '', ...entries, '', ''].join('\n')

  it('gives the items to the entry with the same title and drops the section', () => {
    const { text, unmatched } = foldUnreleased(release + unreleased('* **pr:** a new tab', '  - Written by hand.') + older)
    expect(unmatched).toEqual([])
    expect(text).not.toContain('Unreleased')
    expect(text).toContain(`${SHA_A}))\n  - Written by hand.\n`)
    expect(text.endsWith(older)).toBe(true)
    // The commit's own body does not come on top of it.
    expect(enrichChangelog(text, (sha: string) => bodies[sha] ?? '')).toBe(text)
  })

  it('matches through the pull request number a squash merge adds', () => {
    const section = unreleased('* **pr:** a new tab', '  - One.')
    for (const suffix of [' (#12)', ' ([#12](https://example.test/issues/12))']) {
      const squashed = release.replace('a new tab', `a new tab${suffix}`)
      expect(foldUnreleased(squashed + section + older).unmatched).toEqual([])
    }
  })

  it('keeps an entry no commit has, and names it', () => {
    const { text, unmatched } = foldUnreleased(
      release + unreleased('* **pr:** a new tab', '  - One.', '* **ui:** renamed since', '  - Two.') + older
    )
    expect(unmatched).toEqual(['**ui:** renamed since'])
    expect(text).toContain('## Unreleased\n\n### Features\n\n* **ui:** renamed since\n  - Two.\n\n## [2.0.0]')
  })

  it('changes nothing before a release, or without the section', () => {
    expect(foldUnreleased(unreleased('* **pr:** a new tab') + changelog).text).toBe(unreleased('* **pr:** a new tab') + changelog)
    expect(foldUnreleased(changelog).text).toBe(changelog)
  })
})
