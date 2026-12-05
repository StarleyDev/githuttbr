import { useCallback, useEffect, useState } from 'react'
import { getSplitWeights, parsePaneWeights } from '../lib/paneSplit'

/**
 * The border between two stacked panes that share a height by weight. Drag it
 * to move height from one to the other; double-click to split them evenly
 * again. It measures its neighbours (previous and next sibling) when the drag
 * starts, so it works whatever sits around them.
 */
export function PaneSplitter({
  weights,
  onChange,
  label,
  className
}: {
  /** The upper and lower pane's weights. */
  weights: [number, number]
  onChange: (next: [number, number]) => void
  /** What it resizes, for screen readers. */
  label: string
  className?: string
}): React.JSX.Element {
  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return
      e.preventDefault()
      const handle = e.currentTarget
      const above = handle.previousElementSibling?.getBoundingClientRect().height ?? 0
      const below = handle.nextElementSibling?.getBoundingClientRect().height ?? 0
      const startY = e.clientY
      const start = weights
      handle.setPointerCapture(e.pointerId)
      document.body.classList.add('pane-splitting')
      const move = (ev: PointerEvent): void => onChange(getSplitWeights([above, below], start, ev.clientY - startY))
      const up = (): void => {
        document.body.classList.remove('pane-splitting')
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
    },
    [weights, onChange]
  )

  return (
    <div
      className={`pane-splitter${className ? ` ${className}` : ''}`}
      role="separator"
      aria-orientation="horizontal"
      aria-label={label}
      onPointerDown={onPointerDown}
      onDoubleClick={() => {
        const sum = weights[0] + weights[1]
        onChange([sum / 2, sum / 2])
      }}
    />
  )
}

/**
 * Pane weights kept in localStorage under `key`: a UI preference of this
 * machine, like a collapsed editor, not a setting that travels in an export.
 */
export function usePaneWeights(key: string): [Record<string, number>, (patch: Record<string, number>) => void] {
  const [weights, setWeights] = useState<Record<string, number>>(() => parsePaneWeights(localStorage.getItem(key)))
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(weights))
  }, [key, weights])
  const update = useCallback((patch: Record<string, number>) => setWeights((cur) => ({ ...cur, ...patch })), [])
  return [weights, update]
}
