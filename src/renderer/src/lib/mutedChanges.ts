// Which of the changes held back during the app's own git write still need a
// refresh. Pure, so the timing rules are tested without a watch or a clock.
import type { MutedChanges } from '../../../shared/types'

export interface MutedChangeContext {
  /** When a refresh last began reading the status; 0 if none did. */
  statusReadAt: number
  /** When a refresh last began reading refs and history; 0 if none did. */
  refsReadAt: number
}

/**
 * A refresh covers every change made before it began, but only in what it read:
 * a change under `.git` needs a refresh that read the refs, one in the working
 * tree or the index a refresh that read the status. Asked once no app write is
 * pending, since the refresh closing a write is the one most likely to cover it.
 */
export function getMutedRefresh(muted: MutedChanges, ctx: MutedChangeContext): 'none' | 'status' | 'light' | 'full' {
  const after = (at: number | undefined, readAt: number): boolean => at !== undefined && at > readAt
  if (after(muted.git, ctx.refsReadAt)) return 'full'
  if (after(muted.tree, ctx.statusReadAt)) return 'light'
  // Often the refresh's own `git status` saving the index, so keep it cheap.
  return after(muted.index, ctx.statusReadAt) ? 'status' : 'none'
}
