import { useEffect } from 'react'
import { Search, X } from 'lucide-react'
import {
  countBySeverity,
  countDoneParts,
  getSeverityMark,
  isReviewActive,
  REVIEW_SEVERITIES,
  type AIReview,
  type ReviewFinding,
  type ReviewSeverity
} from '../../../shared/aiReview'
import { interp, useT, useUiLanguage } from '../i18n'
import { getReviewName, getReviewStatus, getSeverityCounts, SEVERITY_KEYS } from '../lib/aiReviewView'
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

/** How many findings of each severity, as the marks the document uses. */
export function SeverityMarks({ findings }: { findings: readonly Pick<ReviewFinding, 'severity'>[] }): React.JSX.Element | null {
  const say = useSeverityCounts()
  if (!findings.length) return null
  const counts = countBySeverity(findings)
  return (
    <span className="air-marks" role="img" aria-label={say(findings)} title={say(findings)}>
      {REVIEW_SEVERITIES.filter((s) => counts[s] > 0).map((s) => (
        <span key={s}>
          {getSeverityMark(s)} {counts[s]}
        </span>
      ))}
    </span>
  )
}

export function ReviewSearch({ value, label, onChange }: { value: string; label: string; onChange: (value: string) => void }): React.JSX.Element {
  const t = useT()
  return (
    <label className="cis-search air-search">
      <Search size={13} aria-hidden="true" />
      <input
        type="text"
        value={value}
        placeholder={label}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || !value) return
          e.stopPropagation()
          onChange('')
        }}
      />
      {value && (
        <button type="button" className="cij-clear" aria-label={t('common.clearSearch')} onClick={() => onChange('')}>
          <X size={12} />
        </button>
      )}
    </label>
  )
}

/** What the review is of, with its actions at the end: in reach however long the review is. */
export function ReviewHeader({ review, children }: { review: AIReview; children: React.ReactNode }): React.JSX.Element {
  const t = useT()
  const getAge = useReviewAge()
  const { target } = review
  const about = target.pr
    ? interp(t('aiReviews.aboutPr'), { author: target.pr.author })
    : target.uncommitted
      ? interp(t('aiReviews.aboutUncommitted'), { branch: target.source })
      : interp(t('aiReviews.aboutBranch'), { source: target.source, target: target.target })
  return (
    <header className="air-head">
      <div>
        <h2>{getReviewName(target)}</h2>
        <p className="air-note">
          {[about, interp(t('aiReviews.round'), { n: review.round }), review.templateLabel, review.accountLabel, getAge(review)]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="air-actions is-plain">{children}</div>
    </header>
  )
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
