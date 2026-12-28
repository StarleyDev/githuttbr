import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { RefreshCw, CheckCheck, GitPullRequest, ExternalLink, Link2, Sparkles, TriangleAlert, X } from 'lucide-react'
import { shellApi } from '../infrastructure/api'
import { useSettingsStore } from '../stores/settings'
import { useUIStore, type MenuItem } from '../stores/ui'
import { useRepoStore } from '../stores/repo'
import { usePrEventsStore } from '../stores/prEvents'
import { markPrNotificationsSeen } from '../stores/prSeen'
import { openNotification } from '../stores/notificationPr'
import { isPrNotification } from '../lib/notificationPr'
import type { GitHubNotification, RepoHost } from '../../../shared/types'
import { useT, t as tr, interp, type TranslationKey } from '../i18n'
import { HOST_PRODUCT_NAME } from '../lib/hosting'
import {
  buildNotificationFeed,
  getFeedBadges,
  getFeedFailures,
  getFeedItemKey,
  getFeedItemPr,
  getFeedGroups,
  getFeedRepos,
  getWorkspaceFeedRepos,
  profileHasHost,
  type FeedGroup,
  type FeedItem
} from '../lib/notificationFeed'
import { openSettings } from '../lib/openSettings'
import { getReviewMarks } from '../lib/reviewSeen'
import { getPrVisitKey } from '../lib/prVisitKey'
import { readableError } from '../lib/gitErrorHint'
import { useInboxStore } from '../stores/inbox'
import { useWorkspacePrsStore } from '../stores/workspacePrs'
import { createGapGuard, INBOX_RETURN_GAP_MS, subscribeWindowReturn } from '../lib/windowReturn'
import { HOST_LOGO } from './HostLogos'
import { MY_PR_EVENT_KEYS } from '../lib/myPrWatch'
import { isReviewActive } from '../../../shared/aiReview'
import { getReviewName, isReviewUnseen, sortReviews, STOP_KEYS } from '../lib/aiReviewView'
import { markReviewSeen, openReview, useAIReviewsStore } from '../stores/aiReviews'
import { useSeverityCounts } from './AIReviewParts'
import { PageHead } from './PageHead'
import { NotificationRow } from './NotificationRow'

/** How long Refresh waits before giving the button back; late answers still land. */
const REFRESH_PATIENCE_MS = 30_000

/** "All" shows this many of the AI reviews that ended; the reviews page has every one. */
const RECENT_REVIEWS = 10

/** GitHub's `reason` field → its label's key (the key, not the text: a module
 *  constant would freeze the language active on first import). */
const REASON_KEYS: Record<string, TranslationKey> = {
  assign: 'notif.reason.assign',
  author: 'notif.reason.author',
  comment: 'notif.reason.comment',
  ci_activity: 'notif.reason.ci',
  invitation: 'notif.reason.invitation',
  manual: 'notif.reason.manual',
  mention: 'notif.reason.mention',
  push: 'notif.reason.push',
  review_requested: 'notif.reason.review',
  security_alert: 'notif.reason.security_alert',
  state_change: 'notif.reason.state_change',
  // GitHub's two ways of saying you follow the thread read the same.
  subscribed: 'notif.reason.manual',
  team_mention: 'notif.reason.team_mention'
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

/** What each group holds, and what is expected of the reader. */
const GROUP_KEYS: Record<FeedGroup, { title: TranslationKey; hint: TranslationKey }> = {
  review: { title: 'notif.groupReview', hint: 'notif.groupReviewHint' },
  mine: { title: 'notif.groupMine', hint: 'notif.groupMineHint' },
  other: { title: 'notif.groupOther', hint: 'notif.groupOtherHint' }
}

/** The same on every pull request's row: open it here, see it on the host, copy its link. */
function getPrMenu(number: number, url: string, onOpen: () => void, onOpenInBrowser: () => void): MenuItem[] {
  const copyLink = (): void => {
    const toast = useUIStore.getState().toast
    navigator.clipboard.writeText(url).then(
      () => toast('success', interp(tr('prList.linkCopied'), { id: number })),
      () => toast('error', tr('prList.linkCopyFailed'))
    )
  }
  const open: MenuItem = { label: tr('notif.openPr'), icon: <GitPullRequest size={14} />, onClick: onOpen }
  // The host may give no address: there is nothing to copy or to visit then.
  if (!url) return [open]
  return [
    open,
    { label: tr('notif.openBrowser'), icon: <ExternalLink size={14} />, onClick: onOpenInBrowser },
    { label: tr('prList.copyLink'), icon: <Link2 size={14} />, onClick: copyLink }
  ]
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

  const inbox = useInboxStore()
  const ownsInbox = inbox.profileId === profile.id
  const [showAll, setShowAll] = useState(false)
  const [loading, setLoading] = useState(true)
  /** Rows marked here stay on the Unread list, dimmed, until the next read. */
  const [justRead, setJustRead] = useState<ReadonlySet<string>>(new Set())
  const inboxRun = useRef(0)
  /** The Refresh button's own run: every host, not only the inboxes. */
  const [refreshing, setRefreshing] = useState(false)
  const [hostFilter, setHostFilter] = useState<RepoHost | null>(null)

  // Always ask: main falls back to git's credential helper for github.com when
  // no token is typed in Settings, and answers [] when it holds nothing either.
  // The bell shares the rows, so what a failed host last said outlives this page.
  const refresh = async (all = showAll): Promise<void> => {
    const run = ++inboxRun.current
    setLoading(true)
    try {
      await useInboxStore.getState().refreshInbox(all)
      setJustRead(new Set())
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      if (inboxRun.current === run) setLoading(false)
    }
  }

  // The review requests come from the PR lists the open repositories already
  // hold; a refresh here asks their hosts again instead of waiting for the poll.
  // The button turns until the last of them answers: stopping with the inbox
  // read as "nothing new" while Azure DevOps was still on its way.
  const refreshRun = useRef(0)
  useEffect(() => () => void refreshRun.current++, [])
  const refreshAll = async (): Promise<void> => {
    const run = ++refreshRun.current
    setRefreshing(true)
    const store = useRepoStore.getState()
    // A host that never answers must not take the button with it.
    const slow = setTimeout(() => {
      if (refreshRun.current !== run) return
      setRefreshing(false)
      toast('info', t('notif.stillWaiting'))
    }, REFRESH_PATIENCE_MS)
    await Promise.allSettled([
      refresh(),
      ...Object.keys(store.repos).map((path) => store.refreshPRs(path, { silent: true })),
      useWorkspacePrsStore.getState().refreshWorkspacePrs(true)
    ])
    clearTimeout(slow)
    // One given back for slowness may have been pressed again since.
    if (refreshRun.current === run) setRefreshing(false)
  }

  useEffect(() => {
    void refresh(showAll)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id, token, showAll])

  // Coming back to the window re-reads the list too, not only the bell's count:
  // quietly, so the rows stay put and a lost connection raises no toast.
  useEffect(() => {
    const rereadInbox = (): void =>
      void useInboxStore
        .getState()
        .refreshInbox(showAll)
        .then(() => setJustRead(new Set()))
        .catch(() => {})
    return subscribeWindowReturn(createGapGuard(rereadInbox, INBOX_RETURN_GAP_MS))
  }, [showAll])

  const workspace = useWorkspacePrsStore((s) => s.byPath)
  const workspaceBusy = useWorkspacePrsStore((s) => s.refreshing)
  const feedRepos = useMemo(() => [...getFeedRepos(repos), ...getWorkspaceFeedRepos(workspace)], [repos, workspace])
  // The workspace's other repositories, read on open (when due) — the open ones are already in the store.
  useEffect(() => {
    void useWorkspacePrsStore.getState().refreshWorkspacePrs()
  }, [])
  const prEvents = usePrEventsStore((s) => s.events)
  const settings = useSettingsStore((s) => s.settings)
  const everything = useMemo(
    () => buildNotificationFeed(ownsInbox ? inbox.items : [], feedRepos, prEvents, getReviewMarks(settings)),
    [ownsInbox, inbox.items, feedRepos, prEvents, settings]
  )
  const feed = useMemo(
    () => everything.filter((i) => showAll || i.unread || justRead.has(getFeedItemKey(i))),
    [everything, showAll, justRead]
  )
  const badges = useMemo(() => getFeedBadges(feed, (h) => profileHasHost(profile, h)), [feed, profile])
  const profiles = useSettingsStore((s) => s.settings.profiles)
  const workspaceFailures = useWorkspacePrsStore((s) => s.failures)
  const failures = useMemo(() => {
    const open = Object.entries(repos).flatMap(([repoPath, r]) => (r.prFailure ? { ...r.prFailure, repoPath } : []))
    const closed = Object.entries(workspaceFailures).map(([repoPath, f]) => ({ ...f, repoPath }))
    const isConnected = (h: RepoHost): boolean => profiles.some((p) => profileHasHost(p, h))
    return getFeedFailures(ownsInbox ? inbox.failed : [], [...open, ...closed], isConnected)
  }, [ownsInbox, inbox.failed, repos, workspaceFailures, profiles])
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
    markSeen(item)
    if (item.kind === 'event') {
      const { e } = item
      return openPageTab({ type: 'pr', repoPath: e.repoPath, remoteUrl: e.remoteUrl, number: e.number, title: e.title })
    }
    const { repoPath, remoteUrl, pr } = item
    openPageTab({ type: 'pr', repoPath, remoteUrl, number: pr.id, title: pr.title })
  }

  /** The hosts without an inbox: the mark is kept here, for this pull request's rows. */
  const markSeen = (item: Exclude<FeedItem, { kind: 'inbox' }>): void => {
    const pr = getFeedItemPr(item)
    const key = getPrVisitKey(pr.remoteUrl, pr.number)
    const rows = everything.filter((i) => {
      if (i.kind === 'inbox' || !i.unread) return false
      const other = getFeedItemPr(i)
      return getPrVisitKey(other.remoteUrl, other.number) === key
    })
    setJustRead((cur) => new Set([...cur, ...rows.map(getFeedItemKey)]))
    markPrNotificationsSeen(pr)
  }
  const openItemInBrowser = (item: Exclude<FeedItem, { kind: 'inbox' }>): void => {
    void shellApi.openExternal(item.kind === 'event' ? item.e.url : item.pr.url)
    markSeen(item)
  }

  const markRead = async (n: GitHubNotification): Promise<void> => {
    setJustRead((cur) => new Set(cur).add(n.id))
    await useInboxStore.getState().markInboxRead(n.id)
  }

  const markAllRead = async (): Promise<void> => {
    setJustRead(new Set(feed.map(getFeedItemKey)))
    markPrNotificationsSeen()
    unseenReviews.forEach(markReviewSeen)
    if (everything.some((i) => i.kind === 'inbox' && i.unread)) await useInboxStore.getState().markInboxRead(null)
    toast('success', t('notif.markedAll'))
  }

  // The app's own news: AI reviews that ended. No host sends them, so no host badge filters them in.
  const allReviews = useAIReviewsStore((s) => s.reviews)
  const endedReviews = useMemo(() => sortReviews(Object.values(allReviews)).filter((r) => !isReviewActive(r)), [allReviews])
  const unseenReviews = endedReviews.filter(isReviewUnseen)
  const shownReviews = hostFilter ? [] : showAll ? endedReviews.slice(0, RECENT_REVIEWS) : unseenReviews
  const say = useSeverityCounts()

  const unreadCount = useMemo(() => everything.filter((i) => i.unread).length, [everything]) + unseenReviews.length
  const reviewCount = useMemo(
    () => getFeedGroups(everything.filter((i) => i.unread)).find((g) => g.group === 'review')?.items.length ?? 0,
    [everything]
  )
  const summary = (): string => {
    if (unreadCount === 0) return loading && everything.length === 0 ? t('notif.loading') : t('notif.summaryNone')
    const unread = unreadCount === 1 ? t('notif.summaryOne') : interp(t('notif.summaryMany'), { n: unreadCount })
    if (reviewCount === 0) return unread
    const review = reviewCount === 1 ? t('notif.summaryReviewOne') : interp(t('notif.summaryReviewMany'), { n: reviewCount })
    return `${unread} ${review}`
  }
  const isConnected = badges.length > 0
  const groups = useMemo(() => getFeedGroups(shown), [shown])

  const renderEmpty = (): React.JSX.Element => {
    if (loading) return <p className="notif-empty">{t('notif.loading')}</p>
    if (hostFilter)
      return <p className="notif-empty">{interp(t('notif.noneHost'), { host: HOST_PRODUCT_NAME[hostFilter] })}</p>
    if (!isConnected)
      return (
        <div className="notif-empty">
          <strong>{t('notif.noTokenTitle')}</strong>
          <p>{t('notif.noToken')}</p>
          <button className="btn primary" onClick={() => openSettings('integrations')}>
            {t('notif.connect')}
          </button>
        </div>
      )
    return (
      <div className="notif-empty">
        <strong>{t(showAll ? 'notif.noneAll' : 'notif.noneUnread')}</strong>
        <p>{t('notif.emptyHint')}</p>
        {!showAll && (
          <button className="btn ghost" onClick={() => setShowAll(true)}>
            {t('notif.showAll')}
          </button>
        )}
      </div>
    )
  }

  const renderItem = (item: FeedItem, isReview: boolean): React.JSX.Element => {
    const when = item.at > 0 ? timeLabel(item.at) : ''
    const shared = { host: item.host, when, unread: item.unread, isReview, onOpen: () => openItem(item) }
    if (item.kind === 'inbox') {
      const { n } = item
      const isPr = isPrNotification(n)
      return (
        <NotificationRow
          key={n.id}
          {...shared}
          title={n.title}
          sentence={t(REASON_KEYS[n.reason] ?? 'notif.reason.other')}
          where={`${n.repoFullName}${n.number != null ? ` #${n.number}` : ''}`}
          onMarkRead={() => void markRead(n)}
          menu={() =>
            isPr
              ? getPrMenu(n.number, n.url, () => open(n), () => openInBrowser(n))
              : [{ label: tr('notif.openBrowser'), icon: <ExternalLink size={14} />, onClick: () => openInBrowser(n) }]
          }
        />
      )
    }
    const { number, repoPath } = getFeedItemPr(item)
    const { title, url } = item.kind === 'event' ? item.e : item.pr
    const common = {
      ...shared,
      title,
      where: `${repoPath.split(/[\\/]/).pop() ?? repoPath} #${number}`,
      onMarkRead: () => markSeen(item)
    }
    const menu = (): MenuItem[] => getPrMenu(number, url, () => openItem(item), () => openItemInBrowser(item))
    if (item.kind === 'review') {
      const { author } = item.pr
      return (
        <NotificationRow
          key={getFeedItemKey(item)}
          {...common}
          sentence={author ? interp(t('notif.reviewBy'), { who: author }) : t('notif.reason.review')}
          menu={menu}
        />
      )
    }
    const { e } = item
    return (
      <NotificationRow
        key={e.key}
        {...common}
        sentence={interp(t(MY_PR_EVENT_KEYS[e.kind]), { who: e.who ?? '' })}
        menu={() => [
          ...menu(),
          { separator: true },
          {
            label: tr('notif.dismiss'),
            icon: <X size={14} />,
            onClick: () => usePrEventsStore.getState().dismissPrEvent(e.key)
          }
        ]}
      />
    )
  }

  return (
    <div className="changelog-page">
      <motion.div
        className="changelog-inner notif-page"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <PageHead>
          <header className="notif-head">
            <div>
              <h1>{t('notif.title')}</h1>
              <p role="status">{summary()}</p>
            </div>
            <button className="btn ghost" onClick={() => void refreshAll()} disabled={refreshing} aria-busy={refreshing}>
              <RefreshCw size={14} className={refreshing || loading || workspaceBusy ? 'spin' : undefined} />
              {t('notif.refresh')}
            </button>
            <button className="btn ghost" onClick={() => void markAllRead()} disabled={unreadCount === 0}>
              <CheckCheck size={14} />
              {t('notif.markAllRead')}
            </button>
          </header>
          <div className="notif-filters">
            <div className="choice-row" role="group" aria-label={t('notif.showLabel')}>
              <button className={`choice-btn ${!showAll ? 'active' : ''}`} aria-pressed={!showAll} onClick={() => setShowAll(false)}>
                {t('notif.unread')}
              </button>
              <button className={`choice-btn ${showAll ? 'active' : ''}`} aria-pressed={showAll} onClick={() => setShowAll(true)}>
                {t('notif.all')}
              </button>
            </div>
            <span className="notif-filters-gap" />
            {badges.length > 0 && (
              <div className="choice-row" role="group" aria-label={t('notif.hostsLabel')}>
                <button
                  className={`choice-btn ${hostFilter === null ? 'active' : ''}`}
                  aria-pressed={hostFilter === null}
                  onClick={() => setHostFilter(null)}
                >
                  {t('notif.hostsAll')}
                </button>
                {badges.map((b) => {
                  const Logo = HOST_LOGO[b.host]
                  const name = HOST_PRODUCT_NAME[b.host]
                  return (
                    <button
                      key={b.host}
                      className={`choice-btn ${hostFilter === b.host ? 'active' : ''}`}
                      aria-pressed={hostFilter === b.host}
                      title={interp(t('notif.hostTitle'), { host: name, n: b.count, unread: b.unread })}
                      onClick={() => setHostFilter(hostFilter === b.host ? null : b.host)}
                    >
                      <Logo size={13} />
                      {name}
                      {b.count > 0 && <span className="notif-host-count">{b.count}</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </PageHead>

        {failures.map((f) => {
          const host = HOST_PRODUCT_NAME[f.host]
          return (
            <div key={`${f.host}|${f.kind}|${f.reason}`} className="notif-failure" role="status">
              <TriangleAlert size={18} aria-hidden="true" />
              <div>
                <strong>
                  {f.repos.length > 0
                    ? interp(t('notif.failedFor'), { host, repos: f.repos.join(', ') })
                    : interp(t('notif.failed'), { host })}
                </strong>
                <p>
                  {interp(t(f.kind === 'identity' ? 'notif.hostIdentity' : 'notif.hostFailed'), { host })}
                  {f.reason && ` ${readableError(f.reason, t, interp)}`}
                </p>
              </div>
              <button className="btn ghost" onClick={() => void refreshAll()} disabled={refreshing}>
                {t('notif.tryAgain')}
              </button>
            </div>
          )
        })}

        {shownReviews.length > 0 && (
          <section className="notif-group" aria-labelledby="notif-group-ai">
            <h2 id="notif-group-ai">
              {t('aiReviews.bellTitle')} <span>{shownReviews.length}</span>
            </h2>
            <p>{t(showAll ? 'aiReviews.bellRecent' : 'aiReviews.bellHint')}</p>
            <ul className="notif-list">
              {shownReviews.map((r) => (
                <NotificationRow
                  key={r.id}
                  title={getReviewName(r.target)}
                  sentence={
                    r.status === 'done' ? interp(t('aiReviews.bellDone'), { counts: say(r.findings) }) : t(STOP_KEYS[r.stopReason ?? 'error'])
                  }
                  host={null}
                  where={r.target.repoPath.split(/[\\/]/).pop() ?? r.target.repoPath}
                  when={timeLabel((r.finishedAt ?? r.createdAt) / 1000)}
                  unread={isReviewUnseen(r)}
                  isReview={false}
                  onOpen={() => openReview(r.target.repoPath, r.id)}
                  onMarkRead={() => markReviewSeen(r)}
                  menu={() => [{ label: tr('aiReviews.openReview'), icon: <Sparkles size={14} />, onClick: () => openReview(r.target.repoPath, r.id) }]}
                />
              ))}
            </ul>
          </section>
        )}
        {groups.length === 0
          ? shownReviews.length === 0 && renderEmpty()
          : groups.map(({ group, items }) => (
              <section key={group} className="notif-group" aria-labelledby={`notif-group-${group}`}>
                <h2 id={`notif-group-${group}`}>
                  {t(GROUP_KEYS[group].title)} <span>{items.length}</span>
                </h2>
                <p>{t(GROUP_KEYS[group].hint)}</p>
                <ul className="notif-list">{items.map((item) => renderItem(item, group === 'review'))}</ul>
              </section>
            ))}
      </motion.div>
    </div>
  )
}
