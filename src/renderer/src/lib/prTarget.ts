import type { RemoteBranchInfo } from '../../../shared/types'
import { isPlainBranchName } from '../../../shared/branchName'
import type { TranslationKey } from '../i18n'

/**
 * The branches an open pull request can be pointed at instead: the ones the
 * host has — read from this clone's copy of the PR's remote — less the PR's
 * own source and the target it already has. A branch only here is left out:
 * the host would refuse it, so offering it would only lead to an error.
 */
export function getPrTargetOptions(
  remotes: readonly Pick<RemoteBranchInfo, 'remote' | 'name'>[],
  remote: string | undefined,
  pr: { source: string; target: string }
): string[] {
  if (!remote) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const r of remotes) {
    // A remote's HEAD symref is a pointer, not a branch to merge into.
    if (r.remote !== remote || r.name === 'HEAD' || r.name === pr.source || r.name === pr.target) continue
    if (seen.has(r.name)) continue
    seen.add(r.name)
    out.push(r.name)
  }
  return out
}

/** What picking `choice` in the target field leads to. */
export type PrTargetChoice =
  | { kind: 'change'; target: string }
  | { kind: 'unchanged' }
  | { kind: 'refused'; reason: TranslationKey }

/**
 * Whether a typed or picked name is a target to ask about. The field takes free
 * text (a branch pushed since the last fetch is not listed yet), so this is the
 * check between it and the host: the PR's own source would merge into itself.
 */
export function getPrTargetChoice(choice: string, pr: { source: string; target: string }): PrTargetChoice {
  const target = choice.trim()
  if (!target || target === pr.target) return { kind: 'unchanged' }
  if (target === pr.source) return { kind: 'refused', reason: 'prPage.targetIsSource' }
  if (!isPlainBranchName(target)) return { kind: 'refused', reason: 'prPage.targetInvalid' }
  return { kind: 'change', target }
}
