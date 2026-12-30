import { ChevronDown, Loader2, MessageSquare, Play, RefreshCw, Sparkles, Trash2, TriangleAlert, X } from 'lucide-react'
import { countDoneParts, isReviewActive, type AIReview, type ReviewFinding } from '../../../shared/aiReview'
import { interp, useT, type TranslationKey } from '../i18n'
import { aiReviewApi } from '../infrastructure/api'
import { getNextPart, getReviewStatus, getShownRound, STOP_KEYS } from '../lib/aiReviewView'
import { readableError } from '../lib/gitErrorHint'
import type { PrLineToReveal, PrReviewPlace } from '../lib/prViewState'
import { continueAIReview, openReview } from '../stores/aiReviews'
import { askToDeleteReview, PartList } from './AIReviewDetail'
import {
  openMenuUnder,
  ReviewFilters,
  ReviewFindings,
  ReviewOverview,
  useFindingsToPublish,
  useReviewExport,
  useReviewReading
} from './AIReviewDone'
import { ReviewProgress, useReviewAge, useReviewOnScreen } from './AIReviewParts'
import { AIReviewPublish } from './AIReviewPublish'

/** What a round is, in one word: on its button and on the tab's mark. */
function getRoundKey(review: AIReview): TranslationKey {
  if (isReviewActive(review)) return 'aiReviews.badgeRunning'
  if (review.status === 'stopped') return 'aiReviews.badgeStopped'
  return review.publishedAt ? 'aiReviews.statusPublished' : 'aiReviews.badgeReady'
}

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
      <PartList review={review} />
    </section>
  )
}

function StoppedRound({ review }: { review: AIReview }): React.JSX.Element {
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
    </>
  )
}

/** A finished round, whole: read here, and only then published. */
function DoneRound({
  review,
  onOpenLine,
  onPublish,
  onOpenConversation
}: {
  review: AIReview
  onOpenLine: (place: PrLineToReveal) => void
  onPublish: () => void
  onOpenConversation: () => void
}): React.JSX.Element {
  const t = useT()
  const reading = useReviewReading(review)
  const toPublish = useFindingsToPublish(review)
  const openInDiff = ({ path, line, side }: ReviewFinding): void => onOpenLine({ file: path, line, side })
  return (
    <>
      {review.publishedAt && (
        <div className="air-published" role="status">
          <span>{t('aiReviews.publishedHere')}</span>
          <button type="button" className="btn ghost small" onClick={onOpenConversation}>
            {t('aiReviews.seeConversation')}
          </button>
        </div>
      )}
      <ReviewOverview review={review} />
      <ReviewFilters reading={reading} />
      <ReviewFindings review={review} reading={reading} onOpenDiff={openInDiff} />
      {/* Published whole, there is nothing to send until a finding left out is ticked. */}
      {(toPublish > 0 || !review.publishedAt) && (
        <div className="air-bar">
          <span role="status">
            {!review.findings.length
              ? t('aiReviews.noFindings')
              : toPublish
                ? interp(t(toPublish === 1 ? 'aiReviews.tickedOne' : 'aiReviews.ticked'), { n: toPublish })
                : t('aiReviews.tickedNone')}
          </span>
          <div className="air-actions is-plain">
            <button type="button" className="btn primary" onClick={onPublish}>
              <MessageSquare size={14} /> {t('aiReviews.checkAndPublish')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function RoundActions({
  review,
  isBusy,
  onStart
}: {
  review: AIReview
  /** A review of this pull request is starting or under way: there is no other until it ends. */
  isBusy: boolean
  /** Absent while the AI is off. */
  onStart?: () => void
}): React.JSX.Element {
  const t = useT()
  const exportItems = useReviewExport(review)
  if (isReviewActive(review))
    return (
      <button type="button" className="btn ghost danger" onClick={() => void aiReviewApi.cancelReview(review.id)}>
        <X size={14} /> {t('common.cancel')}
      </button>
    )
  return (
    <>
      <button type="button" className="btn ghost danger" onClick={() => askToDeleteReview(review, t)}>
        <Trash2 size={14} /> {t('aiReviews.delete')}
      </button>
      <button
        type="button"
        className="btn ghost"
        aria-haspopup="menu"
        onClick={(e) =>
          openMenuUnder(e, [
            ...(review.status === 'done' ? exportItems : []),
            {
              label: t('aiReviews.seeAll'),
              icon: <Sparkles size={13} />,
              onClick: () => openReview(review.target.repoPath, review.id)
            }
          ])
        }
      >
        {t('aiReviews.moreActions')} <ChevronDown size={14} aria-hidden="true" />
      </button>
      {onStart && (
        <button type="button" className="btn ghost" disabled={isBusy} aria-busy={isBusy} onClick={onStart}>
          {isBusy ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} {t('aiReviews.reviewAgain')}
        </button>
      )}
      {review.status === 'stopped' && (
        <button type="button" className="btn primary" onClick={() => void continueAIReview(review)}>
          <Play size={14} /> {interp(t('aiReviews.continueFrom'), { n: getNextPart(review) })}
        </button>
      )}
    </>
  )
}

/** The pull request's "AI reviews" tab: each round read, published and deleted without leaving it. */
export function PrAIReviews({
  reviews,
  isStarting,
  canStart,
  onStart,
  place,
  onPlace,
  onOpenLine,
  onOpenConversation,
  onPublished
}: {
  /** This pull request's, newest first. */
  reviews: AIReview[]
  isStarting: boolean
  canStart: boolean
  onStart: () => void
  place: PrReviewPlace
  onPlace: (place: PrReviewPlace) => void
  onOpenLine: (place: PrLineToReveal) => void
  onOpenConversation: () => void
  onPublished: (isOnScreen: boolean) => void
}): React.JSX.Element {
  const t = useT()
  const getAge = useReviewAge()
  const review = getShownRound(reviews, place.reviewId)
  useReviewOnScreen(review)

  if (!review)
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
  const showRound = (publishingId: string | null): void => onPlace({ reviewId: review.id, publishingId })
  return (
    <div className="air-rounds">
      <div className="air-toolbar">
        <div className="cis-seg" role="group" aria-label={t('aiReviews.rounds')}>
          {reviews.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`cis-seg-btn ${r.id === review.id ? 'active' : ''}`}
              aria-pressed={r.id === review.id}
              onClick={() => onPlace({ reviewId: r.id, publishingId: null })}
            >
              {interp(t('aiReviews.round'), { n: r.round })} · {t(getRoundKey(r))}
            </button>
          ))}
        </div>
        <div className="air-actions is-plain">
          <RoundActions
            review={review}
            isBusy={isStarting || reviews.some(isReviewActive)}
            onStart={canStart ? onStart : undefined}
          />
        </div>
      </div>
      <p className="air-note">{[getAge(review), review.templateLabel, review.accountLabel].filter(Boolean).join(' · ')}</p>
      {isReviewActive(review) ? (
        <ActiveRound review={review} />
      ) : review.status !== 'done' ? (
        <StoppedRound review={review} />
      ) : place.publishingId === review.id ? (
        <AIReviewPublish
          key={review.id}
          review={review}
          onBack={() => showRound(null)}
          onSent={onPublished}
          onOpenConversation={onOpenConversation}
        />
      ) : (
        <DoneRound
          key={review.id}
          review={review}
          onOpenLine={onOpenLine}
          onPublish={() => showRound(review.id)}
          onOpenConversation={onOpenConversation}
        />
      )}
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
  if (review.status === 'stopped') return <span className="air-tab-badge is-warn">{t(getRoundKey(review))}</span>
  const { tone } = getReviewStatus(review)
  return (
    <span className={`air-tab-badge is-${tone}`}>
      {review.findings.length > 0 && `${review.findings.length} · `}
      {t(getRoundKey(review))}
    </span>
  )
}
