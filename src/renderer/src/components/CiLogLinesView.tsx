import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown } from 'lucide-react'
import { interp, useT } from '../i18n'
import { ansiToSpans, type AnsiSpan } from '../lib/ansi'
import {
  LINE_ERROR,
  LINE_WARNING,
  getLineAtRow,
  getLineMarker,
  getVisibleRange,
  getWrapRowStarts,
  markSpans,
  stripLineMarker,
  type CiLogLines,
  type LogMatch
} from '../lib/ciLogView'

/** A request to bring a line into view; `seq` makes the same line a new request. `mark` outlines it. */
export interface LogJump {
  line: number
  seq: number
  mark: boolean
}

// Every line is LINE_H tall (a wrapped one a whole number of them), so where a
// line sits is arithmetic and only the lines in view are in the DOM. The
// sizes match .cil-line in styles.css.
const LINE_H = 20
const PAD_TOP = 6
const PAD_X = 12
const GUTTER = 56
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

function themeSpans(spans: AnsiSpan[]): AnsiSpan[] {
  return spans.map((s) => {
    const colour = s.style.color && THEME_COLOURS[s.style.color]
    return colour ? { ...s, style: { ...s.style, color: colour } } : s
  })
}

// Colour runs cached per line, so a scroll back does not parse a line twice.
const SPAN_CACHE_MAX = 4000

/**
 * The log's lines as a virtual list: the scroll area is as tall as the whole
 * log, and only the slice in view — plus a few lines either side — is drawn,
 * each line's colours parsed when it is drawn. A 50,000-line log costs what one
 * screen of it costs.
 */
export function CiLogLinesView({
  log,
  rows,
  wrap,
  query,
  current,
  stepStarts,
  jump,
  live,
  follow,
  onFollowChange,
  onTopLine,
  formatNumber
}: {
  log: CiLogLines
  /** The lines to draw, when filtered (errors and warnings only); null for all. */
  rows: number[] | null
  wrap: boolean
  query: string
  current: LogMatch | null
  /** Line → step name, where a step opens. */
  stepStarts: Map<number, string>
  jump: LogJump | null
  /** The job is still running: new lines may arrive. */
  live: boolean
  follow: boolean
  onFollowChange: (follow: boolean) => void
  onTopLine: (line: number) => void
  formatNumber: (n: number) => string
}): React.JSX.Element {
  const t = useT()
  const scrollRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLSpanElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [view, setView] = useState({ w: 0, h: 0 })
  const [charW, setCharW] = useState(7.2)
  const [focusLine, setFocusLine] = useState<number | null>(null)
  const [unseen, setUnseen] = useState(0)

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

  const count = rows ? rows.length : log.raw.length
  const lineAt = (k: number): number => (rows ? rows[k] : k)
  const cols = Math.max(20, Math.floor((view.w - PAD_X * 2 - GUTTER - GAP) / charW))
  const starts = useMemo(() => {
    if (!wrap) return null
    const lengths = new Int32Array(count)
    for (let k = 0; k < count; k++) lengths[k] = log.plain[rows ? rows[k] : k].length
    return getWrapRowStarts(lengths, cols)
  }, [wrap, cols, log, rows, count])
  // Unwrapped, the canvas is as wide as the longest line, so it scrolls sideways.
  const longest = useMemo(() => {
    if (wrap) return 0
    let max = 0
    for (let k = 0; k < count; k++) max = Math.max(max, log.plain[rows ? rows[k] : k].length)
    return max
  }, [wrap, log, rows, count])
  const totalRows = starts ? starts[count] : count
  const rowOf = (k: number): number => (starts ? starts[k] : k)

  /** The drawn index of `line`, or of the first drawn line after it when it is filtered out. */
  const indexOfLine = (line: number): number => {
    if (!rows) return Math.min(line, count - 1)
    let lo = 0
    let hi = rows.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (rows[mid] < line) lo = mid + 1
      else hi = mid
    }
    return Math.min(lo, rows.length - 1)
  }

  const scrollToIndex = (k: number, at: 'third' | 'top'): void => {
    const el = scrollRef.current
    if (!el || k < 0) return
    const top = PAD_TOP + rowOf(k) * LINE_H
    el.scrollTop = Math.max(0, at === 'top' ? top - PAD_TOP : top - el.clientHeight / 3)
    setScrollTop(el.scrollTop)
  }

  // A jump from the page: a step, an error, a match.
  useLayoutEffect(() => {
    if (!jump || count === 0) return
    scrollToIndex(indexOfLine(jump.line), 'third')
    setFocusLine(jump.mark ? jump.line : null)
    // Keyed on the request alone: a new filter or wrap must not repeat it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump])

  // Filtering or wrapping keeps the line at the top where it was.
  const topLineRef = useRef(0)
  const layoutKey = useRef({ rows, starts })
  useLayoutEffect(() => {
    if (layoutKey.current.rows === rows && layoutKey.current.starts === starts) return
    const rowsChanged = layoutKey.current.rows !== rows
    layoutKey.current = { rows, starts }
    if (!rowsChanged && !wrap) return
    scrollToIndex(indexOfLine(topLineRef.current), 'top')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, starts])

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
  }, [log, live, follow])

  const frame = useRef(0)
  const onScroll = (): void => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const el = scrollRef.current
      if (!el) return
      setScrollTop(el.scrollTop)
      if (!live) return
      const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - LINE_H
      // Scrolling up to read stops the jumping; coming back down picks it up again.
      if (!atEnd && follow) onFollowChange(false)
      else if (atEnd && !follow) {
        setUnseen(0)
        onFollowChange(true)
      }
    })
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const { first, last } = getVisibleRange(scrollTop, view.h, LINE_H, count, starts)

  // The line at the top of the view: the rail marks its step, E and search start from it.
  const topIndex = starts ? getLineAtRow(starts, Math.floor(scrollTop / LINE_H)) : Math.floor(scrollTop / LINE_H)
  const topLine = count > 0 ? lineAt(Math.min(count - 1, Math.max(0, topIndex))) : 0
  useEffect(() => {
    topLineRef.current = topLine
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
    const i = lineAt(k)
    const kind = log.kinds[i]
    const height = starts ? (starts[k + 1] - starts[k]) * LINE_H : LINE_H
    const stepName = stepStarts.get(i)
    const marker = getLineMarker(log.raw[i])
    const plain = log.plain[i]
    const isHead = stepName !== undefined && (marker === 'group' || marker === 'section' || plain.startsWith('⭐'))
    const cls =
      'cil-line' +
      (kind === LINE_ERROR ? ' err' : kind === LINE_WARNING ? ' warn' : '') +
      (marker === 'error' ? ' runner-err' : '') +
      (isHead ? ' head' : '') +
      (focusLine === i ? ' focus' : '')
    let text: React.ReactNode
    if (isHead) {
      // The step's name, then the command it ran, as the runner printed it.
      const cmd = plain.replace(/^(?:⭐ )?(?:Run |Starting: )/, '')
      text = (
        <span className="cil-text">
          <span aria-hidden="true">▾ </span>
          {stepName}
          {cmd && cmd !== stepName && <span className="cil-head-cmd">{cmd}</span>}
        </span>
      )
    } else {
      const spans = spansOf(i)
      const marked = query ? markSpans(spans, query, current && current.line === i ? current.nth : -1) : null
      text = (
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
      )
    }
    drawn.push(
      <div key={i} className={cls} style={{ top: PAD_TOP + rowOf(k) * LINE_H, height }}>
        <span className="cil-num">{formatNumber(i + 1)}</span>
        {text}
      </div>
    )
  }

  const width = wrap ? '100%' : `max(100%, ${Math.ceil(PAD_X * 2 + GUTTER + GAP + longest * charW + 8)}px)`

  return (
    <>
      <div ref={scrollRef} className={`cil-scroll${wrap ? ' cil-wrap' : ''}`} tabIndex={0} onScroll={onScroll}>
        <span ref={probeRef} className="cil-probe" aria-hidden="true">
          {'0'.repeat(100)}
        </span>
        <div className="cil-canvas" style={{ height: PAD_TOP * 2 + totalRows * LINE_H, width }}>
          {drawn}
        </div>
      </div>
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
