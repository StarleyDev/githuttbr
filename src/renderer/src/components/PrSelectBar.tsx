import { useState } from 'react'
import { ClipboardList, GitPullRequestClosed, GitPullRequestDraft, Loader2 } from 'lucide-react'
import { interp, t as tr, useT, type TranslationKey } from '../i18n'
import { formatPrCopyList, getPrSelectionKey, PR_COPY_FORMATS, type PrCopyFormat } from '../lib/prCopyList'
import { getPrBulkName, getPrsToChange, getUndoablePrs, type PrBulkChange, type PrBulkTarget } from '../lib/prBulk'
import type { PrListItem } from '../lib/prList'
import { changePullRequests, getPrBulkProgress, usePrBulkStore } from '../stores/prBulk'
import { useUIStore } from '../stores/ui'

const FORMAT_KEY: Record<PrCopyFormat, TranslationKey> = {
  list: 'prList.formatList',
  markdown: 'prList.formatMarkdown',
  table: 'prList.formatTable'
}

/** Put the picked pull requests on the clipboard in `format`, and say how many went. */
export function copyPrSelection(picked: readonly PrListItem[], format: PrCopyFormat): void {
  if (!picked.length) return
  const toast = useUIStore.getState().toast
  const headers = { pr: tr('prList.col.number'), title: tr('prList.col.title'), author: tr('prList.author') }
  navigator.clipboard.writeText(formatPrCopyList(picked, format, headers)).then(
    () => toast('success', interp(tr(picked.length === 1 ? 'prList.listCopiedOne' : 'prList.listCopied'), { n: picked.length })),
    () => toast('error', tr('prList.linkCopyFailed'))
  )
}

/** Close and draft reach other people, on many pull requests at once: ask, naming each one. */
function askToChangePrs(
  picked: readonly PrBulkTarget[],
  count: number,
  change: PrBulkChange,
  listeners: Parameters<typeof changePullRequests>[2]
): void {
  const targets = getPrsToChange(picked, change)
  if (!targets.length) return
  const isClose = change === 'closed'
  const isOne = targets.length === 1
  // Against the bar's count: it holds picks that left the list, or whose host takes no changes from here.
  const leftOut = count - targets.length
  const undoable = getUndoablePrs(targets, change).length
  const title = isClose
    ? tr(isOne ? 'prBulk.closeTitleOne' : 'prBulk.closeTitle')
    : tr(isOne ? 'prBulk.draftTitleOne' : 'prBulk.draftTitle')
  useUIStore.getState().openDialog({
    kind: 'confirm',
    title: interp(title, { n: targets.length }),
    message: tr(isClose ? 'prBulk.closeMessage' : 'prBulk.draftMessage'),
    body: (
      <>
        <ul className="prp-confirm-list prl-bulk-list">
          {targets.map((it) => (
            <li key={getPrSelectionKey(it)}>
              {/* i18n-ignore a repository, a number and a title are data */}
              {`${getPrBulkName(it, targets)} ${it.pr.title}`}
            </li>
          ))}
        </ul>
        {leftOut > 0 && <p>{interp(tr(isClose ? 'prBulk.closeLeftOut' : 'prBulk.draftLeftOut'), { n: leftOut })}</p>}
        {undoable < targets.length && <p>{interp(tr('prBulk.noReopen'), { n: targets.length - undoable })}</p>}
      </>
    ),
    wide: true,
    danger: isClose,
    confirmLabel: tr(isClose ? 'prBulk.closeSelected' : 'prDetail.moveToDraft'),
    onConfirm: () => void changePullRequests(targets, change, listeners)
  })
}

/**
 * The bar under a pull request list in selection mode: how many are picked,
 * pick everything shown, clear, leave, move to draft, close, the format and
 * copy. The pages own the selection; this only draws it. The format is
 * remembered for the session.
 */
export function PrSelectBar({
  count,
  shown,
  allShownPicked,
  onPickShown,
  onClear,
  onCopy,
  onCancel,
  changeable,
  onChanged,
  onReadAgain
}: {
  count: number
  shown: number
  allShownPicked: boolean
  onPickShown: () => void
  onClear: () => void
  onCopy: (format: PrCopyFormat) => void
  onCancel: () => void
  /** The picks whose host takes changes from here. */
  changeable: readonly PrBulkTarget[]
  /** Those that went: they leave the selection. */
  onChanged: (changed: readonly PrBulkTarget[]) => void
  /** For a list the repository's own refresh does not reach. */
  onReadAgain?: (changed: readonly PrBulkTarget[]) => void
}): React.JSX.Element {
  const t = useT()
  const [format, setFormat] = useState<PrCopyFormat>(lastFormat)
  const running = usePrBulkStore((s) => s.running)
  const progress = running && getPrBulkProgress(running)
  const isClosing = progress?.isWorking && running?.write === 'closed'
  const isDrafting = progress?.isWorking && running?.write === 'draft'
  const canClose = getPrsToChange(changeable, 'closed').length > 0
  const canDraft = getPrsToChange(changeable, 'draft').length > 0
  return (
    <div className={`prl-select-bar ${running ? 'busy' : ''}`} role="toolbar" aria-label={t('prList.selectTitle')}>
      <span className="prl-select-count" aria-live="polite">
        {progress ? (
          <>
            {progress.isWorking && <Loader2 size={16} className="spin" />} {interp(t(progress.key), progress.vars)}
          </>
        ) : (
          interp(t(count === 1 ? 'prList.selectedOne' : 'prList.selected'), { n: count })
        )}
      </span>
      <button className="prp-link" onClick={onPickShown} disabled={allShownPicked}>
        {interp(t('prList.selectAll'), { n: shown })}
      </button>
      {count > 0 && (
        <button className="prp-link" onClick={onClear}>
          {t('prList.selectNone')}
        </button>
      )}
      <span className="prl-select-gap" />
      {/* It leaves the selection and stops nothing, so it is not offered as a way to stop. */}
      <button className="prl-btn" onClick={onCancel} disabled={!!running} title={running ? t('prBulk.goesOn') : undefined}>
        {t('common.cancel')}
      </button>
      <button
        className="prl-btn"
        onClick={() => askToChangePrs(changeable, count, 'draft', { onChanged, onReadAgain })}
        disabled={!canDraft || !!running}
        aria-busy={isDrafting}
        title={t(count > 0 && !canDraft ? 'prBulk.noneToDraft' : 'prBulk.draftHint')}
      >
        {isDrafting ? <Loader2 size={13} className="spin" /> : <GitPullRequestDraft size={13} />}
        {t('prDetail.moveToDraft')}
      </button>
      <button
        className="prl-btn danger"
        onClick={() => askToChangePrs(changeable, count, 'closed', { onChanged, onReadAgain })}
        disabled={!canClose || !!running}
        aria-busy={isClosing}
        title={t(count > 0 && !canClose ? 'prBulk.noneToClose' : 'prBulk.closeHint')}
      >
        {isClosing ? <Loader2 size={13} className="spin" /> : <GitPullRequestClosed size={13} />}
        {t('prBulk.closeSelected')}
      </button>
      <label className="prl-select-format">
        {t('prList.format')}
        <select
          value={format}
          onChange={(e) => {
            const next = e.target.value as PrCopyFormat
            lastFormat = next
            setFormat(next)
          }}
        >
          {PR_COPY_FORMATS.map((f) => (
            <option key={f} value={f}>
              {t(FORMAT_KEY[f])}
            </option>
          ))}
        </select>
      </label>
      <button className="prl-btn primary" onClick={() => onCopy(format)} disabled={count === 0}>
        <ClipboardList size={13} />
        {t('prList.copyList')}
      </button>
      {running && (
        <span className="prl-select-track" aria-hidden="true">
          <span style={{ width: `${(running.done / running.keys.length) * 100}%` }} />
        </span>
      )}
    </div>
  )
}

/** The format picked last, so the next selection (on any list) starts with it. */
let lastFormat: PrCopyFormat = 'list'
