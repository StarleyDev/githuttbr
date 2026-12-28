import { Check, Link2, Loader2, X } from 'lucide-react'
import type { PullRequest } from '../../../shared/types'
import { interp, useT } from '../i18n'
import { getPrBulkStep, type PrBulkStep } from '../lib/prBulk'
import { highlightParts, type PrListItem } from '../lib/prList'
import { getCommitSubjectParts, getCommitTypeTone } from '../lib/prCommitSummary'
import { getPrCommentLabel, getPrReviewLines, getPrSize, hasPrNewActivity, type PrReviewTone } from '../lib/prListRow'
import { getPrVisitKey, getVisitFrom } from '../lib/prVisits'
import { timeAgo } from '../lib/timeAgo'
import { ciTitle } from './CiIcon'
import { usePrBulkStore } from '../stores/prBulk'
import { useUIStore } from '../stores/ui'

/** The mark in front of each review line: what the colour says, for a reader who cannot see it. */
const REVIEW_GLYPH: Record<PrReviewTone, string> = { green: '✓', red: '✕', yellow: '●', muted: '●' }

/**
 * One pull request on the list page: the new-activity dot, the number, the
 * title with its Conventional type, who and where, the size, where each
 * reviewer stands, the checks and the last activity. What the host did not
 * say is left blank — never a zero that would read as a fact.
 *
 * Beside the row, not inside it (a button cannot hold a button): copying the
 * link, so a batch of links to paste elsewhere does not mean opening each one.
 *
 * In selection mode (`selection`) the whole row is the checkbox — a click picks
 * it instead of opening it, and the dot's cell shows the box. While several are
 * being closed or moved to draft, that cell shows where this one stands.
 */
export function PrListRow({
  item,
  query,
  me,
  now,
  visits,
  onOpen,
  selection
}: {
  item: PrListItem
  query: string
  me: string | null
  now: number
  visits: Record<string, number> | undefined
  onOpen: () => void
  selection?: { checked: boolean; onToggle: () => void }
}): React.JSX.Element {
  const t = useT()
  const { pr } = item
  const step = usePrBulkStore((s) => getPrBulkStep(s.running, item))
  const state = pr.state ?? 'open'
  const draft = pr.isDraft && state === 'open'
  const lastVisit = getVisitFrom(visits, getPrVisitKey(item.remoteUrl, pr.id))
  const fresh = hasPrNewActivity(pr, lastVisit)
  const ago = pr.updatedAt ? timeAgo(Date.parse(pr.updatedAt), now) : null
  const parts = getCommitSubjectParts(pr.title)
  const comments = getPrCommentLabel(pr, lastVisit, me)
  const size = getPrSize(pr)
  const review = getPrReviewLines(pr, me)
  const copyLink = (): void => {
    const toast = useUIStore.getState().toast
    navigator.clipboard.writeText(pr.url).then(
      () => toast('success', interp(t('prList.linkCopied'), { id: pr.id })),
      () => toast('error', t('prList.linkCopyFailed'))
    )
  }
  return (
    <div className="prl-row-wrap">
      <button
        className={`prl-row ${draft ? 'prl-row-draft' : ''} ${selection?.checked ? 'prl-row-checked' : ''} ${step ? `prl-row-${step}` : ''}`}
        aria-busy={step === 'changing'}
        onClick={selection ? selection.onToggle : onOpen}
        title={`#${pr.id} ${pr.title}`}
        {...(selection ? { role: 'checkbox', 'aria-checked': selection.checked } : {})}
      >
        <span className="prl-dot-cell">
          {step && step !== 'waiting' ? (
            <StepMark step={step} />
          ) : selection ? (
            <span className={`prl-check ${selection.checked ? 'on' : ''}`} aria-hidden="true">
              {selection.checked && <Check size={11} strokeWidth={3} />}
            </span>
          ) : (
            fresh && <span className="prl-dot" title={t('prList.newActivity')} aria-label={t('prList.newActivity')} />
          )}
        </span>
        <span className={`prl-num prl-num-${draft ? 'draft' : state}`}>#{pr.id}</span>
        <span className="prl-title">
          <span className="prl-title-text">
            {parts.type && (
              <span className={`prc-type prc-tone-${getCommitTypeTone(parts.type)}`}>
                {/* i18n-ignore a Conventional Commit type, the same in every language */}
                {parts.scope ? `${parts.type}(${parts.scope})` : parts.type}
              </span>
            )}
            {parts.type && ' '}
            {highlightParts(parts.rest, query).map((part, i) => (part.hit ? <mark key={i} className="search-hit">{part.text}</mark> : part.text))}
            {draft && <span className="prl-badge">{t('prList.draft')}</span>}
            {item.upstream && <span className="prl-badge">{interp(t('prList.onUpstream'), { repo: item.upstream })}</span>}
          </span>
          <span className="prl-sub">
            {/* Who opened it, always — your own included: on a shared account or a
                host that names you differently, it is how you tell them apart. */}
            {pr.author && (
              <>
                <span className="prl-author">{pr.author}</span> ·{' '}
              </>
            )}
            <span className="prl-branches">
              {/* i18n-ignore branch names around an arrow */}
              {`${pr.sourceBranch} → ${pr.targetBranch}`}
            </span>
            {comments && (
              <>
                {' · '}
                {interp(t(comments.key), { n: comments.n })}
              </>
            )}
          </span>
        </span>
        <span
          className="prl-size"
          title={
            size?.lines
              ? interp(t('prList.sizeTitle'), { additions: size.lines.additions, deletions: size.lines.deletions, files: size.files })
              : size
                ? interp(t(size.files === 1 ? 'prList.sizeTitleFilesOne' : 'prList.sizeTitleFiles'), { files: size.files })
                : undefined
          }
        >
          {/* Two lines: a large pull request's counts no longer run into the reviewer column. */}
          {size && (
            <>
              {size.lines && (
                <span className="prl-size-lines">
                  <span className="prl-add">+{size.lines.additions}</span> <span className="prl-del">−{size.lines.deletions}</span>
                </span>
              )}
              <span className="prl-size-files">{interp(t(size.files === 1 ? 'prList.filesOne' : 'prList.files'), { n: size.files })}</span>
            </>
          )}
        </span>
        <span className="prl-review">
          {review.lines.map((line, i) =>
            // A reviewer's name on its own line, the verdict under it in its colour:
            // a long display name and "requested changes" on one line did not fit.
            line.vars.name ? (
              <span key={i} className="prl-review-item">
                <span className="prl-review-name" title={line.vars.name}>
                  {line.vars.name}
                </span>
                <span className={`prl-review-verdict prl-tone-${line.tone}`}>
                  <span aria-hidden="true">{REVIEW_GLYPH[line.tone]} </span>
                  {interp(t(line.key), line.vars)}
                </span>
              </span>
            ) : (
              <span key={i} className={`prl-tone-${line.tone}`}>
                {/* "No reviewers" is a plain remark, not a verdict: no mark in front. */}
                {line.key !== 'prList.reviewNone' && <span aria-hidden="true">{REVIEW_GLYPH[line.tone]} </span>}
                {interp(t(line.key), line.vars)}
              </span>
            )
          )}
          {review.more > 0 && <span className="prl-tone-muted">{interp(t('prList.reviewMore'), { n: review.more })}</span>}
        </span>
        <span className="prl-ci" title={pr.ci ? ciTitle(pr.ci, pr.ciCounts, t) : undefined}>
          <CiShort pr={pr} />
        </span>
        <span className="prl-updated" title={pr.updatedAt ? new Date(pr.updatedAt).toLocaleString() : undefined}>
          {ago ? interp(t(ago.key), { n: ago.n }) : ''}
        </span>
      </button>
      {pr.url && (
        <button
          type="button"
          className="icon-btn prl-copy"
          title={t('prList.copyLink')}
          aria-label={interp(t('prList.copyLinkTo'), { id: pr.id })}
          onClick={copyLink}
        >
          <Link2 size={14} />
        </button>
      )}
    </div>
  )
}

/** Where this one stands in the change under way: being changed, changed, or refused. */
function StepMark({ step }: { step: Exclude<PrBulkStep, 'waiting'> }): React.JSX.Element {
  const t = useT()
  if (step === 'changing') return <Loader2 size={14} className="spin prl-step" aria-hidden="true" />
  return (
    <>
      {step === 'changed' ? (
        <Check size={14} strokeWidth={3} className="prl-step prl-tone-green" aria-hidden="true" />
      ) : (
        <X size={14} strokeWidth={3} className="prl-step prl-tone-red" aria-hidden="true" />
      )}
      <span className="prl-sr">{t(step === 'changed' ? 'prBulk.stepChanged' : 'prBulk.stepFailed')}</span>
    </>
  )
}

/** "✓ 6/6", "✕ 1 failing", "● 2 running" — the head's checks in a column's width. */
function CiShort({ pr }: { pr: PullRequest }): React.JSX.Element | null {
  const t = useT()
  const c = pr.ciCounts
  if (!pr.ci || !c) return null
  // Skipped and cancelled checks are not owed: 4 of 6 with 2 skipped is all green.
  const total = c.passed + c.failed + c.pending + c.unknown
  // Every check skipped or cancelled: nothing was owed, so nothing to count.
  if (!total) return null
  if (pr.ci === 'failure') {
    return (
      <span className="prl-tone-red">
        <span aria-hidden="true">✕ </span>
        {interp(t('ci.countFailed'), { n: c.failed })}
      </span>
    )
  }
  if (pr.ci === 'pending') {
    return (
      <span className="prl-tone-yellow">
        <span aria-hidden="true">● </span>
        {interp(t('ci.countPending'), { n: c.pending })}
      </span>
    )
  }
  return (
    <span className={pr.ci === 'success' ? 'prl-tone-green' : 'prl-tone-muted'}>
      {pr.ci === 'success' && <span aria-hidden="true">✓ </span>}
      {interp(t('prList.ciPassed'), { n: c.passed, total })}
    </span>
  )
}
