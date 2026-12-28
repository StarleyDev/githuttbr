import type { BranchInfo, RemoteBranchInfo } from '../../../shared/types'
import type { TranslationKey } from '../i18n'

export interface SyncText {
  key: TranslationKey
  vars: Record<string, string | number>
}

/** A remote has a branch with this name, as of the last fetch. */
export const isBranchOnServer = (name: string | undefined, remotes: readonly Pick<RemoteBranchInfo, 'name'>[]): boolean =>
  !!name && remotes.some((r) => r.name === name)

/** What the Push button is about to do, in its own label. `pending` is false when there is nothing to send. */
export function getPushLabel(
  current: Pick<BranchInfo, 'upstream' | 'upstreamGone' | 'ahead'> | undefined,
  hasRemote: boolean,
  onServer: boolean
): SyncText & { pending: boolean } {
  if (!current || !hasRemote) return { key: 'toolbar.push', vars: {}, pending: false }
  // Already there, only not followed: how much is left to send is not known.
  if (!current.upstream || current.upstreamGone) return { key: onServer ? 'toolbar.push' : 'toolbar.publish', vars: {}, pending: !onServer }
  if (!current.ahead) return { key: 'toolbar.pushDone', vars: {}, pending: false }
  return { key: current.ahead === 1 ? 'toolbar.pushOne' : 'toolbar.pushMany', vars: { n: current.ahead }, pending: true }
}
