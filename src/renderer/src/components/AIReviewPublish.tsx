import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Loader2, MessageSquare, MessageSquarePlus, Pencil, TriangleAlert } from 'lucide-react'
import {
  formatFinding,
  formatGeneralComment,
  getReviewVerdict,
  type AIReview
} from '../../../shared/aiReview'
import type { PrDetail, PrFileList } from '../../../shared/types'
import { interp, useT, type TranslationKey } from '../i18n'
import { hostingApi } from '../infrastructure/api'
import { getHeldFindingIds, getHeldInText, isGeneralHeld } from '../lib/aiReviewHold'
import { getFindingOnLine, locateFindings, setMentionInText, type LocatedFinding } from '../lib/aiReviewView'
import { isWrittenByViewer } from '../lib/commentEdit'
import { readableError } from '../lib/gitErrorHint'
import { encodeAuthorMention } from '../lib/prMentions'
import { createPendingComment } from '../lib/prPendingReview'
import { getPrViewKey, prViewStates } from '../lib/prViewState'
import { getActivePrTokens, publishReview, useAIReviewsStore, type PublishDraft } from '../stores/aiReviews'
import { useUIStore } from '../stores/ui'
import { openMenuUnder } from './AIReviewDone'
import { SeverityPill } from './AIReviewParts'
import { MarkdownHtml } from './MarkdownHtml'

type PublishMode = NonNullable<PublishDraft['mode']>

const MODES: { id: PublishMode; labelKey: TranslationKey; hintKey: TranslationKey }[] = [
  { id: 'single', labelKey: 'aiReviews.modeSingle', hintKey: 'aiReviews.modeSingleHint' },
  { id: 'lines', labelKey: 'aiReviews.modeLines', hintKey: 'aiReviews.modeLinesHint' }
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
 * How a review goes to the pull request, and what goes, as it will read there.
 * Nothing leaves until Publish, and what already went is never sent twice.
 */
export function AIReviewPublish({
  review,
  onBack,
  onSent,
  onOpenConversation
}: {
  review: AIReview
  onBack: () => void
  /** All of it is on the pull request. `isOnScreen`: the user waited for it here. */
  onSent: (isOnScreen: boolean) => void
  /** To the pull request, where a review kept for later waits in the comment box. */
  onOpenConversation: () => void
}): React.JSX.Element | null {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const { data, error, reload } = usePullRequest(review)
  const excluded = useAIReviewsStore((s) => s.excluded[review.id] ?? NO_IDS)
  const draft = useAIReviewsStore((s) => s.drafts[review.id] ?? NO_DRAFT)
  const setPublishDraft = useAIReviewsStore((s) => s.setPublishDraft)
  // Kept with the edited texts: they belong to one way of publishing.
  const mode = draft.mode ?? 'lines'
  const isTagging = draft.isTagging ?? true
  // What part of them already went counts too: they are on the pull request.
  const isRequesting = draft.isRequesting ?? getReviewVerdict(review.findings.filter((f) => !excluded.includes(f.id))) === 'fix'
  const isSending = useAIReviewsStore((s) => !!s.publishing[review.id])
  const isOnScreen = useRef(true)
  useEffect(() => {
    isOnScreen.current = true
    return () => {
      isOnScreen.current = false
    }
  }, [])
  // What already waits in the pull request's page. Sent from there, the review changes too.
  const viewKey = getPrViewKey(review.target.repoPath, review.target.pr?.remoteUrl ?? '', review.target.pr?.number ?? 0)
  const held = useMemo(() => {
    const state = prViewStates.peekViewState(viewKey)
    return { ids: getHeldFindingIds(state, review.id), isGeneral: isGeneralHeld(state, review.id) }
  }, [viewKey, review])
  const isHeld = held.isGeneral || held.ids.size > 0

  const picked = useMemo(
    () => review.findings.filter((f) => !excluded.includes(f.id) && !review.publishedIds?.includes(f.id) && !held.ids.has(f.id)),
    [review.findings, review.publishedIds, excluded, held]
  )
  // The minor ones go together in the general comment, whatever line they are on.
  const minor = useMemo(() => picked.filter((f) => f.severity === 'minor'), [picked])
  const { located, loose } = useMemo(
    () => locateFindings(picked.filter((f) => f.severity !== 'minor'), data?.list.files ?? []),
    [picked, data]
  )

  const { pr: target, repoPath } = review.target
  if (!target) return null

  const author = data?.pr.author ?? target.author
  // By name, as it is read; the host's own tag is written as it leaves.
  const mention = author ? `@${author}` : ''
  const isOwn = !!data && isWrittenByViewer(data.pr, data.pr)
  const event = !isOwn && isRequesting ? 'REQUEST_CHANGES' : 'COMMENT'
  const written = formatGeneralComment(review, picked, {
    ...(isTagging ? { mention } : {}),
    ...(mode === 'single' ? { detail: 'full' } : { detail: 'list', loose }),
    judged: review.findings.filter((f) => !excluded.includes(f.id))
  })
  const general = draft.general ?? written
  const getBody = (l: LocatedFinding): string => draft.findings[l.finding.id] ?? formatFinding(review, getFindingOnLine(l), { isOnLine: true })
  const lines = mode === 'lines' ? located : []
  const saveDraft = (change: Partial<PublishDraft>): void => setPublishDraft(review.id, { ...draft, ...change })
  const headSha = data?.list.revision?.headSha ?? data?.list.commits?.headSha
  const hasMoved = !!headSha && !!target.headSha && headSha !== target.headSha

  const changeMode = (next: PublishMode): void => {
    if (next === mode) return
    if (draft.general === undefined) return saveDraft({ mode: next })
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('aiReviews.modeChangeTitle'),
      message: t('aiReviews.modeChangeMessage'),
      confirmLabel: t('aiReviews.modeChangeConfirm'),
      // Its list of findings belongs to the other way of publishing.
      onConfirm: () => saveDraft({ mode: next, general: undefined })
    })
  }
  const setTagging = (isOn: boolean): void =>
    saveDraft({
      isTagging: isOn,
      ...(draft.general !== undefined ? { general: setMentionInText(draft.general, mention, isOn) } : {})
    })

  const holdInMyReview = (): void => {
    const state = prViewStates.getOrCreateViewState(viewKey)
    const revision = data?.list.revision ?? null
    state.pending = [
      ...state.pending,
      ...lines.map((l) =>
        createPendingComment(l.anchor, getBody(l), revision, l.patch, { reviewId: review.id, findingId: l.finding.id })
      )
    ]
    // One whose text was taken out of the box is not there any more.
    const stillHeld = getHeldInText(state.heldReviews, state.comment)
    const told = mode === 'single' ? picked : [...loose, ...minor]
    state.comment = [state.comment.trim(), general].filter(Boolean).join('\n\n')
    state.heldReviews = [...stillHeld, { reviewId: review.id, text: general, findingIds: told.map((f) => f.id) }]
    toast('success', t('aiReviews.heldInReview'), { repoPath })
    onOpenConversation()
  }

  const sendToPr = async (): Promise<void> => {
    if (!data) return
    const isSent = await publishReview(review, {
      event,
      general: encodeAuthorMention(general, data.pr),
      lines: lines.map((l) => ({ findingId: l.finding.id, anchor: l.anchor, body: encodeAuthorMention(getBody(l), data.pr) })),
      findingIds: picked.map((f) => f.id),
      revision: data.list.revision
    })
    if (isSent) onSent(isOnScreen.current)
  }

  const askToSend = (): void => {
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

  const canSend = !!data && !isSending && !isHeld && !!general.trim()
  const what =
    mode === 'single'
      ? t('aiReviews.goesWhole')
      : lines.length === 0
        ? t('aiReviews.goesSummary')
        : interp(t(lines.length === 1 ? 'aiReviews.goesSeparateOne' : 'aiReviews.goesSeparate'), { n: lines.length })

  return (
    <div className="air-publish">
      <fieldset className="air-ways" disabled={isSending}>
        <legend>{t('aiReviews.howToPublish')}</legend>
        {MODES.map((m) => (
          <label key={m.id} className={`air-choice is-card ${mode === m.id ? 'is-on' : ''}`}>
            <input type="radio" name="air-mode" checked={mode === m.id} onChange={() => changeMode(m.id)} />
            <span>
              <strong>{t(m.labelKey)}</strong>
              <span>{t(m.hintKey)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="air-publish-options">
        {author && (
          <label className="air-choice">
            <input type="checkbox" checked={isTagging} disabled={isSending} onChange={(e) => setTagging(e.target.checked)} />
            <span>
              <strong>{interp(t('aiReviews.tagAuthor'), { author })}</strong>
              <span>{interp(t('aiReviews.tagAuthorHint'), { author })}</span>
            </span>
          </label>
        )}
        <label className="air-choice">
          <input
            type="checkbox"
            checked={!isOwn && isRequesting}
            disabled={isSending || isOwn}
            onChange={(e) => saveDraft({ isRequesting: e.target.checked })}
          />
          <span>
            <strong>{t('aiReviews.requestChanges')}</strong>
            <span>{t(isOwn ? 'aiReviews.requestChangesOwn' : 'aiReviews.requestChangesHint')}</span>
          </span>
        </label>
      </div>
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
              <button type="button" className="btn ghost" onClick={onOpenConversation}>
                {t('aiReviews.seeConversation')}
              </button>
            </div>
          )}
          {review.publishStartedAt && !isSending && (
            <p className="air-warning" role="status">
              <TriangleAlert size={14} aria-hidden="true" /> {t('aiReviews.publishUnsure')}
            </p>
          )}
          <h3>{t('aiReviews.howItLooks')}</h3>
          <CommentPreview
            heading={<strong>{t(mode === 'single' ? 'aiReviews.modeSingle' : 'aiReviews.generalComment')}</strong>}
            text={general}
            onChange={(text) => saveDraft({ general: text })}
          />
          {mode !== 'single' && loose.length > 0 && (
            <p className="air-note">{interp(t(loose.length === 1 ? 'aiReviews.looseOne' : 'aiReviews.loose'), { n: loose.length })}</p>
          )}
          {lines.map((l) => (
            <CommentPreview
              key={l.finding.id}
              heading={
                <code>
                  {interp(t('aiReviews.fileLine'), { path: l.anchor.path, line: l.anchor.newLine ?? l.anchor.oldLine ?? l.finding.line })}
                </code>
              }
              aside={<SeverityPill severity={l.finding.severity} />}
              text={getBody(l)}
              onChange={(text) => saveDraft({ findings: { ...draft.findings, [l.finding.id]: text } })}
            />
          ))}
        </>
      )}
      <div className="air-bar">
        <span role="status">{data && what}</span>
        <div className="air-actions is-plain">
          <button
            type="button"
            className="btn ghost"
            aria-haspopup="menu"
            disabled={!canSend}
            onClick={(e) =>
              openMenuUnder(e, [
                { label: t('aiReviews.holdInReview'), icon: <MessageSquarePlus size={13} />, onClick: holdInMyReview }
              ])
            }
          >
            {t('aiReviews.moreActions')} <ChevronDown size={14} aria-hidden="true" />
          </button>
          <button type="button" className="btn ghost" disabled={isSending} onClick={onBack}>
            {t('aiReviews.backToFindings')}
          </button>
          <button type="button" className="btn primary" disabled={!canSend} aria-busy={isSending} onClick={askToSend}>
            {isSending ? <Loader2 size={14} className="spin" /> : <MessageSquare size={14} />}{' '}
            {t(mode === 'single' ? 'aiReviews.publishWhole' : 'aiReviews.publishSeparate')}
          </button>
        </div>
      </div>
    </div>
  )
}
