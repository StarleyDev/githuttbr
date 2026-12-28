import { useEffect, useMemo, useState } from 'react'
import { ListChecks } from 'lucide-react'
import { gitlabServerBases } from '../../../shared/gitlabInstance'
import { shellApi } from '../infrastructure/api'
import { useSettingsStore } from '../stores/settings'
import { openPrFromList } from '../stores/prList'
import { interp, useT } from '../i18n'
import { getInboxSections, type HostingSummary, type InboxEntry } from '../lib/missionControl'
import { bitbucketServerBasesOf, enterpriseBasesOf, isReviewableRemote } from '../lib/hosting'
import { EMPTY_FILTERS } from '../lib/prList'
import { getPrSelectionKey, withoutPrs, type PrCopyFormat } from '../lib/prCopyList'
import { useUIStore } from '../stores/ui'
import { PrListRow } from './PrListRow'
import { copyPrSelection, PrSelectBar } from './PrSelectBar'

/**
 * Mission control's pull request inbox: every open pull request of the
 * repositories on screen, across hosts, in three piles — waiting for your
 * review, yours, the rest. Built from what the repository rows already read
 * from their hosts: switching to it asks nothing new. **Select** turns the rows
 * into checkboxes to copy, close or move to draft several, across repositories.
 */
export function MissionPrInbox({
  repos,
  query,
  onReadAgain
}: {
  repos: { path: string; hosting: HostingSummary | undefined }[]
  query: string
  /** Asks the hosts again: some of these pull requests just changed. */
  onReadAgain: (repoPaths: readonly string[]) => void
}): React.JSX.Element {
  const t = useT()
  const profiles = useSettingsStore((s) => s.settings.profiles)
  const visits = useSettingsStore((s) => s.settings.prVisits)
  const [othersOpen, setOthersOpen] = useState(true)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const now = Date.now()
  const stopSelecting = (): void => {
    setSelecting(false)
    setSelected(new Set())
  }
  useEffect(() => {
    if (!selecting) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || useUIStore.getState().modal) return
      e.preventDefault()
      setSelecting(false)
      setSelected(new Set())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selecting])

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase()
    const all = getInboxSections(repos.map((r) => ({ repoPath: r.path, remoteUrl: r.hosting?.remoteUrl, prs: r.hosting?.prs })))
    if (!q) return all
    const keep = (e: InboxEntry): boolean =>
      e.pr.title.toLowerCase().includes(q) ||
      e.pr.author.toLowerCase().includes(q) ||
      `#${e.pr.id}`.includes(q) ||
      e.repoPath.toLowerCase().includes(q)
    return { awaiting: all.awaiting.filter(keep), mine: all.mine.filter(keep), others: all.others.filter(keep) }
  }, [repos, query])

  const reviewable = (remoteUrl: string): boolean =>
    isReviewableRemote(
      remoteUrl,
      gitlabServerBases(profiles),
      profiles.map((p) => p.forgejoUrl?.trim() ?? '').filter(Boolean),
      enterpriseBasesOf(profiles),
      bitbucketServerBasesOf(profiles)
    )

  const open = (e: InboxEntry): void => {
    if (!reviewable(e.remoteUrl)) {
      void shellApi.openExternal(e.pr.url)
      return
    }
    openPrFromList(
      e.repoPath,
      { number: e.pr.id, title: e.pr.title, remoteUrl: e.remoteUrl },
      { entries: [{ number: e.pr.id, title: e.pr.title, remoteUrl: e.remoteUrl }], filters: EMPTY_FILTERS, tab: 'open' },
      'mission'
    )
  }

  const card = (list: InboxEntry[]): React.JSX.Element => (
    <ul className="prl-card" aria-label={t('prList.title')}>
      {list.map((e) => (
        <li key={`${e.remoteUrl}#${e.pr.id}`} className="mc-inbox-item">
          <span className="mc-inbox-repo mono" title={e.repoPath}>
            {e.repoPath.split(/[\\/]/).pop()}
          </span>
          <PrListRow
            item={{ pr: e.pr, remoteUrl: e.remoteUrl }}
            query={query}
            me={null}
            now={now}
            visits={visits}
            onOpen={() => open(e)}
            selection={
              selecting
                ? {
                    checked: selected.has(getPrSelectionKey(e)),
                    onToggle: () =>
                      setSelected((cur) => {
                        const next = new Set(cur)
                        const key = getPrSelectionKey(e)
                        if (!next.delete(key)) next.add(key)
                        return next
                      })
                  }
                : undefined
            }
          />
        </li>
      ))}
    </ul>
  )

  const total = sections.awaiting.length + sections.mine.length + sections.others.length
  if (total === 0) {
    return <p className="mc-inbox-empty">{t(query.trim() ? 'prList.noMatches' : 'mission.inboxEmpty')}</p>
  }

  // On screen, in order: a folded "Others" is not picked by "select all".
  const shown = [...sections.awaiting, ...sections.mine, ...(othersOpen ? sections.others : [])]
  const allShownPicked = shown.every((e) => selected.has(getPrSelectionKey(e)))
  const picked = [...sections.awaiting, ...sections.mine, ...sections.others].filter((e) => selected.has(getPrSelectionKey(e)))

  return (
    <div className="prl-page mc-inbox">
      <div className="mc-inbox-tools">
        <button
          className={`prl-btn ${selecting ? 'active' : ''}`}
          aria-pressed={selecting}
          title={t('prList.selectTitle')}
          onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
        >
          <ListChecks size={13} />
          {t('prList.select')}
        </button>
      </div>
      {selecting && (
        <PrSelectBar
          count={selected.size}
          shown={shown.length}
          allShownPicked={allShownPicked}
          onPickShown={() =>
            setSelected((cur) => {
              const next = new Set(cur)
              for (const e of shown) next.add(getPrSelectionKey(e))
              return next
            })
          }
          onClear={() => setSelected(new Set())}
          onCopy={(format: PrCopyFormat) => copyPrSelection(picked, format)}
          onCancel={stopSelecting}
          changeable={picked.filter((e) => reviewable(e.remoteUrl))}
          onChanged={(changed) => setSelected((cur) => withoutPrs(cur, changed))}
          onReadAgain={(changed) => {
            // Another folder of the same repository lists them too.
            const remotes = new Set(changed.map((e) => e.remoteUrl))
            onReadAgain(repos.filter((r) => r.hosting?.remoteUrl && remotes.has(r.hosting.remoteUrl)).map((r) => r.path))
          }}
        />
      )}
      <div className="prl-sections">
        {sections.awaiting.length > 0 && (
          <section>
            <h2 className="prl-section prl-section-awaiting">
              {interp(t('prList.sectionAwaiting'), { n: sections.awaiting.length })}
            </h2>
            {card(sections.awaiting)}
          </section>
        )}
        {sections.mine.length > 0 && (
          <section>
            <h2 className="prl-section">{interp(t('prList.sectionMine'), { n: sections.mine.length })}</h2>
            {card(sections.mine)}
          </section>
        )}
        {sections.others.length > 0 && (
          <section>
            <h2 className="prl-section">
              {interp(t('prList.sectionOthers'), { n: sections.others.length })}
              <button className="prl-section-toggle" aria-expanded={othersOpen} onClick={() => setOthersOpen((v) => !v)}>
                {othersOpen ? t('prList.sectionHide') : t('prList.sectionShow')}
              </button>
            </h2>
            {othersOpen && card(sections.others)}
          </section>
        )}
      </div>
    </div>
  )
}
