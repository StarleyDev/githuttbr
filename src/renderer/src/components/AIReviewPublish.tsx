import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, MessageSquare, Pencil, TriangleAlert } from 'lucide-react'
import {
  formatFinding,
  formatGeneralComment,
  getReviewVerdict,
  type AIReview,
  type ReviewFinding
} from '../../../shared/aiReview'
import type { PrDetail, PrFileList } from '../../../shared/types'
import { interp, useT, type TranslationKey } from '../i18n'
import { hostingApi } from '../infrastructure/api'
import { getHeldFindingIds, getHeldInText, isGeneralHeld } from '../lib/aiReviewHold'
import { locateFindings, setMentionInText } from '../lib/aiReviewView'
import { isWrittenByViewer } from '../lib/commentEdit'
import { readableError } from '../lib/gitErrorHint'
import { createPendingComment } from '../lib/prPendingReview'
import { getPrViewKey, prViewStates } from '../lib/prViewState'
import { getActivePrTokens, openReview, publishReview, useAIReviewsStore, type PublishDraft } from '../stores/aiReviews'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { SeverityPill } from './AIReviewParts'
import { MarkdownHtml } from './MarkdownHtml'

type PublishMode = 'lines' | 'single' | 'pending'

const MODES: { id: PublishMode; labelKey: TranslationKey; hintKey: TranslationKey }[] = [
  { id: 'lines', labelKey: 'aiReviews.modeLines', hintKey: 'aiReviews.modeLinesHint' },
  { id: 'single', labelKey: 'aiReviews.modeSingle', hintKey: 'aiReviews.modeSingleHint' },
  { id: 'pending', labelKey: 'aiReviews.modePending', hintKey: 'aiReviews.modePendingHint' }
]

const NO_IDS: string[] = []
const NO_DRAFT: PublishDraft = { findings: {} }

/** A comment as it will read, with its text one click from being edited. */
function CommentPreview({
  heading,
  aside,
  text,
  onChange
}: {
  heading: React.ReactNode
  aside?: React.ReactNode
  text: string
  onChange: (text: string) => void
}): React.JSX.Element {
  const t = useT()
  const [isEditing, setIsEditing] = useState(false)
  return (
    <article className="air-comment">
      <header>
        {heading}
        {aside}
        <button type="button" className="btn ghost small" aria-pressed={isEditing} onClick={() => setIsEditing(!isEditing)}>
          <Pencil size={12} /> {t(isEditing ? 'common.done' : 'aiReviews.edit')}
        </button>
      </header>
      {isEditing ? (
        <textarea
          value={text}
          rows={Math.min(24, text.split('\n').length + 2)}
          aria-label={t('aiReviews.commentText')}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <MarkdownHtml className="md-preview" markdown={text} />
      )}
    </article>
  )
}

/** The pull request as it is now: the lines a comment may hang on, and who opened it. */
function usePullRequest(review: AIReview): { data: { pr: PrDetail; list: PrFileList } | null; error: string | null; reload: () => void } {
  const [data, setData] = useState<{ pr: PrDetail; list: PrFileList } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reads, setReads] = useState(0)
  const { repoPath } = review.target
  const remoteUrl = review.target.pr?.remoteUrl ?? ''
  const number = review.target.pr?.number ?? 0
  useEffect(() => {
    let isLive = true
    setError(null)
    const tokens = getActivePrTokens()
    const readFiles = async (): Promise<PrFileList> => {
      const list = await hostingApi.prFiles(repoPath, remoteUrl, tokens, number, 'once')
      const wanted = new Set(review.findings.map((f) => f.path))
      // Only the files a finding is on: the others' lines are never asked for.
      const files = await Promise.all(
        list.files.map(async (f) => {
          if (f.patch || !f.diffSource || !(wanted.has(f.filename) || wanted.has(f.previousFilename ?? ''))) return f
          const file = { filename: f.filename, status: f.status, previousFilename: f.previousFilename }
          return hostingApi.prFileDiff(repoPath, f.diffSource.remoteUrl, tokens, { file, source: f.diffSource }).catch(() => f)
        })
      )
      return { ...list, files }
    }
    Promise.all([hostingApi.prDetail(repoPath, remoteUrl, tokens, number), readFiles()]).then(
      ([pr, list]) => {
        if (isLive) setData({ pr, list })
      },
      (err: unknown) => {
        if (isLive) setError(err instanceof Error ? err.message : String(err))
      }
    )
    return () => {
      isLive = false
    }
    // The findings of a finished review never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoPath, remoteUrl, number, review.id, reads])
  return { data, error, reload: () => setReads((n) => n + 1) }
}

/**
 * What goes to the pull request, as it will read there, beside how it goes.
 * Nothing leaves until Publish, and what already went is never sent twice.
 */
export function AIReviewPublish({ review }: { review: AIReview }): React.JSX.Element | null {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const openPageTab = useSettingsStore((s) => s.openPageTab)
  const { data, error, reload } = usePullRequest(review)
  const excluded = useAIReviewsStore((s) => s.excluded[review.id] ?? NO_IDS)
  const draft = useAIReviewsStore((s) => s.drafts[review.id] ?? NO_DRAFT)
  const setPublishDraft = useAIReviewsStore((s) => s.setPublishDraft)
  const [mode, setMode] = useState<PublishMode>('lines')
  const [isTagging, setIsTagging] = useState(true)
  const isSending = useAIReviewsStore((s) => !!s.publishing[review.id])
  const isOnScreen = useRef(true)
  useEffect(() => {
    isOnScreen.current = true
    return () => {
      isOnScreen.current = false
    }
  }, [])
  // What already waits in the pull request's page. It changes only there, with this screen away.
  const viewKey = getPrViewKey(review.target.repoPath, review.target.pr?.remoteUrl ?? '', review.target.pr?.number ?? 0)
  const [held] = useState(() => {
    const state = prViewStates.peekViewState(viewKey)
    return { ids: getHeldFindingIds(state, review.id), isGeneral: isGeneralHeld(state, review.id) }
  })
  const isHeld = held.isGeneral || held.ids.size > 0

  const picked = useMemo(
    () => review.findings.filter((f) => !excluded.includes(f.id) && !review.publishedIds?.includes(f.id) && !held.ids.has(f.id)),
    [review.findings, review.publishedIds, excluded, held]
  )
  // What part of them already went counts too: they are on the pull request.
  const [isRequesting, setIsRequesting] = useState(
    () => getReviewVerdict(review.findings.filter((f) => !excluded.includes(f.id))) === 'fix'
  )
  const { located, loose } = useMemo(() => locateFindings(picked, data?.list.files ?? []), [picked, data])

  const { pr: target, repoPath } = review.target
  if (!target) return null

  const author = data?.pr.author ?? target.author
  const mention = data?.pr.authorMention ?? (author ? `@${author}` : '')
  const isOwn = !!data && isWrittenByViewer(data.pr, data.pr)
  const canRequest = mode !== 'pending' && !isOwn
  const event = canRequest && isRequesting ? 'REQUEST_CHANGES' : 'COMMENT'
  const written = formatGeneralComment(review, picked, {
    ...(isTagging ? { mention } : {}),
    ...(mode === 'single' ? { detail: 'full' } : { detail: 'list', loose }),
    judged: review.findings.filter((f) => !excluded.includes(f.id))
  })
  const general = draft.general ?? written
  const getBody = (f: ReviewFinding): string => draft.findings[f.id] ?? formatFinding(review, f, { isOnLine: true })
  const setGeneral = (text: string | undefined): void => setPublishDraft(review.id, { ...draft, general: text })
  const lineCount = mode === 'single' ? 0 : located.length
  const total = lineCount + 1
  const headSha = data?.list.revision?.headSha ?? data?.list.commits?.headSha
  const hasMoved = !!headSha && !!target.headSha && headSha !== target.headSha

  const openPrPage = (): void =>
    openPageTab({ type: 'pr', repoPath, remoteUrl: target.remoteUrl, number: target.number, title: review.target.title })

  const changeMode = (next: PublishMode): void => {
    if (next === mode) return
    const change = (): void => {
      // Its list of findings belongs to the other way of publishing.
      if (draft.general !== undefined) setGeneral(undefined)
      setMode(next)
    }
    const isSameText = (mode === 'single') === (next === 'single')
    if (draft.general === undefined || isSameText) return setMode(next)
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('aiReviews.modeChangeTitle'),
      message: t('aiReviews.modeChangeMessage'),
      confirmLabel: t('aiReviews.modeChangeConfirm'),
      onConfirm: change
    })
  }
  const setTagging = (isOn: boolean): void => {
    setIsTagging(isOn)
    if (draft.general !== undefined) setGeneral(setMentionInText(draft.general, mention, isOn))
  }

  const holdInMyReview = (): void => {
    const state = prViewStates.getOrCreateViewState(viewKey)
    const revision = data?.list.revision ?? null
    state.pending = [
      ...state.pending,
      ...located.map((l) =>
        createPendingComment(l.anchor, getBody(l.finding), revision, l.patch, { reviewId: review.id, findingId: l.finding.id })
      )
    ]
    // One whose text was taken out of the box is not there any more.
    const stillHeld = getHeldInText(state.heldReviews, state.comment)
    state.comment = [state.comment.trim(), general].filter(Boolean).join('\n\n')
    state.heldReviews = [...stillHeld, { reviewId: review.id, text: general, findingIds: loose.map((f) => f.id) }]
    toast('success', t('aiReviews.heldInReview'), { repoPath })
    openPrPage()
  }

  const sendToPr = async (): Promise<void> => {
    if (!data) return
    const lines = mode === 'lines' ? located : []
    const isSent = await publishReview(review, {
      event,
      general,
      lines: lines.map((l) => ({ findingId: l.finding.id, anchor: l.anchor, body: getBody(l.finding) })),
      findingIds: picked.map((f) => f.id),
      revision: data.list.revision
    })
    // Only for who waited: someone who left is told by the toast.
    if (isSent && isOnScreen.current) openReview(repoPath, review.id)
  }

  const askToSend = (): void => {
    if (mode === 'pending') return holdInMyReview()
    // Cut short before, or whole already: sending again is a choice, not a slip.
    if (!review.publishStartedAt && !review.publishedAt) return void sendToPr()
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('aiReviews.publishAgainTitle'),
      message: t(review.publishStartedAt ? 'aiReviews.publishUnsureMessage' : 'aiReviews.publishAgainMessage'),
      confirmLabel: t('aiReviews.publish'),
      onConfirm: () => void sendToPr()
    })
  }

  const sendLabel =
    mode === 'pending'
      ? t('aiReviews.holdInReview')
      : total === 1
        ? t('aiReviews.publishOne')
        : interp(t('aiReviews.publishMany'), { n: total })

  return (
    <div className="air-publish">
      <div className="air-publish-main">
        <h2>{interp(t('aiReviews.publishTitle'), { number: target.number })}</h2>
        <p className="air-note">{t('aiReviews.publishHint')}</p>
        {error ? (
          <div className="air-stopped" role="alert">
            <TriangleAlert size={18} aria-hidden="true" />
            <div>
              <strong>{t('aiReviews.prNotRead')}</strong>
              <p>{readableError(error, t, interp)}</p>
            </div>
            <button type="button" className="btn ghost" onClick={reload}>
              {t('aiReviews.tryAgain')}
            </button>
          </div>
        ) : !data ? (
          <p className="air-note" role="status">
            <Loader2 size={14} className="spin" /> {t('aiReviews.readingPr')}
          </p>
        ) : (
          <>
            {hasMoved && (
              <p className="air-warning" role="status">
                <TriangleAlert size={14} aria-hidden="true" /> {t('aiReviews.prMoved')}
              </p>
            )}
            {isHeld && (
              <div className="air-stopped" role="status">
                <MessageSquare size={18} aria-hidden="true" />
                <div>
                  <strong>{t('aiReviews.alreadyHeldTitle')}</strong>
                  <p>{t('aiReviews.alreadyHeldMessage')}</p>
                </div>
                <button type="button" className="btn ghost" onClick={openPrPage}>
                  {t('aiReviews.openPr')}
                </button>
              </div>
            )}
            {review.publishStartedAt && !isSending && (
              <p className="air-warning" role="status">
                <TriangleAlert size={14} aria-hidden="true" /> {t('aiReviews.publishUnsure')}
              </p>
            )}
            <h3>{t('aiReviews.howItLooks')}</h3>
            <CommentPreview heading={<strong>{t('aiReviews.generalComment')}</strong>} text={general} onChange={setGeneral} />
            {mode !== 'single' && loose.length > 0 && (
              <p className="air-note">{interp(t(loose.length === 1 ? 'aiReviews.looseOne' : 'aiReviews.loose'), { n: loose.length })}</p>
            )}
            {mode !== 'single' &&
              located.map(({ finding, anchor }) => (
                <CommentPreview
                  key={finding.id}
                  heading={
                    <code>{interp(t('aiReviews.fileLine'), { path: anchor.path, line: anchor.newLine ?? anchor.oldLine ?? finding.line })}</code>
                  }
                  aside={<SeverityPill severity={finding.severity} />}
                  text={getBody(finding)}
                  onChange={(text) => setPublishDraft(review.id, { ...draft, findings: { ...draft.findings, [finding.id]: text } })}
                />
              ))}
          </>
        )}
      </div>

      <aside className="air-publish-side">
        <fieldset className="air-choices" disabled={isSending}>
          <legend>{t('aiReviews.howToPublish')}</legend>
          {MODES.map((m) => (
            <label key={m.id} className="air-choice">
              <input type="radio" name="air-mode" checked={mode === m.id} onChange={() => changeMode(m.id)} />
              <span>
                <strong>{t(m.labelKey)}</strong>
                <span>{t(m.hintKey)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {author && (
          <label className="air-choice is-card">
            <input type="checkbox" checked={isTagging} disabled={isSending} onChange={(e) => setTagging(e.target.checked)} />
            <span>
              <strong>{interp(t('aiReviews.tagAuthor'), { author })}</strong>
              <span>{interp(t('aiReviews.tagAuthorHint'), { author })}</span>
            </span>
          </label>
        )}
        {mode !== 'pending' && (
          <label className="air-choice is-card">
            <input
              type="checkbox"
              checked={canRequest && isRequesting}
              disabled={isSending || !canRequest}
              onChange={(e) => setIsRequesting(e.target.checked)}
            />
            <span>
              <strong>{t('aiReviews.requestChanges')}</strong>
              <span>{t(isOwn ? 'aiReviews.requestChangesOwn' : 'aiReviews.requestChangesHint')}</span>
            </span>
          </label>
        )}
        <div className="air-actions">
          <button type="button" className="btn primary" disabled={!data || isSending || isHeld || !general.trim()} aria-busy={isSending} onClick={askToSend}>
            {isSending ? <Loader2 size={14} className="spin" /> : <MessageSquare size={14} />} {sendLabel}
          </button>
          <button type="button" className="btn ghost" disabled={isSending} onClick={() => openReview(repoPath, review.id)}>
            {t('aiReviews.back')}
          </button>
        </div>
      </aside>
    </div>
  )
}
