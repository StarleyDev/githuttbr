import { useUIStore } from '../stores/ui'
import { useT } from '../i18n'
import { DETAILS_PANEL_BOUNDS, SIDE_PANES, getSidePaneWidth, type SidePaneId } from '../lib/sidePanes'
import { ResizeHandle } from './ResizeHandle'

/** The width a page's side column is drawn at, as last dragged (lib/sidePanes.ts). */
export function useSidePaneWidth(pane: SidePaneId): number {
  const stored = useUIStore((s) => s.layout.paneWidths?.[pane])
  return getSidePaneWidth(pane, stored)
}

/**
 * The bar between a side column and the page beside it. Dragging it stores the
 * width in the app layout, so every repository and every restart gets it back;
 * a double-click returns to the pane's default.
 */
export function SidePaneHandle({ pane }: { pane: SidePaneId }): React.JSX.Element {
  const t = useT()
  const width = useSidePaneWidth(pane)
  const { min, max, end } = SIDE_PANES[pane]
  const setWidth = (next: number | undefined): void => {
    const { layout, setLayout } = useUIStore.getState()
    const paneWidths = { ...layout.paneWidths }
    if (next === undefined) delete paneWidths[pane]
    else paneWidths[pane] = next
    setLayout({ paneWidths })
  }
  return (
    <ResizeHandle
      axis="x"
      className="side-pane-handle"
      value={width}
      min={min}
      max={max}
      invert={end}
      measure
      label={t('sidePane.resize')}
      onChange={setWidth}
      onReset={() => setWidth(undefined)}
    />
  )
}

/** The right panel's width (details, chat), shared with the columns that stand in for it. */
export function useDetailsPanelWidth(): number {
  return useUIStore((s) => s.layout.panelWidth)
}

/** The bar beside a column drawn at the right panel's width: dragging it resizes that panel too. */
export function DetailsPanelHandle(): React.JSX.Element {
  const t = useT()
  const width = useDetailsPanelWidth()
  return (
    <ResizeHandle
      axis="x"
      className="side-pane-handle"
      value={width}
      min={DETAILS_PANEL_BOUNDS.min}
      max={DETAILS_PANEL_BOUNDS.max}
      invert
      measure
      label={t('sidePane.resize')}
      onChange={(v) => useUIStore.getState().setLayout({ panelWidth: v })}
    />
  )
}
