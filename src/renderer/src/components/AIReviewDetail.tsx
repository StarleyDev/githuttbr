import { Copy, FileDown, Loader2, MessageSquare, Play, RefreshCw, Trash2, TriangleAlert, X } from 'lucide-react'
import {
  countDoneParts,
  formatFindingBody,
  formatFindingPlace,
  formatMinorText,
  formatReadFiles,
  formatReviewDocument,
  formatReviewOverview,
  getLinesText,
  getReviewBlocks,
  getReviewVerdict,
  getSeverityMark,
  isReviewActive,
  type AIReview,
  type ReviewFinding,
  type ReviewPart,
  type ReviewSkipReason
} from '../../../shared/aiReview'
import { interp, useT, type TranslationKey } from '../i18n'
import { aiReviewApi, shellApi } from '../infrastructure/api'
import { getNextPart, getReviewName, STOP_KEYS } from '../lib/aiReviewView'
import { readableError } from '../lib/gitErrorHint'
import {
  continueAIReview,
  getReviewStart,
  getReviewStartKey,
  openReview,
  startAIReview,
  useAIReviewsStore
} from '../stores/aiReviews'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { ReviewProgress, useReviewAge, useReviewOnScreen, useSeverityCounts } from './AIReviewParts'
import { MarkdownHtml } from './MarkdownHtml'

const NO_IDS: string[] = []

const VERDICT_KEYS: Record<ReturnType<typeof getReviewVerdict>, TranslationKey> = {
  fix: 'aiReviews.verdictFix',
  adjust: 'aiReviews.verdictAdjust',
  ready: 'aiReviews.verdictReady'
}

const PART_KEYS: Record<ReviewPart['status'], TranslationKey> = {
  done: 'aiReviews.partDone',
  running: 'aiReviews.partRunning',
  pending: 'aiReviews.partPending'
}

const SKIP_KEYS: Record<ReviewSkipReason, TranslationKey> = {
  noDiff: 'aiReviews.skipNoDiff',
  generated: 'aiReviews.skipGenerated',
  secret: 'aiReviews.skipSecret',
  left: 'aiReviews.skipLeft'
}

const PREVIOUS_KEYS = {
  fixed: 'aiReviews.previousFixed',
  open: 'aiReviews.previousOpen',
  unknown: 'aiReviews.previousUnknown'
} as const satisfies Record<string, TranslationKey>

/** The one sentence a verdict comes with, coloured by how serious it is. */
export function ReviewVerdictLine({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const say = useSeverityCounts()
  const verdict = getReviewVerdict(review.findings)
  return (
    <p className={`air-verdict is-${verdict}`}>
      <strong>{t(VERDICT_KEYS[verdict])}</strong> {interp(t('aiReviews.verdictCounts'), { counts: say(review.findings) })}
    </p>
  )
}

/** What the round before asked for, and what became of each point. */
export function ReviewPreviousTable({ review }: { review: AIReview }): React.JSX.Element | null {
  const t = useT()
  if (!review.previous.length) return null
  return (
    <section className="air-previous">
      <h4>{interp(t('aiReviews.previousTitle'), { n: review.round - 1 })}</h4>
      <ul>
        {review.previous.map((p, i) => (
          <li key={i}>
            <span title={p.path}>{p.title}</span>
            <strong className={`air-previous-${p.status}`}>{t(PREVIOUS_KEYS[p.status])}</strong>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The checkbox that takes a finding along to the pull request, or the note that it is there already. */
function FindingPick({ review, finding }: { review: AIReview; finding: ReviewFinding }): React.JSX.Element | null {
  const t = useT()
  const isExcluded = useAIReviewsStore((s) => !!s.excluded[review.id]?.includes(finding.id))
  const toggleFinding = useAIReviewsStore((s) => s.toggleFinding)
  if (!review.target.pr) return null
  if (review.publishedIds?.includes(finding.id)) return <span className="air-note">{t('aiReviews.findingPublished')}</span>
  return (
    <input
      type="checkbox"
      checked={!isExcluded}
      aria-label={interp(t('aiReviews.includeFinding'), { title: finding.title })}
      onChange={() => toggleFinding(review.id, finding.id)}
    />
  )
}

/** The findings as the document writes them: a numbered block each, and the minor ones in one list. */
function FindingBlocks({ review }: { review: AIReview }): React.JSX.Element {
  const { numbered, minor, minorNumber } = getReviewBlocks(review)
  return (
    <>
      {numbered.map(({ number, finding }) => (
        <article key={finding.id} className={`air-block is-${finding.severity}`}>
          <header>
            <FindingPick review={review} finding={finding} />
            <h3>
              {number}. <span role="img" aria-label={review.labels[finding.severity]}>{getSeverityMark(finding.severity)}</span>{' '}
              <code>{finding.path}</code> — {getLinesText(review, finding)}
            </h3>
          </header>
          <MarkdownHtml className="md-preview" markdown={formatFindingBody(review, finding, { hasLinks: false })} />
        </article>
      ))}
      {minor.length > 0 && (
        <article className="air-block is-minor">
          <header>
            <h3>
              {minorNumber}. <span aria-hidden="true">{getSeverityMark('minor')}</span> {review.labels.document.minorList}
            </h3>
          </header>
          <ul className="air-minor">
            {minor.map((f) => (
              <li key={f.id}>
                <FindingPick review={review} finding={f} />
                <div>
                  <code>{formatFindingPlace(f)}</code>
                  <MarkdownHtml className="md-preview" markdown={formatMinorText(f, { hasLinks: false })} />
                </div>
              </li>
            ))}
          </ul>
        </article>
      )}
    </>
  )
}

/** Past this many the table of files starts closed: the findings come after it. */
const OPEN_FILES = 12

function ReadFiles({ review }: { review: AIReview }): React.JSX.Element | null {
  const table = formatReadFiles(review, { hasLinks: false })
  if (!table) return null
  const count = review.readFiles?.length ?? 0
  return (
    <details className="air-read-files" open={count <= OPEN_FILES}>
      <summary>
        {review.labels.document.readHeading} ({count})
      </summary>
      <MarkdownHtml className="md-preview" markdown={table} />
    </details>
  )
}

export function askToDeleteReview(review: AIReview, t: (key: TranslationKey) => string): void {
  useUIStore.getState().openDialog({
    kind: 'confirm',
    title: t('aiReviews.deleteTitle'),
    message: interp(t(review.publishedIds?.length ? 'aiReviews.deleteMessagePublished' : 'aiReviews.deleteMessage'), {
      name: getReviewName(review.target)
    }),
    danger: true,
    confirmLabel: t('aiReviews.delete'),
    onConfirm: () => void aiReviewApi.deleteReview(review.id)
  })
}

/** Which part is being read, and what was found so far. */
function RunningReview({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const openPageTab = useSettingsStore((s) => s.openPageTab)
  const { pr, repoPath } = review.target
  const found = review.findings.length
  return (
    <>
      <div className="air-running">
        <div className="air-running-head">
          <strong>
            {review.status === 'queued'
              ? t('aiReviews.queuedHint')
              : interp(t('aiReviews.partsDone'), { done: countDoneParts(review), total: review.parts.length })}
          </strong>
          <span>{interp(t(found === 1 ? 'aiReviews.foundSoFarOne' : 'aiReviews.foundSoFar'), { n: found })}</span>
        </div>
        <ReviewProgress review={review} />
        <p>{t('aiReviews.leaveHint')}</p>
      </div>
      <PartList review={review} />
      <div className="air-actions">
        <button type="button" className="btn ghost danger" onClick={() => void aiReviewApi.cancelReview(review.id)}>
          <X size={14} /> {t('common.cancel')}
        </button>
        {pr && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => openPageTab({ type: 'pr', repoPath, remoteUrl: pr.remoteUrl, number: pr.number, title: review.target.title })}
          >
            {t('aiReviews.openPr')}
          </button>
        )}
      </div>
    </>
  )
}

function PartList({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  return (
    <ul className="air-parts">
      {review.parts.map((p, i) => (
        <li key={i} className={`is-${p.status}`}>
          <span title={p.label}>{p.label}</span>
          <strong>
            {p.status === 'running' && <Loader2 size={12} className="spin" aria-hidden="true" />}
            {t(PART_KEYS[p.status])}
          </strong>
        </li>
      ))}
    </ul>
  )
}

function StoppedReview({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  return (
    <>
      <div className="air-stopped" role="status">
        <TriangleAlert size={18} aria-hidden="true" />
        <div>
          <strong>{t(STOP_KEYS[review.stopReason ?? 'error'])}</strong>
          <p>
            {interp(t('aiReviews.stoppedHint'), { done: countDoneParts(review), total: review.parts.length })}
            {review.error && ` ${readableError(review.error, t, interp)}`}
          </p>
        </div>
      </div>
      <PartList review={review} />
      <div className="air-actions">
        <button type="button" className="btn ghost danger" onClick={() => askToDeleteReview(review, t)}>
          <Trash2 size={14} /> {t('aiReviews.delete')}
        </button>
        <button type="button" className="btn primary" onClick={() => void continueAIReview(review)}>
          <Play size={14} /> {interp(t('aiReviews.continueFrom'), { n: getNextPart(review) })}
        </button>
      </div>
    </>
  )
}

function DoneReview({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const isAiOn = useSettingsStore((s) => s.activeAI().enabled !== false)
  const excluded = useAIReviewsStore((s) => s.excluded[review.id] ?? NO_IDS)
  const start = getReviewStart(review.target)
  const isStarting = useAIReviewsStore((s) => !!s.starting[getReviewStartKey(start)])
  const { pr, repoPath } = review.target
  const toPublish = review.findings.filter((f) => !excluded.includes(f.id) && !review.publishedIds?.includes(f.id)).length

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
  const reviewAgain = async (): Promise<void> => {
    const next = await startAIReview(start)
    if (next) openReview(repoPath, next.id)
  }

  return (
    <>
      <section className="air-overview">
        <h3>{review.labels.document.overviewHeading}</h3>
        <MarkdownHtml className="md-preview" markdown={formatReviewOverview(review)} />
        <ReadFiles review={review} />
      </section>
      {(review.listTruncated || review.savedFile || review.saveFailed) && (
        <p className="air-note">
          {[
            review.listTruncated && t('aiReviews.listTruncated'),
            review.savedFile && interp(t('aiReviews.savedInRepo'), { path: review.savedFile }),
            review.saveFailed && t('aiReviews.saveInRepoFailed')
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
      )}
      <ReviewPreviousTable review={review} />
      {review.positives.length > 0 && (
        <section className="air-positives">
          <h4>{review.labels.positivesHeading}</h4>
          <ul>
            {review.positives.map((p, i) => (
              <li key={i}>✅ {p}</li>
            ))}
          </ul>
        </section>
      )}
      {review.skipped.length > 0 && (
        <details className="air-skipped">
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
      <FindingBlocks review={review} />
      {!pr && <p className="air-note">{t('aiReviews.noPrHint')}</p>}
      <div className="air-actions">
        <button type="button" className="btn ghost danger" onClick={() => askToDeleteReview(review, t)}>
          <Trash2 size={14} /> {t('aiReviews.delete')}
        </button>
        {isAiOn && (
          <button type="button" className="btn ghost" disabled={isStarting} aria-busy={isStarting} onClick={() => void reviewAgain()}>
            {isStarting ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} {t('aiReviews.reviewAgain')}
          </button>
        )}
        <button type="button" className="btn ghost" onClick={() => void saveFile()}>
          <FileDown size={14} /> {t('aiReviews.saveFile')}
        </button>
        <button type="button" className="btn ghost" onClick={copyMarkdown}>
          <Copy size={14} /> {t('aiReviews.copyMarkdown')}
        </button>
        {pr && (
          <button type="button" className="btn primary" onClick={() => openReview(repoPath, review.id, { publish: true })}>
            <MessageSquare size={14} />{' '}
            {toPublish ? interp(t('aiReviews.publishCount'), { n: toPublish }) : t('aiReviews.publish')}
          </button>
        )}
      </div>
    </>
  )
}

/** One review, at whatever stage it is. */
export function AIReviewDetail({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const getAge = useReviewAge()
  useReviewOnScreen(review)
  const { target } = review
  const about = target.pr
    ? interp(t('aiReviews.aboutPr'), { author: target.pr.author })
    : target.uncommitted
      ? interp(t('aiReviews.aboutUncommitted'), { branch: target.source })
      : interp(t('aiReviews.aboutBranch'), { source: target.source, target: target.target })
  return (
    <div className="air-detail">
      <h2>{getReviewName(target)}</h2>
      <p className="air-note">
        {[about, interp(t('aiReviews.round'), { n: review.round }), review.templateLabel, review.accountLabel, getAge(review)]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {isReviewActive(review) ? (
        <RunningReview review={review} />
      ) : review.status === 'stopped' ? (
        <StoppedReview review={review} />
      ) : (
        <DoneReview review={review} />
      )}
    </div>
  )
}
