import { MoreHorizontal, Sparkles } from 'lucide-react'
import type { RepoHost } from '../../../shared/types'
import { useUIStore, type MenuItem } from '../stores/ui'
import { useT } from '../i18n'
import { HOST_PRODUCT_NAME } from '../lib/hosting'
import { HOST_LOGO } from './HostLogos'

/** One notification: what it is about, who wants what, and the one thing to do next. */
export function NotificationRow({
  title,
  sentence,
  host,
  where,
  when,
  unread,
  isReview,
  onOpen,
  onMarkRead,
  menu
}: {
  title: string
  sentence: string
  /** Null for the app's own (an AI review): it comes from no host. */
  host: RepoHost | null
  /** The repository and the number, as the host writes them. */
  where: string
  /** Empty when the host gave no time. */
  when: string
  unread: boolean
  /** Someone waits for your answer: the button says Review, and stands out. */
  isReview: boolean
  onOpen: () => void
  onMarkRead: () => void
  menu: () => MenuItem[]
}): React.JSX.Element {
  const t = useT()
  const openContextMenu = useUIStore((s) => s.openContextMenu)
  const Logo = host ? HOST_LOGO[host] : Sparkles
  return (
    <li
      className={`notif-row ${unread ? 'unread' : ''}`}
      onContextMenu={(e) => {
        e.preventDefault()
        openContextMenu(e.clientX, e.clientY, menu())
      }}
    >
      {unread ? <span className="notif-dot" role="img" aria-label={t('notif.unreadMark')} /> : <span className="notif-dot" aria-hidden="true" />}
      <button className="notif-main" onClick={onOpen}>
        <span className="notif-title">{title}</span>
        <span className="notif-sentence">{sentence}</span>
        <span className="notif-meta">
          <Logo size={12} className="notif-host-mark" />
          {[host && HOST_PRODUCT_NAME[host], where, when].filter(Boolean).join(' · ')}
        </span>
      </button>
      {unread && (
        <button className="btn-text" aria-label={`${t('notif.markRead')}: ${title}`} onClick={onMarkRead}>
          {t('notif.markRead')}
        </button>
      )}
      <button className={`btn notif-open ${isReview && unread ? 'primary' : 'ghost'}`} aria-label={`${t(isReview ? 'notif.review' : 'notif.open')}: ${title}`} onClick={onOpen}>
        {t(isReview ? 'notif.review' : 'notif.open')}
      </button>
      <button
        className="notif-more"
        title={t('a11y.moreOptions')}
        aria-label={`${t('a11y.moreOptions')}: ${title}`}
        aria-haspopup="menu"
        onClick={(e) => {
          e.stopPropagation()
          const rect = e.currentTarget.getBoundingClientRect()
          openContextMenu(rect.left, rect.bottom + 6, menu())
        }}
      >
        <MoreHorizontal size={16} />
      </button>
    </li>
  )
}
