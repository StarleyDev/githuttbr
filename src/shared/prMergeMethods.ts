import type { PrMergeMethod } from './types'

/** Every merge method, in the order the merge box lists them. */
const MERGE_METHODS: readonly PrMergeMethod[] = ['merge', 'squash', 'rebase']

/**
 * The methods a repository's settings allow. Undefined when the host left one
 * out or allows none: unknown, so the page offers them all and the host answers.
 */
export function getAllowedMergeMethods(
  allowed: Partial<Record<PrMergeMethod, boolean | null>>
): PrMergeMethod[] | undefined {
  if (MERGE_METHODS.some((m) => typeof allowed[m] !== 'boolean')) return undefined
  const methods = MERGE_METHODS.filter((m) => allowed[m])
  return methods.length ? methods : undefined
}

/** What the merge box offers: the repository's methods, minus the one GitLab's API cannot be asked for. */
export function getOfferedMergeMethods(allowed: readonly PrMergeMethod[] | undefined, provider: string | null | undefined): PrMergeMethod[] {
  return (allowed ?? MERGE_METHODS).filter((m) => provider !== 'gitlab' || m !== 'rebase')
}

/** The method a merge uses: the one picked while it is still offered, else the first offered. */
export function getEffectiveMergeMethod(picked: PrMergeMethod | null, offered: readonly PrMergeMethod[]): PrMergeMethod {
  return picked && offered.includes(picked) ? picked : (offered[0] ?? 'merge')
}
