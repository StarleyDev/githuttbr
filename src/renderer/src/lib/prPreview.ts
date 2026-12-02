import { parsePrNumber } from '../../../shared/prRefs'
import type { BranchInfo, PrPreviewMode, PullRequest } from '../../../shared/types'

/**
 * Pure helpers for the "Preview locally" page — no React, no IPC, so the list
 * filtering, the command it shows and the previews it finds are testable.
 */

/** Open pull requests matching `query`: a number or link, or words of the title, author or branch. */
export function filterPreviewablePrs(prs: PullRequest[], query: string): PullRequest[] {
  const open = prs.filter((p) => !p.state || p.state === 'open')
  const q = query.trim().toLowerCase()
  if (!q) return open
  const n = parsePrNumber(query)
  if (n != null) return open.filter((p) => p.id === n)
  return open.filter((p) =>
    [p.title, p.author, p.sourceBranch, p.targetBranch].some((s) => s.toLowerCase().includes(q))
  )
}

/**
 * The git commands a preview runs, in order, as the main process runs them
 * (`previewRef` in main/git.ts) — shown on the page so nothing is hidden.
 */
export function getPreviewCommands(input: {
  remote: string
  ref: string
  mode: PrPreviewMode
  localBranch?: string
}): string[] {
  const fetch = `git fetch --no-tags ${input.remote} ${input.ref}`
  return input.mode === 'checkout'
    ? [fetch, `git checkout -B ${input.localBranch ?? ''} FETCH_HEAD`]
    : [fetch, 'git merge --no-commit --no-ff FETCH_HEAD']
}

export interface ActivePreview {
  name: string
  sha: string
  isCurrent: boolean
  /** The pull request number, for a `pr/N` branch. */
  number?: number
  /** The open pull request it previews, when the list has it. */
  pr?: PullRequest
}

/**
 * Local branches a preview left behind — `pr/N` and `preview/…`, the names
 * `defaultPreviewBranch` suggests — so they can be revisited or cleaned up.
 */
export function getActivePreviews(locals: BranchInfo[], prs: PullRequest[]): ActivePreview[] {
  const out: ActivePreview[] = []
  for (const b of locals) {
    const m = /^pr\/(\d+)$/.exec(b.name)
    if (!m && !b.name.startsWith('preview/')) continue
    const number = m ? Number(m[1]) : undefined
    out.push({
      name: b.name,
      sha: b.sha,
      isCurrent: b.isCurrent,
      ...(number != null ? { number, pr: prs.find((p) => p.id === number) } : {})
    })
  }
  return out
}
