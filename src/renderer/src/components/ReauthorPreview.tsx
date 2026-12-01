import { useEffect, useState } from 'react'
import { ArrowRight, GitCommitHorizontal, Loader2, Pencil, TriangleAlert, UserRound } from 'lucide-react'
import type { UnpushedCommit } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useUIStore } from '../stores/ui'
import { useT, interp } from '../i18n'
import type { CommitIdentity } from '../lib/repoProfile'

/**
 * The body of the re-author confirm: which e-mail the commits carry now, which
 * one they will carry and the profile it comes from, and the commits that
 * change. The e-mail going in is the whole question — a profile still holding
 * the refused address would be refused again.
 */
export function ReauthorPreview({
  repoPath,
  branch,
  who
}: {
  repoPath: string
  branch: string
  who: CommitIdentity
}): React.JSX.Element {
  const t = useT()
  const [data, setData] = useState<{ commits: UnpushedCommit[]; total: number } | null>(null)
  useEffect(() => {
    let live = true
    gitApi.listUnpushedCommits(repoPath).then(
      (r) => live && setData(r),
      () => live && setData({ commits: [], total: 0 })
    )
    return () => {
      live = false
    }
  }, [repoPath])

  // Every e-mail the host sees on these commits, author and committer alike.
  const before = [...new Set((data?.commits ?? []).flatMap((c) => [c.authorEmail, c.committerEmail]).filter(Boolean))]
  const unchanged = !!data && before.length > 0 && before.every((e) => e.toLowerCase() === who.email.toLowerCase())

  // Where the signature is set is where it is changed.
  const editSource = (): void => {
    const ui = useUIStore.getState()
    ui.closeModal()
    ui.openModal(who.source === 'repo' ? { kind: 'repo-settings', repoPath } : { kind: 'settings', page: 'profile' })
  }

  return (
    <div className="reauthor">
      <div className="reauthor-swap">
        <div className="reauthor-side from">
          <span className="reauthor-label">{t('authorFix.now')}</span>
          {data === null ? (
            <Loader2 size={14} className="spin" />
          ) : (
            before.map((e) => (
              <span key={e} className="reauthor-email">
                <UserRound size={13} />
                {e}
              </span>
            ))
          )}
        </div>
        <ArrowRight size={18} className="reauthor-arrow" aria-hidden="true" />
        <div className="reauthor-side to">
          <span className="reauthor-label">{t('authorFix.after')}</span>
          <span className="reauthor-email strong">
            <UserRound size={13} />
            {who.email}
          </span>
          <span className="reauthor-name">{who.name}</span>
          <span className="reauthor-source">
            {who.source === 'repo' ? t('authorFix.fromRepo') : interp(t('authorFix.fromProfile'), { profile: who.profileName })}
            <button type="button" className="reauthor-edit" onClick={editSource}>
              <Pencil size={11} />
              {who.source === 'repo' ? t('authorFix.editRepo') : t('authorFix.editProfile')}
            </button>
          </span>
        </div>
      </div>

      {unchanged && (
        <p className="reauthor-warn">
          <TriangleAlert size={14} />
          <span>{t('authorFix.sameEmail')}</span>
        </p>
      )}

      <div className="reauthor-commits">
        <span className="reauthor-label">
          {interp(t('authorFix.commitsOn'), { count: String(data?.total ?? 0), branch })}
        </span>
        <ul>
          {(data?.commits ?? []).map((c) => (
            <li key={c.hash}>
              <GitCommitHorizontal size={13} />
              <code>{c.hash.slice(0, 7)}</code>
              <span className="reauthor-subject">{c.subject}</span>
              <span className="reauthor-was">{c.authorEmail}</span>
            </li>
          ))}
        </ul>
        {data && data.total > data.commits.length && (
          <span className="reauthor-more">{interp(t('authorFix.more'), { count: String(data.total - data.commits.length) })}</span>
        )}
      </div>

      <p className="reauthor-note">{t('authorFix.note')}</p>
    </div>
  )
}
