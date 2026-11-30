import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Archive, GitCommit, GitMerge, Tag, Undo2 } from 'lucide-react'
import { useT, interp } from '../i18n'
import { timeAgo } from '../lib/timeAgo'
import { getBadgeText, getRowOffsets, getRowsInView, type TimelineEvent } from '../lib/timeline'
import { emojifyGitmoji } from '../../../shared/gitmoji'

/**
 * A row's height, from how many lines its message takes (one or two — the
 * message is clamped at two). The CSS gives every part a fixed height so this
 * is exact: padding 12+12, border 1, top line 18, gaps 6 and 8, footer 15, and
 * a 16px line per message line. Keep `.tm-row` in step with these.
 */
const ROW_BASE = 72
const ROW_LINE = 16
/** `.tm-row`'s horizontal padding plus its 2px start border. */
const ROW_INSET_X = 30

function KindIcon({ event }: { event: TimelineEvent }): React.JSX.Element {
  if (event.kind === 'tag') return <Tag size={10} />
  if (event.kind === 'stash') return <Archive size={10} />
  if (event.kind === 'reflog') return <Undo2 size={10} />
  return event.action === 'merge' ? <GitMerge size={10} /> : <GitCommit size={10} />
}

/** What a row's message line says. A reflog note often repeats the subject
 *  (`commit: <subject>`): it is said once. */
function rowMessage(e: TimelineEvent): string {
  const text = e.kind === 'reflog' && e.note && e.note !== e.subject ? `${e.note} · ${e.subject}` : e.subject
  return emojifyGitmoji(text)
}

/**
 * The left column: the points of the track, newest first, as git's reflog
 * reads. `order` holds indices into `events` (already filtered), oldest first;
 * the list shows them reversed.
 *
 * Windowed with a height per row: a one-line message makes a short row, a long
 * one a two-line row. Which it is comes from measuring the text with the list's
 * own font on a canvas, so thousands of rows are sized without laying any out.
 */
export function TimeMachineEventList({
  events,
  order,
  cursor,
  onSelect
}: {
  events: TimelineEvent[]
  order: number[]
  cursor: number
  onSelect: (index: number) => void
}): React.JSX.Element {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [size, setSize] = useState({ width: 0, height: 600 })
  const [font, setFont] = useState('')
  const count = order.length
  const now = Date.now()

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = (): void => setSize({ width: el.clientWidth, height: el.clientHeight })
    const ro = new ResizeObserver(read)
    ro.observe(el)
    read()
    // The message's font, as the stylesheet resolves it (weight 500, 12px).
    setFont(`500 12px ${getComputedStyle(el).fontFamily}`) // i18n-ignore a CSS font shorthand
    return () => ro.disconnect()
  }, [])

  // Newest first: row r shows order[count - 1 - r].
  const heights = useMemo(() => {
    const ctx = document.createElement('canvas').getContext('2d')
    if (ctx && font) ctx.font = font
    const room = Math.max(1, size.width - ROW_INSET_X)
    const out = new Array<number>(count)
    for (let r = 0; r < count; r++) {
      const e = events[order[count - 1 - r]]
      const wide = !!ctx && !!e && ctx.measureText(rowMessage(e)).width > room
      out[r] = ROW_BASE + ROW_LINE * (wide ? 2 : 1)
    }
    return out
  }, [events, order, count, size.width, font])
  const offsets = useMemo(() => getRowOffsets(heights), [heights])

  // Keep the selected row in view as the track moves under it.
  const row = count - 1 - order.indexOf(cursor)
  useEffect(() => {
    const el = ref.current
    if (!el || row < 0 || row >= count) return
    const top = offsets[row]
    const bottom = offsets[row + 1]
    if (top < el.scrollTop) el.scrollTop = top
    else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight
  }, [row, count, offsets])

  const { first, last } = getRowsInView(offsets, scrollTop, size.height)
  const rows: React.JSX.Element[] = []
  for (let r = first; r <= last; r++) {
    const i = order[count - 1 - r]
    const e = events[i]
    if (!e) continue
    const ago = timeAgo(e.date * 1000, now)
    const message = rowMessage(e)
    rows.push(
      <div
        key={e.id}
        role="option"
        aria-selected={i === cursor}
        className={`tm-row ${i === cursor ? 'selected' : ''}`}
        style={{ top: offsets[r], height: heights[r] }}
        onClick={() => onSelect(i)}
      >
        <div className="tm-row-top">
          {e.ref && e.kind !== 'tag' && <span className="tm-row-ref">{e.ref}</span>}
          <span className={`tm-badge kind-${e.kind}`}>
            <KindIcon event={e} />
            <span className="tm-badge-text">{getBadgeText(e)}</span>
          </span>
          <span className="tm-row-sha">{e.shortSha}</span>
        </div>
        <p className="tm-row-msg" title={message}>
          {message}
        </p>
        <div className="tm-row-foot">
          <span>{ago ? interp(t(ago.key), { n: ago.n }) : ''}</span>
          <span className="tm-stat">
            <span className="tm-add">+{e.additions}</span>
            <span className="tm-del">-{e.deletions}</span>
          </span>
        </div>
      </div>
    )
  }

  return (
    <div
      className="tm-list"
      ref={ref}
      role="listbox"
      aria-label={t('timeMachine.listLabel')}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      {count === 0 ? (
        <div className="tm-list-empty">
          <p>{t('timeMachine.noEvents')}</p>
          <p className="tm-muted">{t('timeMachine.noEventsHint')}</p>
        </div>
      ) : (
        <div className="tm-list-inner" style={{ height: offsets[count] }}>
          {rows}
        </div>
      )}
    </div>
  )
}
