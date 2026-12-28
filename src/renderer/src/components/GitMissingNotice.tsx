import { useEffect, useState } from 'react'
import { Copy, Download, Loader2, RefreshCw, Stethoscope, X, XCircle } from 'lucide-react'
import { envApi, shellApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useRepoStore } from '../stores/repo'
import { useT, t as tNow, interp } from '../i18n'
import { openSettings } from '../lib/openSettings'

const DOWNLOAD_URL = 'https://git-scm.com/downloads'

/**
 * GitHuttBr runs the system's git and ships none of its own. Without one on
 * PATH every action fails with a bare `spawn git ENOENT`, so start-up asks once
 * and, when git is missing, says so across the top of the window with the way
 * to install it. "Check again" works without a restart: on Windows, main reads
 * the live PATH back from the registry (main/windowsPath.ts).
 */
export function GitMissingNotice(): React.JSX.Element | null {
  const t = useT()
  const [fix, setFix] = useState<string | null | undefined>(undefined)
  const [dismissed, setDismissed] = useState(false)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    let live = true
    envApi
      .checkGit()
      .then((c) => {
        if (live && c.status === 'fail') setFix(c.fix ?? null)
      })
      // The probe itself failing says nothing about git; stay quiet.
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])

  if (fix === undefined || dismissed) return null

  const recheck = async (): Promise<void> => {
    setChecking(true)
    const c = await envApi.checkGit().catch(() => null)
    setChecking(false)
    const ui = useUIStore.getState()
    if (!c || c.status === 'fail') {
      ui.toast('error', tNow('gitMissing.stillMissing'))
      return
    }
    setFix(undefined)
    ui.toast('success', interp(tNow('gitMissing.found'), { version: c.actual ?? '' }))
    // Whatever opened while git was missing loaded nothing; read it all again.
    const repo = useRepoStore.getState()
    for (const path of Object.keys(repo.repos)) void repo.refresh(path)
  }

  const copyFix = (cmd: string): void => {
    void navigator.clipboard.writeText(cmd)
    useUIStore.getState().toast('success', tNow('env.fixCopied'))
  }

  return (
    <div className="rollback-band git-missing-band" role="alert">
      <XCircle size={14} />
      <span>{t('gitMissing.text')}</span>
      {fix && (
        <span className="env-check-fix">
          <code>{fix}</code>
          <button className="btn ghost small" type="button" title={t('env.copyFix')} onClick={() => copyFix(fix)}>
            <Copy size={12} />
          </button>
        </span>
      )}
      <button className="btn ghost small" type="button" onClick={() => void shellApi.openExternal(DOWNLOAD_URL)}>
        <Download size={12} /> {t('gitMissing.download')}
      </button>
      <button className="btn ghost small" type="button" disabled={checking} onClick={() => void recheck()}>
        {checking ? <Loader2 size={12} className="spin" /> : <RefreshCw size={12} />} {t('env.recheck')}
      </button>
      <button
        className="btn ghost small"
        type="button"
        onClick={() => openSettings('environment')}
      >
        <Stethoscope size={12} /> {t('settings.environment')}
      </button>
      <button
        className="rollback-band-close"
        type="button"
        title={t('common.close')}
        aria-label={t('common.close')}
        onClick={() => setDismissed(true)}
      >
        <X size={14} />
      </button>
    </div>
  )
}
