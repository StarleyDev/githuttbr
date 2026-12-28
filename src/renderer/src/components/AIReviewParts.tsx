import { useEffect } from 'react'
import { countDoneParts, isReviewActive, type AIReview, type ReviewFinding, type ReviewSeverity } from '../../../shared/aiReview'
import { interp, useT, useUiLanguage } from '../i18n'
import { getReviewStatus, getSeverityCounts, SEVERITY_KEYS } from '../lib/aiReviewView'
import { timeAgo } from '../lib/timeAgo'
import { markReviewSeen, useAIReviewsStore } from '../stores/aiReviews'

/** The pieces the reviews page, the pull request's tab, the sidebar and the bell share. */

export function ReviewStatusLine({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const { tone, text } = getReviewStatus(review)
  return (
    <span className={`air-status is-${tone}`}>
      <span className="air-dot" aria-hidden="true" />
      {interp(t(text.key), text.vars)}
    </span>
  )
}

export function SeverityPill({ severity }: { severity: ReviewSeverity }): React.JSX.Element {
  const t = useT()
  return <span className={`air-pill is-${severity}`}>{t(SEVERITY_KEYS[severity])}</span>
}

/** "1 blocking, 2 important and 1 minor", in the reader's language. */
export function useSeverityCounts(): (findings: readonly Pick<ReviewFinding, 'severity'>[]) => string {
  const t = useT()
  const lang = useUiLanguage()
  return (findings) => {
    const counts = getSeverityCounts(findings).map((c) => interp(t(c.key), c.vars))
    return counts.length ? new Intl.ListFormat(lang, { type: 'conjunction' }).format(counts) : t('aiReviews.countNone')
  }
}

export function useReviewAge(): (review: AIReview) => string {
  const t = useT()
  return (review) => {
    const ago = timeAgo(review.finishedAt ?? review.createdAt, Date.now())
    return ago ? interp(t(ago.key), { n: ago.n }) : ''
  }
}

export function ReviewProgress({ review }: { review: AIReview }): React.JSX.Element {
  const t = useT()
  const done = countDoneParts(review)
  const total = review.parts.length
  return (
    <div
      className="air-progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={interp(t('aiReviews.partsDone'), { done, total })}
    >
      <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
    </div>
  )
}

/** The review on screen is seen the moment it ends, and its end raises no toast. */
export function useReviewOnScreen(review: AIReview | undefined): void {
  const id = review?.id ?? null
  useEffect(() => {
    if (!id) return
    useAIReviewsStore.getState().setViewing(id)
    return () => {
      if (useAIReviewsStore.getState().viewing === id) useAIReviewsStore.getState().setViewing(null)
    }
  }, [id])
  const isEnded = !!review && !isReviewActive(review)
  useEffect(() => {
    if (review && isEnded) markReviewSeen(review)
    // By id and state only: a review updated while on screen is not opened again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEnded])
}
