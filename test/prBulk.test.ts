import { beforeEach, describe, expect, it, vi } from 'vitest'

const prSetState = vi.fn()
const prSetDraft = vi.fn()
const refreshPRs = vi.fn(async () => {})
const toast = vi.fn()
vi.mock('../src/renderer/src/infrastructure/api', () => ({ hostingApi: { prSetState, prSetDraft } }))
vi.mock('../src/renderer/src/i18n', () => ({
  t: (key: string) => key,
  interp: (key: string, vars: Record<string, unknown>) => `${key} ${JSON.stringify(vars)}`
}))
vi.mock('../src/renderer/src/stores/aiReviews', () => ({ getActivePrTokens: () => ({}) }))
vi.mock('../src/renderer/src/stores/prList', () => ({ forgetFinished: vi.fn() }))
vi.mock('../src/renderer/src/stores/repo', () => ({ useRepoStore: { getState: () => ({ refreshPRs }) } }))
vi.mock('../src/renderer/src/stores/ui', () => ({ useUIStore: { getState: () => ({ toast }) } }))

const { formatPrFailures, getPrBulkName, getPrBulkStep, getPrsToChange, getUndoablePrs } = await import('../src/renderer/src/lib/prBulk')
const { withoutPrs } = await import('../src/renderer/src/lib/prCopyList')
const { changePullRequests, getPrBulkProgress, usePrBulkStore } = await import('../src/renderer/src/stores/prBulk')

const pick = (id: number, extra: Record<string, unknown> = {}, remoteUrl = 'https://github.com/o/r', repoPath = '/r') =>
  ({ repoPath, remoteUrl, pr: { id, title: `t${id}`, state: 'open', isDraft: false, ...extra } }) as never

beforeEach(() => {
  vi.useFakeTimers()
  for (const fn of [prSetState, prSetDraft, refreshPRs, toast]) fn.mockReset()
  refreshPRs.mockImplementation(async () => {})
})

describe('several pull requests at once', () => {
  const ids = (list: { pr: { id: number } }[]): number[] => list.map((it) => it.pr.id)

  it('changes only what the change applies to, once each', () => {
    const picks = [pick(1), pick(2, { isDraft: true }), pick(3, { state: 'merged' }), pick(4, { state: 'closed' }), pick(5, { state: undefined }), pick(1)]
    expect(ids(getPrsToChange(picks, 'closed'))).toEqual([1, 2, 5])
    expect(ids(getPrsToChange(picks, 'draft'))).toEqual([1, 5])
  })

  it('does not promise to undo a close on bitbucket.org', () => {
    const cloud = [pick(1), pick(2, {}, 'https://bitbucket.org/o/r')]
    expect(ids(getUndoablePrs(cloud, 'closed'))).toEqual([1])
    expect(ids(getUndoablePrs(cloud, 'draft'))).toEqual([1, 2])
  })

  it('takes only those that went out of the selection', () => {
    const selected = new Set(['https://github.com/o/r#1', 'https://github.com/o/r#2'])
    expect([...withoutPrs(selected, [pick(1)])]).toEqual(['https://github.com/o/r#2'])
    expect(withoutPrs(selected, [pick(9)])).toBe(selected)
  })

  it('groups what was refused by reason, naming the repository when there are several', () => {
    expect(getPrBulkName(pick(1), [pick(1), pick(2)])).toBe('#1')
    expect(getPrBulkName(pick(1), [pick(1), pick(1, {}, 'x', '/w/s')])).toBe('r #1')
    const failed = [{ name: '#1', error: 'a' }, { name: '#2', error: 'b' }, { name: '#3', error: 'a' }]
    expect(formatPrFailures(failed)).toBe('#1, #3: a · #2: b')
  })

  it('goes on after one is refused, says which, and undoes the ones that went', async () => {
    prSetState.mockImplementation(async (_p, _r, _t, id: number) => {
      if (id === 2) throw new Error('no permission')
    })
    const onChanged = vi.fn()
    const onReadAgain = vi.fn()
    await changePullRequests([pick(1), pick(2), pick(3, {}, 'https://github.com/o/s', '/s')], 'closed', { onChanged, onReadAgain })
    expect(prSetState.mock.calls.map((c) => [c[0], c[3], c[4]])).toEqual([['/r', 1, 'closed'], ['/r', 2, 'closed'], ['/s', 3, 'closed']])
    expect(ids(onChanged.mock.calls[0][0])).toEqual([1, 3])
    expect(refreshPRs.mock.calls.map((c) => (c as unknown[])[0])).toEqual(['/r', '/s'])
    expect(usePrBulkStore.getState().running).toBeNull()
    const [success, failure] = toast.mock.calls
    expect(success[1]).toContain('prBulk.closed {"n":2')
    expect(failure[1]).toContain('prBulk.failedOne')
    expect(failure[1]).toContain('r #2: no permission')
    // A slow host is read again; what was picked again meanwhile stays picked.
    await vi.advanceTimersByTimeAsync(3000)
    expect(onReadAgain).toHaveBeenCalledTimes(2)
    expect(onChanged).toHaveBeenCalledTimes(1)

    prSetState.mockClear()
    success[2].action.run()
    await vi.waitFor(() => expect(prSetState.mock.calls.map((c) => [c[3], c[4]])).toEqual([[1, 'open'], [3, 'open']]))
    await vi.waitFor(() => expect(usePrBulkStore.getState().running).toBeNull())
  })

  it('says where each one stands, until the list was read again', async () => {
    prSetState.mockImplementation(async (_p, _r, _t, id: number) => {
      if (id === 1) throw new Error('no permission')
    })
    const all = [pick(1), pick(2), pick(3)]
    const seen: unknown[] = []
    const stop = usePrBulkStore.subscribe(({ running }) => {
      if (running) seen.push([getPrBulkProgress(running).key, ...all.map((it) => getPrBulkStep(running, it))])
    })
    await changePullRequests(all, 'closed')
    stop()
    expect(seen).toEqual([
      ['prBulk.closing', 'changing', 'waiting', 'waiting'],
      ['prBulk.closing', 'failed', 'changing', 'waiting'],
      ['prBulk.closing', 'failed', 'changed', 'changing'],
      ['prBulk.readingAgain', 'failed', 'changed', 'changed']
    ])
    expect(getPrBulkStep(null, pick(1))).toBeNull()
    expect(getPrBulkStep({ keys: [], done: 0, failed: [] }, pick(1))).toBeNull()
  })

  it('keeps the mark of a refused one for a moment when nothing changed', async () => {
    prSetState.mockRejectedValue(new Error('no permission'))
    const change = changePullRequests([pick(1)], 'closed')
    await vi.waitFor(() => expect(toast).toHaveBeenCalled())
    expect(getPrBulkStep(usePrBulkStore.getState().running, pick(1))).toBe('failed')
    expect(getPrBulkProgress(usePrBulkStore.getState().running!)).toEqual({ key: 'prBulk.noneChanged', vars: {}, isWorking: false })
    await vi.advanceTimersByTimeAsync(1500)
    await change
    expect(usePrBulkStore.getState().running).toBeNull()
  })

  it('runs a second change after the one under way, never dropping it', async () => {
    let finish = (): void => {}
    prSetDraft.mockImplementation(() => new Promise<void>((done) => (finish = done)))
    const first = changePullRequests([pick(1)], 'draft')
    await vi.waitFor(() => expect(prSetDraft).toHaveBeenCalled())
    expect(usePrBulkStore.getState().running).toEqual({ write: 'draft', keys: ['https://github.com/o/r#1'], done: 0, failed: [] })
    const second = changePullRequests([pick(2)], 'closed')
    await vi.waitFor(() => expect(prSetDraft).toHaveBeenCalled())
    expect(prSetState).not.toHaveBeenCalled()
    finish()
    await first
    await second
    expect(prSetState.mock.calls.map((c) => c[3])).toEqual([2])
    expect(prSetDraft.mock.calls.map((c) => [c[3], c[4]])).toEqual([[1, true]])
  })
})
