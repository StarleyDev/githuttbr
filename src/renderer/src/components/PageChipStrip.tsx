import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useUIStore, type MenuItem } from '../stores/ui'
import { useT, interp } from '../i18n'
import {
  getEdgeFades,
  getHiddenChips,
  getOverflowCount,
  getRevealDelta,
  type ChipOverflow,
  type Span
} from '../lib/chipStrip'

/** One page riding on a repository's tab, as the strip draws it. */
export interface PageChip {
  key: string
  /** The page's full name: tooltip, screen readers, the overflow list. */
  label: string
  /** The word beside the icon — "CI", "PRs", "#482". */
  short: string
  icon: React.ReactNode
  /** A pull request is drawn as a bordered pill of its own. */
  pr: boolean
  active: boolean
  /** A click on the chip: shows the page, or goes back to the repository when it is the one shown. */
  onToggle: () => void
  /** Shows the page, whatever is on screen — what the overflow list does. */
  onShow: () => void
  onClose: () => void
}

/** Air kept between a revealed chip and the strip's edge, so it does not land under the fade. */
const REVEAL_PAD = 14

const NONE: ChipOverflow = { before: [], after: [] }

const sameOverflow = (a: ChipOverflow, b: ChipOverflow): boolean =>
  a.before.join() === b.before.join() && a.after.join() === b.after.join()

const toSpan = (el: Element): Span => {
  const r = el.getBoundingClientRect()
  return { left: r.left, right: r.right }
}

/** Space / Enter on a role="button" span, the same as everywhere else. */
const keyActivate = (e: React.KeyboardEvent): void => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).click()
  }
}

const reducedMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/**
 * The pages a repository has open, as chips on its tab. With more than fit they
 * scroll sideways inside a capped width — the wheel scrolls them (see the
 * strip's wheel handler in TitleBar), the edges fade where chips are cut off,
 * and a "+N" at the end lists every page so the last one is never out of reach.
 */
export function PageChipStrip({ chips }: { chips: PageChip[] }): React.JSX.Element | null {
  const t = useT()
  const stripRef = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState<ChipOverflow>(NONE)

  const measure = useCallback((): void => {
    const strip = stripRef.current
    if (!strip) return
    const next = getHiddenChips(Array.from(strip.children).map(toSpan), toSpan(strip))
    setHidden((prev) => (sameOverflow(prev, next) ? prev : next))
  }, [])

  const reveal = useCallback((el: Element | null | undefined): void => {
    const strip = stripRef.current
    if (!strip || !el) return
    const delta = getRevealDelta(toSpan(el), toSpan(strip), REVEAL_PAD)
    if (delta) strip.scrollBy({ left: delta, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }, [])

  // A chip's ✕ opens on hover and a tab animates in, so the chips change width
  // without a re-render: observe them rather than measuring once.
  const chipKeys = chips.map((c) => c.key).join('|')
  useLayoutEffect(() => {
    const strip = stripRef.current
    if (!strip) return
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(strip)
    for (const child of Array.from(strip.children)) ro.observe(child)
    strip.addEventListener('scroll', measure, { passive: true })
    return () => {
      ro.disconnect()
      strip.removeEventListener('scroll', measure)
    }
  }, [chipKeys, measure])

  // The page on screen is always a chip you can see — opening the fifth PR from
  // the list must not leave its chip scrolled away behind the "+N".
  const activeIndex = chips.findIndex((c) => c.active)
  useEffect(() => {
    if (activeIndex >= 0) reveal(stripRef.current?.children[activeIndex])
  }, [activeIndex, chipKeys, reveal])

  if (chips.length === 0) return null

  const count = getOverflowCount(hidden)
  const fades = getEdgeFades(hidden)
  const activeHidden = hidden.before.includes(activeIndex) || hidden.after.includes(activeIndex)

  const openList = (e: React.MouseEvent<HTMLButtonElement>): void => {
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    const items: MenuItem[] = chips.map((c) => ({
      icon: c.icon,
      label: c.label,
      current: c.active,
      onClick: c.onShow,
      trailing: { label: interp(t('a11y.closeTab'), { name: c.label }), icon: <X size={12} />, onClick: c.onClose }
    }))
    useUIStore.getState().openContextMenu(r.left, r.bottom + 4, items)
  }

  return (
    <>
      <div
        ref={stripRef}
        className={`tab-page-strip ${fades.left ? 'fade-left' : ''} ${fades.right ? 'fade-right' : ''}`}
        // Tabbing onto a chip scrolls it into view: every page is reachable from the keyboard.
        onFocus={(e) => reveal((e.target as HTMLElement).closest('.tab-page-chip'))}
      >
        {chips.map((c) => (
          <span
            key={c.key}
            className={`tab-page-chip ${c.pr ? 'tab-page-chip-pr' : ''} ${c.active ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            title={c.label}
            aria-label={c.label}
            aria-current={c.active ? 'page' : undefined}
            onKeyDown={keyActivate}
            onClick={(e) => {
              e.stopPropagation()
              c.onToggle()
            }}
          >
            {c.icon}
            <span className="tab-page-num">{c.short}</span>
            <span
              className="tab-page-close"
              role="button"
              tabIndex={-1}
              aria-label={interp(t('a11y.closeTab'), { name: c.label })}
              onClick={(e) => {
                e.stopPropagation()
                c.onClose()
              }}
            >
              <X size={12} />
            </span>
          </span>
        ))}
      </div>
      {count > 0 && (
        <button
          className={`tab-page-more ${activeHidden ? 'has-active' : ''}`}
          aria-haspopup="menu"
          aria-label={interp(t('titlebar.morePages'), { count: String(count) })}
          title={interp(t('titlebar.morePages'), { count: String(count) })}
          onClick={openList}
          // The tab around it treats Enter as "select the tab"; this button's own click must win.
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
          }}
        >
          {interp(t('titlebar.morePagesShort'), { count: String(count) })}
        </button>
      )}
    </>
  )
}
