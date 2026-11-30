import type { BranchInfo, RemoteBranchInfo } from '../../../shared/types'

/** A branch the Create pull request dialog offers, and where it lives. */
export interface PrBranchOption {
  /** The branch name as the host knows it — never `origin/` prefixed. */
  value: string
  kind: 'local' | 'remote'
}

/**
 * Every branch a pull request can name: the local ones, then the ones only on
 * `remote` — a pull request is opened between branches of the host, so a branch
 * nobody checked out here is as good a source or target as any.
 */
export function getPrBranchOptions(
  locals: readonly Pick<BranchInfo, 'name'>[],
  remotes: readonly Pick<RemoteBranchInfo, 'remote' | 'name'>[],
  remote: string
): PrBranchOption[] {
  const local = new Set(locals.map((b) => b.name))
  const options: PrBranchOption[] = locals.map((b) => ({ value: b.name, kind: 'local' }))
  for (const r of remotes) {
    if (r.remote !== remote || local.has(r.name)) continue
    local.add(r.name)
    options.push({ value: r.name, kind: 'remote' })
  }
  return options
}

/**
 * Where the source branch stands against the remote the pull request is opened on:
 * - `remoteOnly`: not checked out here — the pull request can be opened as it is;
 * - `notPushed`: only here — the host has nothing to open it from yet;
 * - `ahead`: here and there, with commits not pushed — the host shows what it has;
 * - `synced`: nothing to do.
 * `ref` is what git reads for the comparison: the remote's copy when there is no
 * local one.
 */
export type PrSourceState = 'synced' | 'remoteOnly' | 'notPushed' | 'ahead'

export function getPrSourceState(
  source: string,
  locals: readonly Pick<BranchInfo, 'name' | 'upstream' | 'ahead'>[],
  remotes: readonly Pick<RemoteBranchInfo, 'remote' | 'name' | 'fullName'>[],
  remote: string
): { state: PrSourceState; ref: string; ahead: number } {
  const local = locals.find((b) => b.name === source)
  const there = remotes.find((r) => r.remote === remote && r.name === source)
  if (!local) return { state: there ? 'remoteOnly' : 'synced', ref: there ? there.fullName : source, ahead: 0 }
  if (!there) return { state: 'notPushed', ref: source, ahead: 0 }
  // Ahead only counts against that same remote branch; another upstream says nothing about it.
  const ahead = local.upstream === there.fullName ? local.ahead : 0
  return { state: ahead > 0 ? 'ahead' : 'synced', ref: source, ahead }
}
