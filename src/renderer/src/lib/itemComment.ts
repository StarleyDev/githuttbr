import type { TranslationKey } from '../i18n'
import type { AppSettings, ItemCommentFailure } from '../../../shared/types'
import { trimRepoPath } from '../../../shared/repoPathKey'
import { azureOrgOf, workItemUrl } from './workItem'

/**
 * The comment a new pull request leaves on the work items or issues it links:
 * its template and `{fields}`, and the ones that could not be sent. No React.
 */

export type ItemCommentField = 'link' | 'number' | 'title' | 'description' | 'source' | 'target' | 'author' | 'commits'

/** Every field, in the order the editor offers them, with its name and what it stands for in the app's language. */
export const ITEM_COMMENT_FIELDS: readonly { field: ItemCommentField; nameKey: TranslationKey; hintKey: TranslationKey }[] = [
  { field: 'link', nameKey: 'itemComment.fieldLink', hintKey: 'itemComment.fieldLinkHint' },
  { field: 'number', nameKey: 'itemComment.fieldNumber', hintKey: 'itemComment.fieldNumberHint' },
  { field: 'title', nameKey: 'itemComment.fieldTitle', hintKey: 'itemComment.fieldTitleHint' },
  { field: 'description', nameKey: 'itemComment.fieldDescription', hintKey: 'itemComment.fieldDescriptionHint' },
  { field: 'source', nameKey: 'itemComment.fieldSource', hintKey: 'itemComment.fieldSourceHint' },
  { field: 'target', nameKey: 'itemComment.fieldTarget', hintKey: 'itemComment.fieldTargetHint' },
  { field: 'author', nameKey: 'itemComment.fieldAuthor', hintKey: 'itemComment.fieldAuthorHint' },
  { field: 'commits', nameKey: 'itemComment.fieldCommits', hintKey: 'itemComment.fieldCommitsHint' }
]

/**
 * What a template may call each field. The names of every language count at
 * once: a template written in one still works after switching to the other.
 */
const FIELD_OF_NAME = new Map<string, ItemCommentField>([
  ['link', 'link'],
  ['number', 'number'],
  ['numero', 'number'],
  ['title', 'title'],
  ['titulo', 'title'],
  ['description', 'description'],
  ['descricao', 'description'],
  ['source', 'source'],
  ['origem', 'source'],
  ['target', 'target'],
  ['destino', 'target'],
  ['author', 'author'],
  ['autor', 'author'],
  ['commits', 'commits']
])

/** The field `{name}` stands for, whatever its case or accents; null when it is only text in braces. */
export function getItemCommentField(name: string): ItemCommentField | null {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return FIELD_OF_NAME.get(plain) ?? null
}

/**
 * The template with its fields replaced. A field without a value yet (the
 * link, before the pull request exists) stays as written, for a later fill.
 * One pass: a `{field}` inside a value is not filled in turn.
 */
export function fillItemComment(template: string, values: Partial<Record<ItemCommentField, string>>): string {
  return template.replace(/\{([\p{L}\p{M}]+)\}/gu, (whole, name: string) => {
    const field = getItemCommentField(name)
    return (field && values[field]) ?? whole
  })
}

/** Whether a text still holds `field`, under any of its names. */
export function hasItemCommentField(text: string, field: ItemCommentField): boolean {
  return fillItemComment(text, { [field]: '' }) !== text
}

type Translate = (key: TranslationKey) => string

/** The app's own template, its fields named in the app's language. */
export function getDefaultItemCommentTemplate(t: Translate): string {
  return fillItemComment(
    t('itemComment.defaultTemplate'),
    Object.fromEntries(ITEM_COMMENT_FIELDS.map((f) => [f.field, `{${t(f.nameKey)}}`]))
  )
}

type TemplateSettings = Pick<AppSettings, 'prItemCommentTemplate' | 'repoItemCommentTemplates'>

/** The repository's own template, or null when it uses the general one. */
export function getRepoItemCommentTemplate(s: TemplateSettings, repoPath: string): string | null {
  return s.repoItemCommentTemplates?.[trimRepoPath(repoPath)] || null
}

/** The template a pull request of this repository starts from: its own, else the general one, else the app's. */
export function getItemCommentTemplate(s: TemplateSettings, repoPath: string | null, t: Translate): string {
  const own = repoPath === null ? null : getRepoItemCommentTemplate(s, repoPath)
  return own ?? (s.prItemCommentTemplate || getDefaultItemCommentTemplate(t))
}

/** A work item or an issue a pull request links. */
export interface LinkedItem {
  id: number
  title: string
}

/** The items a comment goes to: the linked ones not unticked. */
export function getItemsToComment(items: readonly LinkedItem[], skipped: readonly number[]): LinkedItem[] {
  return items.filter((i) => !skipped.includes(i.id))
}

/** The page of a linked work item or issue, told by the address of the pull request that links it. */
export function getLinkedItemUrl(prUrl: string, id: number): string | null {
  const org = azureOrgOf(prUrl)
  if (org) return workItemUrl(org, id)
  const m = /^(https?:\/\/.+?)\/(?:pulls?|merge_requests)\/\d+(?:[/?#].*)?$/.exec(prUrl)
  return m ? `${m[1]}/issues/${id}` : null
}

/** A comment that did not reach every item: what to send again, and where. */
export interface UnsentItemComment {
  text: string
  prUrl: string
  items: (ItemCommentFailure & { title: string })[]
}

/** Pull requests whose unsent comment is kept; the oldest goes first. */
export const UNSENT_ITEM_COMMENTS_KEPT = 50

/** The stored list, with anything malformed left out. */
export function parseUnsentItemComments(value: unknown): Record<string, UnsentItemComment> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: Record<string, UnsentItemComment> = {}
  for (const [key, entry] of Object.entries(value)) {
    const e = entry as Partial<UnsentItemComment> | null
    if (!e || typeof e.text !== 'string' || typeof e.prUrl !== 'string' || !Array.isArray(e.items)) continue
    const items = e.items.filter(
      (i) => !!i && Number.isSafeInteger(i.id) && i.id > 0 && typeof i.title === 'string' && typeof i.error === 'string'
    )
    if (items.length) out[key] = { text: e.text, prUrl: e.prUrl, items }
  }
  return out
}

/** The list with one pull request's entry set, or gone when nothing is left to send. */
export function setUnsentItemComment(
  all: Readonly<Record<string, UnsentItemComment>>,
  key: string,
  entry: UnsentItemComment | null
): Record<string, UnsentItemComment> {
  const rest = Object.entries(all).filter(([k]) => k !== key)
  if (entry?.items.length) rest.push([key, entry])
  return Object.fromEntries(rest.slice(-UNSENT_ITEM_COMMENTS_KEPT))
}
