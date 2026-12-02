import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, Copy, X } from 'lucide-react'
import { interp, useT } from '../i18n'
import { useUIStore } from '../stores/ui'
import { ansiToSpans, type AnsiSpan } from '../lib/ansi'
import {
  LINE_ERROR,
  LINE_WARNING,
  getLineMarker,
  getLineNumber,
  getRowAt,
  getRowStep,
  getRowTops,
  getVisibleRows,
  getRangeBounds,
  getRangeText,
  type LogLineRange,
  markSpans,
  stripLineMarker,
  type CiLogLines,
  type LogMatch,
  type LogRows
} from '../lib/ciLogView'

/** A request to bring a line into view; `seq` makes the same line a new request. `mark` outlines it. */
export interface LogJump {
  line: number
  seq: number
  mark: boolean
}

// Every line is LINE_H tall (a wrapped one a whole number of them) and every
// step header HEAD_H — its card's 36px plus the 8px between cards — so where a
// row sits is arithmetic and only the rows in view are in the DOM. The sizes
// match .cil-line and .cil-head-row in styles.css.
const LINE_H = 20
const HEAD_H = 44
const PAD_TOP = 8
const PAD_X = 12
// A step's lines sit inside its card, this far in from each side.
const CARD_X = 12
const GAP = 12
// The terminal's dim standard colours are hard to read on the app's dark
// surfaces (dark red on a red-tinted error line); they take the theme's own.
const THEME_COLOURS: Record<string, string> = {
  '#aa0000': 'var(--red)',
  '#ff5555': 'var(--red)',
  '#00aa00': 'var(--green)',
  '#55ff55': 'var(--green)',
  '#aa5500': 'var(--yellow)',
  '#ffff55': 'var(--yellow)',
  '#555555': 'var(--text-3)',
  '#aaaaaa': 'var(--text-2)'
}
// A line the runner ran as a command: `[command]…`, `$ …`, `> …` — drawn in the accent colour.
const COMMAND = /^(?:\[command\]|\$ |> )/

function themeSpans(spans: AnsiSpan[]): AnsiSpan[] {
  return spans.map((s) => {
    const colour = s.style.color && THEME_COLOURS[s.style.color]
    return colour ? { ...s, style: { ...s.style, color: colour } } : s
  })
}

// Colour runs cached per line, so a scroll back does not parse a line twice.
const SPAN_CACHE_MAX = 4000

/**
 * The log as a virtual list: the scroll area is as tall as every row, and only
 * the slice in view — plus a few rows either side — is drawn, each line's
 * colours parsed when it is drawn. A step's header is a row like any line, so
 * the accordion of steps and the raw log are the same list with different
 * rows; a 50,000-line log costs what one screen of it costs.
 */
export function CiLogLinesView({
  log,
  rows,
  wrap,
  query,
  current,
  renderHeader,
  jump,
  live,
  follow,
  onFollowChange,
  onTopLine,
  formatNumber,
  formatTime
}: {
  log: CiLogLines
  rows: LogRows
  wrap: boolean
  query: string
  current: LogMatch | null
  /** A step header's content: the view draws the row, the page what is in it. */
  renderHeader: (step: number) => React.ReactNode
  jump: LogJump | null
  /** The job is still running: new lines may arrive. */
  live: boolean
  follow: boolean
  onFollowChange: (follow: boolean) => void
  onTopLine: (line: number) => void
  formatNumber: (n: number) => string
  /** The runner's ISO timestamp as the gutter shows it; null hides the column. */
  formatTime: ((iso: string) => string) | null
}): React.JSX.Element {
  const t = useT()
  const scrollRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLSpanElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [view, setView] = useState({ w: 0, h: 0 })
  const [charW, setCharW] = useState(7.2)
  const [focusLine, setFocusLine] = useState<number | null>(null)
  const [unseen, setUnseen] = useState(0)
  // Lines picked by their numbers (click, Shift-click, drag down the gutter):
  // copied from the log itself, so a pick longer than the screen copies whole.
  const [pick, setPick] = useState<LogLineRange | null>(null)
  const dragging = useRef(false)
  useEffect(() => {
    const stop = (): void => {
      dragging.current = false
    }
    window.addEventListener('mouseup', stop)
    return () => window.removeEventListener('mouseup', stop)
  }, [])
  // Another job's log (it starts differently, or is shorter): the lines picked
  // were the last one's. A live log only grows, so its picks stay.
  const logKey = useRef({ first: log.raw[0], length: log.raw.length })
  useEffect(() => {
    const before = logKey.current
    logKey.current = { first: log.raw[0], length: log.raw.length }
    if (log.raw[0] !== before.first || log.raw.length < before.length) setPick(null)
  }, [log.raw])
  const picked = pick ? getRangeBounds(pick) : null
  const pickedCount = picked ? picked.to - picked.from + 1 : 0

  const copyPick = (): void => {
    if (!pick) return
    void navigator.clipboard
      .writeText(getRangeText(log.plain, pick))
      .then(() => useUIStore.getState().toast('success', interp(t('ciLog.linesCopied'), { n: formatNumber(pickedCount) })))
      .catch(() => useUIStore.getState().toast('error', t('ciLog.copyFailed')))
  }

  const onPickStart = (i: number, e: React.MouseEvent): void => {
    if (e.button !== 0) return
    // No text selection starts from the gutter, but the log takes the focus, so
    // Ctrl/Cmd+C and Esc reach it right after the pick.
    e.preventDefault()
    scrollRef.current?.focus({ preventScroll: true })
    window.getSelection()?.removeAllRanges()
    dragging.current = true
    setPick((p) => (e.shiftKey && p ? { anchor: p.anchor, head: i } : { anchor: i, head: i }))
  }

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape' && pick) {
      setPick(null)
      return
    }
    // Text selected with the mouse copies as text; otherwise the lines picked.
    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === 'c' && pick && !window.getSelection()?.toString()) {
      e.preventDefault()
      copyPick()
    }
  }

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = (): void => {
      setView({ w: el.clientWidth, h: el.clientHeight })
      const probe = probeRef.current?.getBoundingClientRect().width
      if (probe) setCharW(probe / 100)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const list = rows.rows
  const count = list.length
  const showTimes = !!formatTime && !!log.times
  const carded = rows.rowOfStep.length > 0
  // The number column is as narrow as the largest number it shows: a step counts from 1.
  const numDigits = useMemo(() => {
    let max = 1
    for (let k = 0; k < count; k++) if (list[k] >= 0) max = Math.max(max, getLineNumber(rows, list[k]))
    return String(max).length
  }, [rows, list, count])
  const numW = Math.ceil(Math.max(2, numDigits) * charW)
  const timeW = Math.ceil(12 * charW)
  const gutter = numW + (showTimes ? timeW + GAP : 0) + (carded ? CARD_X * 2 : 0)
  const cols = Math.max(20, Math.floor((view.w - PAD_X * 2 - gutter - GAP) / charW))
  const tops = useMemo(() => getRowTops(list, log.plain, wrap ? cols : null, LINE_H, HEAD_H), [list, log, wrap, cols])
  // Unwrapped, the canvas is as wide as the longest line drawn, so it scrolls sideways.
  const longest = useMemo(() => {
    if (wrap) return 0
    let max = 0
    for (let k = 0; k < count; k++) if (list[k] >= 0) max = Math.max(max, log.plain[list[k]].length)
    return max
  }, [wrap, log, list, count])
  const totalHeight = tops[count]

  const scrollToRow = (k: number, at: 'third' | 'top'): void => {
    const el = scrollRef.current
    if (!el || k < 0 || k >= count) return
    const top = PAD_TOP + tops[k]
    el.scrollTop = Math.max(0, at === 'top' ? top - PAD_TOP : top - el.clientHeight / 3)
    setScrollTop(el.scrollTop)
  }

  // A jump from the page: a step, an error, a match. It often arrives with the
  // rows of the step it opened, in the same commit: the jump wins over keeping
  // the top row in place, below.
  const jumped = useRef(false)
  useLayoutEffect(() => {
    if (!jump || count === 0) return
    scrollToRow(rows.rowOfLine[jump.line] ?? count - 1, 'third')
    setFocusLine(jump.mark ? jump.line : null)
    jumped.current = true
    // Keyed on the request alone: a new filter or wrap must not repeat it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump])
  useEffect(() => {
    jumped.current = false
  })

  // Opening a step, filtering or wrapping keeps the row at the top where it was:
  // the line it showed, or the step header it showed.
  const topRef = useRef(0)
  const layoutKey = useRef({ rows, tops })
  useLayoutEffect(() => {
    if (layoutKey.current.rows === rows && layoutKey.current.tops === tops) return
    const rowsChanged = layoutKey.current.rows !== rows
    layoutKey.current = { rows, tops }
    if (jumped.current || (!rowsChanged && !wrap)) return
    const top = topRef.current
    const step = getRowStep(top)
    const k = step >= 0 ? (rows.rowOfStep[step] ?? -1) : (rows.rowOfLine[top] ?? -1)
    if (k >= 0) scrollToRow(k, 'top')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, tops])

  // Following the end of a running job; scrolled up, new lines are counted instead.
  const seenLines = useRef(log.raw.length)
  useLayoutEffect(() => {
    const grown = log.raw.length - seenLines.current
    seenLines.current = log.raw.length
    const el = scrollRef.current
    if (!el || !live) return
    if (follow) {
      el.scrollTop = el.scrollHeight
      setScrollTop(el.scrollTop)
      setUnseen(0)
    } else if (grown > 0) setUnseen((n) => n + grown)
  }, [log, rows, live, follow])

  const frame = useRef(0)
  const onScroll = (): void => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const el = scrollRef.current
      if (!el) return
      setScrollTop(el.scrollTop)
      if (!live) return
      const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - LINE_H
      // Scrolling up to read stops the following; coming back down picks it up again.
      if (!atEnd && follow) onFollowChange(false)
      else if (atEnd && !follow) {
        setUnseen(0)
        onFollowChange(true)
      }
    })
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const { first, last } = getVisibleRows(tops, scrollTop - PAD_TOP, view.h)

  // The row at the top of the view: search and "next error" start from its line.
  const topIndex = count > 0 ? getRowAt(tops, Math.max(0, scrollTop - PAD_TOP)) : -1
  const topRow = topIndex >= 0 ? list[topIndex] : 0
  topRef.current = topRow
  const topLine = topRow >= 0 ? topRow : 0
  useEffect(() => {
    onTopLine(topLine)
  }, [topLine, onTopLine])

  const cache = useRef(new Map<number, { raw: string; spans: AnsiSpan[] }>())
  const spansOf = (i: number): AnsiSpan[] => {
    const raw = log.raw[i]
    const hit = cache.current.get(i)
    if (hit && hit.raw === raw) return hit.spans
    const spans = themeSpans(ansiToSpans(stripLineMarker(raw)))
    if (cache.current.size >= SPAN_CACHE_MAX) cache.current.clear()
    cache.current.set(i, { raw, spans })
    return spans
  }

  const drawn: React.JSX.Element[] = []
  for (let k = first; k <= last; k++) {
    const row = list[k]
    const top = PAD_TOP + tops[k]
    const height = tops[k + 1] - tops[k]
    if (row < 0) {
      const step = getRowStep(row)
      drawn.push(
        <div key={`h${step}`} className="cil-head-row" style={{ top, height }}>
          {renderHeader(step)}
        </div>
      )
      continue
    }
    const i = row
    const kind = log.kinds[i]
    const marker = getLineMarker(log.raw[i])
    const plain = log.plain[i]
    // Inside a step's card: the last line closes the card.
    const inCard = carded && k > rows.rowOfStep[0]
    const closesCard = inCard && (k + 1 >= count || list[k + 1] < 0)
    const cls =
      'cil-line' +
      (inCard ? ' in-step' : '') +
      (closesCard ? ' last' : '') +
      (kind === LINE_ERROR ? ' err' : kind === LINE_WARNING ? ' warn' : COMMAND.test(plain) ? ' cmd' : '') +
      (marker === 'error' ? ' runner-err' : '') +
      (marker === 'group' || marker === 'section' ? ' group' : '') +
      (focusLine === i ? ' focus' : '') +
      (picked && i >= picked.from && i <= picked.to ? ' picked' : '')
    const spans = spansOf(i)
    const marked = query ? markSpans(spans, query, current && current.line === i ? current.nth : -1) : null
    const stamp = showTimes ? log.times![i] : ''
    drawn.push(
      <div
        key={i}
        className={cls}
        style={{ top, height }}
        onMouseEnter={() => {
          if (dragging.current) setPick((p) => (p ? { anchor: p.anchor, head: i } : p))
        }}
      >
        <span className="cil-num" title={t('ciLog.pickLineHint')} onMouseDown={(e) => onPickStart(i, e)}>
          {formatNumber(getLineNumber(rows, i))}
        </span>
        {showTimes && <span className="cil-time">{stamp ? formatTime!(stamp) : ''}</span>}
        <span className="cil-text">
          {/* GitHub shows its `##[error]` lines as "Error: …"; the marker itself is never shown. */}
          {marker === 'error' && <span>{t('ciLog.errorPrefix')} </span>}
          {marked
            ? marked.map((s, n) =>
                s.mark ? (
                  <mark key={n} className={s.mark === 2 ? 'cil-mark current' : 'cil-mark'} style={s.style}>
                    {s.text}
                  </mark>
                ) : (
                  <span key={n} style={s.style}>
                    {s.text}
                  </span>
                )
              )
            : spans.map((s, n) => (
                <span key={n} style={s.style}>
                  {s.text}
                </span>
              ))}
          {spans.length === 0 && ' '}
        </span>
      </div>
    )
  }

  const width = wrap ? '100%' : `max(100%, ${Math.ceil(PAD_X * 2 + gutter + GAP + longest * charW + 8)}px)`

  return (
    <>
      <div
        ref={scrollRef}
        className={`cil-scroll${wrap ? ' cil-wrap' : ''}`}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
      >
        <span ref={probeRef} className="cil-probe" aria-hidden="true">
          {'0'.repeat(100)}
        </span>
        {/* The view's width rides along so a step header stays in view while the lines scroll sideways. */}
        <div
          className="cil-canvas"
          style={
            {
              height: PAD_TOP * 2 + totalHeight,
              width,
              ['--cil-view-w' as string]: `${view.w}px`,
              ['--cil-num-w' as string]: `${numW}px`,
              ['--cil-time-w' as string]: `${timeW}px`
            } as React.CSSProperties
          }
        >
          {drawn}
        </div>
      </div>
      {pick && (
        <div className="cil-pick-bar" role="status">
          <span>{interp(t('ciLog.linesPicked'), { n: formatNumber(pickedCount) })}</span>
          <button className="cil-pick-copy" onClick={copyPick}>
            <Copy size={12} /> {t('ciLog.copyPicked')}
          </button>
          <button
            className="cil-pick-clear"
            onClick={() => setPick(null)}
            title={t('ciLog.clearPick')}
            aria-label={t('ciLog.clearPick')}
          >
            <X size={12} />
          </button>
        </div>
      )}
      {live && !follow && unseen > 0 && (
        <button
          className="cil-new-pill"
          onClick={() => {
            setUnseen(0)
            onFollowChange(true)
          }}
        >
          <ArrowDown size={12} /> {interp(t('ciLog.newLines'), { count: formatNumber(unseen) })}
        </button>
      )}
    </>
  )
}
