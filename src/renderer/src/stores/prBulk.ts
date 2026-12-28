import { create } from 'zustand'
import { interp, t, type TranslationKey } from '../i18n'
import { hostingApi } from '../infrastructure/api'
import { readableError } from '../lib/gitErrorHint'
import {
  formatPrFailures,
  getPrBulkName,
  getUndoablePrs,
  runPrChanges,
  type PrBulkChange,
  type PrBulkRun,
  type PrBulkTarget
} from '../lib/prBulk'
import { getPrSelectionKey } from '../lib/prCopyList'
import { getActivePrTokens } from './aiReviews'
import { forgetFinished } from './prList'
import { useRepoStore } from './repo'
import { useUIStore } from './ui'

type Write = PrBulkChange | 'open' | 'ready'

interface Running extends PrBulkRun {
  write: Write
}

const COPY: Record<Write, { busy: TranslationKey; one: TranslationKey; many: TranslationKey }> = {
  closed: { busy: 'prBulk.closing', one: 'prBulk.closedOne', many: 'prBulk.closed' },
  draft: { busy: 'prBulk.drafting', one: 'prBulk.draftedOne', many: 'prBulk.drafted' },
  open: { busy: 'prBulk.reopening', one: 'prBulk.reopenedOne', many: 'prBulk.reopened' },
  ready: { busy: 'prBulk.readying', one: 'prBulk.readiedOne', many: 'prBulk.readied' }
}
const UNDO: Record<PrBulkChange, Write> = { closed: 'open', draft: 'ready' }

/** A host can list the old state right after a write (Azure DevOps works in the background). */
const SECOND_READ_DELAY = 3000

/** With nothing to read again, the marks of the refused ones would go before anyone sees them. */
const REFUSED_SHOWN_FOR = 1500

/** The change under way. It goes on when its list is left. */
export const usePrBulkStore = create<{ running: Running | null }>(() => ({
  running: null
}))

/** "Closing 2 of 4…", "Updating the list…" once the last one went, or that none could be changed. */
export function getPrBulkProgress(running: Running): {
  key: TranslationKey
  vars: Record<string, number>
  isWorking: boolean
} {
  const total = running.keys.length
  if (running.failed.length >= total) return { key: 'prBulk.noneChanged', vars: {}, isWorking: false }
  if (running.done >= total) return { key: 'prBulk.readingAgain', vars: {}, isWorking: true }
  return { key: COPY[running.write].busy, vars: { n: running.done + 1, total }, isWorking: true }
}

/** Changes go one after the other: an Undo asked while another runs waits for it. */
let queue: Promise<void> = Promise.resolve()

interface PrChangeListeners {
  /** Those that went, once: they leave the selection. */
  onChanged?: (changed: readonly PrBulkTarget[]) => void
  /** Their lists are read again: at once, and when a slow host has caught up. */
  onReadAgain?: (changed: readonly PrBulkTarget[]) => void
}

/** Closes the targets, moves them to draft, or takes either back. */
export function changePullRequests(
  targets: readonly PrBulkTarget[],
  write: Write,
  listeners: PrChangeListeners = {}
): Promise<void> {
  if (!targets.length) return Promise.resolve()
  queue = queue.then(() => runChange(targets, write, listeners)).catch(() => {})
  return queue
}

async function runChange(targets: readonly PrBulkTarget[], write: Write, { onChanged, onReadAgain }: PrChangeListeners): Promise<void> {
  const total = targets.length
  const keys = targets.map(getPrSelectionKey)
  const tokens = getActivePrTokens()
  const { changed, failed } = await runPrChanges(
    targets,
    ({ repoPath, remoteUrl, pr }) =>
      write === 'open' || write === 'closed'
        ? hostingApi.prSetState(repoPath, remoteUrl, tokens, pr.id, write)
        : hostingApi.prSetDraft(repoPath, remoteUrl, tokens, pr.id, write === 'draft'),
    (done, refused) => usePrBulkStore.setState({ running: { write, keys, done, failed: refused.map(getPrSelectionKey) } })
  )
  const readAgain = async (): Promise<void> => {
    const repos = [...new Set(changed.map((it) => it.repoPath))]
    repos.forEach(forgetFinished)
    onReadAgain?.(changed)
    await Promise.all(repos.map((path) => useRepoStore.getState().refreshPRs(path, { silent: true })))
  }
  try {
    if (changed.length) {
      onChanged?.(changed)
      await readAgain()
    }
  } finally {
    if (changed.length) usePrBulkStore.setState({ running: null })
  }
  const { toast } = useUIStore.getState()
  if (changed.length) {
    const undoable = write === 'closed' || write === 'draft' ? getUndoablePrs(changed, write) : []
    toast(
      'success',
      interp(t(changed.length === 1 ? COPY[write].one : COPY[write].many), { n: changed.length, number: changed[0].pr.id }),
      (write === 'closed' || write === 'draft') && undoable.length
        ? { action: { label: t('prBulk.undo'), run: () => void changePullRequests(undoable, UNDO[write], { onReadAgain }) } }
        : undefined
    )
    setTimeout(() => void readAgain(), SECOND_READ_DELAY)
  }
  if (failed.length) {
    const reasons = failed.map(({ target, error }) => ({ name: getPrBulkName(target, targets), error: readableError(error, t, interp) }))
    toast('error', interp(t(failed.length === 1 ? 'prBulk.failedOne' : 'prBulk.failed'), { n: failed.length, total, reasons: formatPrFailures(reasons) }))
  }
  if (!changed.length) {
    await new Promise((done) => setTimeout(done, REFUSED_SHOWN_FOR))
    usePrBulkStore.setState({ running: null })
  }
}
