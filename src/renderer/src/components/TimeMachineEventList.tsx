import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Archive, GitCommit, GitMerge, Tag, Undo2 } from 'lucide-react'
import { useT, interp } from '../i18n'
import { getVisibleRange } from '../lib/ciLogView'
import { timeAgo } from '../lib/timeAgo'
import type { TimelineEvent } from '../lib/timeline'
import { emojifyGitmoji } from '../../../shared/gitmoji'

/** Every row is this tall (CSS `.tm-row` agrees), so the list can be windowed. */
export const TM_ROW_HEIGHT = 86

function KindIcon({ event }: { event: TimelineEvent }): React.JSX.Element {
  if (event.kind === 'tag') return <Tag size={10} />
  if (event.kind === 'stash') return <Archive size={10} />
  if (event.kind === 'reflog') return <Undo2 size={10} />
  return event.action === 'merge' ? <GitMerge size={10} /> : <GitCommit size={10} />
}

/** What the badge says: the tag's name, or git's own word for the event. */
function badgeText(e: TimelineEvent): string {
  return e.kind === 'tag' ? e.ref : e.action
}

/**
 * The left column: the points of the track, newest first, as git's reflog
 * reads. `order` holds indices into `events` (already filtered), oldest first;
 * the list shows them reversed. Windowed: only the rows on screen are drawn, so
 * thousands of points scroll as smoothly as ten.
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
  const [height, setHeight] = useState(600)
  const count = order.length
  const now = Date.now()

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeight(el.clientHeight))
    ro.observe(el)
    setHeight(el.clientHeight)
    return () => ro.disconnect()
  }, [])

  // Keep the selected row in view as the track moves under it.
  const row = order.length - 1 - order.indexOf(cursor)
  useEffect(() => {
    const el = ref.current
    if (!el || row < 0 || row >= count) return
    const top = row * TM_ROW_HEIGHT
    if (top < el.scrollTop) el.scrollTop = top
    else if (top + TM_ROW_HEIGHT > el.scrollTop + el.clientHeight) el.scrollTop = top + TM_ROW_HEIGHT - el.clientHeight
  }, [row, count])

  const { first, last } = getVisibleRange(scrollTop, height, TM_ROW_HEIGHT, count, null, 6)
  const rows: React.JSX.Element[] = []
  for (let r = first; r <= last; r++) {
    const i = order[count - 1 - r]
    const e = events[i]
    if (!e) continue
    const ago = timeAgo(e.date * 1000, now)
    // A reflog entry's note often repeats the subject (`commit: <subject>`): say it once.
    const message = e.kind === 'reflog' && e.note && e.note !== e.subject ? `${e.note} · ${e.subject}` : e.subject
    rows.push(
      <div
        key={e.id}
        role="option"
        aria-selected={i === cursor}
        className={`tm-row ${i === cursor ? 'selected' : ''}`}
        style={{ top: r * TM_ROW_HEIGHT }}
        onClick={() => onSelect(i)}
      >
        <div className="tm-row-top">
          {e.ref && e.kind !== 'tag' && <span className="tm-row-ref">{e.ref}</span>}
          <span className={`tm-badge kind-${e.kind}`}>
            <KindIcon event={e} />
            <span className="tm-badge-text">{badgeText(e)}</span>
          </span>
          <span className="tm-row-sha">{e.shortSha}</span>
        </div>
        <p className="tm-row-msg" title={message}>
          {emojifyGitmoji(message)}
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
        <div className="tm-list-inner" style={{ height: count * TM_ROW_HEIGHT }}>
          {rows}
        </div>
      )}
    </div>
  )
}
