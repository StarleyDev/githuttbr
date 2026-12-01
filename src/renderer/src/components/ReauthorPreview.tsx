import { useEffect, useState } from 'react'
import { ArrowRight, FolderGit2, GitCommitHorizontal, Loader2, TriangleAlert, UserRound, UsersRound } from 'lucide-react'
import type { UnpushedCommit } from '../../../shared/types'
import { gitApi } from '../infrastructure/api'
import { useT, interp } from '../i18n'
import type { CommitIdentity } from '../lib/repoProfile'

/** What the re-author dialog's fields hold, shared with the confirm that reads it back. */
export interface ReauthorDraft {
  name: string
  email: string
  /** Where the signature is kept: this repository's own, or the profile's. */
  target: 'repo' | 'profile'
}

/**
 * The body of the re-author confirm: which e-mail the commits carry now, which
 * one they will carry and the profile it comes from, and the commits that
 * change. The e-mail going in is the whole question — a profile still holding
 * the refused address would be refused again.
 */
export function ReauthorPreview({
  repoPath,
  branch,
  who,
  draft,
  profileName
}: {
  repoPath: string
  branch: string
  who: CommitIdentity | null
  draft: ReauthorDraft
  profileName: string
}): React.JSX.Element {
  const t = useT()
  const [name, setName] = useState(draft.name)
  const [email, setEmail] = useState(draft.email)
  const [target, setTarget] = useState(draft.target)
  // The confirm button belongs to the dialog: it reads what is typed here.
  draft.name = name
  draft.email = email
  draft.target = target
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
  const typed = email.trim().toLowerCase()
  const unchanged = !!data && !!typed && before.length > 0 && before.every((e) => e.toLowerCase() === typed)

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
          <input
            className="modal-input reauthor-input strong"
            type="email"
            value={email}
            aria-label={t('authorFix.email')}
            placeholder={t('authorFix.email')}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="modal-input reauthor-input"
            value={name}
            aria-label={t('authorFix.name')}
            placeholder={t('authorFix.name')}
            onChange={(e) => setName(e.target.value)}
          />
          {who && (
            <span className="reauthor-source">
              {who.source === 'repo' ? t('authorFix.fromRepo') : interp(t('authorFix.fromProfile'), { profile: who.profileName })}
            </span>
          )}
        </div>
      </div>

      <div className="reauthor-targets" role="radiogroup" aria-label={t('authorFix.saveTo')}>
        <span className="reauthor-label">{t('authorFix.saveTo')}</span>
        <button
          type="button"
          role="radio"
          aria-checked={target === 'repo'}
          className={`reauthor-target ${target === 'repo' ? 'on' : ''}`}
          onClick={() => setTarget('repo')}
        >
          <FolderGit2 size={16} />
          <span className="reauthor-target-text">
            <b>{t('authorFix.targetRepo')}</b>
            <span>{t('authorFix.targetRepoHint')}</span>
          </span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={target === 'profile'}
          className={`reauthor-target ${target === 'profile' ? 'on' : ''}`}
          onClick={() => setTarget('profile')}
        >
          <UsersRound size={16} />
          <span className="reauthor-target-text">
            <b>{interp(t('authorFix.targetProfile'), { profile: profileName })}</b>
            <span>{t('authorFix.targetProfileHint')}</span>
          </span>
        </button>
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
