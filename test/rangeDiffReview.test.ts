import { describe, it, expect } from 'vitest'
import { parseRangeDiff } from '../src/shared/rangeDiff'
import type { RangeDiffEntry, RefTip } from '../src/shared/types'
import {
  getInterdiffStats,
  getLatestRewrite,
  getMessageLines,
  getNextPairToReview,
  getPairChange,
  getPairFilterCounts,
  getPairKey,
  getPairSummaryMessage,
  getReflogKind,
  getReflogVerb,
  getReflogWhatKey,
  getReviewProgress,
  getReviewedPairsKey,
  getSelectorSuffix,
  getTrackLabelIndices,
  getTrackTips,
  matchesPairFilter,
  pairPatchFiles,
  parseInterdiff,
  parseReviewedPairs
} from '../src/renderer/src/lib/rangeDiffReview'

// What `git range-diff` printed for the range-review playground: two unchanged
// pairs, a rewrite of code and message, a message-only rewrite, a dropped and a
// new commit, and a code rewrite in a file with accents in its name.
const OUT = `1:  b9027c8 = 1:  0df744b chore(sync): extract the storage adapter
2:  598d0e2 = 2:  8814c02 feat(sync): persist the queue between launches
3:  60b42c3 ! 3:  8460047 feat(sync): retry queue for offline writes
    @@ Metadata
      ## Commit message ##
         feat(sync): retry queue for offline writes

    +    Three tries, then the job waits for the next launch.
    +
      ## src/sync/retryQueue.ts (new) ##
     @@
     +export interface Job {
    @@ src/sync/retryQueue.ts (new)
     +  attempts: number
     +}
     +
    ++const MAX_ATTEMPTS = 3
    ++
     +export function scheduleRetry(queue: Job[], job: Job): void {
    -+  if (job.attempts > 5) return
    ++  if (job.attempts > MAX_ATTEMPTS) return
     +  queue.push({ ...job, attempts: job.attempts + 1 })
     +}
4:  8b68a39 ! 4:  6e5fbbb test(sync): cover the conflict replay
    @@ Metadata
      ## Commit message ##
         test(sync): cover the conflict replay

    +    The replay runs against a queue that already holds the job.
    +
      ## src/sync/retryQueue.test.ts (new) ##
     @@
     +import { scheduleRetry } from './retryQueue'
5:  dddbdba < -:  ------- wip: log every retry
-:  ------- > 5:  a85ba68 fix(sync): back off after three failures
6:  f0547d9 ! 6:  00334fa docs(sync): describe the retry policy
    @@ docs/sincronização.md (new)
     +# Sincronização
     +
     +Uma escrita que falha volta para a fila.
    ++Depois de três tentativas, ela espera o próximo início do app.
`

const entries = parseRangeDiff(OUT)
const bySubject = (s: string): RangeDiffEntry => entries.find((e) => e.subject.includes(s))!

describe('range-diff pairs: what changed', () => {
  it('reads the playground output as seven pairs, dropped one where it was', () => {
    expect(entries.map((e) => e.kind)).toEqual([
      'unchanged',
      'unchanged',
      'modified',
      'modified',
      'removed',
      'added',
      'modified'
    ])
  })

  it('tells code, message and both apart from the interdiff', () => {
    expect(getPairChange(bySubject('storage adapter'))).toBe('sha')
    expect(getPairChange(bySubject('retry queue'))).toBe('both')
    expect(getPairChange(bySubject('conflict replay'))).toBe('message')
    expect(getPairChange(bySubject('retry policy'))).toBe('code')
    expect(getPairChange(bySubject('log every retry'))).toBeNull()
    expect(getPairChange(bySubject('back off'))).toBeNull()
  })

  it('splits the interdiff per section, a file opened by its hunk header included', () => {
    const sections = parseInterdiff(bySubject('retry queue').body)
    expect(sections.map((s) => [s.kind, s.path])).toEqual([
      ['metadata', ''],
      ['message', ''],
      ['file', 'src/sync/retryQueue.ts']
    ])
    const file = sections[2]
    expect(file.added).toBe(3)
    expect(file.removed).toBe(1)
    // The second hunk of the same file is set apart, not merged into the first.
    expect(file.lines.some((l) => l.mark === 'gap')).toBe(true)
    expect(file.lines.find((l) => l.mark === '-')?.text).toBe('+  if (job.attempts > 5) return')
  })

  it('drops a patch hunk header with no context, and keeps a gap only between stretches', () => {
    const file = parseInterdiff(bySubject('retry queue').body)[2]
    expect(file.lines.some((l) => l.mark !== 'gap' && l.text.trim() === '@@')).toBe(false)
    expect(file.lines[0]).toEqual({ mark: ' ', text: '+export interface Job {' })
    expect(file.lines.findIndex((l) => l.mark === 'gap')).toBe(1)
  })

  it('reads the message flush, without the trailing blank line git adds', () => {
    const message = parseInterdiff(bySubject('retry queue').body)[1]
    expect(message.lines).toEqual([
      { mark: ' ', text: 'feat(sync): retry queue for offline writes' },
      { mark: ' ', text: '' },
      { mark: '+', text: 'Three tries, then the job waits for the next launch.' }
    ])
    expect([message.added, message.removed, message.changed]).toEqual([1, 0, true])
  })

  it('keeps a path with accents as git spells it', () => {
    const sections = parseInterdiff(bySubject('retry policy').body)
    expect(sections.map((s) => s.path)).toEqual(['docs/sincronização.md'])
    expect(getInterdiffStats(sections)).toEqual({ files: 1, added: 1, removed: 0 })
  })

  it('counts files only, not the message, in the interdiff stats', () => {
    expect(getInterdiffStats(parseInterdiff(bySubject('conflict replay').body))).toEqual({
      files: 0,
      added: 0,
      removed: 0
    })
  })

  it('counts a file that only changed status as code', () => {
    const body = ['@@ Metadata', '  ## a.ts ##', '- ## a.ts ##', '+ ## b.ts ##'].join('\n')
    const entry: RangeDiffEntry = { kind: 'modified', oldIndex: 1, oldSha: 'a', newIndex: 1, newSha: 'b', subject: 's', body }
    expect(getPairChange(entry)).toBe('code')
  })
})

describe('range-diff pairs: filters and progress', () => {
  const none = new Set<string>()
  const some = new Set([getPairKey(bySubject('retry queue')), getPairKey(bySubject('log every retry'))])

  it('counts each filter, "needs review" being the changed pairs not ticked', () => {
    expect(getPairFilterCounts(entries, none)).toEqual({ all: 7, review: 5, modified: 3, added: 1, removed: 1 })
    expect(getPairFilterCounts(entries, some).review).toBe(3)
    expect(matchesPairFilter(bySubject('storage adapter'), 'review', none)).toBe(false)
  })

  it('measures progress over rewritten, new and dropped pairs only', () => {
    expect(getReviewProgress(entries, none)).toEqual({ done: 0, total: 5 })
    expect(getReviewProgress(entries, some)).toEqual({ done: 2, total: 5 })
    // A tick left on an unchanged pair does not count.
    expect(getReviewProgress(entries, new Set([getPairKey(bySubject('storage adapter'))])).done).toBe(0)
  })

  it('goes to the next pair that still needs review, wrapping round', () => {
    const from = getPairKey(bySubject('retry policy'))
    expect(getNextPairToReview(entries, from, new Set([from]))?.subject).toContain('retry queue')
    const all = new Set(entries.map(getPairKey))
    expect(getNextPairToReview(entries, from, all)).toBeNull()
  })

  it('keys reviewed marks by repo, branch and both tips, and reads storage defensively', () => {
    const a = getReviewedPairsKey('/r', 'feat', 'aaa', 'bbb')
    expect(a).not.toBe(getReviewedPairsKey('/r', 'feat', 'aaa', 'ccc'))
    expect(a.startsWith('githuttbr-range-diff-reviewed:')).toBe(true)
    expect([...parseReviewedPairs('["x..y", 3]')]).toEqual(['x..y'])
    expect(parseReviewedPairs('{oops').size).toBe(0)
    expect(parseReviewedPairs(null).size).toBe(0)
  })
})

describe('range-diff: the reflog track', () => {
  const tip = (n: number, reason: string, sha = `${n}`.repeat(7)): RefTip => ({
    sha,
    selector: `feature/x@{${n}}`,
    reason,
    date: 0,
    movedAt: 1000 - n,
    subject: ''
  })
  const tips = [
    tip(0, 'fetch -q origin +feature/x:feature/x: forced-update'),
    tip(1, 'reset: moving to HEAD~1'),
    tip(2, 'commit: wip'),
    tip(3, 'rebase (finish): refs/heads/feature/x onto abc'),
    tip(4, 'commit (amend): fix'),
    tip(5, 'branch: Created from HEAD'),
    tip(6, 'pull: Fast-forward'),
    tip(7, 'update by push')
  ]

  it('colours each move by kind', () => {
    expect(tips.map((t) => getReflogKind(t.reason))).toEqual([
      'forced',
      'reset',
      'move',
      'rebase',
      'rebase',
      'move',
      'move',
      'move'
    ])
  })

  it('names each move by a key, and falls back to git’s own verb', () => {
    expect(getReflogWhatKey(tips[0].reason)).toBe('rangeDiff.what.forced')
    expect(getReflogWhatKey(tips[4].reason)).toBe('rangeDiff.what.amend')
    expect(getReflogWhatKey(tips[7].reason)).toBe('rangeDiff.what.push')
    expect(getReflogWhatKey('checkout: moving')).toBeNull()
    expect(getReflogVerb('checkout: moving from a to b')).toBe('checkout')
  })

  it('keeps the chips’ cap and puts the oldest on the left', () => {
    const dots = getTrackTips(tips)
    expect(dots).toHaveLength(6)
    expect(dots[0].selector).toBe('feature/x@{5}')
    expect(dots[5].selector).toBe('feature/x@{0}')
    expect(getSelectorSuffix(dots[0].selector)).toBe('@{5}')
  })

  it('labels every dot when they fit, and thins them out without dropping the kept ones', () => {
    expect([...getTrackLabelIndices(6, 1200, 150, [3, 5])].sort()).toEqual([0, 1, 2, 3, 4, 5])
    const thin = getTrackLabelIndices(6, 450, 150, [1, 5])
    expect(thin.has(1) && thin.has(5)).toBe(true)
    const shown = [...thin].sort((a, b) => a - b)
    // No two labels closer than a label's width (two slots of 75px here).
    for (let i = 1; i < shown.length; i++) expect(shown[i] - shown[i - 1]).toBeGreaterThanOrEqual(2)
  })

  it('finds the latest rewrite for the subtitle', () => {
    expect(getLatestRewrite(tips)?.selector).toBe('feature/x@{0}')
    expect(getLatestRewrite(tips.slice(1))?.selector).toBe('feature/x@{3}')
    expect(getLatestRewrite([tips[2]])).toBeNull()
  })
})

describe('range-diff: messages, patches and the summary', () => {
  it('marks the message lines the other side lacks', () => {
    const { before, after } = getMessageLines('subject\n\nold body', 'subject\n\nnew body')
    expect(before.map((l) => l.changed)).toEqual([false, false, true])
    expect(after.map((l) => l.changed)).toEqual([false, false, true])
  })

  it('lines up the files of two patches by path', () => {
    const rows = pairPatchFiles(
      [
        { path: 'a.ts', patch: 'A1' },
        { path: 'gone.ts', patch: 'G' }
      ],
      [
        { path: 'a.ts', patch: 'A2' },
        { path: 'new.ts', patch: 'N' }
      ]
    )
    expect(rows).toEqual([
      { path: 'a.ts', before: 'A1', after: 'A2' },
      { path: 'gone.ts', before: 'G' },
      { path: 'new.ts', after: 'N' }
    ])
  })

  it('says a pair as a key and its variables', () => {
    expect(getPairSummaryMessage(bySubject('retry queue'))).toEqual({
      key: 'rangeDiff.copy.modified',
      vars: {
        subject: 'feat(sync): retry queue for offline writes',
        before: '60b42c3',
        after: '8460047',
        files: 1,
        added: 3,
        removed: 1
      },
      changeKey: 'rangeDiff.change.both'
    })
    expect(getPairSummaryMessage(bySubject('back off')).key).toBe('rangeDiff.copy.added')
    expect(getPairSummaryMessage(bySubject('log every retry')).vars).toEqual({
      subject: 'wip: log every retry',
      before: 'dddbdba'
    })
  })
})
