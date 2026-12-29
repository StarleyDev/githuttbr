import { Copy, ExternalLink, Loader2, RefreshCw, TriangleAlert, X } from 'lucide-react'
import { hostingApi, shellApi } from '../infrastructure/api'
import { interp, useT } from '../i18n'
import { readableError } from '../lib/gitErrorHint'
import { getLinkedItemUrl } from '../lib/itemComment'
import { discardItemComment, getItemCommentKey, sendItemComment, useItemCommentsStore } from '../stores/itemComments'
import { useUIStore } from '../stores/ui'

/** On a pull request's page: the comment its linked items did not get when it was created, with a way to send it again. */
export function PrUnsentItemComment({
  repoPath,
  remoteUrl,
  tokens,
  number,
  title
}: {
  repoPath: string
  remoteUrl: string
  tokens: Parameters<typeof hostingApi.commentOnLinkedItems>[2]
  number: number
  title: string
}): React.JSX.Element | null {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const key = getItemCommentKey(repoPath, remoteUrl, number)
  const unsent = useItemCommentsStore((s) => s.unsent[key])
  const isSending = useItemCommentsStore((s) => !!s.sending[key])
  if (!unsent) return null
  return (
    <section className="prp-card prp-orphans" role="status">
      <h3 className="prp-orphans-title">
        <TriangleAlert size={13} aria-hidden="true" /> {t('itemComment.unsentTitle')}
      </h3>
      <ul className="prp-unsent-items">
        {unsent.items.map((i) => {
          const url = getLinkedItemUrl(unsent.prUrl, i.id)
          const name = `#${i.id} ${i.title}`
          return (
            <li key={i.id}>
              {url ? (
                <button type="button" className="prp-link" title={url} onClick={() => void shellApi.openExternal(url)}>
                  {name} <ExternalLink size={11} aria-hidden="true" />
                </button>
              ) : (
                <span>{name}</span>
              )}
              <p className="prp-side-note">
                {i.isRefused && `${t('itemComment.refused')} `}
                {readableError(i.error, t, interp)}
              </p>
            </li>
          )
        })}
      </ul>
      <pre className="prp-orphan-text">{unsent.text}</pre>
      <div className="prp-orphan-actions">
        <button
          type="button"
          className="btn ghost tiny"
          disabled={isSending}
          onClick={() => {
            void navigator.clipboard.writeText(unsent.text)
            toast('success', t('prView.textCopied'))
          }}
        >
          <Copy size={12} aria-hidden="true" /> {t('prView.copyText')}
        </button>
        <button type="button" className="btn ghost tiny" disabled={isSending} onClick={() => discardItemComment(key)}>
          <X size={12} aria-hidden="true" /> {t('prView.discard')}
        </button>
        <button
          type="button"
          className="btn primary tiny"
          disabled={isSending}
          onClick={() =>
            void sendItemComment({ repoPath, remoteUrl, tokens, number, prTitle: title, prUrl: unsent.prUrl, text: unsent.text, items: unsent.items })
          }
        >
          {isSending ? <Loader2 size={12} className="spin" /> : <RefreshCw size={12} aria-hidden="true" />} {t('notif.tryAgain')}
        </button>
      </div>
    </section>
  )
}
