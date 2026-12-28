import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '', on: () => undefined }, BrowserWindow: { getAllWindows: () => [] }, ipcMain: { handle: () => undefined }, safeStorage: {} }))

import { getStopReason, assignPreviousPoints } from '../src/main/aiReviews'
import { getReviewFileName } from '../src/main/aiReviewFile'
import { groundReviewFindings, parsePatch, planReview, renderPart, validatePartReview } from '../src/main/aiReviewParts'
import { buildPartSystemPrompt } from '../src/main/aiReviewPrompt'
import {
  BUILTIN_REVIEW_TEMPLATES,
  fillReviewFormat,
  formatFinding,
  formatGeneralComment,
  formatReviewDocument,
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
import { filterReviews, getLatestReviews, getNextPart, getSeverityCounts, isReviewUnseen, locateFindings, setMentionInText, sortReviews } from '../src/renderer/src/lib/aiReviewView'
// api.ts reads window.api while it loads.
vi.stubGlobal('window', { api: {} })
const { getReviewLabels } = await import('../src/renderer/src/lib/aiReviewLabels')
import { runPool } from '../src/renderer/src/lib/runPool'
import { mergeSectionOrder } from '../src/renderer/src/lib/sidebarFilter'
import type { PrFile } from '../src/shared/types'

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

  it('gives each earlier point to the part that has its file', () => {
    const points = assignPreviousPoints([finding(), finding({ path: 'gone.ts' })], [part])
    expect(points.map((p) => p.part)).toEqual([0, -1])
  })

  it('sends the team rules only when there are any', () => {
    const input = { target: review().target, languageName: 'English', part, index: 0, total: 1, previous: [], usages: '', repoRules: '', canReadRepo: false }
    expect(buildPartSystemPrompt({ ...input, template: { ...BUILTIN_REVIEW_TEMPLATES[0], rules: 'One style file.' } })).toContain('One style file.')
    expect(buildPartSystemPrompt({ ...input, template: BUILTIN_REVIEW_TEMPLATES[0] })).not.toContain("The team's own rules")
  })

  it('tells the ways a review stops apart', () => {
    expect(getStopReason("You've hit your limit")).toBe('planLimit')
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

  it('leaves the place out of a comment that sits on the line', () => {
    expect(formatFinding(review(), finding())).toContain('src/a.ts:3')
    expect(formatFinding(review(), finding(), { isOnLine: true })).not.toContain('src/a.ts:3')
  })

  it('tags the author, lists the findings and gives the verdict of what is sent', () => {
    const r = review({ findings: [finding(), finding({ id: '1.2', severity: 'minor', title: 'Small' })] })
    const all = formatGeneralComment(r, r.findings, { mention: '@ana', detail: 'list' })
    expect(all.startsWith('@ana **Fix before merging**')).toBe(true)
    expect(all).toContain('- 🔴 Reads everything')
    const some = formatGeneralComment(r, [r.findings[1]], { detail: 'list' })
    expect(some).toContain('**Ready to merge**')
    expect(some).not.toContain('Reads everything')
  })

  it('keeps the verdict of the whole when part of it already went', () => {
    const r = review({ findings: [finding(), finding({ id: '1.2', severity: 'minor', title: 'Small' })] })
    const rest = formatGeneralComment(r, [r.findings[1]], { detail: 'list', judged: r.findings })
    expect(rest).toContain('**Fix before merging**')
    expect(rest).not.toContain('Reads everything')
  })

  it('reads the verdict off the findings', () => {
    expect([[finding()], [finding({ severity: 'important' })], [finding({ severity: 'minor' })], []].map(getReviewVerdict)).toEqual(['fix', 'adjust', 'ready', 'ready'])
  })

  it('writes the document in sections: general comment, overview, a block each, the minor ones together, a table', () => {
    const r = review({
      round: 2,
      findings: [
        finding({ id: '1.3', severity: 'minor', title: 'Typo', problem: 'Say it right.', suggestion: '' }),
        finding(),
        finding({ id: '1.2', severity: 'important', title: 'No | test', path: 'app/(a) b.ts' })
      ],
      positives: ['Clear names.'],
      previous: [{ title: 'Old one', severity: 'blocking', path: 'src/a.ts', status: 'fixed' }]
    })
    const doc = formatReviewDocument(r)
    expect([...doc.matchAll(/^#+ .*$/gm)].map((m) => m[0])).toEqual([
      '# Review — feat/search → main — round 2',
      '## PR general comment',
      '## Changes overview',
      '## 1. 🔴 Reads everything — [`src/a.ts:3`](/src/a.ts#L3)',
      '## 2. 🟠 No | test — [`app/(a) b.ts:3`](/app/%28a%29%20b.ts#L3)',
      '## 3. 🟡 Minor',
      '## Summary'
    ])
    expect(doc).toContain('- 🔴 **Blocking:**\n  1. Reads everything')
    expect(doc).toContain('- 🟠 **Important:** see #2')
    expect(doc).toContain('- 🟡 **Minor:** see the final list (#3)')
    expect(doc).toContain('| 1 | 🔴 Old one | ✅ Fixed |')
    expect(doc).toContain('**Failure scenario:** A user with 10k rows.')
    expect(doc).toContain('| 2 | 🟠 Important | [`app/(a) b.ts:3`](/app/%28a%29%20b.ts#L3) | No \\| test |')
    expect(doc).toContain('it ran no build, tests or type check')
  })

  it('has no general comment to paste without a pull request, and says which commits the base has', () => {
    const target = { repoPath: '/r', title: 'feat/search', source: 'feat/search', target: 'main' }
    const doc = formatReviewDocument(review({ target, commits: { own: 2, inBase: ['fix: a'], inBaseCount: 3 } }))
    expect(doc).not.toContain('PR general comment')
    expect(doc).toContain('## Changes overview\n\nAdds search.')
    expect(doc).toContain('commits: 2 (already in the base under another hash: fix: a; +2)')
    expect(doc).not.toContain('## Summary')
  })

  it('keeps a code block from swallowing what comes after it', () => {
    const code = '```ts\n// note\nconst a = 1'
    const doc = formatReviewDocument(
      review({ findings: [finding({ suggestion: code }), finding({ id: '1.2', severity: 'minor', suggestion: `${code}\n\`\`\`` })] })
    )
    expect(doc).toContain('**Suggestion:** \n\n```ts\n// note\nconst a = 1\n```\n\n---')
    expect(doc).toContain('  ```ts\n  // note\n  const a = 1\n  ```\n\n---')
    // Whole already: nothing is added.
    for (const text of ['```x``` is fine', '```\n~~~\n```', '````\n```\n````', '~~~\n```\n~~~', '```ts\r\na\r\n```'])
      expect(formatReviewDocument(review({ findings: [finding({ suggestion: text })] }))).toContain(`${text}\n\n---`)
  })

  it('gives a removed line no link, and keeps a finding format of the user\'s own', () => {
    const own = { ...BUILTIN_REVIEW_TEMPLATES[0], findingFormat: 'Mine: {problem}' }
    const doc = formatReviewDocument(review({ template: own, findings: [finding({ side: 'old' })] }))
    expect(doc).toContain('Reads everything — `src/a.ts:3`')
    expect(doc).toContain('Mine: No limit.')
  })

  it('still writes a review kept before the document had sections', () => {
    const labels = { ...getReviewLabels('en'), document: undefined }
    expect(formatReviewDocument(review({ labels, findings: [finding()] }))).toMatch(/^# #7 Search: feat\/search → main \(R1\)/)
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

  it('counts on the bell what ended and nobody opened', () => {
    expect(isReviewUnseen(review())).toBe(true)
    expect(isReviewUnseen(review({ seen: true }))).toBe(false)
    expect(isReviewUnseen(review({ status: 'running' }))).toBe(false)
  })

  it('filters by stage and finds the part to go on from', () => {
    const active = review({ id: 'run', status: 'running' })
    expect(filterReviews([review(), active], 'active')).toEqual([active])
    expect(filterReviews([review(), active], 'ready')).toHaveLength(1)
    expect(getNextPart({ parts: [{ label: 'a', files: 1, status: 'done' }, { label: 'b', files: 1, status: 'pending' }] })).toBe(2)
  })

  it('names one and many apart, worst first', () => {
    const counts = getSeverityCounts([finding({ severity: 'minor' }), finding({ severity: 'minor' }), finding()])
    expect(counts.map((c) => c.key)).toEqual(['aiReviews.countBlockingOne', 'aiReviews.countMinor'])
  })
})

describe('locateFindings', () => {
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
