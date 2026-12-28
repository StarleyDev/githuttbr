import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useT } from '../i18n'
import { useUIStore } from '../stores/ui'
import { copyCommentSource } from '../lib/commentEdit'

/**
 * Copies a comment's Markdown as its author wrote it: selecting the rendered
 * text loses the lists, links and code fences. Nothing to copy, no button.
 * Sits in a `.comment-actions` group.
 */
export function CommentCopyButton({ body }: { body: string }): React.JSX.Element | null {
  const t = useT()
  // Counts the copies since the check appeared, so a second click restarts its time.
  const [copies, setCopies] = useState(0)
  const copied = copies > 0
  useEffect(() => {
    if (!copies) return
    const timer = window.setTimeout(() => setCopies(0), 1500)
    return () => window.clearTimeout(timer)
  }, [copies])
  if (!body.trim()) return null

  const copyBody = (): void => {
    void copyCommentSource(body).then((ok) => {
      if (ok) return setCopies((n) => n + 1)
      setCopies(0)
      useUIStore.getState().toast('error', t('ciLog.copyFailed'))
    })
  }
  return (
    <span className="comment-copy">
      <button
        type="button"
        className={`icon-btn${copied ? ' is-copied' : ''}`}
        title={t(copied ? 'prComment.copied' : 'aiReviews.copyMarkdown')}
        aria-label={t('aiReviews.copyMarkdown')}
        onClick={copyBody}
      >
        {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
      </button>
      {/* Always there and filled on a copy: a live region added with its text is not read aloud. */}
      <span className="comment-copy-live" role="status">
        {copied ? t('prComment.copied') : ''}
      </span>
    </span>
  )
}
