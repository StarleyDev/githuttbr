import { useEffect, useState } from 'react'
import { Bug, Download, LifeBuoy } from 'lucide-react'
import { useT, interp } from '../i18n'
import { useSettingsStore } from '../stores/settings'
import { useUpdatesStore, hasPendingUpdate } from '../stores/updates'
import { rollbackApi, shellApi } from '../infrastructure/api'
import { AUTHOR_NAME, AUTHOR_URL, SUPPORT_URL, WEBHUTTBR_URL } from '../../../shared/brand'
import { APP_ISSUES_NEW_URL } from '../../../shared/appRepo'
import webhuttbrMark from '../assets/webhuttbr-mark.png'
// Bundled, not fetched from GitHub: a bar on every screen would otherwise tell
// GitHub each time someone opens the app — and it shows offline too.
import authorAvatar from '../assets/author-avatar.png'

// The version cannot change while the app runs: ask main once, not on every
// screen switch that remounts the bar.
let versionPromise: Promise<string> | null = null
const getAppVersion = (): Promise<string> =>
  (versionPromise ??= rollbackApi.appVersion().catch((e: unknown) => {
    // A failed answer is not cached: the next mount asks again.
    versionPromise = null
    throw e
  }))

/**
 * The app's half of the status bar — support, credit, help, issues, version,
 * update — which belongs to the app rather than to a repository, so it stays
 * on every screen: the repository view, mission control, the launcher, pages.
 * Renders nothing until the version is known, so the bar never flickers in
 * half-built. `separated` opens with a divider, for a bar with items before it.
 */
export function StatusBarAppLinks({ separated = false }: { separated?: boolean }): React.JSX.Element | null {
  const t = useT()
  const [appVersion, setAppVersion] = useState('')
  const updateStatus = useUpdatesStore((s) => s.status)
  const updateInfo = useUpdatesStore((s) => s.info)
  const revealUpdate = useUpdatesStore((s) => s.reveal)
  const skippedUpdateVersion = useSettingsStore((s) => s.settings.skippedUpdateVersion)
  const versionRollback = useSettingsStore((s) => s.settings.versionRollback)
  const pendingUpdate = hasPendingUpdate(
    { status: updateStatus, info: updateInfo } as never,
    skippedUpdateVersion,
    versionRollback
  )

  useEffect(() => {
    void getAppVersion().then(setAppVersion, () => {})
  }, [])

  if (!appVersion) return null
  return (
    <>
      {separated && <span className="status-sep" />}
      {/* The coffee pill, the sister project and the author's credit, as in WebHuttBr's status bar. */}
      <button className="status-coffee-btn" title={t('app.buyCoffeeTitle')} onClick={() => void shellApi.openExternal(SUPPORT_URL)}>
        {/* i18n-ignore emoji only; the words follow in their own span, hidden on a narrow bar */}
        ☕ <span className="status-coffee-label">{t('app.buyCoffee')}</span>
      </button>
      <button
        className="status-webhuttbr-btn"
        title={t('app.webhuttbrTitle')}
        onClick={() => void shellApi.openExternal(WEBHUTTBR_URL)}
      >
        <img src={webhuttbrMark} alt="" width={14} height={14} draggable={false} />
        {/* i18n-ignore product name; one element so the gap cannot split it */}
        <span className="status-webhuttbr-name">Web<span>HuttBr</span></span>
      </button>
      <button className="status-madeby-btn" title={`${AUTHOR_NAME} — ${AUTHOR_URL}`} onClick={() => void shellApi.openExternal(AUTHOR_URL)}>
        {/* Decorative: the name is in the text beside it, or in the tooltip when that folds away. */}
        <img src={authorAvatar} alt="" draggable={false} />
        <span>{t('app.madeBy')}</span>
      </button>
      <span className="status-sep" />
      <button
        className="status-issue-btn"
        data-tone="ref"
        title={t('help.title')}
        onClick={() => useSettingsStore.getState().openHelpPage()}
      >
        <LifeBuoy size={12} />
        <span>{t('help.open')}</span>
      </button>
      <span className="status-sep" />
      <button
        className="status-issue-btn"
        data-tone="guard"
        title={t('app.reportIssueTitle')}
        onClick={() => void shellApi.openExternal(APP_ISSUES_NEW_URL)}
      >
        <Bug size={12} />
        <span>{t('app.reportIssue')}</span>
      </button>
      <span className="status-sep" />
      <button
        className="status-version status-version-btn"
        title={t('app.viewChangelog')}
        onClick={() => useSettingsStore.getState().openPageTab({ type: 'changelog' })}
      >
        v{appVersion}
      </button>
      {pendingUpdate && updateInfo && (
        <button
          className="status-update-badge"
          title={interp(t('app.updateAvailable'), { version: updateInfo.version })}
          onClick={revealUpdate}
        >
          <Download size={12} />
          <span className="status-update-dot" />
        </button>
      )}
    </>
  )
}
