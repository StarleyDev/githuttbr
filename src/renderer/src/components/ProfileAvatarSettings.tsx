import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ImageUp, Info, Loader2 } from 'lucide-react'
import { hostingApi } from '../infrastructure/api'
import { useT, interp, type TranslationKey } from '../i18n'
import { useUIStore } from '../stores/ui'
import { useProfileAvatarsStore } from '../stores/profileAvatars'
import { ProfileAvatar, PROFILE_AVATAR_GLYPHS } from './ProfileAvatar'
import { RepoAvatarPicker, RepoAvatarSuggestion } from './RepoAvatarPicker'
import {
  PROFILE_AVATAR_COLORS,
  PROFILE_AVATAR_ICONS,
  isNoreplyEmail,
  validProfileAvatar
} from '../../../shared/profileAvatar'
import type { ConnectedAccount, Profile, ProfileAvatar as ProfileAvatarSetting } from '../../../shared/types'

/** Hosts whose account picture and noreply email a profile can use. */
type AvatarHost = 'github' | 'gitlab'
const HOSTS: { id: AvatarHost; label: string; field: 'githubToken' | 'gitlabToken' }[] = [
  { id: 'github', label: 'GitHub', field: 'githubToken' },
  { id: 'gitlab', label: 'GitLab', field: 'gitlabToken' }
]

const SOURCES: { id: ProfileAvatarSetting['source']; key: TranslationKey }[] = [
  { id: 'auto', key: 'profileAvatar.sourceAuto' },
  { id: 'account', key: 'profileAvatar.sourceAccount' },
  { id: 'icon', key: 'profileAvatar.sourceIcon' },
  { id: 'image', key: 'profileAvatar.sourceImage' },
  { id: 'repo', key: 'profileAvatar.sourceRepo' }
]

export type ProfileAccounts = Partial<Record<AvatarHost, ConnectedAccount>>

/**
 * The GitHub / GitLab accounts this profile is connected to, looked up quietly
 * (never a sign-in window) — the same lookup the Integrations page makes. Only
 * a profile's own token or link counts, so another profile's login never shows.
 */
export function useProfileAccounts(profile: Profile): ProfileAccounts {
  const [accounts, setAccounts] = useState<ProfileAccounts>({})
  const keys = HOSTS.map((h) => `${profile[h.field]}|${profile.links?.[h.id]?.login ?? ''}`).join(',')

  useEffect(() => {
    let alive = true
    setAccounts({})
    for (const h of HOSTS) {
      const token = profile[h.field]
      const link = profile.links?.[h.id]
      if (!token && !link) continue
      void hostingApi
        // The profile's GitLab token is gitlab.com's; its servers keep their own.
        .whoAmI(h.id, token, undefined, false, link, h.id === 'gitlab' ? profile.gitlabTokenIssuer : undefined)
        .then((account) => {
          if (alive && account) setAccounts((cur) => ({ ...cur, [h.id]: account }))
        })
        .catch(() => undefined)
    }
    return () => {
      alive = false
    }
    // `keys` stands for the tokens and links: the profile object changes on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id, keys])

  return accounts
}

/** Settings → Profile → Avatar: where the profile's picture comes from. */
export function ProfileAvatarSettings({
  profile,
  edit,
  accounts
}: {
  profile: Profile
  edit: (p: Partial<Profile>) => void
  accounts: ProfileAccounts
}): React.JSX.Element {
  const t = useT()
  const toast = useUIStore((s) => s.toast)
  const pickProfileImage = useProfileAvatarsStore((s) => s.pickProfileImage)
  const image = useProfileAvatarsStore((s) => s.images[profile.id])
  const ensureProfileImage = useProfileAvatarsStore((s) => s.ensureProfileImage)
  const [picking, setPicking] = useState(false)
  // "From a repository" opens the list without changing the avatar: it only
  // changes once a picture has been copied in, as "Image" does with its dialog.
  const [repoListOpen, setRepoListOpen] = useState(false)
  const current = validProfileAvatar(profile.avatar) ?? { source: 'auto' as const }
  const withPicture = HOSTS.filter((h) => accounts[h.id]?.avatarUrl)
  const shown = repoListOpen ? 'repo' : current.source

  useEffect(() => ensureProfileImage(profile.id), [profile.id, ensureProfileImage])

  const setAvatar = (avatar: ProfileAvatarSetting): void => {
    setRepoListOpen(false)
    edit({ avatar })
  }

  const chooseImage = async (): Promise<void> => {
    setPicking(true)
    try {
      const result = await pickProfileImage(profile.id)
      if (result === 'picked') setAvatar({ source: 'image' })
      else if (result === 'unreadable') toast('error', t('profileAvatar.imageFailed'))
      else if (result === 'tooLarge') toast('error', t('profileAvatar.imageTooLarge'))
    } finally {
      setPicking(false)
    }
  }

  const chooseSource = (source: ProfileAvatarSetting['source']): void => {
    if (source === 'repo') {
      if (current.source !== 'repo') setRepoListOpen(true)
      return
    }
    if (source === 'auto') setAvatar({ source: 'auto' })
    else if (source === 'icon')
      setAvatar(current.source === 'icon' ? current : { source: 'icon', icon: 'user', color: PROFILE_AVATAR_COLORS[0] })
    else if (source === 'account') {
      const host = withPicture[0]
      if (host) setAvatar({ source: 'account', accountHost: host.id, accountUrl: accounts[host.id]!.avatarUrl! })
    } else if (image) setAvatar({ source: 'image' })
    // No stored picture yet: "Image" means "choose one".
    else void chooseImage()
  }

  return (
    <div className="profile-avatar-settings">
      <div className="profile-avatar-preview">
        <ProfileAvatar profile={profile} size={72} />
      </div>
      <div className="profile-avatar-body">
        <div className="profile-avatar-sources" role="radiogroup" aria-label={t('profileAvatar.title')}>
          {SOURCES.map((s) => {
            const disabled = s.id === 'account' && withPicture.length === 0
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={shown === s.id}
                className={`btn ghost small profile-avatar-source${shown === s.id ? ' selected' : ''}`}
                disabled={disabled}
                title={disabled ? t('profileAvatar.noAccount') : undefined}
                onClick={() => chooseSource(s.id)}
              >
                {t(s.key)}
              </button>
            )
          })}
        </div>

        {shown === 'auto' && <span className="settings-hint">{t('profileAvatar.sourceAutoHint')}</span>}
        {shown === 'auto' && !profile.avatarRepoHintDismissed && (
          <RepoAvatarSuggestion
            profile={profile}
            onPicked={setAvatar}
            onChooseAnother={() => setRepoListOpen(true)}
            onDismiss={() => edit({ avatarRepoHintDismissed: true })}
          />
        )}

        {shown === 'repo' && (
          <>
            <span className="settings-hint">
              {current.source === 'repo'
                ? interp(t('profileAvatar.repoFrom'), { repo: current.repo, file: current.file })
                : t('profileAvatar.repoHint')}
            </span>
            <RepoAvatarPicker profile={profile} current={current} onPicked={setAvatar} />
          </>
        )}

        {!repoListOpen && current.source === 'account' && (
          <div className="profile-avatar-accounts">
            {withPicture.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`btn ghost small profile-avatar-account${current.accountHost === h.id ? ' selected' : ''}`}
                onClick={() => setAvatar({ source: 'account', accountHost: h.id, accountUrl: accounts[h.id]!.avatarUrl! })}
              >
                <img src={accounts[h.id]!.avatarUrl} alt="" />
                {/* i18n-ignore provider product name and account handle */}
                {`${h.label} · ${accounts[h.id]!.login}`}
              </button>
            ))}
          </div>
        )}

        {!repoListOpen && current.source === 'icon' && (
          <>
            <div className="profile-avatar-icons">
              {PROFILE_AVATAR_ICONS.map((id) => {
                const Glyph = PROFILE_AVATAR_GLYPHS[id]
                return (
                  <button
                    key={id}
                    type="button"
                    className={`profile-avatar-icon${current.icon === id ? ' selected' : ''}`}
                    aria-pressed={current.icon === id}
                    aria-label={t('profileAvatar.pickIcon')}
                    title={t('profileAvatar.pickIcon')}
                    onClick={() => setAvatar({ ...current, icon: id })}
                  >
                    <Glyph size={16} />
                  </button>
                )
              })}
            </div>
            <div className="profile-avatar-colors">
              {PROFILE_AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`profile-avatar-color${current.color === color ? ' selected' : ''}`}
                  style={{ background: color }}
                  aria-pressed={current.color === color}
                  aria-label={t('profileAvatar.pickColor')}
                  title={t('profileAvatar.pickColor')}
                  onClick={() => setAvatar({ ...current, color })}
                />
              ))}
            </div>
          </>
        )}

        {!repoListOpen && current.source === 'image' && (
          <div className="profile-avatar-image-row">
            <button type="button" className="btn ghost small" disabled={picking} onClick={() => void chooseImage()}>
              {picking ? <Loader2 size={13} className="spin" /> : <ImageUp size={13} />}
              {t(image ? 'profileAvatar.replaceImage' : 'profileAvatar.chooseImage')}
            </button>
            <span className="settings-hint">{t('profileAvatar.imageHint')}</span>
          </div>
        )}
        <p className="profile-avatar-footnote">
          <Info size={12} />
          {t('profileAvatar.commitsHint')}
        </p>
      </div>
    </div>
  )
}

/**
 * "Use noreply ⌄": the one email setting that makes a host show the account
 * picture on commits without publishing the real address. A quiet link beside
 * the Email label — most people set it once — hidden when there is nothing to offer.
 */
export function NoreplyEmailButtons({
  profile,
  edit,
  accounts
}: {
  profile: Profile
  edit: (p: Partial<Profile>) => void
  accounts: ProfileAccounts
}): React.JSX.Element | null {
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent): void => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', close)
    }
  }, [open])
  const offers = HOSTS.flatMap((h) => {
    const email = accounts[h.id]?.noreplyEmail
    return email && email !== profile.gitEmail ? [{ ...h, email }] : []
  })
  // The address the profile had before a noreply was picked, so the choice can be undone.
  const previous = profile.preNoreplyEmail
  const onNoreply = isNoreplyEmail(profile.gitEmail)
  const restore = onNoreply && previous && previous !== profile.gitEmail ? previous : null
  if (offers.length === 0 && !restore) return null
  return (
    <span className="noreply-email" ref={ref}>
      <button
        type="button"
        className="noreply-email-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault()
          setOpen((v) => !v)
        }}
      >
        {t(offers.length ? 'settings.useNoreply' : 'settings.restoreEmail')} <ChevronDown size={12} />
      </button>
      {open && (
        <span className="noreply-email-menu" role="menu">
          {offers.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitem"
              title={interp(t('settings.useNoreplyEmailHint'), { provider: o.label, email: o.email })}
              onClick={(e) => {
                e.preventDefault()
                edit({
                  gitEmail: o.email,
                  // From one noreply to another, the address to restore is still the first one.
                  ...(!onNoreply && profile.gitEmail ? { preNoreplyEmail: profile.gitEmail } : {})
                })
                setOpen(false)
              }}
            >
              <strong>{o.label}</strong>
              <span>{o.email}</span>
            </button>
          ))}
          {restore && (
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.preventDefault()
                edit({ gitEmail: restore, preNoreplyEmail: undefined })
                setOpen(false)
              }}
            >
              <strong>{t('settings.originalEmail')}</strong>
              <span>{restore}</span>
            </button>
          )}
        </span>
      )}
    </span>
  )
}
