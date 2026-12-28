import type { HostingProvider, PullRequest } from '../../../shared/types'
import type { TranslationKey } from '../i18n'

/** What happened to a pull request you opened, as the notifications page and the desktop tell it. */
export type MyPrEventKind = 'approved' | 'changes' | 'merged' | 'closed'

/** Each kind's line, `{who}` the reviewer — the key, rendered by the caller in the current language. */
export const MY_PR_EVENT_KEYS: Record<MyPrEventKind, TranslationKey> = {
  approved: 'notif.myPrApproved',
  changes: 'notif.myPrChanges',
  merged: 'notif.myPrMerged',
  closed: 'notif.myPrClosed'
}

/** Something that happened to a pull request you opened, seen while the app ran. */
export interface MyPrEvent {
  /** Stable per happening, so the same approval is not listed twice. */
  key: string
  repoPath: string
  remoteUrl: string
  host: Exclude<HostingProvider, null>
  number: number
  title: string
  url: string
  kind: MyPrEventKind
  /** The reviewer, for an approval or a change request. */
  who?: string
  /** Unix seconds. */
  at: number
  /** Looked at: no longer counted, still listed under All. */
  seen?: boolean
}

/** Your open pull request as last seen: enough to tell what changed, and to name it once it is gone. */
export interface MyPrSnapshot {
  title: string
  url: string
  /** Each reviewer's standing verdict — absent when the host's list did not say. */
  verdicts?: Readonly<Record<string, 'approved' | 'changes'>>
}

export interface MyPrChange {
  number: number
  title: string
  url: string
  kind: 'approved' | 'changes'
  who: string
}

/** A list read this many rows or more is a first page: a PR missing from it may be on the next one. */
export const LIST_PAGE = 100
/** bitbucket.org's largest page is smaller. */
export const BITBUCKET_CLOUD_LIST_PAGE = 50

/**
 * Compare your open pull requests with the last look. A reviewer whose verdict
 * is new (or flipped) is a change; one of yours missing from the open list
 * has `left` — merged or closed, which only the host can say. The first look
 * only primes: a backlog of old approvals is not news. A list that came back
 * as a full first page reports nothing left, since the PR may simply be on
 * the next page.
 */
export function getMyPrChanges(
  previous: ReadonlyMap<number, MyPrSnapshot> | undefined,
  prs: readonly PullRequest[],
  pageSize: number = LIST_PAGE
): { changes: MyPrChange[]; left: number[]; seen: Map<number, MyPrSnapshot> } {
  const mine = prs.filter((p) => p.byYou && (p.state ?? 'open') === 'open')
  const seen = new Map<number, MyPrSnapshot>(
    mine.map((p) => [
      p.id,
      {
        title: p.title,
        url: p.url,
        ...(p.reviews ? { verdicts: Object.fromEntries(p.reviews.map((r) => [r.login, r.verdict])) } : {})
      }
    ])
  )
  if (!previous) return { changes: [], left: [], seen }
  const changes: MyPrChange[] = []
  for (const p of mine) {
    const before = previous.get(p.id)
    // A PR newly yours (just opened) has no history to compare yet; nor does a
    // list that did not report verdicts either time.
    if (!before?.verdicts || !p.reviews) continue
    for (const r of p.reviews) {
      if (before.verdicts[r.login] === r.verdict) continue
      changes.push({ number: p.id, title: p.title, url: p.url, kind: r.verdict, who: r.login })
    }
  }
  const left = prs.length >= pageSize ? [] : [...previous.keys()].filter((id) => !seen.has(id))
  return { changes, left, seen }
}
