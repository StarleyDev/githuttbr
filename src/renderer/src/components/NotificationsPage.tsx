import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Bell,
  RefreshCw,
  CheckCheck,
  Check,
  GitPullRequest,
  CircleDot,
  Tag,
  GitCommit,
  MessagesSquare,
  ExternalLink,
  Link2
} from 'lucide-react'
import { hostingApi, shellApi } from '../infrastructure/api'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { useRepoStore } from '../stores/repo'
import { usePrEventsStore } from '../stores/prEvents'
import { openNotification } from '../stores/notificationPr'
import { isPrNotification } from '../lib/notificationPr'
import type { GitHubNotification, RepoHost } from '../../../shared/types'
import { useT, t as tr, interp, type TranslationKey } from '../i18n'
import { HOST_PRODUCT_NAME } from '../lib/hosting'
import { buildNotificationFeed, getFeedBadges, getFeedRepos, getWorkspaceFeedRepos, profileHasHost, type FeedItem } from '../lib/notificationFeed'
import { useWorkspacePrsStore } from '../stores/workspacePrs'
import { startInboxRead, trackInboxMark } from '../lib/inboxMarks'
import { createGapGuard, INBOX_RETURN_GAP_MS, subscribeWindowReturn } from '../lib/windowReturn'
import { HOST_LOGO } from './HostLogos'
import { MY_PR_EVENT_KEYS } from '../lib/myPrWatch'
import { PageHead } from './PageHead'

/** GitHub's `reason` field → its label's key (the key, not the text: a module
 *  constant would freeze the language active on first import). */
const REASON_KEYS: Record<string, TranslationKey> = {
  assign: 'notif.reason.assign',
  author: 'notif.reason.author',
  comment: 'notif.reason.comment',
  ci_activity: 'notif.ciActivity',
  invitation: 'notif.reason.invitation',
  manual: 'notif.reason.manual',
  mention: 'notif.reason.mention',
  push: 'notif.reason.push',
  review_requested: 'notif.reviewRequested',
  security_alert: 'notif.reason.security_alert',
  state_change: 'notif.reason.state_change',
  // GitHub's two ways of saying you follow the thread read the same.
  subscribed: 'notif.reason.manual',
  team_mention: 'notif.reason.team_mention'
}

function typeIcon(type: string): React.JSX.Element {
  switch (type) {
    case 'PullRequest':
      return <GitPullRequest size={15} />
    case 'Issue':
      return <CircleDot size={15} />
    case 'Release':
      return <Tag size={15} />
    case 'Commit':
      return <GitCommit size={15} />
    case 'Discussion':
      return <MessagesSquare size={15} />
    default:
      return <Bell size={15} />
  }
}

function timeLabel(sec: number): string {
  const diff = Date.now() - sec * 1000
  const m = Math.round(diff / 60000)
  if (m < 1) return tr('time.justNow')
  if (m < 60) return interp(tr('time.minutesAgo'), { n: m })
  const h = Math.round(m / 60)
  if (h < 24) return interp(tr('time.hoursAgo'), { n: h })
  const d = Math.round(h / 24)
  if (d < 7) return interp(tr('time.daysAgo'), { n: d })
  return new Date(sec * 1000).toLocaleDateString()
}

/** The same three on every pull request's row: copy its link, see it on the host, open it here. */
function PrLinkActions({
  number,
  url,
  onOpen,
  onOpenInBrowser
}: {
  number: number
  /** Empty when the host gave none: there is nothing to copy or to visit then. */
  url: string
  onOpen: () => void
  onOpenInBrowser?: () => void
}): React.JSX.Element {
  const t = useT()
  const copyLink = (): void => {
    const toast = useUIStore.getState().toast
    navigator.clipboard.writeText(url).then(
      () => toast('success', interp(t('prList.linkCopied'), { id: number })),
      () => toast('error', t('prList.linkCopyFailed'))
    )
  }
  return (
    <>
      {url && (
        <>
          <button
            className="notif-action"
            title={t('prList.copyLink')}
            aria-label={interp(t('prList.copyLinkTo'), { id: number })}
            onClick={copyLink}
          >
            <Link2 size={14} />
          </button>
          <button
            className="notif-action"
            title={t('notif.openBrowser')}
            aria-label={t('notif.openBrowser')}
            onClick={onOpenInBrowser ?? (() => void shellApi.openExternal(url))}
          >
            <ExternalLink size={14} />
          </button>
        </>
      )}
      <button className="notif-action" title={t('notif.openPr')} aria-label={t('notif.openPr')} onClick={onOpen}>
        <GitPullRequest size={14} />
      </button>
    </>
  )
}

/**
 * Every integration's notifications on one page: the GitHub and Forgejo
 * inboxes (token-level, across all repos) plus, for the hosts without an
 * inbox API, the open repositories' pull requests waiting for your review.
 * A row of badges, one per integration, filters it. Page tab.
 */
export function NotificationsPage(): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const profile = useSettingsStore((s) => s.activeProfile())
  const openPageTab = useSettingsStore((s) => s.openPageTab)
  const token = profile.githubToken ?? ''
  const repos = useRepoStore((s) => s.repos)

  const [items, setItems] = useState<GitHubNotification[]>([])
  const [showAll, setShowAll] = useState(false)
  const [loading, setLoading] = useState(true)
  const [hostFilter, setHostFilter] = useState<RepoHost | null>(null)

  // Always ask: main falls back to git's credential helper for github.com when
  // no token is typed in Settings, and answers [] when it holds nothing either.
  const refresh = async (all = showAll): Promise<void> => {
    setLoading(true)
    try {
      setItems(await hostingApi.listNotifications(token, all))
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  // The review requests come from the PR lists the open repositories already
  // hold; a refresh here asks their hosts again instead of waiting for the poll.
  const refreshAll = (): void => {
    void refresh()
    const store = useRepoStore.getState()
    for (const path of Object.keys(store.repos)) void store.refreshPRs(path, { silent: true })
    void useWorkspacePrsStore.getState().refreshWorkspacePrs(true)
  }

  useEffect(() => {
    void refresh(showAll)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, showAll])

  // Coming back to the window re-reads the list too, not only the bell's count:
  // quietly, so the rows stay put and a lost connection raises no toast.
  useEffect(() => {
    let left = false
    const rereadInbox = (): void => {
      const isCurrent = startInboxRead()
      void hostingApi
        .listNotifications(token, showAll)
        .then((list) => {
          if (!left && isCurrent()) setItems(list)
        })
        .catch(() => {})
    }
    const offReturn = subscribeWindowReturn(createGapGuard(rereadInbox, INBOX_RETURN_GAP_MS))
    return () => {
      left = true
      offReturn()
    }
  }, [token, showAll])

  const workspace = useWorkspacePrsStore((s) => s.byPath)
  const workspaceBusy = useWorkspacePrsStore((s) => s.refreshing)
  const feedRepos = useMemo(() => [...getFeedRepos(repos), ...getWorkspaceFeedRepos(workspace)], [repos, workspace])
  // The workspace's other repositories, read on open (when due) — the open ones are already in the store.
  useEffect(() => {
    void useWorkspacePrsStore.getState().refreshWorkspacePrs()
  }, [])
  const prEvents = usePrEventsStore((s) => s.events)
  const feed = useMemo(() => buildNotificationFeed(items, feedRepos, prEvents), [items, feedRepos, prEvents])
  const badges = useMemo(() => getFeedBadges(feed, (h) => profileHasHost(profile, h)), [feed, profile])
  const shown = hostFilter ? feed.filter((i) => i.host === hostFilter) : feed

  const open = (n: GitHubNotification): void => {
    void openNotification(n)
    if (n.unread) void markRead(n)
  }
  const openInBrowser = (n: GitHubNotification): void => {
    void shellApi.openExternal(n.url)
    if (n.unread) void markRead(n)
  }

  const openItem = (item: FeedItem): void => {
    if (item.kind === 'inbox') return open(item.n)
    if (item.kind === 'event') {
      const { e } = item
      return openPageTab({ type: 'pr', repoPath: e.repoPath, remoteUrl: e.remoteUrl, number: e.number, title: e.title })
    }
    const { repoPath, remoteUrl, pr } = item
    openPageTab({ type: 'pr', repoPath, remoteUrl, number: pr.id, title: pr.title })
  }

  const markRead = async (n: GitHubNotification): Promise<void> => {
    setItems((cur) => cur.map((x) => (x.id === n.id ? { ...x, unread: false } : x)))
    await trackInboxMark(() => hostingApi.markNotificationRead(token, n.id)).catch(() => {})
  }

  const markAllRead = async (): Promise<void> => {
    await trackInboxMark(() => hostingApi.markAllNotificationsRead(token)).catch(() => {})
    setItems((cur) => cur.map((x) => ({ ...x, unread: false })))
    toast('success', t('notif.markedAll'))
  }

  const unreadCount = useMemo(() => items.filter((i) => i.unread).length, [items])
  const setGithubUnread = useUIStore((s) => s.setGithubUnread)
  // Keep the toolbar bell badge in sync with what's shown here.
  useEffect(() => {
    if (!loading) setGithubUnread(unreadCount)
  }, [unreadCount, loading, setGithubUnread])

  const emptyText = (): string => {
    if (loading) return t('notif.loading')
    if (hostFilter) return interp(t('notif.noneHost'), { host: HOST_PRODUCT_NAME[hostFilter] })
    return showAll ? t('notif.noneAll') : t('notif.noneUnread')
  }

  return (
    <div className="changelog-page">
      <motion.div
        className="changelog-inner"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <PageHead>
          <header className="changelog-header">
            <div className="changelog-title">
              <Bell size={20} />
              <div>
                <h1>{t('notif.title')}</h1>
                <span className="settings-hint">{t('notif.subtitle')}</span>
              </div>
            </div>
          </header>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
            <div className="codesearch-tabs" style={{ margin: 0 }}>
              <button className={`codesearch-tab ${!showAll ? 'active' : ''}`} onClick={() => setShowAll(false)}>
                {t('notif.unread')} {unreadCount > 0 ? `(${unreadCount})` : ''}
              </button>
              <button className={`codesearch-tab ${showAll ? 'active' : ''}`} onClick={() => setShowAll(true)}>
                {t('notif.all')}
              </button>
            </div>
            <button className="btn ghost small" onClick={refreshAll} disabled={loading}>
              <RefreshCw size={13} className={loading || workspaceBusy ? 'spin' : undefined} />
              {t('notif.refresh')}
            </button>
            <button
              className="btn ghost small"
              onClick={() => void markAllRead()}
              disabled={unreadCount === 0}
              style={{ marginLeft: 'auto' }}
            >
              <CheckCheck size={13} />
              {t('notif.markAllRead')}
            </button>
          </div>
          {badges.length > 0 && (
            <div className="notif-hosts" role="toolbar" aria-label={t('notif.hostsLabel')}>
              <button
                className={`notif-host ${hostFilter === null ? 'active' : ''}`}
                aria-pressed={hostFilter === null}
                onClick={() => setHostFilter(null)}
              >
                {t('notif.hostsAll')}
                <span className="notif-host-count">{feed.length}</span>
              </button>
              {badges.map((b) => {
                const Logo = HOST_LOGO[b.host]
                const name = HOST_PRODUCT_NAME[b.host]
                return (
                  <button
                    key={b.host}
                    className={`notif-host ${hostFilter === b.host ? 'active' : ''}`}
                    aria-pressed={hostFilter === b.host}
                    title={interp(t('notif.hostTitle'), { host: name, n: b.count, unread: b.unread })}
                    onClick={() => setHostFilter(hostFilter === b.host ? null : b.host)}
                  >
                    <Logo size={13} />
                    {name}
                    <span className={`notif-host-count ${b.unread > 0 ? 'unread' : ''}`}>{b.count}</span>
                  </button>
                )
              })}
            </div>
          )}
        </PageHead>

        {/* No integration connected and nothing arrived (not even through the
            credential helper's github.com fallback): point at Settings. */}
        {!loading && badges.length === 0 ? (
          <p className="settings-hint">{t('notif.noToken')}</p>
        ) : shown.length === 0 ? (
          <p className="settings-hint">{emptyText()}</p>
        ) : (
          <div style={{ border: '1px solid var(--border-soft)', borderRadius: 8, overflow: 'hidden' }}>
            {shown.map((item, i) => {
              const Logo = HOST_LOGO[item.host]
              const border = { borderTop: i === 0 ? 'none' : '1px solid var(--border-soft)' }
              if (item.kind === 'event') {
                const { e } = item
                const repoName = e.repoPath.split(/[\\/]/).pop() ?? e.repoPath
                return (
                  <div key={e.key} className="notif-row unread" style={border}>
                    <span className="notif-dot" />
                    <span className="notif-type" title={HOST_PRODUCT_NAME[item.host]}>
                      <Logo size={15} />
                    </span>
                    <button className="notif-main" onClick={() => openItem(item)}>
                      <span className="notif-title">{e.title}</span>
                      <span className="notif-meta">
                        <span className="notif-reason">{interp(t(MY_PR_EVENT_KEYS[e.kind]), { who: e.who ?? '' })}</span>
                        {' · '}
                        {repoName}
                        {` #${e.number}`}
                        {' · '}
                        {timeLabel(e.at)}
                      </span>
                    </button>
                    <button
                      className="notif-action"
                      title={t('notif.dismiss')}
                      onClick={() => usePrEventsStore.getState().dismissPrEvent(e.key)}
                    >
                      <Check size={14} />
                    </button>
                    <PrLinkActions number={e.number} url={e.url} onOpen={() => openItem(item)} />
                  </div>
                )
              }
              if (item.kind === 'review') {
                const { pr } = item
                const repoName = item.repoPath.split(/[\\/]/).pop() ?? item.repoPath
                return (
                  <div key={`r:${item.remoteUrl}:${pr.id}`} className="notif-row unread" style={border}>
                    <span className="notif-dot" />
                    <span className="notif-type" title={HOST_PRODUCT_NAME[item.host]}>
                      <Logo size={15} />
                    </span>
                    <button className="notif-main" onClick={() => openItem(item)}>
                      <span className="notif-title">{pr.title}</span>
                      <span className="notif-meta">
                        <span className="notif-reason">{t('notif.reviewRequested')}</span>
                        {' · '}
                        {repoName}
                        {` #${pr.id}`}
                        {item.at > 0 && <>{' · '}{timeLabel(item.at)}</>}
                      </span>
                    </button>
                    <PrLinkActions number={pr.id} url={pr.url} onOpen={() => openItem(item)} />
                  </div>
                )
              }
              const { n } = item
              return (
                <div key={n.id} className={`notif-row ${n.unread ? 'unread' : ''}`} style={border}>
                  <span className="notif-dot" />
                  <span className="notif-type" title={`${HOST_PRODUCT_NAME[item.host]} · ${n.type}`}>
                    {typeIcon(n.type)}
                  </span>
                  <button className="notif-main" onClick={() => open(n)}>
                    <span className="notif-title">{n.title}</span>
                    <span className="notif-meta">
                      <Logo size={11} className="notif-host-mark" />
                      {REASON_KEYS[n.reason] && (
                        <>
                          <span className="notif-reason">{t(REASON_KEYS[n.reason])}</span>
                          {' · '}
                        </>
                      )}
                      {n.repoFullName}
                      {n.number != null ? ` #${n.number}` : ''}
                      {' · '}
                      {timeLabel(n.updatedAt)}
                    </span>
                  </button>
                  {n.unread && (
                    <button className="notif-action" title={t('notif.markRead')} onClick={() => void markRead(n)}>
                      <Check size={14} />
                    </button>
                  )}
                  {isPrNotification(n) ? (
                    <PrLinkActions number={n.number} url={n.url} onOpen={() => open(n)} onOpenInBrowser={() => openInBrowser(n)} />
                  ) : (
                    <button
                      className="notif-action"
                      title={t('notif.openBrowser')}
                      aria-label={t('notif.openBrowser')}
                      onClick={() => openInBrowser(n)}
                    >
                      <ExternalLink size={14} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </motion.div>
    </div>
  )
}
