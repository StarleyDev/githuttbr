import { create } from 'zustand'
import type { MyPrEvent } from '../lib/myPrWatch'

export type { MyPrEvent }

/** The newest ones are what matter; an app left running for weeks does not grow a list forever. */
const MAX_EVENTS = 200

interface PrEventsState {
  events: MyPrEvent[]
  addPrEvents(events: MyPrEvent[]): void
  /** Looked at: they stop counting and leave the Unread list. */
  markPrEventsSeen(keys: readonly string[]): void
  /** "Seen" on the notifications page: the row goes. */
  dismissPrEvent(key: string): void
  clearPrEvents(): void
}

/**
 * Your pull requests' news for the hosts without a notifications inbox
 * (GitLab, Azure DevOps, Bitbucket): approvals, change requests, merges and
 * closes, noticed by comparing each PR list with the last one. In memory —
 * like the lists they come from, they are read again after a restart.
 */
export const usePrEventsStore = create<PrEventsState>((set) => ({
  events: [],
  addPrEvents: (events) =>
    set((s) => {
      const known = new Set(s.events.map((e) => e.key))
      const fresh = events.filter((e) => !known.has(e.key))
      return fresh.length ? { events: [...fresh, ...s.events].slice(0, MAX_EVENTS) } : s
    }),
  markPrEventsSeen: (keys) =>
    set((s) => ({ events: s.events.map((e) => (keys.includes(e.key) ? { ...e, seen: true } : e)) })),
  dismissPrEvent: (key) => set((s) => ({ events: s.events.filter((e) => e.key !== key) })),
  clearPrEvents: () => set({ events: [] })
}))
