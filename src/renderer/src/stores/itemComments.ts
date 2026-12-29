import { create } from 'zustand'
import { hostingApi } from '../infrastructure/api'
import { interp, t } from '../i18n'
import { remoteWebUrl } from '../lib/autolink'
import { parseUnsentItemComments, setUnsentItemComment, type LinkedItem, type UnsentItemComment } from '../lib/itemComment'
import { trimRepoPath } from '../../../shared/repoPathKey'
import type { ItemCommentFailure } from '../../../shared/types'
import { useSettingsStore } from './settings'
import { useUIStore } from './ui'

// The comment a new pull request leaves on what it links. One that did not
// arrive is kept on this computer until it is sent or discarded: by then the
// dialog it was written in is closed.
const STORAGE_KEY = 'githuttbr-unsent-item-comments'

function loadUnsent(): Record<string, UnsentItemComment> {
  try {
    return parseUnsentItemComments(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'))
  } catch {
    return {}
  }
}

function saveUnsent(unsent: Record<string, UnsentItemComment>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(unsent))
  } catch {
    /* ignore quota errors */
  }
}

/** One pull request, by the repository's web address: a remote's own URL may carry a password. */
export function getItemCommentKey(repoPath: string, remoteUrl: string, number: number): string {
  return `${remoteWebUrl(remoteUrl) ?? trimRepoPath(repoPath)}#${number}`
}

interface ItemCommentsState {
  unsent: Record<string, UnsentItemComment>
  /** Being sent now, by the same key: a second press must not comment twice. */
  sending: Record<string, true>
}

export const useItemCommentsStore = create<ItemCommentsState>(() => ({ unsent: loadUnsent(), sending: {} }))

function saveUnsentComment(key: string, entry: UnsentItemComment | null): void {
  const unsent = setUnsentItemComment(useItemCommentsStore.getState().unsent, key, entry)
  useItemCommentsStore.setState({ unsent })
  saveUnsent(unsent)
}

export function discardItemComment(key: string): void {
  saveUnsentComment(key, null)
}

export interface ItemCommentRequest {
  repoPath: string
  remoteUrl: string
  tokens: Parameters<typeof hostingApi.commentOnLinkedItems>[2]
  number: number
  prTitle: string
  prUrl: string
  /** Final: its `{fields}` are filled. */
  text: string
  items: readonly LinkedItem[]
}

/** Comments on every item, says how it went, and keeps what did not go through. */
export async function sendItemComment(req: ItemCommentRequest): Promise<void> {
  const key = getItemCommentKey(req.repoPath, req.remoteUrl, req.number)
  if (!req.items.length || useItemCommentsStore.getState().sending[key]) return
  useItemCommentsStore.setState((s) => ({ sending: { ...s.sending, [key]: true } }))
  let failed: ItemCommentFailure[]
  try {
    const ids = req.items.map((i) => i.id)
    failed = await hostingApi.commentOnLinkedItems(req.repoPath, req.remoteUrl, req.tokens, ids, req.text)
  } catch (err) {
    // No account for the host, say: none of them was reached.
    const error = err instanceof Error ? err.message : String(err)
    failed = req.items.map((i) => ({ id: i.id, error }))
  } finally {
    useItemCommentsStore.setState((s) => {
      const { [key]: _done, ...sending } = s.sending
      return { sending }
    })
  }
  const items = req.items.flatMap((i) => failed.filter((f) => f.id === i.id).map((f) => ({ ...f, title: i.title })))
  saveUnsentComment(key, items.length ? { text: req.text, prUrl: req.prUrl, items } : null)

  const { toast } = useUIStore.getState()
  if (!items.length) {
    const n = req.items.length
    toast('success', n === 1 ? t('itemComment.sentOne') : interp(t('itemComment.sentMany'), { n }))
    return
  }
  const names = items.map((i) => `#${i.id}`).join(', ')
  toast('error', interp(t('itemComment.failedToast'), { n: req.number, names }), {
    action: {
      label: t('createPR.viewInApp'),
      run: () =>
        useSettingsStore.getState().openPageTab({
          type: 'pr',
          repoPath: req.repoPath,
          remoteUrl: req.remoteUrl,
          number: req.number,
          title: req.prTitle
        })
    }
  })
}
