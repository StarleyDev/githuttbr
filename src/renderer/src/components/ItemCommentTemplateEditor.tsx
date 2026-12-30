import { useT } from '../i18n'
import {
  getDefaultItemCommentTemplate,
  getItemCommentTemplate,
  getRepoItemCommentTemplate,
  ITEM_COMMENT_FIELDS
} from '../lib/itemComment'
import { useSettingsStore } from '../stores/settings'
import { TemplateFieldsEditor } from './TemplateFieldsEditor'

/**
 * The template of the comment left on linked items: every repository's, or one
 * repository's own. Saved as it is typed. Shared by Settings and Create PR.
 */
export function ItemCommentTemplateEditor({ repoPath }: { repoPath: string | null }): React.JSX.Element {
  const t = useT()
  const settings = useSettingsStore((s) => s.settings)
  const setItemCommentTemplate = useSettingsStore((s) => s.setItemCommentTemplate)
  const saved = repoPath === null ? settings.prItemCommentTemplate || null : getRepoItemCommentTemplate(settings, repoPath)
  const fallback = repoPath === null ? getDefaultItemCommentTemplate(t) : getItemCommentTemplate(settings, null, t)

  return (
    <TemplateFieldsEditor
      label={t('itemComment.template')}
      hint={t('itemComment.templateHint')}
      value={saved ?? fallback}
      getFields={() => ITEM_COMMENT_FIELDS.map((f) => ({ name: t(f.nameKey), hint: t(f.hintKey) }))}
      resetLabel={t(repoPath === null ? 'itemComment.useOriginal' : 'itemComment.useGeneral')}
      onChange={(text) => setItemCommentTemplate(repoPath, text === fallback ? null : text)}
      onReset={saved !== null ? () => setItemCommentTemplate(repoPath, null) : undefined}
    />
  )
}
