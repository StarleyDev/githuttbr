import { useState } from 'react'
import { ClipboardList } from 'lucide-react'
import { interp, t as tr, useT, type TranslationKey } from '../i18n'
import { formatPrCopyList, PR_COPY_FORMATS, type PrCopyFormat } from '../lib/prCopyList'
import type { PrListItem } from '../lib/prList'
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

/**
 * The bar under a pull request list in selection mode: how many are picked,
 * pick everything shown, clear, the format, copy, and leave. The pages own
 * the selection; this only draws it. The format is remembered for the session.
 */
export function PrSelectBar({
  count,
  shown,
  allShownPicked,
  onPickShown,
  onClear,
  onCopy,
  onCancel
}: {
  count: number
  shown: number
  allShownPicked: boolean
  onPickShown: () => void
  onClear: () => void
  onCopy: (format: PrCopyFormat) => void
  onCancel: () => void
}): React.JSX.Element {
  const t = useT()
  const [format, setFormat] = useState<PrCopyFormat>(lastFormat)
  return (
    <div className="prl-select-bar" role="toolbar" aria-label={t('prList.selectTitle')}>
      <span className="prl-select-count" aria-live="polite">
        {interp(t(count === 1 ? 'prList.selectedOne' : 'prList.selected'), { n: count })}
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
      <button className="prl-btn" onClick={onCancel}>
        {t('common.cancel')}
      </button>
    </div>
  )
}

/** The format picked last, so the next selection (on any list) starts with it. */
let lastFormat: PrCopyFormat = 'list'
