import { Loader2 } from 'lucide-react'
import { countDoneParts, isReviewActive } from '../../../shared/aiReview'
import { interp, useT } from '../i18n'
import { getReviewShortName, sortReviews } from '../lib/aiReviewView'
import { openReview, useAIReviewsStore } from '../stores/aiReviews'

/** The review under way, on every screen: the user may have left it behind. Nothing when none is. */
export function AIReviewStatusChip(): React.JSX.Element | null {
  const t = useT()
  const reviews = useAIReviewsStore((s) => s.reviews)
  const active = sortReviews(Object.values(reviews).filter(isReviewActive))
  // The one being read before one still waiting its turn.
  const review = active.find((r) => r.status === 'running') ?? active[0]
  if (!review) return null
  const label = interp(t(review.status === 'queued' ? 'aiReviews.chipQueued' : 'aiReviews.chipRunning'), {
    name: getReviewShortName(review.target),
    done: countDoneParts(review),
    total: review.parts.length
  })
  return (
    <button type="button" className="status-issue-btn air-chip" title={t('aiReviews.chipTitle')} onClick={() => openReview(review.target.repoPath, review.id)}>
      <Loader2 size={11} className="spin" aria-hidden="true" />
      <span>{active.length > 1 ? `${label} (+${active.length - 1})` : label}</span>
    </button>
  )
}
