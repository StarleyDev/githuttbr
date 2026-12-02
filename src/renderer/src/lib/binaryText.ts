/** How far into a file to look, as git does (`buffer_is_binary` reads the first 8000 bytes). */
const SNIFF_CHARS = 8000

/**
 * True when text read from a file is really binary content: a NUL in its first
 * 8000 characters, git's own test. Files with no preview (a `.zip`, a `.pptx`)
 * arrive as UTF-8 text, and showing or editing that would mean a screen of
 * noise and, on save, a corrupted file.
 */
export function isBinaryText(text: string): boolean {
  return text.slice(0, SNIFF_CHARS).includes('\u0000')
}
