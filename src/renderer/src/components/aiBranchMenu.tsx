import { Sparkles } from 'lucide-react'
import { t } from '../i18n'
import { useSettingsStore } from '../stores/settings'
import { useUIStore, type MenuItem } from '../stores/ui'

/**
 * "Review with AI…" and "Explain branch with AI" for one local branch, read
 * against main (or master, else another branch) — switchable before it starts.
 * One builder for every branch menu, so the sidebar's and the toolbar
 * picker's cannot drift apart. Empty with AI off, or with no other branch.
 */
export function aiBranchMenuItems(repoPath: string, branch: string, locals: string[], onPick?: () => void): MenuItem[] {
  if (useSettingsStore.getState().activeAI().enabled === false) return []
  const others = locals.filter((n) => n !== branch)
  const target = others.find((n) => n === 'main' || n === 'master') ?? others[0]
  if (!target) return []
  const { openModal } = useUIStore.getState()
  return [
    {
      label: t('sidebar.aiBranchReview'),
      icon: <Sparkles size={15} />,
      onClick: () => {
        onPick?.()
        useSettingsStore.getState().openPageTab({ type: 'ai-reviews', repoPath, create: { kind: 'branch', source: branch, target } })
      }
    },
    {
      label: t('aiExplain.menuBranch'),
      icon: <Sparkles size={15} />,
      onClick: () => {
        onPick?.()
        openModal({ kind: 'ai-explain-change', repoPath, changeKind: 'branch', ref: branch, title: branch, target, targets: others })
      }
    }
  ]
}
