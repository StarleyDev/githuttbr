import { Loader2, MessageSquare, Sparkles, X } from 'lucide-react'
import { countDoneParts, isReviewActive, type AIReview } from '../../../shared/aiReview'
import { interp, useT } from '../i18n'
import { aiReviewApi } from '../infrastructure/api'
import { getNextPart, getReviewStatus } from '../lib/aiReviewView'
import { continueAIReview, openReview } from '../stores/aiReviews'
import { ReviewPreviousTable, ReviewVerdictLine } from './AIReviewDetail'
import { ReviewProgress, ReviewStatusLine, useReviewAge, useReviewOnScreen } from './AIReviewParts'

function ActiveRound({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  return (
    <section className="air-round is-active">
      <header>
        <h3>{interp(t('aiReviews.roundRunning'), { n: review.round })}</h3>
        <span className="air-note">
          {review.status === 'queued'
            ? t('aiReviews.queuedHint')
            : interp(t('aiReviews.partsDone'), { done: countDoneParts(review), total: review.parts.length })}
        </span>
      </header>
      <ReviewProgress review={review} />
      <p className="air-note">{t('aiReviews.leavePrHint')}</p>
      <div className="air-actions">
        <button type="button" className="btn ghost" onClick={() => openReview(review.target.repoPath, review.id)}>
          <Sparkles size={14} /> {t('aiReviews.followReview')}
        </button>
        <button type="button" className="btn ghost danger" onClick={() => void aiReviewApi.cancelReview(review.id)}>
          <X size={14} /> {t('common.cancel')}
        </button>
      </div>
    </section>
  )
}

/** The newest round that ended, whole enough to act on without leaving the pull request. */
function LatestRound({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const getAge = useReviewAge()
  const { repoPath } = review.target
  return (
    <section className="air-round">
      <header>
        <h3>{interp(t('aiReviews.round'), { n: review.round })}</h3>
        <span className="air-note">{[getAge(review), review.templateLabel, review.accountLabel].filter(Boolean).join(' · ')}</span>
      </header>
      {review.status === 'done' ? (
        <>
          <ReviewVerdictLine review={review} />
          <ReviewPreviousTable review={review} />
        </>
      ) : (
        <ReviewStatusLine review={review} />
      )}
      <div className="air-actions">
        <button type="button" className="btn ghost" onClick={() => openReview(repoPath, review.id)}>
          <Sparkles size={14} /> {t('aiReviews.openReview')}
        </button>
        {review.status === 'done' && !review.publishedAt && (
          <button type="button" className="btn primary" onClick={() => openReview(repoPath, review.id, { publish: true })}>
            <MessageSquare size={14} /> {t('aiReviews.publish')}
          </button>
        )}
        {review.status === 'stopped' && (
          <button type="button" className="btn primary" onClick={() => void continueAIReview(review)}>
            {interp(t('aiReviews.continueFrom'), { n: getNextPart(review) })}
          </button>
        )}
      </div>
    </section>
  )
}

/** The pull request's "AI reviews" tab: every round, the one under way first. */
export function PrAIReviews({
  reviews,
  isStarting,
  canStart,
  onStart
}: {
  /** This pull request's, newest first. */
  reviews: AIReview[]
  isStarting: boolean
  canStart: boolean
  onStart: () => void
}): React.JSX.Element {
  const t = useT()
  const getAge = useReviewAge()
  useReviewOnScreen(reviews[0])
  const active = reviews.find(isReviewActive)
  const [latest, ...older] = reviews.filter((r) => !isReviewActive(r))

  if (!reviews.length)
    return (
      <div className="air-empty">
        <strong>{t('aiReviews.prEmptyTitle')}</strong>
        <p>{t(canStart ? 'aiReviews.prEmptyHint' : 'aiReviews.aiOff')}</p>
        {canStart && (
          <button type="button" className="btn primary" disabled={isStarting} aria-busy={isStarting} onClick={onStart}>
            {isStarting ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}{' '}
            {t(isStarting ? 'aiReviews.readingChanges' : 'aiReviews.reviewWithAi')}
          </button>
        )}
      </div>
    )
  return (
    <div className="air-rounds">
      {active && <ActiveRound review={active} />}
      {latest && <LatestRound review={latest} />}
      {older.map((r) => (
        <section key={r.id} className="air-round is-short">
          <strong>{interp(t('aiReviews.round'), { n: r.round })}</strong>
          <span className="air-note">{getAge(r)}</span>
          <ReviewStatusLine review={r} />
          <button type="button" className="btn ghost small" onClick={() => openReview(r.target.repoPath, r.id)}>
            {t('aiReviews.openShort')}
          </button>
        </section>
      ))}
    </div>
  )
}

/** The mark on the tab: under way, or what it found once ready and not opened yet. */
export function PrAIReviewBadge({ reviews }: { reviews: AIReview[] }): React.JSX.Element | null {
  const t = useT()
  const review = reviews[0]
  if (!review) return null
  if (isReviewActive(review))
    return (
      <span className="air-tab-badge is-running">
        <span className="air-dot" aria-hidden="true" /> {t('aiReviews.badgeRunning')}
      </span>
    )
  if (review.status === 'stopped') return <span className="air-tab-badge is-warn">{t('aiReviews.badgeStopped')}</span>
  const { tone } = getReviewStatus(review)
  return (
    <span className={`air-tab-badge is-${tone}`}>
      {review.findings.length > 0 && `${review.findings.length} · `}
      {t(review.publishedAt ? 'aiReviews.statusPublished' : 'aiReviews.badgeReady')}
    </span>
  )
}
