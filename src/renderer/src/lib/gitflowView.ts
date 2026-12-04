import type { GitflowConfig, GitflowKind, GitflowOverview } from '../../../shared/types'
import type { TranslationKey } from '../i18n'

/** How much a mistake costs, per kind: a feature stays in develop; a hotfix ships. */
export const GITFLOW_RISK: Record<GitflowKind, { level: 'low' | 'medium' | 'high'; key: TranslationKey }> = {
  feature: { level: 'low', key: 'gitflow.riskLow' },
  release: { level: 'medium', key: 'gitflow.riskMedium' },
  hotfix: { level: 'high', key: 'gitflow.riskHigh' }
}

export function getGitflowPrefix(config: GitflowConfig, kind: GitflowKind): string {
  return kind === 'feature' ? config.featurePrefix : kind === 'release' ? config.releasePrefix : config.hotfixPrefix
}

/** Where a kind starts from. */
export function getGitflowBase(config: GitflowConfig, kind: GitflowKind): string {
  return kind === 'hotfix' ? config.main : config.develop
}

/** Where a kind is merged when finished, in order. */
export function getGitflowTargets(config: GitflowConfig, kind: GitflowKind): string[] {
  return kind === 'feature' ? [config.develop] : [config.main, config.develop]
}

/** The setup screen's "how it will look": an example branch of each kind, and a tag. */
export function getGitflowPreview(config: GitflowConfig): { feature: string; release: string; hotfix: string; tag: string } {
  return {
    feature: `${config.featurePrefix}login`,
    release: `${config.releasePrefix}1.2.0`,
    hotfix: `${config.hotfixPrefix}1.1.1`,
    tag: `${config.versionTagPrefix}1.2.0`
  }
}

export interface FlowLane {
  /** main, develop, or a flow branch. */
  id: string
  label: string
  kind: 'main' | 'develop' | GitflowKind
  /** An open flow branch's numbers; null for main and develop. */
  ahead: number | null
  behind: number | null
  current: boolean
}

/**
 * The flow map, top to bottom as the mockup draws it: main, hotfixes,
 * releases, develop, features. A kind with nothing open still gets a lane
 * (with no branch), so the shape of the flow is always readable.
 */
export function getFlowLanes(config: GitflowConfig, overview: GitflowOverview, current: string): FlowLane[] {
  const of = (kind: GitflowKind): FlowLane[] => {
    const open = overview.branches.filter((b) => b.kind === kind)
    if (!open.length) {
      return [{ id: `empty:${kind}`, label: getGitflowPrefix(config, kind), kind, ahead: null, behind: null, current: false }]
    }
    return open.map((b) => ({ id: b.name, label: b.name, kind, ahead: b.ahead, behind: b.behind, current: b.name === current }))
  }
  return [
    { id: 'main', label: config.main, kind: 'main', ahead: null, behind: null, current: current === config.main },
    ...of('hotfix'),
    ...of('release'),
    { id: 'develop', label: config.develop, kind: 'develop', ahead: null, behind: null, current: current === config.develop },
    ...of('feature')
  ]
}
