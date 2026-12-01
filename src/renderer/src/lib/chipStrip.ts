/**
 * Geometry for a strip of chips that scrolls sideways inside a fixed width —
 * the page chips a repository's tab carries. Pure: the component measures the
 * chips (their left/right edges, in the same coordinates as the strip's own
 * edges) and asks here what is hidden, how many, and how far to scroll.
 *
 * Everything works in physical pixels left to right, so it reads the same in an
 * RTL layout: `getBoundingClientRect` is physical there too.
 */

export interface Span {
  left: number
  right: number
}

/** A chip clipped by less than this still counts as shown: subpixel layout
 *  leaves fractions that would otherwise flicker the "+N" on and off. */
const SLACK = 1

export interface ChipOverflow {
  /** Indices of chips cut off past the strip's left edge. */
  before: number[]
  /** Indices of chips cut off past the strip's right edge. */
  after: number[]
}

/** Which chips are not fully inside the strip, by side. */
export function getHiddenChips(chips: readonly Span[], view: Span): ChipOverflow {
  const before: number[] = []
  const after: number[] = []
  chips.forEach((c, i) => {
    if (c.left < view.left - SLACK) before.push(i)
    else if (c.right > view.right + SLACK) after.push(i)
  })
  return { before, after }
}

/** How many chips the "+N" button stands for: every one not fully in view. */
export function getOverflowCount(hidden: ChipOverflow): number {
  return hidden.before.length + hidden.after.length
}

/** Which edges fade, telling the user there is more to scroll to. */
export function getEdgeFades(hidden: ChipOverflow): { left: boolean; right: boolean } {
  return { left: hidden.before.length > 0, right: hidden.after.length > 0 }
}

/**
 * How far to scroll (positive = towards the right) so `chip` sits wholly inside
 * the strip, with `pad` pixels of air so it does not land flush under a fade.
 * Zero when it is already in view. A chip wider than the strip lines up its
 * left edge — its icon and label are what identify it.
 */
export function getRevealDelta(chip: Span, view: Span, pad = 0): number {
  const width = view.right - view.left
  if (chip.right - chip.left + pad * 2 >= width) return chip.left - view.left
  if (chip.left < view.left + pad) return chip.left - (view.left + pad)
  if (chip.right > view.right - pad) return chip.right - (view.right - pad)
  return 0
}

/**
 * The sideways distance a wheel event should scroll the strip. A trackpad's
 * horizontal swipe is used as is; a mouse wheel's vertical turn becomes
 * horizontal, since the strip has nothing to scroll vertically. Line-mode
 * deltas (Firefox-style, `deltaMode` 1) are converted to pixels.
 */
export function getWheelScroll(deltaX: number, deltaY: number, deltaMode = 0): number {
  const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY
  return delta * (deltaMode === 1 ? 33 : 1)
}

/** How far a press must travel before it is a drag rather than a click. */
export const DRAG_THRESHOLD = 4

/**
 * Pixels per frame to scroll a horizontal strip while the pointer rests near
 * one of its edges: 0 in the middle, growing toward `max` at the very edge,
 * negative on the left. Only an edge with something hidden behind it scrolls.
 */
export function getEdgeScrollSpeed(
  pointerX: number,
  view: Span,
  canLeft: boolean,
  canRight: boolean,
  zone = 56,
  max = 9
): number {
  const fromLeft = pointerX - view.left
  const fromRight = view.right - pointerX
  if (fromLeft < 0 || fromRight < 0) return 0
  if (canRight && fromRight < zone) return Math.ceil(max * (1 - fromRight / zone))
  if (canLeft && fromLeft < zone) return -Math.ceil(max * (1 - fromLeft / zone))
  return 0
}
