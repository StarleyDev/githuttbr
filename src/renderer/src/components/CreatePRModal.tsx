import { useEffect, useMemo, useRef, useState } from 'react'
import {
  GitPullRequest,
  Loader2,
  ExternalLink,
  ArrowRight,
  Sparkles,
  Cloud,
  CloudCheck,
  Upload,
  Download,
  TriangleAlert,
  GitCommitHorizontal,
  FileText,
  Check,
  Eye,
  User,
  Tag,
  ClipboardList,
  CircleDot
} from 'lucide-react'
import { gitApi, hostingApi, aiApi } from '../infrastructure/api'
import { useUIStore, type ModalSpec } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import { useRepoStore, repoActions } from '../stores/repo'
import { getPrBranchOptions, getPrSourceState } from '../lib/prSourceBranch'
import { RefPicker, type RefOption } from './RefPicker'
import { PrMetaPicker } from './PrMetaPicker'
import { WorkItemPicker } from './WorkItemPicker'
import { IssuePicker, lookUpIssue } from './IssuePicker'
import { ItemCommentField } from './ItemCommentField'
import { fillItemComment, getItemCommentTemplate, getItemsToComment, type LinkedItem } from '../lib/itemComment'
import { getCommitIdentity } from '../lib/repoProfile'
import { sendItemComment } from '../stores/itemComments'
import { parseIssueNumber, type IssueItem } from '../lib/issueLink'
import { addIssueLinks, getIssueLinkLine, hasIssueLinks } from '../../../shared/issueLinks'
import { getWorkItemIdOfBranch, parseWorkItemId, type WorkItem } from '../lib/workItem'
import { readableError } from '../lib/gitErrorHint'
import { interp, useT, type TranslationKey } from '../i18n'
import { readOpenAfterCreate, writeOpenAfterCreate } from '../lib/prCreated'
import { prBaseHint, prBaseRemote } from '../lib/prBase'
import { announcePrCreated } from '../stores/prCreated'
import { collectMentionNames } from '../lib/markdownEdit'
import { MarkdownEditor, useRepoReferenceGetter } from './MarkdownEditor'
import {
  freeEntry,
  getPickerPlaceholder,
  labelItem,
  NO_PICKS,
  personItem,
  pickerCacheKey,
  prPickerCache,
  picksForAccount,
  picksToSend,
  shownFields,
  withPendingText
} from '../lib/prPicker'
import { getPrChangeSummary, getPrMergeOutlook, getPrTitleInfo } from '../lib/prCreateForm'
import { getCommitSubjectParts, getCommitTypeTone } from '../lib/prCommitSummary'
import { HOST_PRODUCT_NAME } from '../lib/hosting'
import { resolveRemoteProvider, serverRegistryOf } from '../../../shared/remoteProvider'
import { interpNodes } from './ConflictWorkspace'
import type { MergePreviewResult, PrComparison, PrMetaField, PrPickerOptions } from '../../../shared/types'
import { getBoundProfileId } from '../../../shared/repoPathKey'

const FIELD_LABEL: Record<PrMetaField, TranslationKey> = {
  reviewers: 'createPR.reviewersLabel',
  assignees: 'createPR.assigneesLabel',
  labels: 'createPR.labelsLabel'
}
const FIELD_ICON: Record<PrMetaField, typeof Eye> = { reviewers: Eye, assignees: User, labels: Tag }

/** Best guess at the base branch when none is supplied — never the source itself. */
function guessTarget(branches: string[], source: string): string {
  return (
    branches.find((b) => (b === 'main' || b === 'master') && b !== source) ??
    branches.find((b) => b !== source) ??
    ''
  )
}

export function CreatePRModal({ spec }: { spec: Extract<ModalSpec, { kind: 'create-pr' }> }): React.JSX.Element {
  const closeModal = useUIStore((s) => s.closeModal)
  const toast = useUIStore((s) => s.toast)
  const profile = useSettingsStore((s) => s.activeProfile())
  const boundProfileId = useSettingsStore((s) => getBoundProfileId(s.settings.repoProfiles, spec.repoPath))
  const aiFor = useSettingsStore((s) => s.aiFor)
  const repo = useRepoStore((s) => s.repos[spec.repoPath])

  const locals = repo?.branches.locals.map((b) => b.name) ?? []
  const origin = repo?.remotes.find((r) => r.name === 'origin') ?? repo?.remotes[0]
  const remoteUrl = spec.remoteUrl ?? origin?.url ?? ''
  // The remote the pull request is opened on: the one whose URL it uses.
  const prRemote = repo?.remotes.find((r) => r.url === remoteUrl)?.name ?? origin?.name ?? 'origin'
  // A long branch list is unusable as a <select>: typing filters it instead. A
  // pull request names branches of the host, so the ones only there are listed too.
  const branchOptions: RefOption[] = useMemo(
    () => getPrBranchOptions(repo?.branches.locals ?? [], repo?.branches.remotes ?? [], prRemote),
    [repo?.branches.locals, repo?.branches.remotes, prRemote]
  )

  const initialSource = spec.source ?? repo?.branches.current ?? locals[0] ?? ''
  const [source, setSource] = useState(initialSource)
  const [target, setTarget] = useState(spec.target ?? guessTarget(locals, initialSource))
  const [title, setTitle] = useState(spec.defaultTitle ?? '')
  const [body, setBody] = useState(spec.defaultBody ?? '')
  const [draft, setDraft] = useState(false)
  // Remembered per machine, like the other dialog and diff toggles; off until turned on.
  const [openAfter, setOpenAfter] = useState(() => readOpenAfterCreate(globalThis.localStorage))
  const [busy, setBusy] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [picked, setPicked] = useState<Record<PrMetaField, string[]>>({ ...NO_PICKS })
  // What each picker's field holds but was not confirmed with Enter — added on Create.
  const [pending, setPending] = useState<Partial<Record<PrMetaField, string>>>({})
  // Azure Boards work items to link; the branch's own (`feature/123-…`) is offered until someone edits the list.
  const [workItems, setWorkItems] = useState<WorkItem[]>([])
  const [workItemText, setWorkItemText] = useState('')
  const workItemsTouched = useRef(false)
  // Issues to link (GitHub, GitLab, Forgejo): written into the description as it goes out.
  const [issues, setIssues] = useState<IssueItem[]>(spec.linkIssues ?? [])
  const [issueText, setIssueText] = useState('')
  const issueKeyword = useRepoStore((s) => s.repos[spec.repoPath]?.config?.config?.pr?.issueKeyword) ?? 'refs'
  // The comment left on each of those once the pull request exists. Null text follows the template.
  const settings = useSettingsStore((s) => s.settings)
  const [isCommenting, setIsCommenting] = useState(settings.prItemComment === true)
  const [commentDraft, setCommentDraft] = useState<string | null>(null)
  const [uncommented, setUncommented] = useState<number[]>([])
  const [meta, setMeta] = useState<PrPickerOptions | null>(null)
  const [metaState, setMetaState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [baseHint, setBaseHint] = useState<TranslationKey | null>(null)
  const aiEnabled = useSettingsStore((s) => s.activeAI().enabled !== false)
  const t = useT()

  // The host measures a PR against its own copy of the target, so the prefill
  // and the AI draft do too: a local `main` left behind after `git pull origin
  // main` was merged into the source would otherwise count every upstream commit.
  const sourceUpstream = repo?.branches.locals.find((b) => b.name === source)?.upstream
  const baseRemote = prBaseRemote(repo?.remotes ?? [], remoteUrl, sourceUpstream)
  // One refresh of the base per remote + target while the dialog is open: the
  // prefill and the AI draft share it, and switching back and forth costs nothing.
  const refreshes = useRef(new Map<string, Promise<boolean>>())
  const refreshBase = (): Promise<boolean> => {
    const key = `${baseRemote}\0${target}`
    let refreshed = refreshes.current.get(key)
    if (!refreshed) {
      refreshed = gitApi.refreshPrBase(spec.repoPath, baseRemote, target).catch(() => false)
      refreshes.current.set(key, refreshed)
    }
    return refreshed
  }
  // Where the source stands on that remote; a branch not checked out here is read from there.
  const sourceState = getPrSourceState(source, repo?.branches.locals ?? [], repo?.branches.remotes ?? [], prRemote)
  const comparePr = (): Promise<PrComparison> => gitApi.prComparison(spec.repoPath, sourceState.ref, target, baseRemote)
  const [syncBusy, setSyncBusy] = useState(false)
  const pushSource = async (): Promise<void> => {
    setSyncBusy(true)
    await repoActions.pushRefTo(spec.repoPath, source, prRemote, source).finally(() => setSyncBusy(false))
  }
  const trackSource = async (): Promise<void> => {
    setSyncBusy(true)
    await useRepoStore
      .getState()
      .run(spec.repoPath, interp(t('act.createdBranch'), { name: source }), () =>
        gitApi.createBranch(spec.repoPath, source, `${prRemote}/${source}`, false)
      )
      .finally(() => setSyncBusy(false))
  }

  // Draft the PR title + body from the branch's commits + diff via AI.
  const aiDraft = async (): Promise<void> => {
    if (!source || !target || source === target) return
    setAiBusy(true)
    try {
      const ok = await refreshBase()
      const cmp = await comparePr()
      setCmp(cmp)
      setBaseHint(prBaseHint(cmp.baseIsRemote, ok))
      const commits = cmp.commits.map((c) => `- ${c.subject}`).join('\n')
      const { title: t, body: b } = await aiApi.prDescription(commits, cmp.diff, { ...aiFor('review'), cliCwd: spec.repoPath })
      if (t) {
        titleTouched.current = true
        setTitle(t)
      }
      if (b) {
        bodyTouched.current = true
        setBody(b)
      }
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
    } finally {
      setAiBusy(false)
    }
  }

  // Auto-fill title/body from the commits unique to `source` — unless the opener
  // already supplied a title, or the user has started editing the fields. The
  // same comparison is what the branches card counts, so it runs either way.
  const titleTouched = useRef(!!spec.defaultTitle)
  const bodyTouched = useRef(!!spec.defaultBody)
  const [cmp, setCmp] = useState<PrComparison | null>(null)
  useEffect(() => {
    setBaseHint(null)
    setCmp(null)
    if (!remoteUrl || !source || !target || source === target) return
    let cancelled = false
    const fill = (r: PrComparison): void => {
      setCmp(r)
      const ahead = r.commits
      if (!titleTouched.current) setTitle(ahead.length === 1 ? ahead[0].subject : source)
      if (!bodyTouched.current) setBody(ahead.map((c) => `- ${c.subject}`).join('\n'))
    }
    // Fill at once from the remote base as last fetched, then again once it is
    // refreshed — a slow or unreachable remote never holds the dialog up.
    void (async () => {
      const first = await comparePr()
      if (cancelled) return
      fill(first)
      const ok = await refreshBase()
      if (cancelled) return
      const cmp = ok ? await comparePr() : first
      if (cancelled) return
      fill(cmp)
      setBaseHint(prBaseHint(cmp.baseIsRemote, ok))
    })().catch(() => {})
    return () => {
      cancelled = true
    }
    // comparePr and refreshBase read only what the dependencies below already cover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.repoPath, source, target, remoteUrl, baseRemote])

  // Would it merge cleanly? Conflict Radar's in-memory merge of the source into
  // the base the comparison used: loose objects only, nothing checked out or moved.
  const [preview, setPreview] = useState<MergePreviewResult | null>(null)
  const cmpBase = cmp?.base
  useEffect(() => {
    setPreview(null)
    if (!cmpBase) return
    let cancelled = false
    gitApi
      .mergePreview(spec.repoPath, cmpBase, [sourceState.ref])
      .then((r) => !cancelled && setPreview(r))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [spec.repoPath, cmpBase, sourceState.ref])
  const summary = useMemo(() => (cmp ? getPrChangeSummary(cmp) : null), [cmp])
  const outlook = getPrMergeOutlook(preview, sourceState.ref)
  const [showCommits, setShowCommits] = useState(false)
  const titleInfo = getPrTitleInfo(title)
  const repoName = spec.repoPath.split(/[\\/]/).pop() ?? spec.repoPath
  // The host the pull request goes to: told by its URL, or by the PR list once loaded.
  const profiles = useSettingsStore((s) => s.settings.profiles)
  const provider = useMemo(
    () => (remoteUrl ? resolveRemoteProvider(remoteUrl, serverRegistryOf(profiles))?.provider : null) ?? repo?.prProvider ?? null,
    [remoteUrl, profiles, repo?.prProvider]
  )

  const tokens = {
    github: profile.githubToken || undefined,
    azure: profile.azureToken || undefined,
    gitlab: profile.gitlabToken || undefined,
    bitbucket: profile.bitbucketToken || undefined,
    forgejo: profile.forgejoToken || undefined
  }
  // The host opens a pull request from its own copy: a branch only here has nothing to open from.
  const valid =
    !!remoteUrl && !!source && !!target && source !== target && !!title.trim() && !busy && sourceState.state !== 'notPushed'

  // Reviewers, assignees and labels: which ones the host takes, and the choices,
  // read lazily once the dialog is open. A failure only costs those fields.
  // Keyed by account too: another profile, or a new token, must not be served this one's lists.
  const cacheKey = pickerCacheKey(spec.repoPath, remoteUrl, [profile.id, boundProfileId], tokens)
  const loadedKey = useRef<string | null>(null)
  useEffect(() => {
    if (!remoteUrl) return
    let cancelled = false
    // Another account while open: its lists are reloaded and the picks start over —
    // never send people or labels chosen from one account's lists under another.
    const prev = loadedKey.current
    loadedKey.current = cacheKey
    if (prev !== null && prev !== cacheKey) {
      setPicked((p) => picksForAccount(prev, cacheKey, p))
      setPending({})
      setMeta(null)
    }
    setMetaState('loading')
    prPickerCache
      .get(cacheKey, () => hostingApi.prPickerOptions(spec.repoPath, remoteUrl, tokens))
      .then(
        (o) => {
          if (cancelled) return
          setMeta(o)
          setMetaState('ready')
        },
        () => !cancelled && setMetaState('failed')
      )
    return () => {
      cancelled = true
    }
    // The tokens object is rebuilt each render; the key carries their fingerprint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey])

  // The branch named after a work item links it by default: an Azure policy that
  // asks for one is met without a second look. Read again when the source changes,
  // until the list is edited by hand.
  const branchWorkItem = provider === 'azure' ? getWorkItemIdOfBranch(source) : null
  useEffect(() => {
    if (workItemsTouched.current) return
    if (branchWorkItem === null) {
      setWorkItems([])
      return
    }
    let cancelled = false
    hostingApi.workItem(spec.repoPath, remoteUrl, { azure: tokens.azure }, branchWorkItem).then(
      (item) => !cancelled && !workItemsTouched.current && setWorkItems([item]),
      // Not readable (no such item, a token without Work Items): nothing is offered.
      () => !cancelled && !workItemsTouched.current && setWorkItems([])
    )
    return () => {
      cancelled = true
    }
    // tokens is rebuilt each render; the azure token is the only part read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchWorkItem, spec.repoPath, remoteUrl, tokens.azure])

  const fields = shownFields(meta)
  const people = useMemo(
    () => ({ reviewers: (meta?.reviewers ?? []).map(personItem), assignees: (meta?.assignees ?? []).map(personItem) }),
    [meta]
  )
  const labelRows = useMemo(() => (meta?.labels ?? []).map(labelItem), [meta])
  // An @ in the description offers the people the reviewer and assignee pickers
  // already read, then the authors of the loaded PRs; a # those PRs and issues.
  const repoPrs = repo?.prs
  const mentions = useMemo(
    () =>
      collectMentionNames(
        meta?.reviewers.map((p) => p.login),
        meta?.assignees.map((p) => p.login),
        repoPrs?.map((p) => p.author)
      ),
    [meta, repoPrs]
  )
  const getReferences = useRepoReferenceGetter(spec.repoPath)

  // What the comment goes to: the linked items, and a number typed but not added yet, which Create adds.
  const linkedItems: readonly LinkedItem[] = provider === 'azure' ? workItems : hasIssueLinks(provider) ? issues : []
  const typedItem = provider === 'azure' ? parseWorkItemId(workItemText) : hasIssueLinks(provider) ? parseIssueNumber(issueText) : null
  const hasNewTypedItem = typedItem !== null && !linkedItems.some((i) => i.id === typedItem)
  const canComment = !!remoteUrl && (linkedItems.length > 0 || hasNewTypedItem)
  const isBesideDescription = settings.createPrLayout === 'columns' && canComment && isCommenting
  // The template takes every value in one pass: filled again later, a `{link}`
  // that is only text in the description would become the address too.
  const getCommentText = (created: { link?: string; number?: string }): string =>
    commentDraft !== null
      ? fillItemComment(commentDraft, created)
      : fillItemComment(getItemCommentTemplate(settings, spec.repoPath, t), {
          title: title.trim(),
          description: body.trim(),
          source,
          target,
          author: getCommitIdentity(settings, spec.repoPath, remoteUrl)?.name ?? profile.name,
          commits: summary ? String(summary.commits) : '',
          ...created
        })
  const commentText = getCommentText({})
  const commentCount =
    isCommenting && commentText.trim() ? getItemsToComment(linkedItems, uncommented).length + (hasNewTypedItem ? 1 : 0) : 0

  const submit = async (): Promise<void> => {
    if (!valid) return
    setBusy(true)
    // A number typed but not added yet is added now, looked up like any other:
    // one that cannot be read stops the create, never goes out as a dead link.
    let linked = workItems
    const typed = provider === 'azure' && workItemText.trim() ? parseWorkItemId(workItemText) : null
    let linkedIssues = issues
    if (hasIssueLinks(provider) && issueText.trim()) {
      const typedIssue = parseIssueNumber(issueText)
      if (typedIssue === null) {
        toast('error', t('issuePicker.invalid'))
        setBusy(false)
        return
      }
      if (!linkedIssues.some((i) => i.id === typedIssue)) {
        try {
          linkedIssues = [...linkedIssues, await lookUpIssue(spec.repoPath, remoteUrl, tokens, typedIssue, t, interp)]
        } catch (err) {
          const error = readableError(err instanceof Error ? err.message : String(err), t, interp)
          toast('error', interp(t('linkedItems.lookupFailed'), { ref: `#${typedIssue}`, error }))
          setBusy(false)
          return
        }
      }
    }
    if (provider === 'azure' && workItemText.trim()) {
      if (typed === null) {
        toast('error', t('workItemPicker.invalid'))
        setBusy(false)
        return
      }
      if (!linked.some((w) => w.id === typed)) {
        try {
          linked = [...linked, await hostingApi.workItem(spec.repoPath, remoteUrl, { azure: tokens.azure }, typed)]
        } catch (err) {
          const error = readableError(err instanceof Error ? err.message : String(err), t, interp)
          toast('error', interp(t('linkedItems.lookupFailed'), { ref: `AB#${typed}`, error }))
          setBusy(false)
          return
        }
      }
    }
    try {
      const res = await hostingApi.createPR(spec.repoPath, remoteUrl, tokens, {
        title: title.trim(),
        body: hasIssueLinks(provider) && linkedIssues.length
          ? addIssueLinks(body, linkedIssues.map((i) => i.id), provider, issueKeyword)
          : body,
        source,
        target,
        draft,
        ...picksToSend(meta, withPendingText(meta, picked, pending)),
        ...(provider === 'azure' && linked.length ? { workItems: linked.map((w) => w.id) } : {})
      })
      closeModal()
      void announcePrCreated(res, { repoPath: spec.repoPath, remoteUrl, title: title.trim(), openInBrowser: openAfter })
      // Only now is there a link to give, so a refused comment never costs the pull request.
      if (isCommenting && commentText.trim()) {
        void sendItemComment({
          repoPath: spec.repoPath,
          remoteUrl,
          tokens,
          number: res.number,
          prTitle: title.trim(),
          prUrl: res.url,
          text: getCommentText({ link: res.url, number: String(res.number) }),
          items: getItemsToComment(provider === 'azure' ? linked : hasIssueLinks(provider) ? linkedIssues : [], uncommented)
        })
      }
    } catch (err) {
      toast('error', err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  const openInBrowser = (): void => {
    closeModal()
    void hostingApi.openCreatePR(remoteUrl, source, target)
  }

  const differs = source !== target
  return (
    <>
      <div className="modal-title-row cpr-head">
        <span className="cpr-head-icon" aria-hidden="true">
          <GitPullRequest size={16} />
        </span>
        <span className="cpr-head-text">
          <h3>{t('createPR.title')}</h3>
          {/* i18n-ignore folder and product names */}
          <span className="cpr-head-sub">{provider ? `${repoName} · ${HOST_PRODUCT_NAME[provider]}` : repoName}</span>
        </span>
      </div>
      {!remoteUrl && <p className="pr-warn">{t('createPR.noRemote')}</p>}

      <div className="cpr-body">
        <section className="cpr-card cpr-branches">
          <div className="pr-branch-pick">
            <label className="pr-branch-field">
              <span>{t('createPR.from')}</span>
              <RefPicker value={source} options={branchOptions} onChange={setSource} showKind />
            </label>
            <ArrowRight size={14} className="pr-branch-arrow" />
            <label className="pr-branch-field">
              <span>{t('createPR.into')}</span>
              <RefPicker value={target} options={branchOptions} onChange={setTarget} showKind kindIcon={<BaseIcon />} />
            </label>
          </div>

          {differs && remoteUrl && (
            <div className="cpr-goes-in" aria-label={t('createPR.whatGoesIn')}>
              {summary ? (
                <>
                  <span className="cpr-stat">
                    <GitCommitHorizontal size={12} aria-hidden="true" />
                    {interpNodes(t(summary.commits === 1 ? 'createPR.commitCountOne' : 'createPR.commitCount'), {
                      n: <b>{summary.commits}</b>
                    })}
                  </span>
                  <span className="cpr-stat">
                    <FileText size={12} aria-hidden="true" />
                    {interpNodes(t(summary.files === 1 ? 'createPR.fileCountOne' : 'createPR.fileCount'), {
                      n: <b>{summary.files}</b>
                    })}
                  </span>
                  <span className="cpr-lines">
                    <span className="cpr-add">+{summary.additions}</span>{' '}
                    <span className="cpr-del">−{summary.deletions}</span>
                  </span>
                  {outlook.outlook === 'clean' && (
                    <span className="cpr-outlook ok">
                      <Check size={12} aria-hidden="true" />
                      {interp(t('createPR.noConflicts'), { target })}
                    </span>
                  )}
                  {outlook.outlook === 'conflict' && (
                    <span className="cpr-outlook bad" title={outlook.files.join('\n')}>
                      <TriangleAlert size={12} aria-hidden="true" />
                      {interp(t('createPR.conflicts'), { target })}
                    </span>
                  )}
                  {outlook.outlook === 'merged' && (
                    <span className="cpr-outlook">{interp(t('createPR.alreadyIn'), { target })}</span>
                  )}
                  {sourceState.state === 'synced' && remoteUrl && (
                    <span
                      className="cpr-stat cpr-quiet"
                      role="img"
                      title={interp(t('createPR.sourceSynced'), { remote: prRemote })}
                      aria-label={interp(t('createPR.sourceSynced'), { remote: prRemote })}
                    >
                      <CloudCheck size={14} aria-hidden="true" />
                    </span>
                  )}
                  <span className="cpr-gap" />
                  {summary.commits > 0 && (
                    <button
                      type="button"
                      className="link-btn cpr-commits-toggle"
                      aria-expanded={showCommits}
                      onClick={() => setShowCommits((v) => !v)}
                    >
                      {t(showCommits ? 'createPR.hideCommits' : 'createPR.viewCommits')}
                    </button>
                  )}
                </>
              ) : (
                <span className="cpr-stat">
                  <Loader2 size={12} className="spin" aria-hidden="true" /> {t('createPR.comparing')}
                </span>
              )}
            </div>
          )}
          {showCommits && cmp && cmp.commits.length > 0 && (
            <ul className="cpr-commits">
              {cmp.commits.map((c) => {
                const parts = getCommitSubjectParts(c.subject)
                return (
                  <li key={c.hash}>
                    {parts.type && (
                      <span className={`prc-type prc-tone-${getCommitTypeTone(parts.type)}`}>{parts.type}</span>
                    )}
                    <span className="cpr-commit-subject">{parts.rest}</span>
                    <code className="cpr-commit-sha">{c.hash.slice(0, 7)}</code>
                  </li>
                )
              })}
            </ul>
          )}

          {differs && sourceState.state === 'remoteOnly' && (
            <p className="pr-source-note">
              <Cloud size={13} aria-hidden="true" />
              <span>{interp(t('createPR.sourceRemoteOnly'), { remote: prRemote })}</span>
              <button type="button" className="link-btn" disabled={syncBusy} onClick={() => void trackSource()}>
                <Download size={12} aria-hidden="true" /> {t('createPR.trackLocally')}
              </button>
            </p>
          )}
          {differs && (sourceState.state === 'notPushed' || sourceState.state === 'ahead') && (
            <p className={`pr-source-note ${sourceState.state === 'notPushed' ? 'pr-warn' : ''}`}>
              <TriangleAlert size={13} aria-hidden="true" />
              <span>
                {sourceState.state === 'notPushed'
                  ? interp(t('createPR.sourceNotPushed'), { remote: prRemote })
                  : interp(t('createPR.sourceAhead'), { n: sourceState.ahead, remote: prRemote })}
              </span>
              <button type="button" className="btn ghost small" disabled={syncBusy} onClick={() => void pushSource()}>
                {syncBusy ? <Loader2 size={12} className="spin" /> : <Upload size={12} aria-hidden="true" />}{' '}
                {interp(t('createPR.pushNow'), { remote: prRemote })}
              </button>
            </p>
          )}
          {!differs && <p className="pr-warn">{t('createPR.differentBranches')}</p>}
          {baseHint && differs && <p className="prmeta-hint">{interp(t(baseHint), { remote: baseRemote, target })}</p>}
        </section>

        <div className="cpr-field">
          <div className="cpr-label-row">
            <label className="modal-label" htmlFor="cpr-title">
              {t('createPR.titleLabel')}
            </label>
            <span
              className={`cpr-count ${titleInfo.over ? 'over' : ''}`}
              title={interp(t('createPR.titleCountTitle'), { max: titleInfo.limit })}
            >
              {titleInfo.length} / {titleInfo.limit}
            </span>
          </div>
          <div className="cpr-title-field">
            {titleInfo.type && (
              <span className={`prc-type prc-tone-${titleInfo.tone}`} aria-hidden="true">
                {titleInfo.type}
              </span>
            )}
            <input
              id="cpr-title"
              autoFocus
              value={title}
              onChange={(e) => {
                titleTouched.current = true
                setTitle(e.target.value)
              }}
              placeholder={t('createPR.titlePlaceholder')}
            />
          </div>
        </div>

        {/* Side by side only while there is a comment to write: with nothing beside it, the description keeps one column. */}
        <div className={`cpr-main ${isBesideDescription ? 'columns' : ''}`}>
          <div className="cpr-main-col">
            <div className="cpr-field">
              <div className="cpr-label-row">
                <label className="modal-label">{t('createPR.descriptionLabel')}</label>
                {aiEnabled && (
                  <button
                    className="btn ghost small cpr-ai"
                    onClick={() => void aiDraft()}
                    disabled={aiBusy || !remoteUrl || !differs}
                    title={t('createPR.aiDraftTitle')}
                  >
                    {aiBusy ? <Loader2 size={12} className="spin" /> : <Sparkles size={12} />} {t('createPR.aiDraft')}
                  </button>
                )}
              </div>
              {/* Commits the target already carries under another hash (a squash, a
                  cherry-pick) are not listed: say how many, so none goes missing silently. */}
              {!!cmp?.alreadyInBase && (
                <p className="settings-hint">
                  {interp(t(cmp.alreadyInBase === 1 ? 'createPR.alreadyInBaseOne' : 'createPR.alreadyInBase'), {
                    n: cmp.alreadyInBase,
                    target
                  })}
                </p>
              )}
              <MarkdownEditor
                inputClassName="pr-body"
                value={body}
                onChange={(v) => {
                  bodyTouched.current = true
                  setBody(v)
                }}
                placeholder={t('createPR.descriptionPlaceholder')}
                ariaLabel={t('createPR.descriptionLabel')}
                mentions={mentions}
                getReferences={getReferences}
                // A dialog would cover the handbook page the full guide opens.
                helpLink={false}
              />
            </div>

            {remoteUrl && metaState === 'loading' && (
              <p className="prmeta-status">
                <Loader2 size={12} className="spin" /> {t('createPR.metaLoading')}
              </p>
            )}
            {remoteUrl && metaState === 'failed' && <p className="prmeta-hint">{t('createPR.metaLoadFailed')}</p>}
            {fields.length > 0 && (
              <section className="cpr-card cpr-meta">
                {fields.map((f) => {
                  const Icon = FIELD_ICON[f]
                  return (
                    <div key={f} className="prmeta-field cpr-meta-row">
                      <span className="cpr-meta-label">
                        <Icon size={13} aria-hidden="true" />
                        {t(FIELD_LABEL[f])}
                      </span>
                      <PrMetaPicker
                        label={t(FIELD_LABEL[f])}
                        items={f === 'labels' ? labelRows : people[f]}
                        value={picked[f]}
                        onChange={(next) => setPicked((p) => ({ ...p, [f]: next }))}
                        placeholder={t(getPickerPlaceholder(meta, f))}
                        placeholderAlways
                        failed={!!meta?.failed.includes(f)}
                        partial={!!meta?.partial?.includes(f)}
                        allowFree={freeEntry(meta, f)}
                        people={f !== 'labels'}
                        text={pending[f] ?? ''}
                        onTextChange={(text) => setPending((p) => ({ ...p, [f]: text }))}
                      />
                    </div>
                  )
                })}
              </section>
            )}

            {remoteUrl && hasIssueLinks(provider) && (
              <section className="cpr-card cpr-meta">
                <div className="prmeta-field cpr-meta-row">
                  <span className="cpr-meta-label">
                    <CircleDot size={13} aria-hidden="true" />
                    {t('issuePicker.label')}
                  </span>
                  <IssuePicker
                    repoPath={spec.repoPath}
                    remoteUrl={remoteUrl}
                    tokens={tokens}
                    value={issues}
                    onChange={setIssues}
                    text={issueText}
                    onTextChange={setIssueText}
                    disabled={busy}
                  />
                  <p className="prmeta-hint">
                    {interp(t(issueKeyword === 'closes' ? 'issuePicker.hintCloses' : 'issuePicker.hintRefs'), {
                      line: issues[0] ? getIssueLinkLine(provider, issueKeyword, issues[0].id) : getIssueLinkLine(provider, issueKeyword, 12)
                    })}
                  </p>
                </div>
              </section>
            )}

            {remoteUrl && provider === 'azure' && (
              <section className="cpr-card cpr-meta">
                <div className="prmeta-field cpr-meta-row">
                  <span className="cpr-meta-label">
                    <ClipboardList size={13} aria-hidden="true" />
                    {t('workItemPicker.label')}
                  </span>
                  <WorkItemPicker
                    repoPath={spec.repoPath}
                    remoteUrl={remoteUrl}
                    azureToken={tokens.azure}
                    value={workItems}
                    onChange={(next) => {
                      workItemsTouched.current = true
                      setWorkItems(next)
                    }}
                    text={workItemText}
                    onTextChange={setWorkItemText}
                    disabled={busy}
                  />
                </div>
              </section>
            )}
          </div>

          {canComment && (
            <ItemCommentField
              repoPath={spec.repoPath}
              isAzure={provider === 'azure'}
              items={linkedItems}
              skipped={uncommented}
              onSkippedChange={setUncommented}
              isOn={isCommenting}
              onToggle={setIsCommenting}
              text={commentText}
              getFilledText={getCommentText}
              isEdited={commentDraft !== null}
              onTextChange={setCommentDraft}
              mentions={mentions}
              getReferences={getReferences}
              disabled={busy}
            />
          )}
        </div>

        <div className="cpr-options">
          <label className="pr-draft">
            <input type="checkbox" checked={draft} onChange={(e) => setDraft(e.target.checked)} />
            <span>{t('createPR.createDraft')}</span>
          </label>
          <label className="pr-draft">
            <input
              type="checkbox"
              checked={openAfter}
              onChange={(e) => {
                setOpenAfter(e.target.checked)
                writeOpenAfterCreate(globalThis.localStorage, e.target.checked)
              }}
            />
            <span>{t('createPR.openAfterCreate')}</span>
          </label>
        </div>
      </div>

      <div className="modal-actions pr-actions">
        <button
          className="btn ghost cpr-open-web"
          onClick={openInBrowser}
          // The host's page has nothing to compare from a branch it does not have yet.
          disabled={busy || !remoteUrl || !differs || sourceState.state === 'notPushed'}
          title={t('createPR.openBrowserTitle')}
        >
          <ExternalLink size={13} /> {t('createPR.openBrowser')}
        </button>
        <span className="pr-actions-spacer" />
        <button className="btn ghost" onClick={closeModal} disabled={busy}>
          {t('bisect.cancel')}
        </button>
        <button className="btn primary" onClick={() => void submit()} disabled={!valid}>
          {busy ? <Loader2 size={13} className="spin" /> : null} {commentCount === 0
            ? t('createPR.createButton')
            : commentCount === 1
              ? t('itemComment.createOne')
              : interp(t('itemComment.createMany'), { n: commentCount })}
        </button>
      </div>
    </>
  )
}

/** The target: where the work lands — a base, not one more branch. */
function BaseIcon(): React.JSX.Element {
  return (
    <svg
      width={13}
      height={13}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="refpick-kind"
      aria-hidden="true"
    >
      <path d="M3 15a9 9 0 0 0 18 0V9H3z" />
    </svg>
  )
}
