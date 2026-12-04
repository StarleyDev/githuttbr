import type { CommitEditPreview } from '../../../shared/types'
import type { TranslationKey } from '../i18n'

/**
 * Pure pieces of the commit editor's layout: the header's change count, the
 * first file a preview conflicts on and the "Add file" search. Messages come back as a
 * key plus variables, so they follow a language switch.
 */

export interface PanelMessage {
  key: TranslationKey
  vars: Record<string, string | number>
}

/** The header pill: the message counts once, each edited file once. */
export function countUnappliedChanges(messageChanged: boolean, changedFiles: number): number {
  return (messageChanged ? 1 : 0) + changedFiles
}

/** The pill's text, singular apart from the rest. */
export function describeUnappliedChanges(n: number): PanelMessage {
  return n === 1 ? { key: 'commitEdit.unappliedOne', vars: {} } : { key: 'commitEdit.unapplied', vars: { n } }
}

/** The first file the cascade conflicts on, for the line under the buttons. */
export function firstConflictFile(preview: CommitEditPreview | null): string | null {
  const step = preview?.steps.find((s) => s.status === 'conflict')
  return step?.files[0] ?? null
}

/**
 * Paths for the "Add file" search: case-insensitive substring match, the ones
 * already listed left out, file-name matches before directory-only ones, capped
 * so a huge snapshot cannot flood the list.
 */
export function filterEditableFiles(all: string[], query: string, listed: Set<string>, limit = 50): string[] {
  const q = query.trim().toLowerCase()
  const byName: string[] = []
  const byDir: string[] = []
  for (const path of all) {
    if (listed.has(path)) continue
    const lower = path.toLowerCase()
    if (q && !lower.includes(q)) continue
    const name = lower.slice(lower.lastIndexOf('/') + 1)
    if (!q || name.includes(q)) byName.push(path)
    else byDir.push(path)
    if (byName.length >= limit) break
  }
  return [...byName, ...byDir].slice(0, limit)
}
