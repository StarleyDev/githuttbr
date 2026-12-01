import { describe, it, expect, afterAll, beforeAll } from 'vitest'
import { gitService } from '../src/main/git'
import { cloneFixture, cleanupFixtures } from './fixtures'
import { getPairChange, getInterdiffStats, parseInterdiff } from '../src/renderer/src/lib/rangeDiffReview'

// The "What changed since" page against real git: the range-review playground
// holds a branch that was rebased, reset and then force-updated.
describe('range-diff page (range-review playground)', () => {
  let R = ''
  const B = 'feature/offline-sync'

  beforeAll(() => {
    R = cloneFixture('range-review')
  })
  afterAll(cleanupFixtures)

  it('reads every kind of move from the reflog, each with the time it happened', async () => {
    const tips = await gitService.refTips(R, B)
    expect(tips[0].selector).toBe(`${B}@{0}`)
    expect(tips[1].selector).toBe(`${B}@{1}`)
    const reasons = tips.map((t) => t.reason)
    expect(reasons[0]).toMatch(/forced-update/)
    expect(reasons.some((r) => /^reset:/.test(r))).toBe(true)
    expect(reasons.some((r) => /^rebase \(finish\)/.test(r))).toBe(true)
    expect(reasons.some((r) => /^commit:/.test(r))).toBe(true)
    // The move's own time, not the commit's: a reset lands on an older commit.
    const reset = tips.find((t) => /^reset:/.test(t.reason))!
    expect(reset.movedAt).toBeGreaterThan(reset.date)
    // Newest first.
    expect(tips[0].movedAt).toBeGreaterThanOrEqual(tips[1].movedAt)
  })

  it('pairs the two versions: unchanged, rewritten three ways, new and dropped', async () => {
    const entries = await gitService.rangeDiff(R, `${B}@{1}`, B)
    expect(entries.map((e) => e.kind)).toEqual([
      'unchanged',
      'unchanged',
      'modified',
      'modified',
      'removed',
      'added',
      'modified'
    ])
    // Only the SHA changed for the untouched ones.
    expect(entries[0].oldSha).not.toBe(entries[0].newSha)
    expect(entries.map(getPairChange)).toEqual(['sha', 'sha', 'both', 'message', null, null, 'code'])
  })

  // A half-typed ref is a missing revision, not git's "ambiguous argument … use '--'".
  it('rejects a ref that does not exist, and one that reads as an option', async () => {
    await expect(gitService.rangeDiff(R, 'release/4', B)).rejects.toThrow('Unknown revision: release/4')
    await expect(gitService.rangeDiff(R, `${B}@{1}`, B, 'nope/base')).rejects.toThrow('Unknown revision: nope/base')
    await expect(gitService.rangeDiff(R, '--output=x', B)).rejects.toThrow('Unknown revision: --output=x')
  })

  it('names the file with accents in the interdiff as it is spelled', async () => {
    const entries = await gitService.rangeDiff(R, `${B}@{1}`, B)
    const docs = entries.find((e) => e.subject.startsWith('docs(sync)'))!
    const sections = parseInterdiff(docs.body)
    expect(sections.map((s) => s.path)).toEqual(['docs/sincronização.md'])
    expect(getInterdiffStats(sections)).toEqual({ files: 1, added: 1, removed: 0 })
  })

  it('reads one side of a pair: its date, whole message and own patch', async () => {
    const entries = await gitService.rangeDiff(R, `${B}@{1}`, B)
    const docs = entries.find((e) => e.subject.startsWith('docs(sync)'))!
    const after = await gitService.getRangeDiffCommit(R, docs.newSha!)
    expect(after.sha).toMatch(/^[0-9a-f]{40}$/)
    expect(after.sha.startsWith(docs.newSha!)).toBe(true)
    expect(after.date).toBeGreaterThan(0)
    expect(after.message).toBe('docs(sync): describe the retry policy')
    expect(after.truncated).toBe(false)
    expect(after.patch).toContain('diff --git a/docs/sincronização.md b/docs/sincronização.md')
    expect(after.patch).toContain('+Depois de três tentativas')

    const queue = entries.find((e) => e.subject.startsWith('feat(sync): retry'))!
    const [before, now] = await Promise.all([
      gitService.getRangeDiffCommit(R, queue.oldSha!),
      gitService.getRangeDiffCommit(R, queue.newSha!)
    ])
    expect(before.message).toBe('feat(sync): retry queue for offline writes')
    expect(now.message).toContain('Three tries, then the job waits for the next launch.')
  })

  it('refuses anything but a commit id', async () => {
    await expect(gitService.getRangeDiffCommit(R, '--output=/tmp/x')).rejects.toThrow()
    await expect(gitService.getRangeDiffCommit(R, `${B}@{1}`)).rejects.toThrow()
  })

  it('gives the whole-branch diff between the two tips, accents included', async () => {
    const [before, after] = await Promise.all([gitService.resolveRev(R, `${B}@{1}`), gitService.resolveRev(R, B)])
    const files = await gitService.getCommitRangeFiles(R, before, after)
    const names = files.map((f) => f.filename)
    expect(names).toContain('docs/sincronização.md')
    expect(names).toContain('src/sync/backoff.ts')
    expect(names).toContain('src/sync/debug.ts')
  })
})
