import { useState } from 'react'
import { MessageSquareText } from 'lucide-react'
import { tabRepos } from '../../../shared/types'
import { trimRepoPath } from '../../../shared/repoPathKey'
import { interp, useT } from '../i18n'
import { fillItemComment, getItemCommentTemplate } from '../lib/itemComment'
import { useSettingsStore } from '../stores/settings'
import { ItemCommentTemplateEditor } from './ItemCommentTemplateEditor'
import { MarkdownHtml } from './MarkdownHtml'
import { SettingsCard, SettingsRow } from './SettingsCard'

/** Settings → Git & sync → Pull request review: the comment a new pull request leaves on what it links. */
export function ItemCommentSettings(): React.JSX.Element {
  const t = useT()
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const author = useSettingsStore((s) => s.activeProfile().gitName) || t('itemComment.sampleAuthor')
  // '' is every repository.
  const [repoPath, setRepoPath] = useState('')
  const own = settings.repoItemCommentTemplates ?? {}
  const repos = [...new Set([...settings.tabs.flatMap(tabRepos).map((r) => trimRepoPath(r.path)), ...Object.keys(own)])]
  const repoName = (path: string): string => path.split(/[\\/]/).pop() || path
  const preview = fillItemComment(getItemCommentTemplate(settings, repoPath || null, t), {
    link: 'https://example.com/pull/57',
    number: '57',
    title: t('itemComment.sampleTitle'),
    description: t('itemComment.sampleDescription'),
    source: 'feature/social-login',
    target: 'main',
    author,
    commits: '4'
  })

  return (
    <SettingsCard icon={<MessageSquareText size={14} />} title={t('itemComment.settings')} description={t('itemComment.settingsHint')}>
      <label className="settings-toggle-card" data-setting="itemComment.startOn">
        <input
          type="checkbox"
          checked={settings.prItemComment === true}
          onChange={(e) => {
            const on = e.target.checked
            update((s) => ({ ...s, prItemComment: on }))
          }}
        />
        <span className="settings-toggle-control" aria-hidden="true">
          <span className="settings-toggle-thumb" />
        </span>
        <span className="settings-toggle-copy">
          <strong>{t('itemComment.startOn')}</strong>
          <span className="settings-hint">{t('itemComment.startOnHint')}</span>
        </span>
      </label>
      <SettingsRow
        setting="itemComment.useIn"
        label={t('itemComment.useIn')}
        hint={t(repoPath && !own[repoPath] ? 'itemComment.useInGeneralHint' : 'itemComment.useInHint')}
      >
        <select aria-label={t('itemComment.useIn')} value={repoPath} onChange={(e) => setRepoPath(e.target.value)}>
          <option value="">{t('itemComment.allRepos')}</option>
          {repos.map((path) => (
            <option key={path} value={path} title={path}>
              {own[path] ? interp(t('itemComment.repoWithOwn'), { name: repoName(path) }) : repoName(path)}
            </option>
          ))}
        </select>
      </SettingsRow>
      <div className="settings-field wide item-comment-columns" data-setting="itemComment.template">
        <ItemCommentTemplateEditor key={repoPath} repoPath={repoPath || null} />
        <div className="item-comment-sample">
          <span className="settings-field-label">{t('itemComment.preview')}</span>
          <span className="settings-hint">{t('itemComment.previewHint')}</span>
          <MarkdownHtml className="md-preview item-comment-preview" markdown={preview} />
        </div>
      </div>
    </SettingsCard>
  )
}
