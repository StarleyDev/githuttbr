import type { TranslationKey } from '../i18n'

/** Every section of the sidebar, in its default order: what Settings → Layout can hide, and what the preview draws.
 *  Ids must match the `sections` record in Sidebar.tsx. What Settings hides is the global default;
 *  a repository's own sections menu can still override it. */
export const SIDEBAR_SECTIONS: { id: string; labelKey: TranslationKey }[] = [
  { id: 'local', labelKey: 'sidebar.local' },
  { id: 'remotes', labelKey: 'sidebar.remotes' },
  { id: 'prs', labelKey: 'sidebar.pullRequests' },
  { id: 'ai-reviews', labelKey: 'sidebar.aiReviews' },
  { id: 'issues', labelKey: 'sidebar.issues' },
  { id: 'milestones', labelKey: 'sidebar.milestones' },
  { id: 'tags', labelKey: 'sidebar.tags' },
  { id: 'releases', labelKey: 'sidebar.releases' },
  { id: 'stashes', labelKey: 'sidebar.stashes' },
  { id: 'todos', labelKey: 'sidebar.todos' },
  { id: 'bookmarks', labelKey: 'sidebar.bookmarks' },
  { id: 'worktrees', labelKey: 'sidebar.worktrees' },
  { id: 'submodules', labelKey: 'sidebar.submodules' }
]

/** The hidden sections with `id` turned the other way. */
export function toggleSection(hidden: string[] | undefined, id: string): string[] {
  const current = hidden ?? []
  return current.includes(id) ? current.filter((other) => other !== id) : [...current, id]
}

/**
 * How many refs a sidebar section can hold before it is treated as "huge".
 *
 * Above this, two things change, both aimed at repositories carrying thousands
 * of never-deleted remote branches: the section's rows stop laying out and
 * painting while scrolled out of view (`.sb-body.is-huge` in styles.css), and
 * the section stops opening by default.
 */
export const HUGE_SECTION = 300

/**
 * Whether a section should start open.
 *
 * A section that would otherwise open by default (Local, and every branch
 * folder) stays closed when it holds enough refs that mounting them all is
 * itself what makes the sidebar slow. Below the threshold nothing changes;
 * above it the user opens what they actually want, and that choice is
 * persisted. This picks only the default for a section nobody has touched yet.
 *
 * `base` carries a caller's own reason to stay closed (a non-origin remote),
 * which the size rule can veto but never overrule.
 */
export function openUnlessHuge(count: number, base = true): boolean {
  return base && count <= HUGE_SECTION
}
