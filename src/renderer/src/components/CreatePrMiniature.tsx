import { Check, GitPullRequest } from 'lucide-react'
import { useT } from '../i18n'
import { fillItemComment, getDefaultItemCommentTemplate } from '../lib/itemComment'
import type { AppSettings } from '../../../shared/types'

/**
 * The Create pull request window in miniature, over the workspace in the live
 * preview. Drawn apart from the real one, which reads the repository and asks
 * the host as it opens.
 */
export function CreatePrMiniature({ layout }: { layout: NonNullable<AppSettings['createPrLayout']> }): React.JSX.Element {
  const t = useT()
  const comment = fillItemComment(getDefaultItemCommentTemplate(t), {
    title: t('itemComment.sampleTitle'),
    source: 'feature/login',
    target: 'main',
    author: t('itemComment.sampleAuthor')
  })
  return (
    <div className="ap-veil">
      <div className={`ap-create-pr ${layout}`}>
        <strong className="ap-create-pr-title">
          <GitPullRequest size={11} /> {t('createPR.title')}
        </strong>
        <div className="ap-create-pr-fields">
          <div className="ap-create-pr-heading">
            <small>{t('createPR.titleLabel')}</small>
            <span className="ap-field">{t('itemComment.sampleTitle')}</span>
          </div>
          <div className="ap-create-pr-main">
            <small>{t('createPR.descriptionLabel')}</small>
            <span className="ap-field ap-create-pr-description">{t('itemComment.sampleDescription')}</span>
            <span className="ap-field">{t('createPR.reviewersLabel')}</span>
            {/* i18n-ignore sample work item number */}
            <span className="ap-field">{t('workItemPicker.label')} <b>#1234</b></span>
          </div>
          <div className="ap-create-pr-comment">
            <span>
              <Check size={9} /> {t('itemComment.onWorkItem')}
            </span>
            <span className="ap-field">{comment}</span>
          </div>
        </div>
        <span className="ap-create-pr-button">{t('itemComment.createOne')}</span>
      </div>
    </div>
  )
}
