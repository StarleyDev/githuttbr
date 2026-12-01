import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, ArrowRight, Check, History, Loader2, RefreshCw } from 'lucide-react'
import type { PageContent, RangeDiffEntry, RangeDiffKind, RefTip } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { RefPicker, type RefOption } from './RefPicker'
import { RangeDiffInspector } from './RangeDiffInspector'
import { interpNodes } from './ConflictWorkspace'
import { useT, interp, type TranslationKey } from '../i18n'
import { emojifyGitmoji } from '../../../shared/gitmoji'
import { timeAgo } from '../lib/timeAgo'
import {
  PAIR_CHANGE_KEY,
  PAIR_FILTERS,
  RANGE_DIFF_KIND_KEY,
  REFLOG_KINDS,
  getLatestRewrite,
  getNextPairToReview,
  getPairChange,
  getPairFilterCounts,
  getPairKey,
  getReflogKind,
  getReflogVerb,
  getReflogWhatKey,
  getReviewProgress,
  getReviewedPairsKey,
  getSelectorSuffix,
  getTrackLabelIndices,
  getTrackTips,
  matchesPairFilter,
  needsReview,
  parseReviewedPairs,
  type PairFilter
} from '../lib/rangeDiffReview'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

type RangeDiffPageContent = Extract<PageContent, { type: 'range-diff' }>

/** One finished comparison: its pairs and the two tips it was run between. */
interface Comparison {
  entries: RangeDiffEntry[]
  beforeSha: string
  afterSha: string
}

const TILES: { kind: RangeDiffKind; labelKey: TranslationKey; hintKey: TranslationKey }[] = [
  { kind: 'modified', labelKey: 'rangeDiff.tile.modified', hintKey: 'rangeDiff.tile.modifiedHint' },
  { kind: 'added', labelKey: 'rangeDiff.tile.added', hintKey: 'rangeDiff.tile.addedHint' },
  { kind: 'removed', labelKey: 'rangeDiff.tile.removed', hintKey: 'rangeDiff.tile.removedHint' },
  { kind: 'unchanged', labelKey: 'rangeDiff.tile.unchanged', hintKey: 'rangeDiff.tile.unchangedHint' }
]

/** A label under a track dot is about this wide; closer dots take turns. */
const TRACK_LABEL_PX = 150

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/**
 * The pairs ticked as reviewed in one comparison. Local, kept per repo +
 * branch + the two tips (see getReviewedPairsKey): a new Before or After reads
 * a different key, so the marks start over without anything clearing them.
 */
function useReviewedPairs(key: string | null): [Set<string>, (pairKey: string, on: boolean) => void] {
  const [marks, setMarks] = useState<Set<string>>(() => parseReviewedPairs(key ? readStorage(key) : null))
  useEffect(() => setMarks(parseReviewedPairs(key ? readStorage(key) : null)), [key])
  const setReviewed = useCallback(
    (pairKey: string, on: boolean): void => {
      if (!key) return
      setMarks((cur) => {
        const next = new Set(cur)
        if (on) next.add(pairKey)
        else next.delete(pairKey)
        try {
          localStorage.setItem(key, JSON.stringify([...next]))
        } catch {
          // Storage full or blocked: the ticks still hold for this session.
        }
        return next
      })
    },
    [key]
  )
  return [marks, setReviewed]
}

/** "2h ago", in the reader's language, from unix seconds. */
function useAgo(): (unix: number) => string {
  const t = useT()
  return useCallback(
    (unix: number) => {
      const ago = timeAgo(unix * 1000, Date.now())
      return ago ? interp(t(ago.key), { n: ago.n }) : ''
    },
    [t]
  )
}

/**
 * "What changed since" — `git range-diff` between two versions of a branch, as
 * a review: the reflog's previous positions on a track, the pairs in a list to
 * tick off, and the selected pair's interdiff, patches and messages beside it.
 */
export function RangeDiffPage({ page }: { page: RangeDiffPageContent }): React.JSX.Element {
  const rangeDiffWidth = useSidePaneWidth('rangeDiff')
  const { repoPath } = page
  const toast = useUIStore((s) => s.toast)
  const branches = useRepoStore((s) => s.repos[repoPath]?.branches)
  const t = useT()
  const ago = useAgo()

  // The page remembers the refs last compared: navigating away unmounts it.
  const [newRev, setNewRev] = useState(page.after ?? page.branch)
  const [oldRev, setOldRev] = useState(page.before ?? page.initialOld ?? '')
  const oldRevRef = useRef(oldRev)
  oldRevRef.current = oldRev
  // A Before the page chose itself (the opening one, the reflog's previous
  // position, a click on the track) compares at once. A typed one waits for
  // Enter or a pick, as After and Base do: every keystroke would otherwise run
  // range-diff against a half-typed ref. An object, so picking the same
  // position again still runs.
  const [autoRun, setAutoRun] = useState<{ rev: string } | null>(oldRev ? { rev: oldRev } : null)
  const [base, setBase] = useState(page.base ?? '')
  const [tips, setTips] = useState<RefTip[] | null>(null)
  const [cmp, setCmp] = useState<Comparison | null>(null)
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState<PairFilter>('all')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const refOptions = useMemo<RefOption[]>(() => {
    const out: RefOption[] = []
    for (const l of branches?.locals ?? []) out.push({ value: l.name, kind: 'local' })
    for (const r of branches?.remotes ?? []) out.push({ value: r.fullName, kind: 'remote' })
    for (const tg of branches?.tags ?? []) out.push({ value: tg.name, kind: 'tag' })
    return out
  }, [branches])

  // Past positions of the ref being inspected. Entry 0 is where it is now, so
  // the interesting comparison starts at 1.
  useEffect(() => {
    let cancelled = false
    void gitApi.refTips(repoPath, newRev).then((list) => {
      if (cancelled) return
      setTips(list)
      const seed = list[1]?.selector
      if (!oldRevRef.current && seed) {
        setOldRev(seed)
        setAutoRun({ rev: seed })
      }
    })
    return () => {
      cancelled = true
    }
  }, [repoPath, newRev])

  const run = useCallback(
    async (old?: string) => {
      const from = (old ?? oldRev).trim()
      const to = newRev.trim()
      if (!from || !to) return
      setLoading(true)
      try {
        const baseRev = base.trim()
        const [beforeSha, afterSha, baseSha] = await Promise.all([
          gitApi.resolveRev(repoPath, from),
          gitApi.resolveRev(repoPath, to),
          baseRev ? gitApi.resolveRev(repoPath, baseRev) : Promise.resolve(undefined)
        ])
        if (!beforeSha || !afterSha || baseSha === null) {
          const missing = !beforeSha ? from : !afterSha ? to : baseRev
          toast('error', interp(t('rangeDiff.unknownRef'), { ref: missing }))
          setCmp(null)
          return
        }
        const entries = await gitApi.rangeDiff(repoPath, beforeSha, afterSha, baseSha ?? undefined)
        setCmp({ entries, beforeSha, afterSha })
        if (page.before !== from || page.after !== to || (page.base ?? '') !== baseRev) {
          useSettingsStore.getState().replaceOpenPage(page, { ...page, before: from, after: to, base: baseRev || undefined })
        }
        // The first pair that asks for a review is what the page opens on.
        setSelectedKey((cur) => {
          if (cur && entries.some((e) => getPairKey(e) === cur)) return cur
          const first = entries.find((e) => needsReview(e.kind)) ?? entries[0]
          return first ? getPairKey(first) : null
        })
      } catch (err) {
        toast('error', err instanceof Error ? err.message : String(err))
        setCmp(null)
      } finally {
        setLoading(false)
      }
    },
    [repoPath, page, oldRev, newRev, base, toast, t]
  )

  useEffect(() => {
    if (autoRun) void run(autoRun.rev)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun])

  const reviewedKey = cmp ? getReviewedPairsKey(repoPath, newRev.trim(), cmp.beforeSha, cmp.afterSha) : null
  const [reviewed, setReviewed] = useReviewedPairs(reviewedKey)

  const entries = useMemo(() => cmp?.entries ?? [], [cmp])
  const counts = useMemo(() => {
    const c: Record<RangeDiffKind, number> = { unchanged: 0, modified: 0, removed: 0, added: 0 }
    for (const e of entries) c[e.kind]++
    return c
  }, [entries])
  const filterCounts = useMemo(() => getPairFilterCounts(entries, reviewed), [entries, reviewed])
  const progress = useMemo(() => getReviewProgress(entries, reviewed), [entries, reviewed])
  // Keep the list's original numbering under a filter: "3" is the third pair.
  const rows = useMemo(
    () => entries.map((e, i) => ({ e, n: i + 1 })).filter(({ e }) => matchesPairFilter(e, filter, reviewed)),
    [entries, filter, reviewed]
  )
  const selected = entries.find((e) => getPairKey(e) === selectedKey) ?? null

  // Before becomes After and the other way round, and the comparison runs at once.
  const swapRefs = (): void => {
    const before = oldRev
    setOldRev(newRev)
    setNewRev(before)
    setAutoRun({ rev: newRev })
  }

  const pickBefore = (selector: string): void => {
    setOldRev(selector)
    setAutoRun({ rev: selector })
  }

  const markAndNext = (): void => {
    if (!selected) return
    const key = getPairKey(selected)
    if (reviewed.has(key)) {
      setReviewed(key, false)
      return
    }
    setReviewed(key, true)
    const next = getNextPairToReview(entries, key, new Set([...reviewed, key]))
    if (next) setSelectedKey(getPairKey(next))
  }

  // Up and down walk the visible pairs, as in any list.
  const listRef = useRef<HTMLDivElement>(null)
  const onListKey = (ev: React.KeyboardEvent): void => {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return
    ev.preventDefault()
    const at = rows.findIndex(({ e }) => getPairKey(e) === selectedKey)
    const next = rows[Math.max(0, Math.min(rows.length - 1, at + (ev.key === 'ArrowDown' ? 1 : -1)))]
    if (!next) return
    const key = getPairKey(next.e)
    setSelectedKey(key)
    listRef.current?.querySelector<HTMLButtonElement>(`[data-pair="${CSS.escape(key)}"]`)?.focus()
  }

  const rewrite = tips ? getLatestRewrite(tips) : null
  const shortSha = (sha: string | undefined): string => (sha ? sha.slice(0, 7) : '')

  return (
    <div className="rdp-page">
      <header className="rdp-head">
        <span className="rdp-head-icon" aria-hidden="true">
          <History size={16} />
        </span>
        <span className="rdp-head-text">
          <h1>{interpNodes(t('rangeDiff.heading'), { branch: <code key="b">{newRev.trim() || page.branch}</code> })}</h1>
          <span className="rdp-sub">
            {rewrite && (
              <span>
                {interp(t('rangeDiff.rewrittenBy'), {
                  what: rewriteWhat(rewrite.reason, t),
                  when: ago(rewrite.movedAt)
                })}
              </span>
            )}
            <span>
              {interpNodes(t('rangeDiff.pairedWith'), {
                // i18n-ignore the git command's own name
                tool: <code key="g">{'git range-diff'}</code>
              })}
            </span>
          </span>
        </span>
        <span className="rdp-grow" />
        <div className="rdp-fields">
          <label className="rdp-field before">
            <span className="rdp-field-label">
              {t('rangeDiff.before')}
              {cmp && <code>{shortSha(cmp.beforeSha)}</code>}
            </span>
            <RefPicker className="rdp-ref" value={oldRev} options={refOptions} onChange={setOldRev} onCommit={(v) => void run(v)} />
          </label>
          <button
            type="button"
            className="btn ghost icon-only rdp-swap"
            title={t('rangeDiff.swapTitle')}
            aria-label={t('rangeDiff.swapTitle')}
            disabled={!oldRev.trim() || !newRev.trim()}
            onClick={swapRefs}
          >
            <ArrowLeftRight size={14} />
          </button>
          <label className="rdp-field after">
            <span className="rdp-field-label">
              {t('rangeDiff.after')}
              {cmp && <code>{shortSha(cmp.afterSha)}</code>}
            </span>
            <RefPicker className="rdp-ref" value={newRev} options={refOptions} onChange={setNewRev} onCommit={() => void run()} />
          </label>
          <label className="rdp-field base">
            <span className="rdp-field-label">{t('rangeDiff.base')}</span>
            <RefPicker
              className="rdp-ref"
              value={base}
              options={refOptions}
              placeholder={t('rangeDiff.basePlaceholder')}
              onChange={setBase}
              onCommit={() => void run()}
            />
          </label>
          <button className="btn primary rdp-compare" disabled={loading} onClick={() => void run()}>
            {loading ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
            {t('rangeDiff.compare')}
          </button>
        </div>
      </header>

      <ReflogTrack
        tips={tips}
        beforeSha={cmp?.beforeSha ?? null}
        oldRev={oldRev}
        ago={ago}
        onPick={pickBefore}
      />

      {cmp && entries.length > 0 && (
        <section className="rdp-summary" aria-label={t('rangeDiff.summaryLabel')}>
          {TILES.map((tile) => (
            <div key={tile.kind} className={`rdp-tile ${tile.kind}`}>
              <span className="rdp-caps">{t(tile.labelKey)}</span>
              <span className="rdp-tile-value">
                <b>{counts[tile.kind]}</b>
                <span>{t(tile.hintKey)}</span>
              </span>
            </div>
          ))}
          <div className="rdp-tile rdp-progress">
            <span className="rdp-caps rdp-progress-head">
              <span>{t('rangeDiff.progress.label')}</span>
              <span className="rdp-mono">
                {interp(t('rangeDiff.progress.count'), { done: progress.done, total: progress.total })}
              </span>
            </span>
            <span
              className="rdp-progress-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
              aria-label={t('rangeDiff.progress.label')}
            >
              <span style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 100}%` }} />
            </span>
            <span className="rdp-progress-hint">{t('rangeDiff.progress.hint')}</span>
          </div>
        </section>
      )}

      {loading && !cmp ? (
        <div className="rdp-state">
          <Loader2 size={20} className="spin" />
        </div>
      ) : !cmp ? (
        <div className="rdp-state">{oldRev ? null : t('rangeDiff.pickBefore')}</div>
      ) : entries.length === 0 ? (
        <div className="rdp-state">{t('rangeDiff.empty')}</div>
      ) : (
        <div className="rdp-body">
          <aside className="rdp-list" style={{ width: rangeDiffWidth }} aria-label={t('rangeDiff.list.label')}>
            <div className="rdp-filters" role="group" aria-label={t('rangeDiff.list.filters')}>
              {PAIR_FILTERS.map((f) => (
                <button
                  key={f.id}
                  className={`rdp-pill ${f.id === 'review' ? 'review' : ''} ${filter === f.id ? 'active' : ''}`}
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {t(f.labelKey)} <span className="rdp-mono">{filterCounts[f.id]}</span>
                </button>
              ))}
            </div>
            <div className="rdp-rows" ref={listRef} onKeyDown={onListKey}>
              {rows.length === 0 && <div className="rdp-none">{t('rangeDiff.list.none')}</div>}
              {rows.map(({ e, n }) => {
                const key = getPairKey(e)
                const change = getPairChange(e)
                const isReviewed = reviewed.has(key)
                const changed = needsReview(e.kind)
                return (
                  <div key={key} className={`rdp-row ${e.kind} ${key === selectedKey ? 'selected' : ''}`}>
                    <button
                      className="rdp-row-main"
                      data-pair={key}
                      aria-current={key === selectedKey ? 'true' : undefined}
                      onClick={() => setSelectedKey(key)}
                    >
                      <span className="rdp-row-n rdp-mono">{n}</span>
                      <span className="rdp-row-text">
                        <span className="rdp-row-subject" title={emojifyGitmoji(e.subject)}>
                          {emojifyGitmoji(e.subject)}
                        </span>
                        <span className="rdp-row-shas">
                          <span className="rdp-sha before">{e.oldSha?.slice(0, 7) ?? '—'}</span>
                          <ArrowRight size={11} aria-hidden="true" />
                          <span className="rdp-sha after">{e.newSha?.slice(0, 7) ?? '—'}</span>
                          {change && <span className="rdp-row-change">{t(PAIR_CHANGE_KEY[change])}</span>}
                        </span>
                      </span>
                    </button>
                    <span className={`rdp-kind ${e.kind}`}>{t(RANGE_DIFF_KIND_KEY[e.kind])}</span>
                    <button
                      className={`rdp-check ${isReviewed || !changed ? 'on' : ''}`}
                      disabled={!changed}
                      aria-pressed={changed ? isReviewed : undefined}
                      aria-label={
                        !changed ? t('rangeDiff.seenBefore') : isReviewed ? t('rangeDiff.reviewed') : t('rangeDiff.notReviewed')
                      }
                      title={!changed ? t('rangeDiff.seenBefore') : isReviewed ? t('rangeDiff.reviewed') : t('rangeDiff.notReviewed')}
                      onClick={() => setReviewed(key, !isReviewed)}
                    >
                      {(isReviewed || !changed) && <Check size={11} strokeWidth={3} />}
                    </button>
                  </div>
                )
              })}
            </div>
            <div className="rdp-list-foot">{t('rangeDiff.list.footer')}</div>
          </aside>
          <SidePaneHandle pane="rangeDiff" />
          {selected ? (
            <RangeDiffInspector
              key={getPairKey(selected)}
              repoPath={repoPath}
              entry={selected}
              beforeSha={cmp.beforeSha}
              afterSha={cmp.afterSha}
              reviewed={reviewed.has(getPairKey(selected))}
              onMarkAndNext={markAndNext}
            />
          ) : (
            <div className="rdp-state rdp-inspector-empty">{t('rangeDiff.pickPair')}</div>
          )}
        </div>
      )}
    </div>
  )
}

/** The few words for a reflog move: the dictionary's, or git's own verb when it is one this list does not know. */
function rewriteWhat(reason: string, t: (key: TranslationKey) => string): string {
  const key = getReflogWhatKey(reason)
  return key ? t(key) : getReflogVerb(reason)
}

/**
 * The branch's reflog as a track, oldest on the left: one dot per previous
 * position, coloured by how the branch got there. The current Before is
 * ringed; picking a dot makes it the Before and compares again.
 */
function ReflogTrack({
  tips,
  beforeSha,
  oldRev,
  ago,
  onPick
}: {
  tips: RefTip[] | null
  beforeSha: string | null
  oldRev: string
  ago: (unix: number) => string
  onPick: (selector: string) => void
}): React.JSX.Element {
  const t = useT()
  const dots = useMemo(() => getTrackTips(tips ?? []), [tips])
  const trackRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = trackRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [dots.length])

  // The Before by its selector; failing that (a SHA typed, or handed over by the
  // forced-update marker), the newest position at that commit — a reset back
  // to where a rebase left the branch is two dots on one commit.
  let beforeIdx = dots.findIndex((tip) => tip.selector === oldRev)
  for (let i = dots.length - 1; beforeIdx < 0 && i >= 0; i--) if (beforeSha && dots[i].sha === beforeSha) beforeIdx = i
  const nowIdx = dots.length - 1
  const labelled = getTrackLabelIndices(dots.length, width, TRACK_LABEL_PX, [beforeIdx, nowIdx])

  return (
    <section className="rdp-track" aria-label={t('rangeDiff.track.title')}>
      <div className="rdp-track-head">
        <b>{t('rangeDiff.track.title')}</b>
        <span className="rdp-track-hint">{t('rangeDiff.track.hint')}</span>
        <span className="rdp-grow" />
        <span className="rdp-legend">
          {REFLOG_KINDS.map((k) => (
            <span key={k.id}>
              <span className={`rdp-dot-mini ${k.id}`} aria-hidden="true" />
              {t(k.labelKey)}
            </span>
          ))}
        </span>
      </div>
      {tips && dots.length < 2 ? (
        <div className="rdp-track-empty">{t('rangeDiff.track.empty')}</div>
      ) : (
        <div className="rdp-track-line" ref={trackRef}>
          <span className="rdp-rail" aria-hidden="true" />
          {beforeIdx >= 0 && (
            <span
              className="rdp-rail-span"
              aria-hidden="true"
              style={{ insetInlineStart: `${((beforeIdx + 0.5) / dots.length) * 100}%`, insetInlineEnd: `${(0.5 / dots.length) * 100}%` }}
            />
          )}
          <div className="rdp-dots" style={{ gridTemplateColumns: `repeat(${dots.length}, minmax(0, 1fr))` }}>
            {dots.map((tip, i) => {
              const kind = getReflogKind(tip.reason)
              const now = i === nowIdx
              const current = i === beforeIdx
              const what = rewriteWhat(tip.reason, t)
              const label = `${getSelectorSuffix(tip.selector)} · ${tip.sha.slice(0, 7)}`
              return (
                <button
                  key={tip.selector}
                  className={`rdp-pos ${kind} ${current ? 'current' : ''}`}
                  disabled={now}
                  aria-pressed={now ? undefined : current}
                  aria-label={interp(t('rangeDiff.track.dotLabel'), { position: label, what, when: ago(tip.movedAt) })}
                  title={now ? t('rangeDiff.track.now') : `${tip.selector} — ${tip.reason}`}
                  onClick={() => onPick(tip.selector)}
                >
                  <span className="rdp-pos-dot" aria-hidden="true" />
                  {labelled.has(i) && (
                    <>
                      <span className="rdp-pos-ref">{label}</span>
                      <span className="rdp-pos-what">{interp(t('rangeDiff.track.what'), { what, when: ago(tip.movedAt) })}</span>
                    </>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
