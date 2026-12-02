import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { getPersonColor } from '../lib/personColor'
import { useT, interp } from '../i18n'
import { TIMELINE_KINDS, thinTrack, type TimelineEvent } from '../lib/timeline'
import { timeAgo } from '../lib/timeAgo'

/** Dots closer than this are thinned; a selected dot is 14px wide. */
const DOT_GAP_PX = 9
/** A short sha is seven monospace characters at 10px, plus air. */
const LABEL_GAP_PX = 64
/** The track's dots and labels are inset this far on each side, so the end
 *  dots and their labels sit inside the bar rather than half outside it. */
const TRACK_INSET_PX = 28

/**
 * The Time Machine's scrubber: step buttons, the timelapse, a readout of the
 * point under the handle, the legend, and the track — coloured dots per kind of
 * point with a range input laid over them for dragging and the keyboard.
 *
 * With thousands of points the dots and labels are thinned to what fits
 * (lib/timeline.ts `thinTrack`); the range input still reaches every point.
 */
export function TimeMachineTrack({
  events,
  cursor,
  playing,
  onSelect,
  onStep,
  onTogglePlay
}: {
  events: TimelineEvent[]
  cursor: number
  playing: boolean
  onSelect: (index: number) => void
  onStep: (delta: number) => void
  onTogglePlay: () => void
}): React.JSX.Element {
  const t = useT()
  const event = events[cursor]
  const n = events.length

  // The track's width decides how many dots and labels fit.
  const trackRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(Math.max(0, el.clientWidth - TRACK_INSET_PX * 2)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const kinds = useMemo(() => events.map((e) => e.kind), [events])
  const dots = useMemo(() => (width ? thinTrack(kinds, width, DOT_GAP_PX, cursor) : []), [kinds, width, cursor])
  const labels = useMemo(() => (width ? thinTrack(kinds, width, LABEL_GAP_PX, cursor) : []), [kinds, width, cursor])
  const left = (i: number): string =>
    n <= 1 ? '50%' : `calc(${TRACK_INSET_PX}px + (100% - ${TRACK_INSET_PX * 2}px) * ${i / (n - 1)})`

  const ago = event ? timeAgo(event.date * 1000, Date.now()) : null
  const progress = n <= 1 ? 1 : cursor / (n - 1)

  return (
    <section className="tm-scrubber">
      <div className="tm-scrub-row">
        <div className="tm-transport">
          <button className="tm-btn" title={t('timeMachine.olderTitle')} disabled={cursor <= 0} onClick={() => onStep(-1)}>
            <ChevronLeft size={14} />
            <span>{t('timeMachine.previous')}</span>
          </button>
          <button
            className={`tm-btn tm-play ${playing ? 'on' : ''}`}
            aria-pressed={playing}
            disabled={n < 2}
            onClick={onTogglePlay}
          >
            {playing ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
            <span>{playing ? t('timeMachine.pause') : t('timeMachine.play')}</span>
          </button>
          <button className="tm-btn" title={t('timeMachine.newerTitle')} disabled={cursor >= n - 1} onClick={() => onStep(1)}>
            <span>{t('timeMachine.next')}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        {event && (
          <div className="tm-readout">
            <span className="tm-readout-ref">{event.ref || event.shortSha}</span>
            <span className="tm-readout-date">{new Date(event.date * 1000).toLocaleString()}</span>
            {ago && <span className="tm-readout-ago">({interp(t(ago.key), { n: ago.n })})</span>}
            {event.author && (
              <>
                <span className="tm-readout-sep">•</span>
                <span className="tm-readout-author">
                  <span className="tm-avatar" style={{ background: getPersonColor(event.author) }} aria-hidden>
                    {event.author.slice(0, 1).toUpperCase()}
                  </span>
                  {event.author}
                </span>
              </>
            )}
          </div>
        )}

        <div className="tm-legend">
          {TIMELINE_KINDS.map((k) => (
            <span key={k.kind} className="tm-legend-item">
              <span className={`tm-dot-swatch kind-${k.kind}`} />
              {t(k.labelKey)}
            </span>
          ))}
        </div>
      </div>

      <div className="tm-track" ref={trackRef}>
        <div className="tm-track-line" style={{ insetInline: TRACK_INSET_PX }}>
          <div className="tm-track-fill" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="tm-track-dots" aria-hidden>
          {dots.map((i) => (
            <span
              key={events[i].id}
              className={`tm-track-dot kind-${events[i].kind} ${i === cursor ? 'selected' : ''}`}
              style={{ insetInlineStart: left(i) }}
            />
          ))}
        </div>
        <input
          className="tm-range"
          type="range"
          min={0}
          max={Math.max(0, n - 1)}
          value={cursor}
          aria-label={t('timeMachine.trackLabel')}
          aria-valuetext={event ? `${event.ref || event.shortSha} ${event.subject}` : undefined}
          onChange={(e) => onSelect(Number(e.target.value))}
          // The range input already steps on ←/→; owning the keys keeps one
          // step per press and lets Home/End reach the ends of the track.
          onKeyDown={(e) => {
            // ⇧ walks ten at a time, as it always has here.
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onStep(e.shiftKey ? -10 : -1)
            else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onStep(e.shiftKey ? 10 : 1)
            else if (e.key === 'Home') onSelect(0)
            else if (e.key === 'End') onSelect(n - 1)
            else return
            e.preventDefault()
          }}
        />
      </div>
      <div className="tm-ticks">
        {labels.map((i) => (
          <button
            key={events[i].id}
            className={`tm-tick ${i === cursor ? 'selected' : ''}`}
            style={{ insetInlineStart: left(i) }}
            tabIndex={-1}
            onClick={() => onSelect(i)}
          >
            {events[i].shortSha}
          </button>
        ))}
      </div>
    </section>
  )
}
