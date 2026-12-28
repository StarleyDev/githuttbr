import { Check, Clock, X } from 'lucide-react'
import { interp, useT, type TranslationKey } from '../i18n'
import type { MergeChecklistItem } from '../lib/prMergeChecklist'

const ICONS = { done: Check, blocked: X, waiting: Clock }
const STATE_KEYS = { done: 'prMerge.stateDone', blocked: 'prMerge.stateBlocked', waiting: 'prMerge.stateWaiting' } as const

/** "What is left to merge": one line per condition, under a sentence that counts them. */
export function PrMergeChecklist({
  items,
  openCount,
  summaryKey
}: {
  items: MergeChecklistItem[]
  openCount: number
  summaryKey: TranslationKey
}): React.JSX.Element {
  const t = useT()
  return (
    <>
      <p className="prp-side-hint" role="status">
        {interp(t(summaryKey), { n: openCount, total: items.length })}
      </p>
      <ul className="prp-checklist">
        {items.map((item) => {
          const Icon = ICONS[item.state]
          return (
            <li key={item.id} className={`prp-checklist-item is-${item.state}`}>
              <Icon size={15} aria-label={t(STATE_KEYS[item.state])} />
              <div>
                <div>{item.key ? interp(t(item.key), item.vars ?? {}) : item.text}</div>
                {item.hintKey && <div className="prp-side-note">{t(item.hintKey)}</div>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
