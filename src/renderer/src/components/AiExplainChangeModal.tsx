import { useEffect, useState } from 'react'
import { ChevronDown, Loader2, Sparkles } from 'lucide-react'
import { aiApi, gitApi } from '../infrastructure/api'
import { useUIStore, type ModalSpec } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import { useT } from '../i18n'
import { MarkdownHtml } from './MarkdownHtml'

/**
 * "What is this?" for a commit or a branch someone else wrote: the AI reads
 * the commit messages and the diff and says what the change does and where a
 * reviewer should look. A branch is read against its base, switchable here.
 */
export function AiExplainChangeModal({
  spec
}: {
  spec: Extract<ModalSpec, { kind: 'ai-explain-change' }>
}): React.JSX.Element {
  const t = useT()
  const closeModal = useUIStore((s) => s.closeModal)
  const [target, setTarget] = useState(spec.target)
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setText(null)
    setError(null)
    const run = async (): Promise<string> => {
      const cfg = { ...useSettingsStore.getState().aiFor('explain'), cliCwd: spec.repoPath }
      if (spec.changeKind === 'commit') {
        const diff = await gitApi.commitDiff(spec.repoPath, spec.ref)
        return aiApi.explainChange({ kind: 'commit', title: spec.title, subjects: [spec.title], diff }, cfg)
      }
      const cmp = await gitApi.compareBranches(spec.repoPath, spec.ref, target ?? '')
      if (!cmp.diff.trim()) return t('aiExplain.noDiff')
      const subjects = cmp.aheadCommits.map((c) => c.subject).reverse()
      return aiApi.explainChange({ kind: 'branch', title: spec.ref, subjects, diff: cmp.diff }, cfg)
    }
    run()
      .then((out) => !cancelled && setText(out || t('explain.empty')))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : String(err)))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.repoPath, spec.ref, spec.changeKind, target])

  return (
    <>
      <div className="ai-pr-header">
        <Sparkles size={16} />
        <h3>{t(spec.changeKind === 'commit' ? 'aiExplain.titleCommit' : 'aiExplain.titleBranch')}</h3>
        <span className="ai-pr-title">{spec.title}</span>
      </div>
      {spec.changeKind === 'branch' && target && (
        <p className="ai-pr-branches">
          <code>{spec.ref}</code> →{' '}
          <button
            type="button"
            className="btn ghost tiny"
            aria-haspopup="menu"
            title={t('aiPrReview.changeTarget')}
            disabled={text === null && !error}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              useUIStore.getState().openContextMenu(
                r.left,
                r.bottom + 4,
                (spec.targets ?? []).map((b) => ({ label: b, checked: b === target, onClick: () => setTarget(b) }))
              )
            }}
          >
            <code>{target}</code>
            <ChevronDown size={11} aria-hidden="true" />
          </button>
        </p>
      )}
      {error ? (
        <p className="line-history-empty line-history-error">{error}</p>
      ) : text === null ? (
        <div className="ai-pr-loading">
          <Loader2 size={20} className="spin" />
          <span>{t('aiPrReview.analysing')}</span>
        </div>
      ) : (
        <div className="ai-pr-body">
          <MarkdownHtml className="ai-pr-text md-preview" markdown={text} />
        </div>
      )}
      <div className="modal-actions">
        <button className="btn ghost" onClick={closeModal}>
          {t('common.close')}
        </button>
      </div>
    </>
  )
}
