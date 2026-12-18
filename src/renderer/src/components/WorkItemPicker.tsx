import { Bug, ClipboardList } from 'lucide-react'
import { hostingApi } from '../infrastructure/api'
import { parseWorkItemId, type WorkItem } from '../lib/workItem'
import { useT } from '../i18n'
import { LinkedItemPicker } from './LinkedItemPicker'

/**
 * Azure Boards work items for a pull request, by number, looked up in the
 * organization of the repository's Azure remote.
 */
export function WorkItemPicker({
  repoPath,
  remoteUrl,
  azureToken,
  value,
  onChange,
  disabled = false,
  text,
  onTextChange
}: {
  repoPath: string
  remoteUrl: string
  azureToken: string | undefined
  value: WorkItem[]
  onChange: (next: WorkItem[]) => void
  disabled?: boolean
  text: string
  onTextChange: (text: string) => void
}): React.JSX.Element {
  const t = useT()
  return (
    <LinkedItemPicker<WorkItem>
      label={t('workItemPicker.add')}
      placeholder={t('workItemPicker.placeholder')}
      invalid={t('workItemPicker.invalid')}
      // i18n-ignore Azure Boards reference sigil
      prefix="AB#"
      value={value}
      onChange={onChange}
      parse={parseWorkItemId}
      lookUp={(id) => hostingApi.workItem(repoPath, remoteUrl, { azure: azureToken || undefined }, id)}
      icon={(w) => (/bug/i.test(w.type) ? <Bug size={12} aria-hidden="true" /> : <ClipboardList size={12} aria-hidden="true" />)}
      detail={(w) => [w.type, w.state].filter(Boolean).join(' · ')}
      disabled={disabled}
      text={text}
      onTextChange={onTextChange}
    />
  )
}
