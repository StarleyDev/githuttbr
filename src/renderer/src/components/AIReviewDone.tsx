import { useEffect, useRef } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Code,
  Copy,
  Ellipsis,
  ExternalLink,
  FileDiff,
  FileDown,
  Loader2,
  MessageSquare,
  RefreshCw,
  Trash2
} from 'lucide-react'
import {
  formatFindingBlock,
  formatFindingBody,
  formatReadFiles,
  formatReviewDocument,
  getLinesText,
  getScopeText,
  getSeverityMark,
  getVerdictLabel,
  getVerdictMark,
  REVIEW_SEVERITIES,
  type AIReview,
  type ReviewFinding,
  type ReviewSeverity,
  type ReviewSkipReason
} from '../../../shared/aiReview'
import { supportsLine } from '../../../shared/editors'
import { interp, useT, type TranslationKey } from '../i18n'
import { shellApi } from '../infrastructure/api'
import { filterPoints, getNextPoint, getReviewPoints, type ReviewPoint } from '../lib/aiReviewView'
import { openInEditor } from '../lib/editorOpen'
import {
  FIRST_PLACE,
  getReviewStart,
  getReviewStartKey,
  openReview,
  startAIReview,
  useAIReviewsStore,
  type ReviewPlace
} from '../stores/aiReviews'
import { openPrLine } from '../stores/prView'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { askToDeleteReview, PreviousPoints } from './AIReviewDetail'
import { ReviewHeader, ReviewSearch } from './AIReviewParts'
import { MarkdownHtml } from './MarkdownHtml'

const NO_IDS: string[] = []

const SKIP_KEYS: Record<ReviewSkipReason, TranslationKey> = {
  noDiff: 'aiReviews.skipNoDiff',
  generated: 'aiReviews.skipGenerated',
  secret: 'aiReviews.skipSecret',
  left: 'aiReviews.skipLeft'
}

const SHOW_KEYS: Record<ReviewSeverity | 'all', TranslationKey> = {
  all: 'aiReviews.showAll',
  blocking: 'aiReviews.showBlocking',
  important: 'aiReviews.showImportant',
  minor: 'aiReviews.showMinor'
}

type MenuItems = Parameters<ReturnType<typeof useUIStore.getState>['openContextMenu']>[2]

export function openMenuUnder(e: React.MouseEvent<HTMLElement>, items: MenuItems): void {
  const r = e.currentTarget.getBoundingClientRect()
  useUIStore.getState().openContextMenu(r.left, r.bottom + 4, items)
}

/** The menu entries that take the whole review out of the app. */
export function useReviewExport(review: AIReview): MenuItems {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const { pr } = review.target
  const copyMarkdown = (): void =>
    void navigator.clipboard.writeText(formatReviewDocument(review)).then(
      () => toast('success', t('aiReviews.copied')),
      () => toast('error', t('aiReviews.copyFailed'))
    )
  const saveFile = async (): Promise<void> => {
    const name = `review-${pr ? `pr-${pr.number}` : review.target.source.replace(/[^\w.-]+/g, '-')}-r${review.round}.md`
    try {
      const path = await shellApi.saveTextFile(name, formatReviewDocument(review), [{ name: 'Markdown', extensions: ['md'] }])
      if (path) toast('success', interp(t('aiReviews.savedTo'), { path }))
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    }
  }
  return [
    { label: t('aiReviews.copyMarkdown'), icon: <Copy size={13} />, onClick: copyMarkdown },
    { label: t('aiReviews.saveFile'), icon: <FileDown size={13} />, onClick: () => void saveFile() }
  ]
}

/** The findings a publish would take: ticked, and not on the pull request yet. */
export function useFindingsToPublish(review: AIReview): number {
  const excluded = useAIReviewsStore((s) => s.excluded[review.id] ?? NO_IDS)
  return review.findings.filter((f) => !excluded.includes(f.id) && !review.publishedIds?.includes(f.id)).length
}

function ReviewActions({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const exportItems = useReviewExport(review)
  const toPublish = useFindingsToPublish(review)
  const openPageTab = useSettingsStore((s) => s.openPageTab)
  const isAiOn = useSettingsStore((s) => s.activeAI().enabled !== false)
  const start = getReviewStart(review.target)
  const isStarting = useAIReviewsStore((s) => !!s.starting[getReviewStartKey(start)])
  const { pr, repoPath } = review.target

  const reviewAgain = async (): Promise<void> => {
    const next = await startAIReview(start)
    if (next) openReview(repoPath, next.id)
  }

  return (
    <>
      <button
        type="button"
        className="btn ghost"
        aria-haspopup="menu"
        aria-label={t('aiReviews.moreActions')}
        title={t('aiReviews.moreActions')}
        aria-busy={isStarting}
        onClick={(e) =>
          openMenuUnder(e, [
            ...(pr
              ? [
                  {
                    label: t('aiReviews.openPr'),
                    icon: <ExternalLink size={13} />,
                    onClick: () => openPageTab({ type: 'pr', repoPath, remoteUrl: pr.remoteUrl, number: pr.number, title: review.target.title })
                  }
                ]
              : []),
            ...(isAiOn
              ? [{ label: t('aiReviews.reviewAgain'), icon: <RefreshCw size={13} />, disabled: isStarting, onClick: () => void reviewAgain() }]
              : []),
            ...(pr || isAiOn ? [{ separator: true }] : []),
            { label: t('aiReviews.delete'), icon: <Trash2 size={13} />, danger: true, onClick: () => askToDeleteReview(review, t) }
          ])
        }
      >
        {isStarting ? <Loader2 size={14} className="spin" /> : <Ellipsis size={14} />}
      </button>
      <button
        type="button"
        className="btn ghost"
        aria-haspopup="menu"
        onClick={(e) => openMenuUnder(e, exportItems)}
      >
        {t('aiReviews.export')} <ChevronDown size={14} aria-hidden="true" />
      </button>
      {pr && (
        <button type="button" className="btn primary" onClick={() => openReview(repoPath, review.id, { publish: true })}>
          <MessageSquare size={14} /> {toPublish ? interp(t('aiReviews.publishCount'), { n: toPublish }) : t('aiReviews.publish')}
        </button>
      )}
    </>
  )
}

/** The verdict and what the change does, in sight; what backs them, one click away. */
export function ReviewOverview({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const doc = review.labels.document
  const files = formatReadFiles(review, { hasLinks: false })
  const notes = [
    review.listTruncated && t('aiReviews.listTruncated'),
    review.savedFile && interp(t('aiReviews.savedInRepo'), { path: review.savedFile }),
    review.saveFailed && t('aiReviews.saveInRepoFailed'),
    !review.target.pr && t('aiReviews.noPrHint')
  ].filter(Boolean)
  return (
    <section className="air-overview">
      <div className="air-overview-head">
        <h3>
          <span aria-hidden="true">{getVerdictMark(review)}</span> {getVerdictLabel(review)}
        </h3>
        {review.summary && <MarkdownHtml className="md-preview" markdown={review.summary} />}
        <p className="air-note">
          {doc.scope}: {getScopeText(review)}. {doc.checks}: {doc.checksText}
        </p>
        {notes.length > 0 && <p className="air-note">{notes.join(' ')}</p>}
      </div>
      {files && (
        <details className="air-read-files">
          <summary>
            {doc.readHeading} ({review.readFiles?.length ?? 0})
          </summary>
          <MarkdownHtml className="md-preview" markdown={files} />
        </details>
      )}
      {review.previous.length > 0 && (
        <details className="air-overview-previous">
          <summary>
            {interp(t('aiReviews.previousSummary'), {
              fixed: review.previous.filter((p) => p.status === 'fixed').length,
              total: review.previous.length
            })}
          </summary>
          <PreviousPoints review={review} />
        </details>
      )}
      {review.positives.length > 0 && (
        <details>
          <summary>
            {review.labels.positivesHeading} ({review.positives.length})
          </summary>
          <ul>
            {review.positives.map((p, i) => (
              <li key={i}>✅ {p}</li>
            ))}
          </ul>
        </details>
      )}
      {review.skipped.length > 0 && (
        <details>
          <summary>{interp(t(review.skipped.length === 1 ? 'aiReviews.skippedOne' : 'aiReviews.skipped'), { n: review.skipped.length })}</summary>
          <ul>
            {review.skipped.map((s) => (
              <li key={s.path}>
                <code>{s.path}</code> {t(SKIP_KEYS[s.reason])}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function FindingBlock({
  review,
  point: { label, finding },
  isOpen,
  isCurrent,
  onToggleOpen,
  onOpenDiff
}: {
  review: AIReview
  point: ReviewPoint
  isOpen: boolean
  isCurrent: boolean
  onToggleOpen: () => void
  onOpenDiff: () => void
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const editor = useSettingsStore((s) => s.settings.editor)
  const isExcluded = useAIReviewsStore((s) => !!s.excluded[review.id]?.includes(finding.id))
  const toggleFinding = useAIReviewsStore((s) => s.toggleFinding)
  const { pr, repoPath } = review.target
  const bodyId = `air-${review.id}-${finding.id}`
  const copyFinding = (): void =>
    void navigator.clipboard.writeText(formatFindingBlock(review, finding)).then(
      () => toast('success', t('aiReviews.findingCopied')),
      () => toast('error', t('aiReviews.copyFailed'))
    )
  return (
    <article className={`air-block is-${finding.severity} ${isCurrent ? 'is-current' : ''}`} data-finding={finding.id}>
      <header>
        {pr && !review.publishedIds?.includes(finding.id) && (
          <input
            type="checkbox"
            checked={!isExcluded}
            aria-label={interp(t('aiReviews.includeFinding'), { title: finding.title })}
            onChange={() => toggleFinding(review.id, finding.id)}
          />
        )}
        <span role="img" aria-label={review.labels[finding.severity]}>
          {getSeverityMark(finding.severity)}
        </span>
        <div>
          <h3>
            {label}. {finding.title}
          </h3>
          <span className="air-block-place">
            <code>{finding.path}</code> — {getLinesText(review, finding)}
          </span>
        </div>
        {review.publishedIds?.includes(finding.id) && <span className="air-note">{t('aiReviews.findingPublished')}</span>}
        {pr ? (
          <button
            type="button"
            className="btn ghost small"
            onClick={onOpenDiff}
          >
            <FileDiff size={13} /> {t('aiReviews.seeInDiff')}
          </button>
        ) : (
          editor?.command && (
            <button
              type="button"
              className="btn ghost small"
              onClick={() =>
                void openInEditor(editor, {
                  path: `${repoPath}/${finding.path}`,
                  // A removed line's number counts in a file that is not there any more.
                  ...(supportsLine(editor) && finding.side !== 'old' ? { line: finding.line } : {})
                })
              }
            >
              <Code size={13} /> {interp(t('editor.openIn'), { app: editor.name })}
            </button>
          )
        )}
        <button type="button" className="icon-btn" aria-label={t('aiReviews.copyFinding')} title={t('aiReviews.copyFinding')} onClick={copyFinding}>
          <Copy size={14} />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-expanded={isOpen}
          aria-controls={bodyId}
          aria-label={t(isOpen ? 'common.collapse' : 'common.expand')}
          title={t(isOpen ? 'common.collapse' : 'common.expand')}
          onClick={onToggleOpen}
        >
          {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </button>
      </header>
      <div id={bodyId} hidden={!isOpen}>
        {isOpen && <MarkdownHtml className="md-preview" markdown={formatFindingBody(review, finding, { hasLinks: false })} />}
      </div>
    </article>
  )
}

interface ReviewReading {
  place: ReviewPlace
  setPlace: (next: Partial<ReviewPlace>) => void
  points: ReviewPoint[]
  shown: ReviewPoint[]
  isFiltered: boolean
}

/** Where the reader is in a review, and the findings their filters leave. */
export function useReviewReading(review: AIReview): ReviewReading {
  const place = useAIReviewsStore((s) => s.places[review.id] ?? FIRST_PLACE)
  const points = getReviewPoints(review)
  return {
    place,
    setPlace: (next) => useAIReviewsStore.getState().setReviewPlace(review.id, next),
    points,
    shown: filterPoints(points, place),
    isFiltered: place.severity !== 'all' || !!place.query.trim() || !!place.path
  }
}

export function ReviewFilters({ reading: { place, setPlace, points } }: { reading: ReviewReading }): React.JSX.Element | null {
  const t = useT()
  if (!points.length) return null
  // Every severity counts what the other two filters leave, so a zero says there is nothing to click for.
  const inScope = filterPoints(points, { ...place, severity: 'all' })
  const paths = [...new Set(points.map((p) => p.finding.path))].sort()
  return (
    <div className="air-filters">
      <div className="cis-seg" role="group" aria-label={t('aiReviews.severityFilter')}>
        {(['all', ...REVIEW_SEVERITIES] as const).map((s) => (
          <button
            key={s}
            type="button"
            className={`cis-seg-btn ${place.severity === s ? 'active' : ''}`}
            aria-pressed={place.severity === s}
            onClick={() => setPlace({ severity: s })}
          >
            {s !== 'all' && <span aria-hidden="true">{getSeverityMark(s)} </span>}
            {t(SHOW_KEYS[s])} {s === 'all' ? inScope.length : inScope.filter((p) => p.finding.severity === s).length}
          </button>
        ))}
      </div>
      <ReviewSearch value={place.query} label={t('aiReviews.searchFindings')} onChange={(query) => setPlace({ query })} />
      {paths.length > 1 && (
        <label className="cis-select mono">
          <select aria-label={t('aiReviews.fileFilter')} value={place.path} onChange={(e) => setPlace({ path: e.target.value })}>
            <option value="">{t('aiReviews.allFiles')}</option>
            {paths.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}

/** The findings, whole. `onOpenDiff` leads to a finding's line in the pull request. */
export function ReviewFindings({
  review,
  reading: { place, setPlace, shown, isFiltered },
  onOpenDiff
}: {
  review: AIReview
  reading: ReviewReading
  onOpenDiff: (finding: ReviewFinding) => void
}): React.JSX.Element {
  const t = useT()
  // The minor ones start folded; a search opens what it found, which may be in the text.
  const isOpen = ({ finding }: ReviewPoint): boolean => place.isOpen[finding.id] ?? (finding.severity !== 'minor' || !!place.query.trim())
  return (
    <>
      {shown.map((p) => (
        <FindingBlock
          key={p.finding.id}
          review={review}
          point={p}
          isOpen={isOpen(p)}
          isCurrent={p.finding.id === place.currentId}
          onToggleOpen={() => setPlace({ isOpen: { ...place.isOpen, [p.finding.id]: !isOpen(p) } })}
          onOpenDiff={() => {
            // Coming back lands on it.
            setPlace({ currentId: p.finding.id })
            onOpenDiff(p.finding)
          }}
        />
      ))}
      {isFiltered && shown.length === 0 && (
        <div className="cis-empty">
          <p>{t('aiReviews.noMatch')}</p>
          <button type="button" className="btn ghost small" onClick={() => setPlace({ severity: 'all', query: '', path: '' })}>
            {t('aiReviews.clearFilters')}
          </button>
        </div>
      )}
    </>
  )
}

/** A finished review: its actions and filters stay in sight, and the list at the end leads to each finding. */
export function AIReviewDone({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const reading = useReviewReading(review)
  const { place, setPlace, points, shown, isFiltered } = reading
  const excluded = useAIReviewsStore((s) => s.excluded[review.id] ?? NO_IDS)
  const scroller = useRef<HTMLDivElement>(null)
  /** The next scroll is the app's own, to a finding: it must not pick another as the current one. */
  const isJumping = useRef(false)

  const at = shown.findIndex((p) => p.finding.id === place.currentId)

  const openInDiff = ({ path, line, side }: ReviewFinding): void => {
    const { pr, repoPath, title } = review.target
    if (pr) openPrLine({ type: 'pr', repoPath, remoteUrl: pr.remoteUrl, number: pr.number, title }, { file: path, line, side })
  }
  const scrollToFinding = (id: string): void => {
    const block = scroller.current?.querySelector(`[data-finding="${CSS.escape(id)}"]`)
    if (!block) return
    isJumping.current = true
    block.scrollIntoView({ block: 'start' })
    // Already there, nothing scrolls: the reader's next scroll is their own.
    requestAnimationFrame(() => requestAnimationFrame(() => (isJumping.current = false)))
  }
  const goToFinding = (id: string): void => {
    setPlace({ currentId: id, isOpen: { ...place.isOpen, [id]: true } })
    // Once it is drawn open.
    requestAnimationFrame(() => scrollToFinding(id))
  }
  const goToNext = (step: 1 | -1): void => {
    const next = getNextPoint(shown, place.currentId, step)
    if (next) goToFinding(next.finding.id)
  }
  const followScroll = (): void => {
    const el = scroller.current
    if (!el || isJumping.current) return
    const top = el.getBoundingClientRect().top
    const blocks = [...el.querySelectorAll<HTMLElement>('[data-finding]')]
    // Above the first finding the overview is what is being read.
    const id =
      blocks.length && blocks[0].getBoundingClientRect().top - top < el.clientHeight / 2
        ? (blocks.find((b) => b.getBoundingClientRect().bottom - top > 40)?.dataset.finding ?? null)
        : null
    if (id !== place.currentId) setPlace({ currentId: id })
  }
  useEffect(() => {
    // Back from the diff: on the finding it was opened from.
    if (place.currentId) scrollToFinding(place.currentId)
    // Once, as the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="air-done">
      <div className="air-done-top">
        <ReviewHeader review={review}>
          <ReviewActions review={review} />
        </ReviewHeader>
        <ReviewFilters reading={reading} />
      </div>
      <div className="air-done-body">
        <div className="air-done-scroll" ref={scroller} onScroll={followScroll}>
          {!isFiltered && <ReviewOverview review={review} />}
          <ReviewFindings review={review} reading={reading} onOpenDiff={openInDiff} />
        </div>
        {points.length > 0 && (
          <nav className="air-points" aria-label={t('aiReviews.findingsNav')}>
            <div className="air-points-head">
              <strong role="status">
                {!shown.length
                  ? t('aiReviews.noFindings')
                  : at < 0
                    ? interp(t(shown.length === 1 ? 'aiReviews.findingsShownOne' : 'aiReviews.findingsShown'), { n: shown.length })
                    : interp(t('aiReviews.findingAt'), { n: at + 1, total: shown.length })}
              </strong>
              <button
                type="button"
                className="icon-btn"
                disabled={!shown.length}
                aria-label={t('aiReviews.previousFinding')}
                title={t('aiReviews.previousFinding')}
                onClick={() => goToNext(-1)}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="icon-btn"
                disabled={!shown.length}
                aria-label={t('aiReviews.nextFinding')}
                title={t('aiReviews.nextFinding')}
                onClick={() => goToNext(1)}
              >
                <ArrowDown size={14} />
              </button>
            </div>
            <ul>
              {shown.map(({ label, finding }) => (
                <li key={finding.id}>
                  <button
                    type="button"
                    className={`air-point ${finding.id === place.currentId ? 'active' : ''}`}
                    aria-current={finding.id === place.currentId}
                    onClick={() => goToFinding(finding.id)}
                  >
                    <span aria-hidden="true">{getSeverityMark(finding.severity)}</span>
                    <span className={excluded.includes(finding.id) ? 'is-left-out' : ''}>
                      {label}. {finding.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {excluded.length > 0 && <p className="air-note">{t('aiReviews.leftOutHint')}</p>}
          </nav>
        )}
      </div>
    </div>
  )
}
