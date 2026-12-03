import { ArrowLeft } from 'lucide-react'
import { useT } from '../i18n'
import type { LauncherBackTarget } from '../stores/ui'
import { openLauncher } from '../launcherNav'

/** The way back to Open repository from a dialog it opened (Clone, Create,
 *  New group, Scanned repositories): the screen behind it, or the group's page. */
export function LauncherBack({ target }: { target: LauncherBackTarget }): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      className="icon-btn launcher-back"
      title={t('launcher.back')}
      aria-label={t('launcher.back')}
      onClick={() => openLauncher(target.groupId)}
    >
      <ArrowLeft size={16} />
    </button>
  )
}
