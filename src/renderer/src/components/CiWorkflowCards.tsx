import { useEffect, useRef } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { interp, useT } from '../i18n'
import { getPassRateTone, type WorkflowSummary } from '../lib/ciRunsOverview'
import { timeAgo } from '../lib/timeAgo'
import { DRAG_THRESHOLD, getEdgeScrollSpeed, getWheelScroll } from '../lib/chipStrip'
import { sayDuration } from './CiRunBits'

/**
 * A full-width band above the runs: one compact card per workflow — its pass rate over
 * its last ten finished runs, those runs as squares (the newest on the right),
 * its average time and its slowest job or how its last run went. A click sets
 * the Workflow filter; a second click clears it. The section folds away to
 * give the list its room.
 */
export function CiWorkflowCards({
  workflows,
  selected,
  now,
  open,
  onToggleOpen,
  onSelect
}: {
  workflows: WorkflowSummary[]
  selected: string | null
  now: number
  open: boolean
  onToggleOpen: () => void
  onSelect: (key: string) => void
}): React.JSX.Element {
  const t = useT()
  const stripRef = useStripScroll(open)
  return (
    <section className="cis-wf">
      <button className="cis-wf-head" aria-expanded={open} onClick={onToggleOpen}>
        {open ? <ChevronDown size={12} aria-hidden="true" /> : <ChevronRight size={12} aria-hidden="true" />}
        <span className="cis-caption">{t('ciRuns.workflows')}</span>
        <span className="cis-wf-count">{workflows.length}</span>
      </button>
      {open && (
        <div ref={stripRef} className="cis-wf-strip" role="group" aria-label={t('ciRuns.workflows')}>
          {workflows.map((w) => {
            const name = w.name || t('ciRuns.unnamedWorkflow')
            const note = w.note
            const noteText = !note
              ? null
              : note.kind === 'slowest'
                ? interp(t('ciRuns.slowestJob'), { job: note.job })
                : note.kind === 'cancelled'
                  ? t('ciRuns.lastRunCancelled')
                  : note.kind === 'failed'
                    ? t('ciRuns.lastRunFailed')
                    : (() => {
                        const ago = timeAgo(note.at, now)
                        return ago ? interp(t('ciRuns.lastRunAgo'), { ago: interp(t(ago.key), { n: ago.n }) }) : null
                      })()
            const average = w.averageMs !== null ? interp(t('ciRuns.averageTime'), { duration: sayDuration(w.averageMs) }) : null
            return (
              <button
                key={w.key}
                className={`cis-wf-card${selected === w.key ? ' active' : ''}`}
                aria-pressed={selected === w.key}
                title={interp(t('ciRuns.filterByWorkflow'), { workflow: name })}
                onClick={() => onSelect(w.key)}
              >
                <span className="cis-wf-top">
                  <b className="cis-wf-name">{name}</b>
                  <span className="ci-runs-spacer" />
                  {w.passRate !== null && (
                    <span className={`cis-wf-rate ${getPassRateTone(w.passRate)}`}>
                      {interp(t('ciRuns.passRate'), { rate: String(w.passRate) })}
                    </span>
                  )}
                </span>
                <span
                  className="cis-wf-squares"
                  role="img"
                  aria-label={interp(t('ciRuns.recentRuns'), {
                    count: String(w.recent.length),
                    passed: String(w.passed),
                    failed: String(w.failed)
                  })}
                >
                  {w.recent.map((square, i) => (
                    <span key={i} className={`cis-wf-square ${square}`} />
                  ))}
                </span>
                {(average || noteText) && (
                  <span className="cis-wf-foot">
                    {average && <span>{average}</span>}
                    {noteText && <span>{noteText}</span>}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

const reducedMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/**
 * The strip of cards scrolls three ways besides its scrollbar: drag it with the
 * mouse (a drag never counts as a click on the card under it), turn the wheel,
 * or rest the pointer near an edge with cards hidden behind it. The edge glide
 * is off under reduced motion; dragging and the wheel are not motion.
 */
function useStripScroll(open: boolean): React.RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = ref.current
    if (!strip) return
    let drag: { x: number; left: number; moved: boolean } | null = null
    let justDragged = false
    let pointerX: number | null = null
    let frame = 0

    const room = (): { left: boolean; right: boolean } => ({
      left: strip.scrollLeft > 1,
      right: strip.scrollWidth - strip.clientWidth - strip.scrollLeft > 1
    })
    const glide = (): void => {
      frame = 0
      if (pointerX === null || drag) return
      const r = strip.getBoundingClientRect()
      const { left, right } = room()
      const speed = getEdgeScrollSpeed(pointerX, { left: r.left, right: r.right }, left, right)
      if (!speed) return
      strip.scrollLeft += speed
      frame = requestAnimationFrame(glide)
    }

    const onDown = (e: PointerEvent): void => {
      if (e.button !== 0 || e.pointerType !== 'mouse') return
      drag = { x: e.clientX, left: strip.scrollLeft, moved: false }
    }
    const onMove = (e: PointerEvent): void => {
      if (drag) {
        const dx = e.clientX - drag.x
        if (!drag.moved && Math.abs(dx) < DRAG_THRESHOLD) return
        drag.moved = true
        strip.classList.add('dragging')
        strip.scrollLeft = drag.left - dx
        return
      }
      if (e.target instanceof Node && !strip.contains(e.target)) return
      pointerX = e.clientX
      if (!frame && !reducedMotion()) frame = requestAnimationFrame(glide)
    }
    const onUp = (): void => {
      if (drag?.moved) {
        justDragged = true
        // The click that ends a drag fires right after this; let it pass after.
        setTimeout(() => (justDragged = false), 0)
      }
      drag = null
      strip.classList.remove('dragging')
    }
    const onClick = (e: MouseEvent): void => {
      if (!justDragged) return
      e.preventDefault()
      e.stopPropagation()
    }
    const onLeave = (): void => {
      pointerX = null
    }
    const onWheel = (e: WheelEvent): void => {
      const d = getWheelScroll(e.deltaX, e.deltaY, e.deltaMode)
      const { left, right } = room()
      if (!d || (d > 0 && !right) || (d < 0 && !left)) return
      e.preventDefault()
      strip.scrollBy({ left: d, behavior: reducedMotion() ? 'auto' : 'smooth' })
    }

    strip.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    strip.addEventListener('click', onClick, true)
    strip.addEventListener('pointerleave', onLeave)
    strip.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      cancelAnimationFrame(frame)
      strip.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      strip.removeEventListener('click', onClick, true)
      strip.removeEventListener('pointerleave', onLeave)
      strip.removeEventListener('wheel', onWheel)
    }
  }, [open])
  return ref
}
