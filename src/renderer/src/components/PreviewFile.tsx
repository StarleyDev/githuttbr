import { useMemo } from 'react'
import type { AppSettings } from '../../../shared/types'
import { highlightCode } from '../lib/highlight'

const SAMPLE: { code: string; change?: 'add' | 'mod' | 'del' }[] = [
  { code: "import { getPrice } from './price'" },
  { code: '' },
  { code: '// what the cart costs, with its discount' },
  { code: 'export function getTotal(cart, coupon) {', change: 'mod' },
  { code: '  const items = cart.items.filter((i) => i.count > 0)' },
  { code: '  let total = 0' },
  { code: '  for (const item of items) {' },
  { code: '    total += getPrice(item) * item.count' },
  { code: '  }' },
  { code: '  if (coupon?.valid) {', change: 'add' },
  { code: '    total *= 1 - coupon.rate', change: 'add' },
  { code: '  }', change: 'add' },
  { code: '  return Math.max(total, 0)' },
  { code: '}' },
  { code: '' },
  { code: 'export const EMPTY = { items: [], note: "none" }', change: 'del' }
]

/** The live preview's open file, on the Code page: the theme, the size, the change marks and the minimap. */
export function PreviewFile({ settings }: { settings: AppSettings }): React.JSX.Element {
  const lines = useMemo(() => SAMPLE.map((line) => ({ ...line, html: highlightCode(line.code, 'javascript') })), [])
  return (
    <div className="ap-file">
      <div className="ap-file-lines hljs">
        {lines.map((line, i) => (
          <div key={i} className="ap-file-line">
            <span className={`code-gutter ${(settings.showChangeGutter && line.change) || ''}`} />
            <span className="ap-file-no">{i + 1}</span>
            <span dangerouslySetInnerHTML={{ __html: line.html || '&nbsp;' }} />
          </div>
        ))}
      </div>
      {settings.showMinimap && (
        <div className="ap-minimap">
          {lines.map((line, i) => (
            <i key={i} style={{ width: line.code.trim().length * 0.8, marginInlineStart: line.code.search(/\S|$/) * 1.5 }} />
          ))}
        </div>
      )}
    </div>
  )
}
