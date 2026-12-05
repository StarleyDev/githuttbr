/**
 * Stacked panes that share a height by weight (`flex-grow`), and the splitter
 * between two of them. Pure: the component measures, this decides.
 *
 * Only the two neighbours of a splitter change, and their combined weight is
 * kept, so dragging one border never moves the others.
 */

/** A pane never shrinks below this, in pixels: its header row and a line of content. */
export const PANE_MIN_PX = 56

/**
 * The two neighbours' new weights after a drag. `heights` are their drawn sizes
 * when the drag started, `weights` their weights then, `delta` how far the
 * pointer moved (down is positive: the upper pane grows).
 */
export function getSplitWeights(
  heights: [number, number],
  weights: [number, number],
  delta: number,
  minPx: number = PANE_MIN_PX
): [number, number] {
  const total = heights[0] + heights[1]
  const sum = weights[0] + weights[1]
  if (total <= 0 || sum <= 0) return weights
  // Too short for both minimums: split evenly rather than overflow either.
  const floor = Math.min(minPx, total / 2)
  const upper = Math.min(total - floor, Math.max(floor, heights[0] + delta))
  const a = (sum * upper) / total
  return [round(a), round(sum - a)]
}

/** Weights as stored: a few decimals are plenty, and keep the settings file readable. */
function round(n: number): number {
  return Math.round(n * 1000) / 1000
}

/** A stored weight read back: anything not a positive finite number is the default, 1. */
export function getPaneWeight(weights: Record<string, number> | undefined, id: string): number {
  const w = weights?.[id]
  return typeof w === 'number' && Number.isFinite(w) && w > 0 ? w : 1
}

/** Read a weights map from localStorage, tolerating anything a hand edit or an old build left there. */
export function parsePaneWeights(raw: string | null): Record<string, number> {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: Record<string, number> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = v
    }
    return out
  } catch {
    return {}
  }
}
