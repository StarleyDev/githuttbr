import { useEffect, useState } from 'react'
import { CircleDot } from 'lucide-react'
import { hostingApi } from '../infrastructure/api'
import { useT } from '../i18n'
import { getLinkChange } from '../lib/linkChange'
import type { IssueItem } from '../lib/issueLink'
import type { LinkedIssue } from '../../../shared/issueLinks'
import type { PrLinkChange } from '../../../shared/types'
import { IssuePicker } from './IssuePicker'

type Tokens = Parameters<typeof hostingApi.getReferenceSummaries>[2]

/**
 * The titles of the issues a description links, read in one batch through the
 * hover card's reads. Until they arrive — or when the host will not show one —
 * the number stands alone.
 */
export function useIssueTitles(repoPath: string, remoteUrl: string, tokens: Tokens, ids: number[]): IssueItem[] {
  const key = ids.join(',')
  const [found, setFound] = useState<Record<number, IssueItem>>({})
  useEffect(() => {
    // Read back from `key`, so the effect depends on the ids' values, not on a new array each render.
    const wanted = key ? key.split(',').map(Number) : []
    if (!wanted.length) return
    let cancelled = false
    hostingApi
      .getReferenceSummaries(repoPath, remoteUrl, tokens, wanted.map((id) => ({ sigil: '#' as const, id })))
      .then(
        (all) => {
          if (cancelled) return
          const next: Record<number, IssueItem> = {}
          for (const s of all) if (s.available && s.title) next[s.id] = { id: s.id, title: s.title, ...(s.state ? { state: s.state } : {}) }
          setFound(next)
        },
        () => undefined
      )
    return () => {
      cancelled = true
    }
    // The tokens are memoized by the page, so only a switch of account reads again.
  }, [repoPath, remoteUrl, tokens, key])
  return ids.map((id) => found[id] ?? { id, title: '' })
}

/** The issues the pull request's description links, each with the word that links it. */
export function PrIssueLinksList({
  links,
  items,
  onOpen
}: {
  links: LinkedIssue[]
  items: IssueItem[]
  onOpen: (id: number) => void
}): React.JSX.Element {
  const t = useT()
  return (
    <ul className="prp-work-items">
      {links.map((l) => {
        const item = items.find((i) => i.id === l.id)
        return (
          <li key={l.id}>
            <button className="prp-link prp-work-item" onClick={() => onOpen(l.id)}>
              <CircleDot size={12} aria-hidden="true" />
              <span className="prp-work-item-id">{`#${l.id}` /* i18n-ignore issue reference */}</span>
              {item?.title && <span className="prp-work-item-title">{item.title}</span>}
            </button>
            <div className="prp-side-note">{t(l.keyword === 'closes' ? 'prPage.issueCloses' : 'prPage.issueRefs')}</div>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * The linked issues being edited in the sidebar. Only the difference is sent;
 * the host's own copy of the description is read again before the write.
 */
export function PrIssueLinksEditor({
  repoPath,
  remoteUrl,
  tokens,
  linked,
  closesNothing = false,
  busy,
  onSave,
  onClose
}: {
  repoPath: string
  remoteUrl: string
  tokens: Tokens
  linked: IssueItem[]
  /** The pull request is merged or closed and the repository writes Closes: a new line closes nothing now. */
  closesNothing?: boolean
  busy: boolean
  onSave: (change: PrLinkChange) => void
  onClose: () => void
}): React.JSX.Element {
  const t = useT()
  const [items, setItems] = useState<IssueItem[]>(linked)
  const [text, setText] = useState('')
  const change = getLinkChange(
    linked.map((i) => i.id),
    items.map((i) => i.id)
  )
  // Titles that arrived after the editor opened fill in the chips it started with.
  const shown = items.map((i) => (i.title ? i : (linked.find((l) => l.id === i.id) ?? i)))
  return (
    <div className="prp-meta-edit">
      <IssuePicker
        repoPath={repoPath}
        remoteUrl={remoteUrl}
        tokens={tokens}
        value={shown}
        onChange={setItems}
        text={text}
        onTextChange={setText}
        disabled={busy}
      />
      {text.trim() && <p className="prmeta-hint">{t('linkedItems.pendingHint')}</p>}
      {closesNothing && <p className="prmeta-hint">{t('prPage.issueClosesNothing')}</p>}
      <div className="prp-meta-actions">
        <button type="button" className="btn ghost small" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </button>
        <button
          type="button"
          className="btn primary small"
          onClick={() => (change ? onSave(change) : onClose())}
          disabled={busy || !change || !!text.trim()}
        >
          {t('common.save')}
        </button>
      </div>
    </div>
  )
}
