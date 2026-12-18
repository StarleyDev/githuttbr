import { CircleDot } from 'lucide-react'
import { hostingApi } from '../infrastructure/api'
import { parseIssueNumber, type IssueItem } from '../lib/issueLink'
import { interp, useT, type TranslationKey } from '../i18n'
import { LinkedItemPicker } from './LinkedItemPicker'

type Tokens = Parameters<typeof hostingApi.getReferenceSummaries>[2]

/**
 * Issues for a pull request to link (GitHub, GitLab, Forgejo), by number,
 * looked up through the same reads as the `#12` hover card. A number that is
 * a pull request, or that the host will not show, is refused.
 */
export function IssuePicker({
  repoPath,
  remoteUrl,
  tokens,
  value,
  onChange,
  disabled = false,
  text,
  onTextChange
}: {
  repoPath: string
  remoteUrl: string
  tokens: Tokens
  value: IssueItem[]
  onChange: (next: IssueItem[]) => void
  disabled?: boolean
  text: string
  onTextChange: (text: string) => void
}): React.JSX.Element {
  const t = useT()
  return (
    <LinkedItemPicker<IssueItem>
      label={t('issuePicker.add')}
      placeholder={t('issuePicker.placeholder')}
      invalid={t('issuePicker.invalid')}
      // i18n-ignore issue reference sigil
      prefix="#"
      value={value}
      onChange={onChange}
      parse={parseIssueNumber}
      lookUp={(id) => lookUpIssue(repoPath, remoteUrl, tokens, id, t, interp)}
      icon={() => <CircleDot size={12} aria-hidden="true" />}
      detail={(i) => (i.state ? t(i.state === 'open' ? 'issuePicker.open' : 'issuePicker.closed') : '')}
      disabled={disabled}
      text={text}
      onTextChange={onTextChange}
    />
  )
}

/** Why an issue could not be read, as the picker says it: offline is not the same as no such issue. */
function getLookupFailureKey(reason: string | undefined): TranslationKey {
  if (reason === 'rateLimited') return 'issuePicker.rateLimited'
  if (reason === 'unreachable') return 'issuePicker.unreachable'
  return 'issuePicker.notFound'
}

/** Reads issue `id`, or throws with why it cannot be linked. */
export async function lookUpIssue(
  repoPath: string,
  remoteUrl: string,
  tokens: Tokens,
  id: number,
  t: ReturnType<typeof useT>,
  fill: typeof interp
): Promise<IssueItem> {
  const [s] = await hostingApi.getReferenceSummaries(repoPath, remoteUrl, tokens, [{ sigil: '#', id }])
  if (!s?.available || !s.title) throw new Error(t(getLookupFailureKey(s?.reason)))
  if (s.kind && s.kind !== 'issue') throw new Error(fill(t('issuePicker.notIssue'), { id: String(id) }))
  return { id, title: s.title, ...(s.state ? { state: s.state } : {}) }
}
