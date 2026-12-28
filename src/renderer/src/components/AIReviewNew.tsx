import { useEffect, useMemo, useState } from 'react'
import { gitlabServerBases } from '../../../shared/gitlabInstance'
import { Loader2, Settings, Sparkles } from 'lucide-react'
import {
  getReviewSettings,
  getReviewTemplateFor,
  isBuiltinReviewId,
  listReviewTemplates,
  type ProjectLanguage,
  type ReviewDraft
} from '../../../shared/aiReview'
import type { Language } from '../../../shared/types'
import { interp, useT, useUiLanguage, type TranslationKey } from '../i18n'
import { aiReviewApi } from '../infrastructure/api'
import { BUILTIN_REVIEW_KEYS, getReviewLanguageFor, getReviewTemplateName, REVIEW_LANGUAGE_KEYS } from '../lib/aiReviewLabels'
import { configLabel } from '../lib/commitGeneration'
import { defaultBranchName } from '../lib/graphFocus'
import { bitbucketServerBasesOf, enterpriseBasesOf, prRemoteIdentity, repoSupportsPrReview } from '../lib/hosting'
import { prListItems } from '../lib/prList'
import { openSettings } from '../lib/openSettings'
import { getReviewStartKey, openReview, startAIReview, useAIReviewsStore, type ReviewStart } from '../stores/aiReviews'
import { useRepoStore } from '../stores/repo'
import { useSettingsStore } from '../stores/settings'
import { RefPicker, type RefOption } from './RefPicker'
import { SettingsCard } from './SettingsCard'

type Kind = NonNullable<ReviewDraft['kind']>

const KINDS: { id: Kind; labelKey: TranslationKey; hintKey: TranslationKey }[] = [
  { id: 'pr', labelKey: 'aiReviews.kindPr', hintKey: 'aiReviews.kindPrHint' },
  { id: 'branch', labelKey: 'aiReviews.kindBranch', hintKey: 'aiReviews.kindBranchHint' },
  { id: 'uncommitted', labelKey: 'aiReviews.kindUncommitted', hintKey: 'aiReviews.kindUncommittedHint' }
]

/** What to review and with which model. Nothing is sent to the AI until Start. */
export function AIReviewNew({ repoPath, draft }: { repoPath: string; draft?: ReviewDraft }): React.JSX.Element {
  const t = useT()
  const repo = useRepoStore((s) => s.repos[repoPath])
  const ai = useSettingsStore((s) => s.activeAI())
  const settings = getReviewSettings(ai.review)
  const templates = listReviewTemplates(settings)
  const locals = repo?.branches.locals ?? []
  const current = repo?.branches.current ?? ''
  const main = defaultBranchName(locals) ?? defaultBranchName(repo?.branches.remotes ?? []) ?? ''
  const profiles = useSettingsStore((s) => s.settings.profiles)

  // The pull request asked for may not be on the open list (closed, or the list not read yet).
  const prs = useMemo(() => {
    const enterprise = enterpriseBasesOf(profiles)
    const canRead =
      !!repo &&
      repoSupportsPrReview(
        repo.remotes,
        gitlabServerBases(profiles),
        profiles.map((p) => p.forgejoUrl?.trim() ?? '').filter(Boolean),
        enterprise,
        bitbucketServerBasesOf(profiles)
      )
    const open = (canRead ? prListItems(repo.prs, repo.upstreamPrs, repo.remotes, enterprise) : []).map(({ pr, remoteUrl }) => ({
      // A fork's own and its parent's may share a number.
      key: `${remoteUrl}#${pr.id}`,
      number: pr.id,
      title: pr.title,
      remoteUrl
    }))
    if (draft?.kind !== 'pr') return open
    const remoteUrl = prRemoteIdentity(draft.remoteUrl)
    const key = `${remoteUrl}#${draft.number}`
    return open.some((p) => p.key === key) ? open : [{ key, number: draft.number, title: draft.title, remoteUrl }, ...open]
  }, [repo?.prs, repo?.upstreamPrs, repo?.remotes, profiles, draft])

  const [kind, setKind] = useState<Kind>(draft?.kind ?? (prs.length ? 'pr' : 'branch'))
  const [prKey, setPrKey] = useState(draft?.kind === 'pr' ? `${prRemoteIdentity(draft.remoteUrl)}#${draft.number}` : (prs[0]?.key ?? ''))
  const [source, setSource] = useState(draft?.kind === 'branch' ? draft.source : current)
  const [target, setTarget] = useState(draft?.kind === 'branch' ? draft.target : main)
  const [templateId, setTemplateId] = useState(getReviewTemplateFor(settings, repoPath).id)

  const appLanguage = useUiLanguage()
  // Undefined until read: naming the settings' language meanwhile would be a wrong answer.
  const [project, setProject] = useState<ProjectLanguage | null>()
  useEffect(() => {
    let isGone = false
    void aiReviewApi
      .readProjectLanguage(repoPath)
      .catch(() => null)
      .then((found) => !isGone && setProject(found))
    return () => {
      isGone = true
    }
  }, [repoPath])
  const picked = settings.repoLanguages[repoPath]
  const automatic = getReviewLanguageFor({ ...settings, repoLanguages: {} }, repoPath, project ?? null, appLanguage)
  const languageHint = picked
    ? t('aiReviews.languageKept')
    : project
      ? interp(t(project.isUser ? 'aiReviews.languageFromUser' : 'aiReviews.languageFromProject'), { file: project.file })
      : t('aiReviews.languageFromSettings')
  const pickLanguage = (language: Language | null): void => {
    const others = Object.fromEntries(Object.entries(settings.repoLanguages).filter(([path]) => path !== repoPath))
    const store = useSettingsStore.getState()
    store.saveAIFor(store.activeProfile().id, { review: { ...settings, repoLanguages: language ? { ...others, [repoPath]: language } : others } })
  }

  const refs: RefOption[] = [
    ...locals.map((b): RefOption => ({ value: b.name, kind: 'local' })),
    ...(repo?.branches.remotes ?? []).map((b): RefOption => ({ value: b.fullName, kind: 'remote' }))
  ]
  const pr = prs.find((p) => p.key === prKey) ?? prs[0]
  const getStart = (): ReviewStart | null => {
    if (kind === 'pr') return pr ? { kind, repoPath, remoteUrl: pr.remoteUrl, number: pr.number } : null
    if (kind === 'uncommitted') return { kind, repoPath, branch: current }
    const [a, b] = [source.trim(), target.trim()]
    return a && b && a !== b ? { kind, repoPath, source: a, target: b } : null
  }
  const start = getStart()
  const isStarting = useAIReviewsStore((s) => !!start && !!s.starting[getReviewStartKey(start)])
  const isAiOn = ai.enabled !== false

  const startReview = async (): Promise<void> => {
    if (!start) return
    const review = await startAIReview(start, templateId)
    if (review) openReview(repoPath, review.id)
  }

  return (
    <div className="air-detail air-new">
      <h2>{t('aiReviews.new')}</h2>
      <p className="air-note">{t('aiReviews.newHint')}</p>

      <SettingsCard>
        <fieldset className="air-choices">
          <legend>{t('aiReviews.whatToReview')}</legend>
          {KINDS.map((k) => (
            <label key={k.id} className="air-choice">
              <input type="radio" name="air-kind" checked={kind === k.id} onChange={() => setKind(k.id)} />
              <span>
                <strong>{t(k.labelKey)}</strong>
                <span>{t(k.hintKey)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {kind === 'pr' &&
          (prs.length ? (
            <label className="air-field">
              <span>{t('aiReviews.kindPr')}</span>
              <select value={pr?.key} onChange={(e) => setPrKey(e.target.value)}>
                {prs.map((p) => (
                  <option key={p.key} value={p.key}>{`#${p.number} ${p.title}`}</option>
                ))}
              </select>
            </label>
          ) : (
            <p className="air-note">{t('aiReviews.noOpenPrs')}</p>
          ))}
        {kind === 'branch' && (
          <div className="air-branches">
            <div className="air-field">
              <span>{t('aiReviews.branchToReview')}</span>
              <RefPicker value={source} options={refs} onChange={setSource} showKind />
            </div>
            <div className="air-field">
              <span>{t('aiReviews.branchAgainst')}</span>
              <RefPicker value={target} options={refs} onChange={setTarget} showKind />
            </div>
          </div>
        )}
        {kind === 'uncommitted' && <p className="air-note">{t('aiReviews.uncommittedNote')}</p>}
      </SettingsCard>

      <SettingsCard>
        <fieldset className="air-choices">
          <legend>{t('aiReviews.model')}</legend>
          {templates.map((x) => (
            <label key={x.id} className="air-choice">
              <input type="radio" name="air-model" checked={templateId === x.id} onChange={() => setTemplateId(x.id)} />
              <span>
                <strong>{getReviewTemplateName(x, t)}</strong>
                <span>{t(isBuiltinReviewId(x.id) ? BUILTIN_REVIEW_KEYS[x.id].hint : 'aiReviews.templateOwnHint')}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="air-field">
          <span>{t('aiReviews.language')}</span>
          <select value={picked ?? ''} onChange={(e) => pickLanguage((e.target.value || null) as Language | null)}>
            <option value="">
              {interp(t('aiReviews.languageAuto'), { language: project === undefined ? '…' : t(REVIEW_LANGUAGE_KEYS[automatic]) })}
            </option>
            {(Object.keys(REVIEW_LANGUAGE_KEYS) as Language[]).map((id) => (
              <option key={id} value={id}>
                {t(REVIEW_LANGUAGE_KEYS[id])}
              </option>
            ))}
          </select>
          {(picked || project !== undefined) && <span className="settings-hint">{languageHint}</span>}
        </label>
      </SettingsCard>

      <p className="air-note">
        {isAiOn
          ? interp(t('aiReviews.sentTo'), { account: configLabel(useSettingsStore.getState().aiFor('review')) || t('aiReviews.noAccount') })
          : t('aiReviews.aiOff')}
      </p>
      <div className="air-actions">
        <button type="button" className="btn ghost" onClick={() => openSettings('ai-review')}>
          <Settings size={14} /> {t('aiReviews.editModels')}
        </button>
        <button type="button" className="btn primary" disabled={!start || isStarting || !isAiOn} aria-busy={isStarting} onClick={() => void startReview()}>
          {isStarting ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}{' '}
          {t(isStarting ? 'aiReviews.readingChanges' : 'aiReviews.start')}
        </button>
      </div>
    </div>
  )
}
