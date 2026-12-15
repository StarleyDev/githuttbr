import type { MergeOptionChoice } from '../../../shared/types'

export const PLAIN_MERGE: MergeOptionChoice = { commit: 'default', favour: '', ignoreSpace: '', strategy: 'ort' }

/**
 * The switches the merge dialog opens with. Usually the last ones used in the
 * repository — but not when it was opened to resolve a pull request's
 * conflicts: a remembered squash records no merge, so the host would go on
 * seeing the conflict, and a remembered `ours` would drop the target's changes
 * without a word. `--no-ff` there also overrides a `merge.ff = only` config.
 */
export function getMergeDialogOptions(remembered: MergeOptionChoice | undefined, resolvingPr: boolean): MergeOptionChoice {
  if (resolvingPr) return { ...PLAIN_MERGE, commit: 'noFf' }
  return { ...PLAIN_MERGE, ...remembered }
}
