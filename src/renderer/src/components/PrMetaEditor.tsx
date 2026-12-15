import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { hostingApi } from '../infrastructure/api'
import { interp, useT } from '../i18n'
import { editItems, currentItems, getItemNames, getLostVerdicts, getPrMetaChange } from '../lib/prMetaEdit'
import { freeEntry, getPickerPlaceholder, NO_PICKS, pickerCacheKey, prPickerCache, withPendingText } from '../lib/prPicker'
import { useSettingsStore } from '../stores/settings'
import { useUIStore } from '../stores/ui'
import { getBoundProfileId } from '../../../shared/repoPathKey'
import type { PrMetaChange, PrMetaField, PrMetaPicks, PrPickerOptions } from '../../../shared/types'
import { PrMetaPicker } from './PrMetaPicker'

/** The host's tokens, one slot per provider, as the PR page sends them. */
type Tokens = Parameters<typeof hostingApi.getPrMeta>[2]

/** The people or labels of one edit, for the toast: the picker knows them by name, the host by id. */
export type SaveMetaChange = (change: PrMetaChange, getNames: (ids: string[]) => string) => void

/**
 * One field of an open pull request being edited in the sidebar: what is on it
 * as removable chips, and the create dialog's picker to add more. What is on it
 * is read again from the host, because the edit needs the host's ids.
 */
export function PrMetaEditor({
  repoPath,
  remoteUrl,
  tokens,
  number,
  field,
  label,
  busy,
  onSave,
  onClose
}: {
  repoPath: string
  remoteUrl: string
  tokens: Tokens
  number: number
  field: PrMetaField
  label: string
  busy: boolean
  onSave: SaveMetaChange
  onClose: () => void
}): React.JSX.Element {
  const t = useT()
  const profileId = useSettingsStore((s) => s.activeProfile().id)
  const boundProfileId = useSettingsStore((s) => getBoundProfileId(s.settings.repoProfiles, repoPath))
  const [now, setNow] = useState<PrMetaPicks | null>(null)
  const [options, setOptions] = useState<PrPickerOptions | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [text, setText] = useState('')
  const tokensRef = useRef(tokens)
  tokensRef.current = tokens
  // Another account's lists and ids must not be served to this one: a new key reads again.
  const cacheKey = pickerCacheKey(repoPath, remoteUrl, [profileId, boundProfileId], tokens)

  useEffect(() => {
    let cancelled = false
    setNow(null)
    setOptions(null)
    setError(null)
    setText('')
    Promise.all([
      hostingApi.getPrMeta(repoPath, remoteUrl, tokensRef.current, number),
      prPickerCache.get(cacheKey, () => hostingApi.prPickerOptions(repoPath, remoteUrl, tokensRef.current))
    ]).then(
      ([picks, choices]) => {
        if (cancelled) return
        setNow(picks)
        setOptions(choices)
        setPicked(currentItems(picks, field).map((i) => i.id))
      },
      (err: unknown) => !cancelled && setError(err instanceof Error ? err.message : String(err))
    )
    return () => {
      cancelled = true
    }
  }, [cacheKey, repoPath, remoteUrl, number, field])

  if (error) {
    return (
      <div className="prp-meta-edit">
        <div className="prp-side-note prp-warn">{error}</div>
        <div className="prp-meta-actions">
          <button type="button" className="btn ghost small" onClick={onClose}>
            {t('common.cancel')}
          </button>
        </div>
      </div>
    )
  }
  if (!now || !options) {
    return (
      <div className="prmeta-status" role="status">
        <Loader2 size={12} className="spin" aria-hidden="true" /> {t('prPage.metaLoading')}
      </div>
    )
  }

  const items = editItems(options, now, field)
  const before = currentItems(now, field).map((i) => i.id)
  // What was typed but never confirmed with Enter counts, as in the create dialog.
  const choices: PrPickerOptions = { ...options, ...(field === 'labels' ? {} : { [field]: items.map((i) => ({ id: i.id, login: i.primary })) }) }
  const after = withPendingText(choices, { ...NO_PICKS, [field]: picked }, { [field]: text })[field]
  const change = getPrMetaChange(field, before, after)
  const getNames = (ids: string[]): string => getItemNames(items, ids)

  const save = (): void => {
    if (!change) return onClose()
    const lost = getLostVerdicts(now, change)
    if (!lost.length) return onSave(change, getNames)
    const names = getNames(lost)
    useUIStore.getState().openDialog({
      kind: 'confirm',
      title: t('prPage.removeAnsweredTitle'),
      message: interp(t('prPage.removeAnsweredMessage'), { names }),
      highlight: [names],
      danger: true,
      confirmLabel: t('prPage.removeAnsweredConfirm'),
      onConfirm: () => onSave(change, getNames)
    })
  }

  return (
    <div className="prp-meta-edit">
      <PrMetaPicker
        label={label}
        items={items}
        value={picked}
        onChange={setPicked}
        placeholder={t(getPickerPlaceholder(options, field))}
        placeholderAlways
        failed={options.failed.includes(field)}
        failedHint={t('prPage.metaListFailed')}
        partial={!!options.partial?.includes(field)}
        allowFree={freeEntry(options, field)}
        people={field !== 'labels'}
        text={text}
        onTextChange={setText}
      />
      <div className="prp-meta-actions">
        <button type="button" className="btn ghost small" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </button>
        <button type="button" className="btn primary small" onClick={save} disabled={busy || !change}>
          {t('common.save')}
        </button>
      </div>
    </div>
  )
}
