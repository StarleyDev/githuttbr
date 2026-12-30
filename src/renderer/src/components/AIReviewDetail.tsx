import { Loader2, Play, Trash2, TriangleAlert, X } from 'lucide-react'
import { countDoneParts, isReviewActive, type AIReview, type ReviewPart } from '../../../shared/aiReview'
import { interp, useT, type TranslationKey } from '../i18n'
import { aiReviewApi } from '../infrastructure/api'
import { getNextPart, getReviewName, STOP_KEYS } from '../lib/aiReviewView'
import { readableError } from '../lib/gitErrorHint'
import { continueAIReview } from '../stores/aiReviews'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { AIReviewDone } from './AIReviewDone'
import { ReviewHeader, ReviewProgress, useReviewOnScreen } from './AIReviewParts'

const PART_KEYS: Record<ReviewPart['status'], TranslationKey> = {
  done: 'aiReviews.partDone',
  running: 'aiReviews.partRunning',
  pending: 'aiReviews.partPending'
}

const PREVIOUS_KEYS = {
  fixed: 'aiReviews.previousFixed',
  open: 'aiReviews.previousOpen',
  unknown: 'aiReviews.previousUnknown'
} as const satisfies Record<string, TranslationKey>

export function PreviousPoints({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  return (
    <ul>
      {review.previous.map((p, i) => (
        <li key={i}>
          <span title={p.path}>{p.title}</span>
          <strong className={`air-previous-${p.status}`}>{t(PREVIOUS_KEYS[p.status])}</strong>
        </li>
      ))}
    </ul>
  )
}

export function askToDeleteReview(review: AIReview, t: (key: TranslationKey) => string): void {
  useUIStore.getState().openDialog({
    kind: 'confirm',
    title: t('aiReviews.deleteTitle'),
    message: [
      interp(t(review.publishedIds?.length ? 'aiReviews.deleteMessagePublished' : 'aiReviews.deleteMessage'), {
        name: getReviewName(review.target)
      }),
      review.savedFile && interp(t('aiReviews.deleteKeepsFile'), { path: review.savedFile })
    ]
      .filter(Boolean)
      .join(' '),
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
      <ReviewHeader review={review}>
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
      </ReviewHeader>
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
    </>
  )
}

/** The parts of a review not whole yet, and how each stands. */
export function PartList({ review }: { review: AIReview }): React.JSX.Element {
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
      <ReviewHeader review={review}>
        <button type="button" className="btn ghost danger" onClick={() => askToDeleteReview(review, t)}>
          <Trash2 size={14} /> {t('aiReviews.delete')}
        </button>
        <button type="button" className="btn primary" onClick={() => void continueAIReview(review)}>
          <Play size={14} /> {interp(t('aiReviews.continueFrom'), { n: getNextPart(review) })}
        </button>
      </ReviewHeader>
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
    </>
  )
}

/** One review, at whatever stage it is. */
export function AIReviewDetail({ review }: { review: AIReview }): React.JSX.Element {
  useReviewOnScreen(review)
  if (review.status === 'done') return <AIReviewDone review={review} />
  return <div className="air-detail">{isReviewActive(review) ? <RunningReview review={review} /> : <StoppedReview review={review} />}</div>
}
