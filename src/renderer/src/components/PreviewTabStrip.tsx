import type { AppSettings } from '../../../shared/types'
import { getPreviewGroup } from '../lib/appearancePreview'
import { DEFAULT_GROUP_COLOR } from '../lib/repositoryMenu'

// Enough lone tabs to crowd the strip: only then do Fit and Fixed differ.
const CROWD = ['blog', 'infra', 'design', 'website', 'scripts', 'mobile']

/** The live preview's repository tabs: one group and the tabs beside it, across the top or in a column. */
export function PreviewTabStrip({ settings, crowded }: { settings: AppSettings; crowded: boolean }): React.JSX.Element {
  const vertical = settings.tabsPosition === 'left'
  const group = getPreviewGroup(settings)
  const layout = vertical ? 'vertical' : settings.tabSizing === 'fit' ? 'fit' : ''
  return (
    <div className={`ap-tabs ${layout}`}>
      <span className="ap-tab-group" style={{ background: DEFAULT_GROUP_COLOR }}>
        {/* i18n-ignore sample group name */}
        Shop{group.hidden > 0 && ` (+${group.hidden})`}
      </span>
      {group.tabs.map((tab, i) => (
        <span key={tab.path} className={`ap-tab ${i === 0 ? 'active' : ''}`}>
          {tab.label}
        </span>
      ))}
      {['notes', ...(crowded ? CROWD : [])].map((name) => (
        <span key={name} className="ap-tab">
          {name}
        </span>
      ))}
    </div>
  )
}
