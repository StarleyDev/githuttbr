/**
 * Files pasted or dropped into a pull request comment: what may be sent, and
 * the Markdown that points at it once the host has it. Shared by main (which
 * checks again what crosses the IPC boundary) and the renderer (which says so
 * before reading a file it would refuse).
 */

/** A bound on one file: hosts set their own, lower ones, and say so in their refusal. */
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024

const IMAGE = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i

/**
 * A file name safe to send as one: its last path part, without control
 * characters or the separators a host would read as folders, and short.
 * Empty input gives a neutral name rather than nothing.
 */
export function getAttachmentName(raw: string): string {
  const last = raw.split(/[\\/]/).pop() ?? ''
  // eslint-disable-next-line no-control-regex
  const clean = last.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  const name = clean.length > 120 ? clean.slice(clean.length - 120) : clean
  return name && name !== '.' && name !== '..' ? name : 'file'
}

/** Whether a name is an image a comment shows inline, rather than links to. */
export function isImageAttachment(name: string): boolean {
  return IMAGE.test(name)
}

/**
 * The Markdown for an uploaded file: an image shown inline, anything else as a
 * link. Brackets in the name are escaped so they cannot close the link text,
 * and a URL with spaces or parentheses is wrapped in <…>.
 */
export function getAttachmentMarkdown(name: string, url: string): string {
  const text = name.replace(/([\\[\]])/g, '\\$1')
  const target = /[\s()<>]/.test(url) ? `<${url.replace(/[<>]/g, encodeURIComponent)}>` : url
  return `${isImageAttachment(name) ? '!' : ''}[${text}](${target})`
}
