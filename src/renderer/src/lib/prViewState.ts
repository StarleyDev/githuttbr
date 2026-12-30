import type { PrDiffRevision, PrLineAnchor, PrPendingComment } from '../../../shared/types'
import { isSameRevision } from '../../../shared/prLineAnchor'
import { createCommentUploads, replaceUploadPlaceholder, type CommentUploads } from './prAttachments'
import { getHeldInText } from './aiReviewHold'
import { hasUnsavedEdit, isEditChanged, type CommentEditDraft } from './commentEdit'

// Where a pull request page was, for the app session: the tab, the file, the
// scroll positions and every unsent text. The app renders only the active page,
// so leaving a PR for the repository view (or another tab) unmounts it; this is
// what it comes back to. In memory only — nothing here reaches the disk.
//
// Plain objects, not a store: the page writes into them as the reader types
// and scrolls (through refs, no re-render), and reads them once when it mounts.

/** A text that lost its place — its comment deleted, its thread or file gone. */
export interface OrphanDraft {
  id: string
  kind: 'comment' | 'reply' | 'edit' | 'line'
  text: string
  /** The file and line a line comment was written on. */
  path?: string
  line?: number | null
  /** Set when the text comes from another pull request's page (its state was let go). */
  pr?: number
}

let orphanSeq = 0
/** An id no other orphan shares, even the same thread's or line's a second time. */
function orphanId(kind: OrphanDraft['kind'], detail: string): string {
  return `${kind}:${detail}:${Date.now()}:${++orphanSeq}`
}

/** What an AI review left in the comment box: held there while some of `text` still is. */
export interface HeldReview {
  reviewId: string
  text: string
  findingIds: string[]
}

export interface PrLineToReveal {
  file: string
  line: number
  side: 'old' | 'new'
}

/** The AI reviews tab: the round on screen (null: the newest) and the one being published. */
export interface PrReviewPlace {
  reviewId: string | null
  publishingId: string | null
}

export interface PrViewState {
  section: string
  /** The page body's scrollTop, per section. */
  scroll: Record<string, number>
  /** Files tab: the file open on the right, and how far down the file list and its diff were. */
  selectedFile: string | null
  fileListScroll: number
  diffScroll: { file: string; top: number } | null
  /** A line to bring into view once its file is drawn, then forgotten. */
  lineToReveal: PrLineToReveal | null
  aiReview: PrReviewPlace
  /** Files tab showing one update's own diff instead of the whole PR's (an UpdateDiffView). */
  updateView: unknown
  /** The comment box under the conversation. */
  comment: string
  /** Reply drafts by thread root id. */
  replyDrafts: Record<string, string>
  /** Edits of your own comments, by comment key. */
  editDrafts: Record<string, CommentEditDraft>
  /** The line comment being written, and its text (a ref the composer writes). */
  lineDraft: { anchor: PrLineAnchor } | null
  lineText: { current: string }
  /** Line comments held for the review, sent with it. */
  pending: PrPendingComment[]
  /** The pending comment back in the line box for an edit — put back if the edit is cancelled. */
  editingPending: PrPendingComment | null
  /** The AI reviews whose general comments wait in `comment`, with the findings told only there. */
  heldReviews: HeldReview[]
  /** The comment box and the held comments are on their way to the host: the page may be left meanwhile. */
  isSending: boolean
  /** The page on screen, told when a send ends: it may not be the one that started it. */
  sendListeners: Set<() => void>
  /** Texts whose place is gone, shown as a notice until copied or dismissed. */
  orphans: OrphanDraft[]
  /** Files on their way to the host from any of the boxes. */
  uploads: CommentUploads
}

/** How many pull requests keep their place. */
export const PR_VIEW_STATES_KEPT = 50

export function getPrViewKey(repoPath: string, remoteUrl: string, number: number): string {
  return JSON.stringify([repoPath, remoteUrl, number])
}

export function createPrViewState(): PrViewState {
  return {
    section: 'conversation',
    scroll: {},
    selectedFile: null,
    fileListScroll: 0,
    diffScroll: null,
    lineToReveal: null,
    aiReview: { reviewId: null, publishingId: null },
    updateView: null,
    comment: '',
    replyDrafts: {},
    editDrafts: {},
    lineDraft: null,
    lineText: { current: '' },
    pending: [],
    editingPending: null,
    heldReviews: [],
    isSending: false,
    sendListeners: new Set(),
    orphans: [],
    uploads: createCommentUploads()
  }
}

/**
 * An upload ended: swap its placeholder in every text of the state, then tell
 * the boxes on screen, which hold copies of their own. A box that is not there
 * — another file, another tab — finds the link when it comes back.
 */
export function settleUpload(s: PrViewState, placeholder: string, markdown: string): void {
  const swap = (text: string): string => replaceUploadPlaceholder(text, placeholder, markdown)
  s.uploads.active.delete(placeholder)
  s.comment = swap(s.comment)
  for (const id of Object.keys(s.replyDrafts)) s.replyDrafts[id] = swap(s.replyDrafts[id])
  for (const [key, d] of Object.entries(s.editDrafts)) s.editDrafts[key] = { ...d, text: swap(d.text) }
  s.lineText.current = swap(s.lineText.current)
  s.orphans = s.orphans.map((o) => ({ ...o, text: swap(o.text) }))
  for (const tell of [...s.uploads.listeners]) tell(placeholder, markdown)
}

/**
 * Takes out what reached the host. Written on the state, not on a page: whoever
 * sent it may have left the page, which would then show it as still unsent.
 */
export function removeSentDrafts(
  s: PrViewState,
  sent: { pending: readonly PrPendingComment[]; comment: string | null }
): void {
  const gone = new Set(sent.pending.map((c) => c.id))
  s.pending = s.pending.filter((c) => !gone.has(c.id))
  if (sent.comment === null) return
  // What was typed after it stays, and so does a text rewritten meanwhile. A review kept since is there still.
  const box = s.comment.trim()
  if (box.startsWith(sent.comment)) s.comment = box.slice(sent.comment.length).trimStart()
  s.heldReviews = getHeldInText(s.heldReviews, s.comment)
}

/** Whether a page state holds text nobody sent, in any of its boxes. */
export function hasUnsentDrafts(s: PrViewState): boolean {
  return (
    !!s.comment.trim() ||
    Object.values(s.replyDrafts).some((r) => r.trim()) ||
    !!s.lineText.current.trim() ||
    hasUnsavedEdit(s.editDrafts) ||
    s.pending.length > 0 ||
    s.editingPending !== null ||
    s.orphans.length > 0
  )
}

/** Every unsent text of a state, as orphans tagged with its pull request. */
export function getDraftsAsOrphans(s: PrViewState, pr?: number): OrphanDraft[] {
  const out: OrphanDraft[] = []
  const add = (o: Omit<OrphanDraft, 'id' | 'pr'>, detail: string): void => {
    out.push({ ...o, id: orphanId(o.kind, detail), ...(pr !== undefined ? { pr } : {}) })
  }
  if (s.comment.trim()) add({ kind: 'comment', text: s.comment }, 'main')
  for (const [id, text] of Object.entries(s.replyDrafts)) if (text.trim()) add({ kind: 'reply', text }, id)
  for (const [key, d] of Object.entries(s.editDrafts)) if (isEditChanged(d)) add({ kind: 'edit', text: d.text }, key)
  if (s.lineDraft && s.lineText.current.trim()) {
    const a = s.lineDraft.anchor
    add({ kind: 'line', text: s.lineText.current, path: a.path, line: a.newLine ?? a.oldLine }, `${a.path}:${a.kind}`)
  }
  // A pending comment opened for an edit whose box was emptied: its last saved words.
  if (s.editingPending && !(s.lineDraft && s.lineText.current.trim())) {
    const a = s.editingPending.anchor
    add({ kind: 'line', text: s.editingPending.body, path: a.path, line: a.newLine ?? a.oldLine }, `pending:${s.editingPending.id}`)
  }
  for (const c of s.pending) {
    const a = c.anchor
    add({ kind: 'line', text: c.body, path: a.path, line: a.newLine ?? a.oldLine }, `pending:${c.id}`)
  }
  for (const o of s.orphans) out.push({ ...o, ...(pr !== undefined && o.pr === undefined ? { pr } : {}) })
  return out
}

/** The pull request number a state key names. */
function prNumberOf(key: string): number | undefined {
  try {
    const n = (JSON.parse(key) as unknown[])[2]
    return typeof n === 'number' ? n : undefined
  } catch {
    return undefined
  }
}

/**
 * The states, least recently used first. Past the cap the oldest goes — but
 * one holding unsent text only when every state does: a draft is never the
 * first thing dropped. And when it is dropped, its text is not: it moves to
 * `takeEvictedDrafts`, which the next pull request page to open shows.
 */
export function createPrViewStates(max = PR_VIEW_STATES_KEPT): {
  getViewState: (key: string) => PrViewState | undefined
  /** The state without counting as a use — for watchers, not for the page. */
  peekViewState: (key: string) => PrViewState | undefined
  getOrCreateViewState: (key: string) => PrViewState
  /** Drafts of states let go past the cap, handed over once. */
  takeEvictedDrafts: () => OrphanDraft[]
  hasViewState: (key: string, state: PrViewState) => boolean
  removeViewState: (key: string) => void
  getViewKeys: () => string[]
} {
  const map = new Map<string, PrViewState>()
  let evicted: OrphanDraft[] = []
  const touch = (key: string, s: PrViewState): void => {
    map.delete(key)
    map.set(key, s)
  }
  // `keep`: the one just asked for — the page about to write into it — never goes.
  const trim = (keep: string): void => {
    while (map.size > max) {
      let victim: string | undefined
      let oldest: string | undefined
      for (const [k, s] of map) {
        if (k === keep) continue
        oldest ??= k
        if (!hasUnsentDrafts(s)) {
          victim = k
          break
        }
      }
      const gone = victim ?? oldest
      if (gone === undefined) return
      const state = map.get(gone)!
      if (hasUnsentDrafts(state)) evicted.push(...getDraftsAsOrphans(state, prNumberOf(gone)))
      map.delete(gone)
    }
  }
  return {
    getViewState: (key) => {
      const s = map.get(key)
      if (s) touch(key, s)
      return s
    },
    peekViewState: (key) => map.get(key),
    takeEvictedDrafts: () => {
      const out = evicted
      evicted = []
      return out
    },
    getOrCreateViewState: (key) => {
      const s = map.get(key) ?? createPrViewState()
      touch(key, s)
      trim(key)
      return s
    },
    hasViewState: (key, state) => map.get(key) === state,
    removeViewState: (key) => void map.delete(key),
    getViewKeys: () => [...map.keys()]
  }
}

/** The app session's states. */
export const prViewStates = createPrViewStates()

/** A saved scrollTop that still fits: content that got shorter scrolls to its end, not past it. */
export function clampScrollTop(saved: number, scrollHeight: number, clientHeight: number): number {
  return Math.max(0, Math.min(saved, scrollHeight - clientHeight))
}

/**
 * Move the drafts whose place is gone into `orphans`, so a refresh never drops
 * them silently: a reply to a thread that is not there any more, an edit of a
 * comment that was deleted (only one that changed something), a line comment
 * on a file the diff no longer lists, a pending review comment whose file's
 * patch changed (or, the patch unknown, written on another diff than
 * `revision`). Each `alive` set is skipped when null — that part of the page
 * has not loaded, and absence proves nothing yet.
 */
export function collectOrphanDrafts(
  s: PrViewState,
  alive: {
    threadIds: Set<string> | null
    commentKeys: Set<string> | null
    filePaths: Set<string> | null
    revision?: PrDiffRevision | null
    patches?: ReadonlyMap<string, string> | null
  }
): boolean {
  let moved = false
  if (alive.threadIds) {
    for (const [id, text] of Object.entries(s.replyDrafts)) {
      if (alive.threadIds.has(id)) continue
      delete s.replyDrafts[id]
      if (text.trim()) {
        s.orphans.push({ id: orphanId('reply', id), kind: 'reply', text })
        moved = true
      }
    }
  }
  if (alive.commentKeys) {
    for (const [key, draft] of Object.entries(s.editDrafts)) {
      if (alive.commentKeys.has(key)) continue
      delete s.editDrafts[key]
      if (isEditChanged(draft)) {
        s.orphans.push({ id: orphanId('edit', key), kind: 'edit', text: draft.text })
        moved = true
      }
    }
  }
  if (alive.filePaths && s.lineDraft && !alive.filePaths.has(s.lineDraft.anchor.path)) {
    const { anchor } = s.lineDraft
    if (s.lineText.current.trim()) {
      s.orphans.push({
        id: orphanId('line', `${anchor.path}:${anchor.kind}:${anchor.oldLine}:${anchor.newLine}`),
        kind: 'line',
        text: s.lineText.current,
        path: anchor.path,
        line: anchor.newLine ?? anchor.oldLine
      })
      moved = true
    }
    s.lineDraft = null
    s.lineText.current = ''
    s.editingPending = null
  }
  // A pending comment cannot go with the review when its file left the diff, or
  // when the diff it was written on is not the one shown now (a push since): its
  // line numbers belong to the old one, and would land on other code.
  if (alive.filePaths) {
    const files = alive.filePaths
    const now = alive.revision ?? null
    const patches = alive.patches ?? null
    const stays = (c: PrPendingComment): boolean => {
      if (!files.has(c.anchor.path)) return false
      // The file's patch is the surest witness: unchanged, its line numbers still
      // point at the same code, whatever a push did to other files.
      const patch = patches?.get(c.anchor.path)
      if (c.patch !== undefined && patch !== undefined) return patch === c.patch
      // Otherwise the revision decides. One written on a diff of unknown revision
      // cannot be vouched for once the revision is known.
      if (!now) return true
      return !!c.revision && isSameRevision(c.revision, now)
    }
    const gone = s.pending.filter((c) => !stays(c))
    for (const c of gone) {
      s.orphans.push({ id: orphanId('line', `pending:${c.id}`), kind: 'line', text: c.body, path: c.anchor.path, line: c.anchor.newLine ?? c.anchor.oldLine })
      moved = true
    }
    if (gone.length) s.pending = s.pending.filter(stays)
  }
  return moved
}

/**
 * Which PR pages a tab list holds, and how many PR slots: a slot is one page
 * (a tab of its own or a chip on a repository tab). ‹ › and the list's
 * "replace" swap the PR in a slot — the slot count holds — while a close
 * removes the slot. Only the second discards a state.
 */
export function getOpenPrPages(
  tabs: ReadonlyArray<{ kind: string; page?: unknown; pages?: unknown[] }>
): { keys: Set<string>; slots: number } {
  const keys = new Set<string>()
  let slots = 0
  for (const tab of tabs) {
    const pages = tab.kind === 'page' ? [tab.page] : (tab.pages ?? [])
    for (const p of pages) {
      const page = p as { type?: string; repoPath?: string; remoteUrl?: string; number?: number } | undefined
      if (page?.type !== 'pr' || typeof page.repoPath !== 'string' || typeof page.remoteUrl !== 'string') continue
      slots++
      keys.add(getPrViewKey(page.repoPath, page.remoteUrl, Number(page.number)))
    }
  }
  return { keys, slots }
}

/**
 * The states a tab-list change discards: PRs no longer open, when a slot went
 * away. One still holding unsent text stays (a bulk close asked nobody) —
 * it is there again when the PR is reopened; a single close asks first and
 * removes it itself.
 */
export function getClosedPrViewKeys(
  before: { keys: Set<string>; slots: number },
  after: { keys: Set<string>; slots: number },
  hasDrafts: (key: string) => boolean
): string[] {
  if (after.slots >= before.slots) return []
  return [...before.keys].filter((k) => !after.keys.has(k) && !hasDrafts(k))
}
