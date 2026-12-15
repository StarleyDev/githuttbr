import type { HostingProvider } from '../../../shared/types'
import { MAX_ATTACHMENT_BYTES } from '../../../shared/prAttachment'
import type { TranslationKey } from '../i18n'

/**
 * Whether a host's pull request comments take a pasted or dropped file. GitLab,
 * Azure DevOps and Forgejo have an upload API; GitHub has no public one for
 * comment attachments, and Bitbucket none its comments render.
 */
export function canAttachToPrComments(provider: HostingProvider | undefined): boolean {
  return provider === 'gitlab' || provider === 'azure' || provider === 'forgejo'
}

/** Why a file is not sent, as a key for the caller to render; null when it may go. */
export function getAttachmentRefusal(file: { size: number }): { key: TranslationKey; vars?: Record<string, string> } | null {
  if (file.size === 0) return { key: 'mdEditor.attachEmpty' }
  if (file.size > MAX_ATTACHMENT_BYTES) return { key: 'mdEditor.attachTooBig', vars: { mb: String(MAX_ATTACHMENT_BYTES / 1024 / 1024) } }
  return null
}

let uploadSeq = 0

/**
 * The text that holds a file's place in the box while it uploads. Numbered, so
 * no two are alike: every image pasted from the clipboard is "image.png", and
 * two at once must not receive each other's link.
 */
export function getUploadPlaceholder(label: string): string {
  return `![${label.replace(/([\\[\]])/g, '\\$1')}](upload-${++uploadSeq})`
}

/** Told when an upload ends: its placeholder, and the Markdown that takes its place ('' when it failed). */
export type UploadListener = (placeholder: string, markdown: string) => void

/**
 * The uploads of one pull request's comment boxes. They belong to the pull
 * request, not to the box or the page: either may be gone — another file,
 * another tab — and back again before the host answers.
 */
export interface CommentUploads {
  /** Placeholders of the files still on their way. */
  active: Set<string>
  listeners: Set<UploadListener>
}

export function createCommentUploads(): CommentUploads {
  return { active: new Set(), listeners: new Set() }
}

/** Where the caret goes when the text around it changes length at `at`. */
export function getCaretAfterSwap(caret: number, at: number, delta: number): number {
  return at < 0 || caret <= at ? caret : Math.max(at, caret + delta)
}

/**
 * The box's text once an upload ends: its placeholder swapped for the file's
 * Markdown, or removed (with the space after it) when the upload failed. Text
 * whose placeholder was deleted meanwhile is left alone — the person took it out.
 */
export function replaceUploadPlaceholder(text: string, placeholder: string, markdown: string): string {
  const at = text.indexOf(placeholder)
  if (at < 0) return text
  const end = at + placeholder.length
  const tail = markdown === '' && text[end] === ' ' ? end + 1 : end
  return text.slice(0, at) + markdown + text.slice(tail)
}
