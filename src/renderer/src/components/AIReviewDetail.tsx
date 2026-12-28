import { useState } from 'react'
import { Copy, FileDown, Loader2, MessageSquare, Play, RefreshCw, Trash2, TriangleAlert, X } from 'lucide-react'
import {
  countDoneParts,
  formatReviewDocument,
  getReviewVerdict,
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
import { ReviewProgress, SeverityPill, useReviewAge, useReviewOnScreen, useSeverityCounts } from './AIReviewParts'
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

function FindingCard({ review, finding, isPublishable }: { review: AIReview; finding: ReviewFinding; isPublishable: boolean }): React.JSX.Element {
  const t = useT()
  const [isOpen, setIsOpen] = useState(finding.severity === 'blocking')
  const isExcluded = useAIReviewsStore((s) => !!s.excluded[review.id]?.includes(finding.id))
  const toggleFinding = useAIReviewsStore((s) => s.toggleFinding)
  const isPublished = !!review.publishedIds?.includes(finding.id)
  const bodyId = `air-${review.id}-${finding.id}`
  return (
    <article className="air-finding">
      <header>
        {isPublishable && !isPublished && (
          <input
            type="checkbox"
            checked={!isExcluded}
            aria-label={interp(t('aiReviews.includeFinding'), { title: finding.title })}
            onChange={() => toggleFinding(review.id, finding.id)}
          />
        )}
        <SeverityPill severity={finding.severity} />
        <strong className="air-finding-title">{finding.title}</strong>
        {isPublished && <span className="air-note">{t('aiReviews.findingPublished')}</span>}
        <code>{`${finding.path}:${finding.line}`}</code>
        <button type="button" className="btn ghost small" aria-expanded={isOpen} aria-controls={bodyId} onClick={() => setIsOpen(!isOpen)}>
          {t(isOpen ? 'common.close' : 'aiReviews.showFinding')}
        </button>
      </header>
      {isOpen && (
        <div className="air-finding-body" id={bodyId}>
          <h5>{t('aiReviews.problem')}</h5>
          <MarkdownHtml className="md-preview" markdown={finding.problem} />
          {finding.scenario && (
            <>
              <h5>{t('aiReviews.scenario')}</h5>
              <MarkdownHtml className="md-preview" markdown={finding.scenario} />
            </>
          )}
          {finding.suggestion && (
            <>
              <h5>{t('aiReviews.suggestion')}</h5>
              <MarkdownHtml className="md-preview" markdown={finding.suggestion} />
            </>
          )}
        </div>
      )}
    </article>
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
        {pr && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => openPageTab({ type: 'pr', repoPath, remoteUrl: pr.remoteUrl, number: pr.number, title: review.target.title })}
          >
            {t('aiReviews.openPr')}
          </button>
        )}
        <button type="button" className="btn ghost danger" onClick={() => void aiReviewApi.cancelReview(review.id)}>
          <X size={14} /> {t('common.cancel')}
        </button>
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
        <button type="button" className="btn primary" onClick={() => void continueAIReview(review)}>
          <Play size={14} /> {interp(t('aiReviews.continueFrom'), { n: getNextPart(review) })}
        </button>
        <button type="button" className="btn ghost danger" onClick={() => askToDeleteReview(review, t)}>
          <Trash2 size={14} /> {t('aiReviews.delete')}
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
      <ReviewVerdictLine review={review} />
      {review.summary && <MarkdownHtml className="md-preview air-summary" markdown={review.summary} />}
      <p className="air-note">
        {interp(t(review.files === 1 ? 'aiReviews.readFilesOne' : 'aiReviews.readFiles'), { n: review.files })}
        {review.listTruncated && ` ${t('aiReviews.listTruncated')}`}
        {review.savedFile && ` ${interp(t('aiReviews.savedInRepo'), { path: review.savedFile })}`}
        {review.saveFailed && ` ${t('aiReviews.saveInRepoFailed')}`}
      </p>
      {review.findings.map((f) => (
        <FindingCard key={f.id} review={review} finding={f} isPublishable={!!pr} />
      ))}
      <ReviewPreviousTable review={review} />
      {review.positives.length > 0 && (
        <section className="air-positives">
          <h4>{t('aiReviews.positivesHeading')}</h4>
          <ul>
            {review.positives.map((p, i) => (
              <li key={i}>{p}</li>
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
      {!pr && <p className="air-note">{t('aiReviews.noPrHint')}</p>}
      <div className="air-actions">
        {pr && (
          <button type="button" className="btn primary" onClick={() => openReview(repoPath, review.id, { publish: true })}>
            <MessageSquare size={14} />{' '}
            {toPublish ? interp(t('aiReviews.publishCount'), { n: toPublish }) : t('aiReviews.publish')}
          </button>
        )}
        <button type="button" className="btn ghost" onClick={copyMarkdown}>
          <Copy size={14} /> {t('aiReviews.copyMarkdown')}
        </button>
        <button type="button" className="btn ghost" onClick={() => void saveFile()}>
          <FileDown size={14} /> {t('aiReviews.saveFile')}
        </button>
        {isAiOn && (
          <button type="button" className="btn ghost" disabled={isStarting} aria-busy={isStarting} onClick={() => void reviewAgain()}>
            {isStarting ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} {t('aiReviews.reviewAgain')}
          </button>
        )}
        <button type="button" className="btn ghost danger" onClick={() => askToDeleteReview(review, t)}>
          <Trash2 size={14} /> {t('aiReviews.delete')}
        </button>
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
