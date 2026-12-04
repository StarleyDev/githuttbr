import { SidePaneHandle, useSidePaneWidth } from './SidePaneHandle'

/** The DOM id the title bar draws its tab strip into when tabs sit on the left. */
export const VERTICAL_TABS_SLOT = 'vertical-tabs-slot'

/**
 * Tabs on the left: an empty column the title bar's own strip is portalled
 * into, so groups, drag and drop and every tab menu behave as they do on top.
 * Resizable, starting at its narrowest.
 */
export function VerticalTabsColumn(): React.JSX.Element {
  const width = useSidePaneWidth('verticalTabs')
  return (
    <>
      <aside className="vtabs-col" style={{ width }}>
        <div id={VERTICAL_TABS_SLOT} className="vtabs-slot" />
      </aside>
      <SidePaneHandle pane="verticalTabs" />
    </>
  )
}
