import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '', on: () => undefined }, BrowserWindow: { getAllWindows: () => [] }, ipcMain: { handle: () => undefined }, safeStorage: {} }))

import { getStopReason, assignPreviousPoints } from '../src/main/aiReviews'
import { getReviewFileName } from '../src/main/aiReviewFile'
import { getReadFiles, groundReviewFindings, mergeReadFiles, parsePatch, planReview, renderPart, validatePartReview } from '../src/main/aiReviewParts'
import { buildPartSystemPrompt } from '../src/main/aiReviewPrompt'
import {
  BUILTIN_REVIEW_TEMPLATES,
  fillReviewFormat,
  getReviewFormatField,
  formatFinding,
  formatFindingBlock,
  formatFindingBody,
  formatGeneralComment,
  formatReadFiles,
  formatReviewDocument,
  getOwnRules,
  getReviewSettings,
  getReviewTemplateFor,
  getReviewVerdict,
  listReviewTemplates,
  type AIReview,
  type ReviewFinding
} from '../src/shared/aiReview'
import { splitDiff } from '../src/shared/splitDiff'
import { getHeldFindingIds, getSentFindings, isGeneralHeld } from '../src/renderer/src/lib/aiReviewHold'
import { isWrittenByViewer } from '../src/renderer/src/lib/commentEdit'
import { createPendingComment } from '../src/renderer/src/lib/prPendingReview'
import { createPrViewState, removeSentDrafts } from '../src/renderer/src/lib/prViewState'
import {
  filterPoints,
  filterReviews,
  getLatestReviews,
  getShownRound,
  getNextPart,
  getNextPoint,
  getReviewPoints,
  getSeverityCounts,
  isReviewUnseen,
  findPrFile,
  locateFindings,
  getFindingOnLine,
  setMentionInText,
  sortReviews
} from '../src/renderer/src/lib/aiReviewView'
// api.ts reads window.api while it loads.
vi.stubGlobal('window', { api: {} })
const { getReviewLabels, getWrittenLanguage, hasCurrentLabels } = await import('../src/renderer/src/lib/aiReviewLabels')
const { formatReviewSample, getDefaultReviewFormat, getUnknownFormatFields, getUsedFormatFields, REVIEW_FORMAT_FIELDS } = await import(
  '../src/renderer/src/lib/aiReviewFormat'
)
const { loadLocale, translate } = await import('../src/renderer/src/i18n')
await loadLocale('pt-BR')
import { runPool } from '../src/renderer/src/lib/runPool'
import { mergeSectionOrder } from '../src/renderer/src/lib/sidebarFilter'
import type { PrFile, PrLineAnchor } from '../src/shared/types'

const PATCH = ['@@ -1,3 +1,4 @@', ' const a = 1', '-const b = 2', '+const b = 3', '+const c = readAll(user)', ' export { a }'].join('\n')

const finding = (over: Partial<ReviewFinding> = {}): ReviewFinding => ({
  id: '1.1', part: 0, severity: 'blocking', path: 'src/a.ts', line: 3, side: 'new', code: 'const c = readAll(user)',
  title: 'Reads everything', problem: 'No limit.', scenario: 'A user with 10k rows.', suggestion: 'Page it.', ...over
})

const review = (over: Partial<AIReview> = {}): AIReview => ({
  id: 'abcd-12345678', createdAt: 1, round: 1, template: BUILTIN_REVIEW_TEMPLATES[0], templateLabel: 'Full',
  target: { repoPath: '/r', title: 'Search', source: 'feat/search', target: 'main', pr: { number: 7, remoteUrl: 'u', author: 'ana', url: '' } },
  labels: getReviewLabels('en'), accountLabel: 'Work', status: 'done', files: 1,
  parts: [{ label: 'src', files: 1, status: 'done' }], skipped: [], summary: 'Adds search.', findings: [], positives: [], previous: [], ...over
})

describe('splitDiff', () => {
  it('separates files, with renames, new files and binaries', () => {
    const diff = [
      'diff --git a/src/a.ts b/src/a.ts', 'index 1..2 100644', '--- a/src/a.ts', '+++ b/src/a.ts', PATCH,
      'diff --git a/old name.ts b/new name.ts', 'similarity index 90%', 'rename from old name.ts', 'rename to new name.ts',
      '--- a/old name.ts\t', '+++ b/new name.ts\t', '@@ -1 +1 @@', '-x', '+y',
      'diff --git a/logo.png b/logo.png', 'Binary files a/logo.png and b/logo.png differ', ''
    ].join('\n')
    const files = splitDiff(diff)
    expect(files.map((f) => [f.path, f.oldPath, !!f.patch])).toEqual([
      ['src/a.ts', undefined, true],
      ['new name.ts', 'old name.ts', true],
      ['logo.png', undefined, false]
    ])
  })

  it('reads the paths git quotes', () => {
    const diff = 'diff --git "a/caf\\303\\251.ts" "b/caf\\303\\251.ts"\n--- "a/caf\\303\\251.ts"\n+++ "b/caf\\303\\251.ts"\n@@ -1 +1 @@\n-a\n+b\n'
    expect(splitDiff(diff)[0].path).toBe('café.ts')
  })
})

describe('planReview', () => {
  it('says why each file it leaves out was left out', () => {
    const { parts, skipped, files } = planReview([
      { path: 'src/a.ts', patch: PATCH },
      { path: '.env', patch: PATCH },
      { path: 'package-lock.json', patch: PATCH },
      { path: 'logo.png' }
    ])
    expect(files).toBe(1)
    expect(parts).toHaveLength(1)
    expect(Object.fromEntries(skipped.map((s) => [s.path, s.reason]))).toEqual({ '.env': 'secret', 'package-lock.json': 'generated', 'logo.png': 'noDiff' })
  })

  it('cuts a large change into parts and lists what passes the limit', () => {
    const big = ['@@ -0,0 +1,400 @@', ...Array.from({ length: 400 }, (_, i) => `+const value${i} = '${'x'.repeat(40)}'`)].join('\n')
    const all = Array.from({ length: 6 }, (_, i) => ({ path: `src/f${i}.ts`, patch: big }))
    const whole = planReview(all)
    expect(whole.parts.length).toBeGreaterThan(2)
    expect(whole.skipped).toEqual([])
    const short = planReview(all, 2)
    expect(short.parts).toHaveLength(2)
    expect(short.skipped.length).toBeGreaterThan(0)
    expect(short.skipped.every((s) => s.reason === 'left')).toBe(true)
  })

  it('does not take a removed "-- x" line for a header', () => {
    expect(parsePatch('@@ -1,2 +1 @@\n--- old comment\n keep')[0].map((l) => l.kind)).toEqual(['del', 'ctx'])
  })
})

describe('what the model answers', () => {
  const part = planReview([{ path: 'src/a.ts', patch: PATCH }]).parts[0]

  it('shows labelled lines and accepts only those', () => {
    expect(renderPart(part)).toContain('N3 +const c = readAll(user)')
    const good = { severity: 'blocking', evidenceId: 'E1', line: 'N3', title: 'T', problem: 'P' }
    expect(validatePartReview({ summary: 'S', findings: [good] }, part, new Set())).toEqual([])
    expect(validatePartReview({ summary: 'S', findings: [{ ...good, line: 'N99' }] }, part, new Set())).toHaveLength(1)
    expect(validatePartReview({ summary: 'S', findings: [] }, part, new Set(['P1']))).toHaveLength(1)
  })

  it('places a finding from its label and drops one that cites nothing', () => {
    const out = groundReviewFindings(
      [
        { severity: 'minor', evidenceId: 'E1', line: 'O2', title: 'Old', problem: 'P' },
        { severity: 'minor', evidenceId: 'E9', line: 'N1', title: 'Made up', problem: 'P' },
        null
      ],
      part,
      0
    )
    expect(out.map((f) => [f.path, f.line, f.side, f.code])).toEqual([['src/a.ts', 2, 'old', 'const b = 2']])
  })

  it('takes a last line only from the same side, after the first', () => {
    const at = (line: string, endLine: string): number | undefined =>
      groundReviewFindings([{ severity: 'minor', evidenceId: 'E1', line, endLine, title: 'T', problem: 'P' }], part, 0)[0].endLine
    expect([at('N2', 'N3'), at('N3', 'N3'), at('N3', 'N2'), at('N2', 'O2'), at('N2', 'N99')]).toEqual([3, undefined, undefined, undefined, undefined])
  })

  it('lists every file it read, with a note or without, once', () => {
    const first = getReadFiles([{ evidenceId: 'E1', result: 'Fine' }, null], part)
    expect(first).toEqual([{ path: 'src/a.ts', from: 2, to: 3, note: 'Fine' }])
    expect(getReadFiles(undefined, part)[0].note).toBe('')
    expect(mergeReadFiles(first, [{ path: 'src/a.ts', from: 40, to: 44, note: 'Slow' }])).toEqual([{ path: 'src/a.ts', from: 2, to: 44, note: 'Fine; Slow' }])
  })

  it('gives each earlier point to the part that has its file', () => {
    const points = assignPreviousPoints([finding(), finding({ path: 'gone.ts' })], [part])
    expect(points.map((p) => p.part)).toEqual([0, -1])
  })

  it('sends the team rules only when there are any', () => {
    const input = { target: review().target, languageName: 'English', part, index: 0, total: 1, previous: [], usages: '', repoRules: '', canReadRepo: false }
    expect(buildPartSystemPrompt({ ...input, template: { ...BUILTIN_REVIEW_TEMPLATES[0], rules: 'One style file.' } })).toContain('One style file.')
    expect(buildPartSystemPrompt({ ...input, template: BUILTIN_REVIEW_TEMPLATES[0] })).not.toContain("The team's own rules")
  })

  it('sends the user\'s own rules with any model, and none while they are off', () => {
    const settings = getReviewSettings({ ownRules: ' No commented code. ' })
    const input = { target: review().target, languageName: 'English', part, index: 0, total: 1, previous: [], usages: '', repoRules: '', canReadRepo: false }
    for (const template of BUILTIN_REVIEW_TEMPLATES)
      expect(buildPartSystemPrompt({ ...input, template, ownRules: getOwnRules(settings) })).toContain('No commented code.')
    const off = getOwnRules({ ...settings, useOwnRules: false })
    expect(off).toBe('')
    expect(buildPartSystemPrompt({ ...input, template: BUILTIN_REVIEW_TEMPLATES[0], ownRules: off })).not.toContain("The reviewer's own rules")
  })

  it('tells the ways a review stops apart', () => {
    expect(getStopReason("You've hit your limit")).toBe('planLimit')
    expect(getStopReason("You've hit your 5-hour limit · resets 2:30pm (America/Sao_Paulo)")).toBe('planLimit')
    expect(getStopReason('Error 429')).toBe('planLimit')
    expect(getStopReason('Boom')).toBe('error')
  })
})

describe('how a review is written', () => {
  it('leaves out a line whose tokens are all empty', () => {
    expect(fillReviewFormat('{a}\n\n**When:** {b}\n\nEnd', { a: 'x', b: '' })).toBe('x\n\nEnd')
  })

  it('does not fill a token that came inside the text of the model', () => {
    expect(fillReviewFormat('{a} {b}', { a: '{b}', b: 'z' })).toBe('{b} z')
  })

  it('takes a field under its name in either language, whatever the accents', () => {
    expect(fillReviewFormat('{Veredito} {cenario} {cenário} {other}', { verdict: 'ok', scenario: 's' })).toBe('ok s s {other}')
    for (const kind of ['general', 'finding'] as const)
      for (const lang of ['en', 'pt-BR'] as const) {
        for (const f of REVIEW_FORMAT_FIELDS[kind]) expect(getReviewFormatField(translate(lang, f.nameKey)), f.field).toBe(f.field)
        // Shown with the app's names, it says the same as the one the app keeps.
        const shown = getDefaultReviewFormat(kind, lang, (key) => translate('pt-BR', key))
        const part = kind === 'general' ? 'generalFormat' : 'findingFormat'
        const own = { ...BUILTIN_REVIEW_TEMPLATES[0], [part]: shown }
        expect(formatReviewSample(kind, own, lang)).toBe(formatReviewSample(kind, BUILTIN_REVIEW_TEMPLATES[0], lang))
      }
  })

  it('tells the fields a format uses from names that stand for nothing in it', () => {
    expect([...getUsedFormatFields('finding', '{problema} {problem} {verdict}')]).toEqual(['problem'])
    expect(getUnknownFormatFields('finding', '{problema} {autro} {verdict} {autro}')).toEqual(['autro', 'verdict'])
  })

  it('has something to show in the preview for every field', () => {
    for (const kind of ['general', 'finding'] as const)
      for (const { field } of REVIEW_FORMAT_FIELDS[kind]) {
        const own = { ...BUILTIN_REVIEW_TEMPLATES[0], [kind === 'general' ? 'generalFormat' : 'findingFormat']: `{${field}}` }
        expect(formatReviewSample(kind, own, 'en'), field).not.toMatch(/^$|[{}]/)
      }
  })

  it('writes a line comment as the finding\'s block of the document, with no link', () => {
    const r = review({ findings: [finding(), finding({ id: '1.2', severity: 'minor' })] })
    expect(formatFinding(r, r.findings[0])).toBe(
      '## 1. 🔴 `src/a.ts` — line 3\n\n**Problem:** No limit.\n\n**Scenario:** A user with 10k rows.\n\n**Suggestion:** Page it.'
    )
    expect(formatFinding(r, r.findings[1])).toContain('## 2.1. 🟡 ')
  })

  it('leaves the place out of the user\'s own format on a line, and its heading out of the document', () => {
    const own = { ...BUILTIN_REVIEW_TEMPLATES[0], findingFormat: '## {number} {path}\n\n{title} {location}\n\nMine: {problem}' }
    const r = review({ template: own, findings: [finding()] })
    expect(formatFinding(r, r.findings[0])).toContain('Reads everything src/a.ts:3')
    expect(formatFinding(r, r.findings[0], { isOnLine: true })).toBe('## 1 src/a.ts\n\nReads everything \n\nMine: No limit.')
    expect(formatFindingBody(r, r.findings[0], { hasLinks: false })).toBe('Reads everything src/a.ts:3\n\nMine: No limit.')
  })

  it('tells a line comment where its code is now', () => {
    const at = { path: 'src/new.ts', newLine: 13 } as PrLineAnchor
    expect(getFindingOnLine({ finding: finding({ endLine: 6 }), anchor: at })).toMatchObject({ path: 'src/new.ts', line: 13, endLine: 16 })
    expect(getFindingOnLine({ finding: finding(), anchor: at }).endLine).toBeUndefined()
  })

  it('tags the author, lists the findings and gives the verdict of what is sent', () => {
    const r = review({ findings: [finding(), finding({ id: '1.2', severity: 'minor', title: 'Small' })] })
    const all = formatGeneralComment(r, r.findings, { mention: '@ana', detail: 'list' })
    expect(all.startsWith('# Review - Adds search\n\n## 🔴 Fix before merging\n\n@ana\n\n- **Scope:** ')).toBe(true)
    // Told by the two headings: not again under them.
    expect(all).not.toMatch(/Verdict|files?\. Adds search/)
    expect(all).toContain('1. 🔴 Reads everything')
    const some = formatGeneralComment(r, [r.findings[1]], { detail: 'list' })
    expect(some).toContain('## ✅ Ready to merge')
    expect(some).toContain('🟡 item 2.')
    expect(some).not.toContain('Reads everything')
  })

  it('says in the general comment what the document says, without its links', () => {
    const r = review({
      findings: [finding(), finding({ id: '1.2', severity: 'minor', title: 'Small' })],
      positives: ['Tested.'],
      readFiles: [{ path: 'src/a.ts', from: 1, to: 9, note: 'No limit.' }]
    })
    const whole = formatGeneralComment(r, r.findings, { detail: 'full' })
    const doc = formatReviewDocument(r).replace(/\[(`[^`]*`)\]\([^)]*\)/g, '$1').replaceAll('`a.ts', '`src/a.ts')
    // Past the overview, whose summary and verdict are the comment's headings.
    const said = whole.slice(whole.indexOf('**Blocking**'))
    expect(doc.endsWith(`${said}\n`)).toBe(true)
    // On the lines, only what has no line is told whole.
    const list = formatGeneralComment(r, r.findings, { detail: 'list', loose: [r.findings[0]] })
    expect(list).toContain('---\n\n## 1. 🔴 `src/a.ts` — line 3')
    expect(list).toContain('## 2. 🟡 Minor')
  })

  it('keeps each number when a finding is left out, and does not tell it through its file', () => {
    const r = review({
      findings: [finding(), finding({ id: '1.2', path: 'src/b.ts', title: 'Two' }), finding({ id: '1.3', path: 'src/c.ts', title: 'Three' })],
      readFiles: ['a', 'b', 'c'].map((n) => ({ path: `src/${n}.ts`, from: 1, to: 9, note: `Note ${n}.` }))
    })
    const text = formatGeneralComment(r, [r.findings[0], r.findings[2]], { detail: 'list' })
    expect(text).toContain('- **1.** 🔴 Reads everything\n- **3.** 🔴 Three')
    expect(text).toContain('| `src/c.ts` | Note c (item 3) |')
    expect(text).not.toMatch(/b\.ts|Note b|Two/)
  })

  it('keeps the verdict of the whole when part of it already went', () => {
    const r = review({ findings: [finding(), finding({ id: '1.2', severity: 'minor', title: 'Small' })] })
    const rest = formatGeneralComment(r, [r.findings[1]], { detail: 'list', judged: r.findings })
    expect(rest).toContain('## 🔴 Fix before merging')
    expect(rest).not.toContain('Reads everything')
  })

  it('tells the minor findings together, each with its own number', () => {
    const small = ['b', 'c', 'd'].map((id, i) => finding({ id, line: i + 5, severity: 'minor', problem: `Small ${id}.`, suggestion: '' }))
    const r = review({ findings: [finding(), ...small] })
    for (const detail of ['list', 'full'] as const) {
      const text = formatGeneralComment(r, [r.findings[0], small[0], small[2]], { detail })
      expect(text.match(/^## 2\. 🟡/gm)).toHaveLength(1)
      // Numbers stay when one is left out.
      expect(text).toContain('- **2.1** `src/a.ts:5` — Small b.\n- **2.3** `src/a.ts:7` — Small d.')
    }
    // A format with no place for them still says what no line comment does.
    const own = { ...BUILTIN_REVIEW_TEMPLATES[0], generalFormat: '{verdict}' }
    expect(formatGeneralComment({ ...r, template: own }, small, { detail: 'list' })).toContain('- **2.2** ')
  })

  it('titles the comment with one short line, and with the pull request when there is no summary', () => {
    const r = review({ findings: [], summary: 'Adds search. It also\nrenames a file.' })
    expect(formatGeneralComment(r, [], { detail: 'full' }).split('\n')[0]).toBe('# Review - Adds search')
    const none = review({ findings: [], summary: '' })
    expect(formatGeneralComment(none, [], { detail: 'full' }).split('\n')[0]).toBe(`# Review - ${none.target.title}`)
  })

  it('keeps a general format of the user\'s own', () => {
    const own = { ...BUILTIN_REVIEW_TEMPLATES[0], generalFormat: '{author} **{verdict}**\n\n{summary}\n\n{findings}' }
    const r = review({ template: own, findings: [finding()] })
    expect(formatGeneralComment(r, r.findings, { mention: '@ana', detail: 'list' })).toBe(
      '@ana **Fix before merging**\n\nAdds search.\n\n- 🔴 Reads everything (`src/a.ts:3`)'
    )
  })

  it('reads the verdict off the findings', () => {
    expect([[finding()], [finding({ severity: 'important' })], [finding({ severity: 'minor' })], []].map(getReviewVerdict)).toEqual(['fix', 'adjust', 'ready', 'ready'])
  })

  it('writes the document in sections: one overview, a block each, the minor ones together', () => {
    const r = review({
      round: 2,
      findings: [
        finding({ id: '1.3', severity: 'minor', title: 'Typo', problem: 'Say it right.', suggestion: '' }),
        finding({ endLine: 9, confirm: 'Does the API page?', elsewhere: 'The same happens in `src/c.ts`.' }),
        finding({ id: '1.2', severity: 'important', title: 'No test', path: 'app/(a) b.ts' })
      ],
      readFiles: [
        { path: 'src/a.ts', from: 3, to: 9, note: 'Reads with no | limit' },
        { path: 'app/(a) b.ts', from: 3, to: 3, note: '' },
        { path: 'src/ok.ts', note: '' }
      ],
      positives: ['Clear names.'],
      previous: [{ title: 'Old one', severity: 'blocking', path: 'src/a.ts', status: 'fixed' }]
    })
    const doc = formatReviewDocument(r)
    expect([...doc.matchAll(/^#+ .*$/gm)].map((m) => m[0])).toEqual([
      '# Review (round 2) — feat/search → main',
      '## PR general comment',
      '## 1. 🔴 [`src/a.ts`](/src/a.ts#L3-L9) — lines 3–9',
      '## 2. 🟠 [`app/(a) b.ts`](/app/%28a%29%20b.ts#L3) — line 3',
      '## 3. 🟡 Minor'
    ])
    expect(doc).toContain('- **Scope:** 1 file. Adds search.')
    expect(doc).toContain('- **Verdict:** 🔴 fix before merging.')
    expect(doc).toContain('**Blocking**\n1. 🔴 Reads everything')
    expect(doc).toContain('**Important:** 🟠 item 2 (No test). **Minor:** 🟡 item 3.')
    expect(doc).toContain('| [`a.ts`](/src/a.ts#L3-L9) | Reads with no \\| limit (items 1 and 3) |')
    expect(doc).toContain('| [`(a) b.ts`](/app/%28a%29%20b.ts#L3) | Item 2 |')
    expect(doc).toContain('| `src/ok.ts` | Nothing to point out |')
    expect(doc).toContain('| 1 | 🔴 Old one | ✅ Fixed |')
    expect(doc).toContain('- ✅ Clear names.')
    expect(doc).toContain('**Scenario:** A user with 10k rows.')
    expect(doc).toContain('**To confirm:** Does the API page?\n\nThe same happens in `src/c.ts`.')
    expect(doc).toContain('- **3.1** [`a.ts:3`](/src/a.ts#L3) — Say it right.')
    expect(doc).toContain('it ran no build, tests or type check')
  })

  it('calls the overview by its own name without a pull request, and says which commits the base has', () => {
    const target = { repoPath: '/r', title: 'feat/search', source: 'feat/search', target: 'main' }
    const doc = formatReviewDocument(review({ target, commits: { own: 2, inBase: ['fix: a'], inBaseCount: 3 } }))
    expect(doc).not.toContain('PR general comment')
    expect(doc).toContain('commits: 2 (already in the base under another hash: fix: a; +2)')
    expect(doc).toContain('- **Verdict:** ✅ ready to merge.')
  })

  it('speaks of a commit, not a merge, for local changes', () => {
    const target = { repoPath: '/r', title: 'x', source: 'feat/search', target: 'HEAD', uncommitted: true }
    const doc = formatReviewDocument(review({ target, headCommit: 'abc12345', findings: [finding()] }))
    expect(doc).toContain('# Review — feat/search (local changes) → HEAD `abc12345`')
    expect(doc).toContain('1 file, not committed.')
    expect(doc).toContain('🔴 do not commit yet.')
  })

  it('links only the places that were looked up, and none on the screen or in code', () => {
    const f = finding({ problem: 'See `src/b.ts:7` and `src/no.ts:1`.\n\n```ts\n// `src/b.ts:7`\n```', references: ['src/b.ts:7'] })
    const text = formatFindingBody(review(), f, { hasLinks: true })
    expect(text).toContain('See [`b.ts:7`](/src/b.ts#L7) and `src/no.ts:1`.')
    expect(text).toContain('// `src/b.ts:7`')
    expect(formatFindingBody(review(), f, { hasLinks: false })).not.toContain('](/')
  })

  it('keeps a code block from swallowing what comes after it, and a table on lines of its own', () => {
    const code = '```ts\n// note\nconst a = 1'
    const doc = formatReviewDocument(
      review({ findings: [finding({ suggestion: code }), finding({ id: '1.2', severity: 'minor', suggestion: `${code}\n\`\`\`` })] })
    )
    expect(doc).toContain('**Suggestion:** \n\n```ts\n// note\nconst a = 1\n```\n\n---')
    // Whole already: nothing is added.
    for (const text of ['```x``` is fine', '```\n~~~\n```', '````\n```\n````', '~~~\n```\n~~~', '```ts\r\na\r\n```'])
      expect(formatReviewDocument(review({ findings: [finding({ suggestion: text })] }))).toContain(`${text}\n`)
    expect(formatReviewDocument(review({ findings: [finding({ problem: '| a |\n| --- |' })] }))).toContain('**Problem:** \n\n| a |')
  })

  it('keeps the parts meant to be read short: one sentence of scope, minor ones in a line, clean files counted', () => {
    const clean = Array.from({ length: 11 }, (_, i) => ({ path: `lib/f${i}.ts`, from: 1, to: 2, note: 'Fine.' }))
    const minor = finding({ id: '1.2', severity: 'minor', problem: 'It adds twice.', suggestion: 'Add once:\n\n```ts\nadd()\n```' })
    const r = review({
      summary: 'Adds search. The limit matters most.',
      findings: [finding({ severity: 'important' }), finding({ id: '1.3', severity: 'important', line: 8, title: 'Two' }), minor],
      positives: ['One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.', 'Seven.'],
      readFiles: [{ path: 'src/a.ts', from: 3, to: 9, note: 'No limit.' }, ...clean]
    })
    const doc = formatReviewDocument(r)
    expect(doc).toContain('Adds search.\n')
    expect(doc).not.toContain('matters most')
    expect(doc).toContain('item 1 (Reads everything) and item 2 (Two).')
    expect(doc).toContain('| No limit (items 1, 2 and 3) |\n\nNothing to point out in the other 11 files.')
    expect(doc).not.toContain('f0.ts')
    expect(doc).toContain('- ✅ Six.')
    expect(doc).not.toContain('Seven')
    expect(formatReadFiles(r, { hasLinks: false })).toContain('lib/f0.ts')
    expect(doc).toContain('— It adds twice. Add once.\n')
  })

  it('writes a file by its name, and by its path when another shares it', () => {
    const doc = formatReviewDocument(
      review({ findings: [finding({ id: 'a', severity: 'minor' }), finding({ id: 'b', severity: 'minor', path: 'lib/a.ts' }), finding({ id: 'c', severity: 'minor', path: 'lib/b.ts' })] })
    )
    for (const text of ['[`src/a.ts:3`]', '[`lib/a.ts:3`]', '[`b.ts:3`]']) expect(doc).toContain(text)
  })

  it('copies one finding as its block of the document', () => {
    const r = review({ findings: [finding(), finding({ id: '1.2', severity: 'important' })] })
    const block = formatFindingBlock(r, r.findings[1])
    expect(block.startsWith('## 2. 🟠 [`src/a.ts`](/src/a.ts#L3) — line 3\n\n**Problem:** ')).toBe(true)
    expect(formatReviewDocument(r)).toContain(block)
  })

  it('gives a removed line no link, and keeps a finding format of the user\'s own', () => {
    const own = { ...BUILTIN_REVIEW_TEMPLATES[0], findingFormat: 'Mine: {problem}' }
    const doc = formatReviewDocument(review({ template: own, findings: [finding({ side: 'old' })] }))
    expect(doc).toContain('## 1. 🔴 `src/a.ts` — line 3')
    expect(doc).toContain('Mine: No limit.')
  })

  it('knows a review an older version wrote, and its language', () => {
    const { otherFiles: _new, ...document } = getReviewLabels('en').document
    const old = review({ labels: { ...getReviewLabels('en'), document } as AIReview['labels'] })
    expect([hasCurrentLabels(old), hasCurrentLabels(review())]).toEqual([false, true])
    expect(hasCurrentLabels(review({ labels: { ...getReviewLabels('en'), generalFormat: '{findings}' } }))).toBe(false)
    expect(getWrittenLanguage(old)).toBe('en')
    expect(getWrittenLanguage(review({ labels: { ...old.labels, blocking: 'Bloqueante' } }))).toBe('pt-BR')
  })

  it('names the file after the day, the branch and the round', () => {
    const at = new Date(2026, 0, 5, 12).getTime()
    expect(getReviewFileName(review({ round: 2, finishedAt: at }))).toBe('2026-01-05-review-feat-search-r2')
  })
})

describe('review models', () => {
  it('uses the model of the repository, then the default, then Full', () => {
    const own = { ...BUILTIN_REVIEW_TEMPLATES[0], id: 'own-1', name: 'Mine' }
    const s = getReviewSettings({ templates: [own], defaultTemplateId: 'quick', repoTemplates: { '/r': 'own-1', '/x': 'deleted' } })
    expect(getReviewTemplateFor(s, '/r').id).toBe('own-1')
    expect(getReviewTemplateFor(s, '/x').id).toBe('quick')
    expect(getReviewTemplateFor({ ...s, defaultTemplateId: 'deleted' }, '/y').id).toBe('full')
    expect(listReviewTemplates(s).map((x) => x.id)).toEqual(['full', 'quick', 'security', 'own-1'])
  })
})

describe('the review lists', () => {
  it('keeps the newest review of each pull request or branch', () => {
    const local = { repoPath: '/r', title: 'b', source: 'b', target: 'main' }
    const other = review({ id: 'four', createdAt: 2, target: { ...local, target: 'develop' } })
    expect(getLatestReviews([review({ target: local }), other])).toHaveLength(2)
    const sorted = sortReviews([review({ id: 'one', createdAt: 1 }), review({ id: 'two', createdAt: 5 }), review({ id: 'three', createdAt: 3, target: local })])
    expect(getLatestReviews(sorted).map((r) => r.id)).toEqual(['two', 'three'])
  })

  it('shows the picked round of a pull request, and the newest once that one is deleted', () => {
    const rounds = sortReviews([review({ id: 'one', createdAt: 1 }), review({ id: 'two', createdAt: 5 })])
    expect(getShownRound(rounds, null)?.id).toBe('two')
    expect(getShownRound(rounds, 'one')?.id).toBe('one')
    expect(getShownRound(rounds, 'gone')?.id).toBe('two')
    expect(getShownRound([], 'one')).toBeUndefined()
  })

  it('counts on the bell what ended and nobody opened', () => {
    expect(isReviewUnseen(review())).toBe(true)
    expect(isReviewUnseen(review({ seen: true }))).toBe(false)
    expect(isReviewUnseen(review({ status: 'running' }))).toBe(false)
  })

  it('filters by stage and finds the part to go on from', () => {
    const active = review({ id: 'run', status: 'running' })
    const stopped = review({ id: 'stop', status: 'stopped' })
    expect(filterReviews([review(), active, stopped], 'pending')).toEqual([active, stopped])
    expect(filterReviews([review(), active], 'ready')).toHaveLength(1)
    expect(getNextPart({ parts: [{ label: 'a', files: 1, status: 'done' }, { label: 'b', files: 1, status: 'pending' }] })).toBe(2)
  })

  it('finds a review by its title, branch or author, whatever the accents', () => {
    const local = review({ id: 'local', target: { ...review().target, pr: undefined, title: 'Correção do saldo', source: 'fix/saldo' } })
    const byPr = review({ target: { ...review().target, title: 'Search', pr: { ...review().target.pr!, number: 42, author: 'mara' } } })
    const find = (query: string): string[] => filterReviews([byPr, local], 'all', query).map((r) => r.id)
    expect(find('correcao')).toEqual(['local'])
    expect(find('FIX/')).toEqual(['local'])
    expect(find('#42 mara')).toEqual([byPr.id])
    expect(find('  ')).toHaveLength(2)
    expect(find('nowhere')).toEqual([])
  })

  it('numbers the points as the document does, and narrows them by severity, file and text', () => {
    const points = getReviewPoints({
      findings: [
        finding({ id: 'm1', severity: 'minor', path: 'b.ts' }),
        finding({ id: 'b1', title: 'Saldo não atualiza' }),
        finding({ id: 'm2', severity: 'minor', suggestion: 'Rename it' }),
        finding({ id: 'i1', severity: 'important', path: 'b.ts' })
      ]
    })
    const none = { severity: 'all', query: '', path: '' } as const
    const ids = (over: Partial<Parameters<typeof filterPoints>[1]>): string[] => filterPoints(points, { ...none, ...over }).map((p) => p.finding.id)
    const label = (id: string): string | undefined => points.find((p) => p.finding.id === id)?.label
    expect([label('b1'), label('i1')]).toEqual(['1', '2'])
    expect([label('m1'), label('m2')].sort()).toEqual(['3.1', '3.2'])
    expect(ids({})).toHaveLength(4)
    expect(ids({ severity: 'blocking' })).toEqual(['b1'])
    expect(ids({ path: 'b.ts' }).sort()).toEqual(['i1', 'm1'])
    expect(ids({ path: 'b.ts', severity: 'minor' })).toEqual(['m1'])
    expect(ids({ query: 'NAO saldo' })).toEqual(['b1'])
    expect(ids({ query: 'rename' })).toEqual(['m2'])
  })

  it('goes round the points on screen, from the first when the current one is hidden', () => {
    const points = getReviewPoints({ findings: [finding({ id: 'a' }), finding({ id: 'b', line: 2 }), finding({ id: 'c', line: 3 })] })
    const [a, b, c] = points.map((p) => p.finding.id)
    const next = (current: string | null, step: 1 | -1): string | undefined => getNextPoint(points, current, step)?.finding.id
    expect([next(a, 1), next(c, 1), next(a, -1), next(null, 1), next('gone', -1)]).toEqual([b, a, c, a, a])
    expect(getNextPoint([], a, 1)).toBeUndefined()
  })

  it('names one and many apart, worst first', () => {
    const counts = getSeverityCounts([finding({ severity: 'minor' }), finding({ severity: 'minor' }), finding()])
    expect(counts.map((c) => c.key)).toEqual(['aiReviews.countBlockingOne', 'aiReviews.countMinor'])
  })
})

describe('locateFindings', () => {
  it('finds a renamed file by the name it had, and a file of that name first', () => {
    const renamed = { filename: 'b.ts', previousFilename: 'a.ts' } as PrFile
    const other = { filename: 'a.ts' } as PrFile
    expect(findPrFile([renamed], 'a.ts')).toBe(renamed)
    expect(findPrFile([renamed, other], 'a.ts')).toBe(other)
    expect(findPrFile([other], null)).toBeUndefined()
  })

  const file = (patch: string): PrFile => ({ filename: 'src/a.ts', status: 'modified', additions: 2, deletions: 1, patch }) as PrFile

  it('follows the line when it moved, by its text', () => {
    const moved = PATCH.replace('@@ -1,3 +1,4 @@', '@@ -11,3 +21,4 @@')
    const { located, loose } = locateFindings([finding()], [file(moved)])
    expect(loose).toEqual([])
    expect(located[0].anchor.newLine).toBe(23)
  })

  it('finds the line in a file with Windows line ends', () => {
    expect(locateFindings([finding()], [file(PATCH.replaceAll('\n', '\r\n'))]).located).toHaveLength(1)
  })

  it('sends a finding whose line is gone to the general comment', () => {
    expect(locateFindings([finding({ code: 'const gone = true' })], [file(PATCH)]).loose).toHaveLength(1)
    expect(locateFindings([finding()], []).loose).toHaveLength(1)
  })
})

describe('a review kept in the user\'s own', () => {
  const anchor = { path: 'src/a.ts', kind: 'add' as const, oldLine: null, newLine: 3 }
  const held = createPendingComment(anchor, 'Text', null, undefined, { reviewId: 'r1', findingId: '1.1' })

  it('knows what waits there, and frees what was removed', () => {
    const state = { ...createPrViewState(), pending: [held], comment: 'General', heldReviews: [{ reviewId: 'r1', text: 'General', findingIds: ['1.2'] }] }
    expect([...getHeldFindingIds(state, 'r1')]).toEqual(['1.1', '1.2'])
    expect(getHeldFindingIds(state, 'r2').size).toBe(0)
    expect(getHeldFindingIds({ ...state, pending: [], comment: '' }, 'r1').size).toBe(0)
    expect(getHeldFindingIds({ ...state, pending: [], editingPending: held, comment: '' }, 'r1').size).toBe(1)
  })

  it('records what went, and the general comment only when it went', () => {
    const general = [{ reviewId: 'r1', text: 'General', findingIds: ['1.2'] }]
    expect(getSentFindings([held], general, null)).toEqual([{ reviewId: 'r1', publishedIds: ['1.1'], isGeneral: false }])
    expect(getSentFindings([held], general, 'Mine\n\nGeneral')).toEqual([{ reviewId: 'r1', publishedIds: ['1.1', '1.2'], isGeneral: true }])
    expect(getSentFindings([], [], 'Mine')).toEqual([])
    // Only the user's own words are left: no review went with them.
    expect(getSentFindings([], general, 'Mine')).toEqual([])
  })

  it('keeps two reviews of one pull request apart', () => {
    const heldReviews = [
      { reviewId: 'r1', text: 'Round 1\n\n---\nOld point', findingIds: ['1.1'] },
      { reviewId: 'r2', text: 'Round 2\n\n---\nNew point', findingIds: ['1.1', '2.1'] }
    ]
    const state = { ...createPrViewState(), heldReviews, comment: 'Mine\n\nRound 1\n\n---\nOld point, edited\n\nRound 2' }
    expect([isGeneralHeld(state, 'r1'), isGeneralHeld(state, 'r2')]).toEqual([true, true])
    expect([...getHeldFindingIds(state, 'r2')]).toEqual(['1.1', '2.1'])
    // The rule between the paragraphs is no review's words.
    expect(isGeneralHeld({ ...state, comment: 'Mine\n---' }, 'r1')).toBe(false)
    expect(getSentFindings([], heldReviews, state.comment).map((s) => s.reviewId)).toEqual(['r1', 'r2'])
  })

  it('does not take a line two reviews share for either of them', () => {
    const heldReviews = [
      { reviewId: 'r1', text: '@ana **Needs changes**\n\nOld point', findingIds: ['1.1'] },
      { reviewId: 'r2', text: '@ana **Needs changes**\n\nNew point', findingIds: ['2.1'] }
    ]
    expect(getSentFindings([], heldReviews, heldReviews[1].text).map((s) => s.reviewId)).toEqual(['r2'])
  })

  it('still knows a review kept while a comment was being sent', () => {
    const heldReviews = [{ reviewId: 'r1', text: 'General', findingIds: [] }]
    const state = { ...createPrViewState(), comment: 'Mine\n\nGeneral', heldReviews }
    removeSentDrafts(state, { pending: [], comment: 'Mine' })
    expect([state.comment, state.heldReviews]).toEqual(['General', heldReviews])
  })

  it('leaves nothing sent among the drafts, even with the page away', () => {
    const later = createPendingComment(anchor, 'Later')
    const state = { ...createPrViewState(), pending: [held, later], comment: 'General', heldReviews: [{ reviewId: 'r1', text: 'General', findingIds: [] }] }
    removeSentDrafts(state, { pending: [held], comment: null })
    expect([state.pending, state.comment]).toEqual([[later], 'General'])
    removeSentDrafts(state, { pending: [], comment: 'General' })
    expect([state.comment, state.heldReviews]).toEqual(['', []])
    const typed = { ...createPrViewState(), comment: 'General\n\nOne more' }
    removeSentDrafts(typed, { pending: [], comment: 'General' })
    expect(typed.comment).toBe('One more')
  })
})

describe('small pieces', () => {
  it('knows your own pull request where authors are display names', () => {
    const who = { viewer: 'Ana', viewerId: 'id-1', viewerById: true }
    expect(isWrittenByViewer({ author: 'Ana', authorId: 'id-1' }, who)).toBe(true)
    expect(isWrittenByViewer({ author: 'Ana', authorId: 'id-2' }, who)).toBe(false)
  })

  it('adds and takes out the tag without touching the rest', () => {
    expect(setMentionInText('Hello', '@ana', true)).toBe('@ana Hello')
    expect(setMentionInText('@ana Hello', '@ana', true)).toBe('@ana Hello')
    expect(setMentionInText('@ana Hello', '@ana', false)).toBe('Hello')
    expect(setMentionInText('- One', '@ana', true)).toBe('@ana\n\n- One')
    expect(setMentionInText('@ana\n\n- One', '@ana', false)).toBe('- One')
  })

  it('puts a new sidebar section after the one it follows by default', () => {
    expect(mergeSectionOrder(['tags', 'prs', 'local'], ['local', 'prs', 'ai-reviews', 'tags'])).toEqual(['tags', 'prs', 'ai-reviews', 'local'])
  })

  it('runs no more than the size at once', async () => {
    let now = 0
    let most = 0
    const seen: number[] = []
    await runPool([1, 2, 3, 4, 5], 2, async (n) => {
      most = Math.max(most, ++now)
      await new Promise((r) => setTimeout(r, 1))
      seen.push(n)
      now--
    })
    expect(most).toBe(2)
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5])
  })
})
