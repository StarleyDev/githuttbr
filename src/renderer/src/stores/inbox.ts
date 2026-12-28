import { create } from 'zustand'
import type { GitHubNotification, InboxReading } from '../../../shared/types'
import { hostingApi } from '../infrastructure/api'
import { mergeInboxReading } from '../lib/notificationFeed'
import { useSettingsStore } from './settings'

interface InboxState {
  /** The profile these rows were read as; another one's are never shown. */
  profileId: string | null
  /** Read and unread, newest first: what the last good read of each host said. */
  items: GitHubNotification[]
  /** The hosts the last read could not reach. */
  failed: InboxReading['failed']
  /**
   * Reads the active profile's inboxes and keeps the answer, unless a read
   * started later already landed. Returns the reading, or null when the account
   * changed meanwhile and the answer was for the one since left.
   */
  refreshInbox: (all: boolean) => Promise<InboxReading | null>
  /** Marks one row, or every row (`null`), as read: here at once, then on its host. Never throws. */
  markInboxRead: (id: string | null) => Promise<void>
}

/** Reads are numbered as they start; `landed` and `fullLanded` are the last ones kept. */
let started = 0
let landed = 0
let fullLanded = 0
/** The token the rows were read with: another one may be another account's. In memory only. */
let rowsToken = ''

/**
 * Rows marked as read here. A read already on its way when the mark reached the
 * host may still answer "unread", so the mark wins over every read started
 * before it was done (`until`).
 */
let marks: { ids: ReadonlySet<string>; until: number }[] = []

const applyMarks = (reading: InboxReading, ticket: number): InboxReading => ({
  ...reading,
  items: reading.items.map((n) =>
    marks.some((m) => ticket <= m.until && m.ids.has(n.id)) ? { ...n, unread: false } : n
  )
})

/** The GitHub and Forgejo inboxes, shared by the bell and the notifications page. */
export const useInboxStore = create<InboxState>((set, get) => ({
  profileId: null,
  items: [],
  failed: [],

  refreshInbox: async (all) => {
    const getAccount = (): { id: string; token: string } => {
      const profile = useSettingsStore.getState().activeProfile()
      return { id: profile.id, token: profile.githubToken ?? '' }
    }
    const { id: profileId, token } = getAccount()
    const ticket = ++started
    const reading = applyMarks(await hostingApi.listNotifications(token, all), ticket)
    const now = getAccount()
    if (now.id !== profileId || now.token !== token) return null

    const before = get().profileId === profileId && rowsToken === token ? get().items : []
    if (ticket > landed) {
      landed = ticket
      rowsToken = token
      set({ profileId, items: mergeInboxReading(before, reading, all), failed: reading.failed })
    } else if (all && ticket > fullLanded) {
      // Overtaken by an unread-only read: that one knows what is unread now, and
      // this one still brings the read rows it could not list.
      const known = new Set(before.map((n) => n.id))
      const older = reading.items.filter((n) => !known.has(n.id)).map((n) => ({ ...n, unread: false }))
      set({ items: [...before, ...older].sort((a, b) => b.updatedAt - a.updatedAt) })
    }
    if (all) fullLanded = Math.max(fullLanded, ticket)
    return reading
  },

  markInboxRead: async (id) => {
    const token = useSettingsStore.getState().activeProfile().githubToken ?? ''
    const ids = new Set(id === null ? get().items.map((n) => n.id) : [id])
    const mark = { ids, until: Infinity }
    // Every read a settled mark could still correct has landed by now.
    marks = [...marks.filter((m) => m.until > landed), mark]
    set((s) => ({ items: s.items.map((n) => (ids.has(n.id) ? { ...n, unread: false } : n)) }))
    try {
      await (id === null ? hostingApi.markAllNotificationsRead(token) : hostingApi.markNotificationRead(token, id))
    } catch {
      // The next read says what the host really has.
    } finally {
      mark.until = started
    }
  }
}))
