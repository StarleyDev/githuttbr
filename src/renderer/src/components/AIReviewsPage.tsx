import { useMemo, useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { isReviewActive } from '../../../shared/aiReview'
import type { PageContent } from '../../../shared/types'
import { interp, useT, type TranslationKey } from '../i18n'
import { filterReviews, getReviewName, sortReviews, type ReviewFilter } from '../lib/aiReviewView'
import { openReview, useAIReviewsStore } from '../stores/aiReviews'
import { openPrSection } from '../stores/prView'
import { useSettingsStore } from '../stores/settings'
import { AIReviewDetail } from './AIReviewDetail'
import { AIReviewNew } from './AIReviewNew'
import { ReviewSearch, ReviewStatusLine, SeverityMarks, useReviewAge } from './AIReviewParts'
import { AIReviewPublish } from './AIReviewPublish'
import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'
import { ToolPageShell } from './ToolPageShell'

const FILTERS: { id: ReviewFilter; labelKey: TranslationKey }[] = [
  { id: 'all', labelKey: 'aiReviews.filterAll' },
  { id: 'pending', labelKey: 'aiReviews.filterPending' },
  { id: 'ready', labelKey: 'aiReviews.filterReady' }
]

/**
 * A repository's AI reviews: the history on the left, and on the right the one
 * open, how it goes to the pull request, or a new one being set up. Which of
 * them shows lives in the page itself, so leaving and coming back lands there.
 */
export function AIReviewsPage({ page }: { page: Extract<PageContent, { type: 'ai-reviews' }> }): React.JSX.Element {
  const { repoPath } = page
  const t = useT()
  const width = useSidePaneWidth('aiReviews')
  const openPageTab = useSettingsStore((s) => s.openPageTab)
  const isAiOn = useSettingsStore((s) => s.activeAI().enabled !== false)
  const all = useAIReviewsStore((s) => s.reviews)
  const reviews = useMemo(() => sortReviews(Object.values(all).filter((r) => r.target.repoPath === repoPath)), [all, repoPath])
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const [query, setQuery] = useState('')
  const getAge = useReviewAge()
  const shown = filterReviews(reviews, filter, query)
  const isCreating = !!page.create || (reviews.length === 0 && isAiOn)
  const open = isCreating ? undefined : (reviews.find((r) => r.id === page.reviewId) ?? reviews[0])
  const isPublishing = !!page.publish && !!open?.target.pr && open.status === 'done'

  return (
    <ToolPageShell
      repoPath={repoPath}
      className="air-page"
      icon={<Sparkles size={16} />}
      title={t('aiReviews.title')}
      actions={
        isAiOn && (
          <button
            type="button"
            className="cis-btn primary"
            onClick={() => openPageTab({ type: 'ai-reviews', repoPath, create: {} })}
          >
            <Plus size={14} /> {t('aiReviews.new')}
          </button>
        )
      }
    >
      <div className="cis-split">
        <aside className="cis-list-pane" style={{ width }}>
          <div className="cis-list-head air-list-head">
            <ReviewSearch value={query} label={t('aiReviews.searchList')} onChange={setQuery} />
            <div className="cis-seg" role="group" aria-label={t('aiReviews.filterLabel')}>
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`cis-seg-btn ${filter === f.id ? 'active' : ''}`}
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {t(f.labelKey)}
                </button>
              ))}
            </div>
          </div>
          <div className="cis-list-scroll">
            {shown.length === 0 && (
              <div className="cis-empty">
                <p>{t(reviews.length === 0 ? 'aiReviews.emptyTitle' : 'aiReviews.emptyFilter')}</p>
                {reviews.length === 0 && <p className="cis-empty-hint">{t('aiReviews.emptyHint')}</p>}
              </div>
            )}
            <ul className="air-list">
              {shown.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className={`air-row ${r.id === open?.id ? 'active' : ''}`}
                    aria-current={r.id === open?.id}
                    onClick={() => openReview(repoPath, r.id)}
                  >
                    <span className="air-row-head">
                      <strong>{getReviewName(r.target)}</strong>
                      <span>{isReviewActive(r) ? '' : getAge(r)}</span>
                    </span>
                    <span className="air-note">
                      {[
                        interp(t('aiReviews.round'), { n: r.round }),
                        interp(t(r.files === 1 ? 'aiReviews.filesOne' : 'aiReviews.files'), { n: r.files }),
                        r.accountLabel
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span className="air-row-foot">
                      <ReviewStatusLine review={r} />
                      {r.status === 'done' && <SeverityMarks findings={r.findings} />}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
        <SidePaneHandle pane="aiReviews" />
        <div className={`air-pane ${!isCreating && !isPublishing && open?.status === 'done' ? 'is-whole' : ''}`}>
          {isCreating ? (
            <AIReviewNew key={JSON.stringify(page.create ?? null)} repoPath={repoPath} draft={page.create ?? undefined} />
          ) : isPublishing && open ? (
            <div className="air-publish-page">
              <h2>{interp(t('aiReviews.publishTitle'), { number: open.target.pr?.number ?? 0 })}</h2>
              <p className="air-note">{[open.target.title, t('aiReviews.publishHint')].join(' · ')}</p>
              <AIReviewPublish
                key={open.id}
                review={open}
                onBack={() => openReview(repoPath, open.id)}
                // Someone who left is told by the toast.
                onSent={(isOnScreen) => isOnScreen && openReview(repoPath, open.id)}
                onOpenConversation={() => {
                  const { pr, title } = open.target
                  if (pr) openPrSection({ type: 'pr', repoPath, remoteUrl: pr.remoteUrl, number: pr.number, title }, 'conversation')
                }}
              />
            </div>
          ) : open ? (
            <AIReviewDetail key={open.id} review={open} />
          ) : (
            <div className="cis-empty">
              <p>{t('aiReviews.emptyTitle')}</p>
              <p className="cis-empty-hint">{t('aiReviews.aiOff')}</p>
            </div>
          )}
        </div>
      </div>
    </ToolPageShell>
  )
}
