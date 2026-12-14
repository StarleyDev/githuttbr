/**
 * Where undoing a commit goes, and whether redoing it amends again. A commit
 * goes back to its parent. An amend goes back to the commit it replaced —
 * resolved before the amend ran — with the amend's changes left staged; its
 * parent would undo the amended commit as well. When that commit could not be
 * resolved, the amend is undone as a plain commit, the only thing known.
 */
export function getCommitUndoPlan(amend: boolean, replaced: string | null): { resetTo: string; redoAmends: boolean } {
  return amend && replaced ? { resetTo: replaced, redoAmends: true } : { resetTo: 'HEAD~1', redoAmends: false }
}
