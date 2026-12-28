import { Loader2 } from 'lucide-react'
import { interp, useT } from '../i18n'
import { getPrBulkProgress, usePrBulkStore } from '../stores/prBulk'

/** Several pull requests being closed or moved to draft, on every screen: it goes on when their list is left, and so does an Undo. */
export function PrBulkStatusChip(): React.JSX.Element | null {
  const t = useT()
  const running = usePrBulkStore((s) => s.running)
  if (!running) return null
  const { key, vars, isWorking } = getPrBulkProgress(running)
  return (
    <span className="status-issue-btn prl-bulk-chip">
      {isWorking && <Loader2 size={11} className="spin" aria-hidden="true" />}
      <span>
        {t('prList.title')}: {interp(t(key), vars)}
      </span>
    </span>
  )
}
