import type { ReviewFileInput } from './aiReview'
import { isSecretFile } from './secretFiles'

/** git quotes a path holding a quote, a control character or a non-ASCII byte, C-style. */
function unquotePath(raw: string): string {
  // A path with a space is followed by a tab in the ---/+++ lines.
  const path = raw.replace(/\t$/, '')
  if (!path.startsWith('"') || !path.endsWith('"')) return path
  const bytes: number[] = []
  const inner = path.slice(1, -1)
  const escapes: Record<string, number> = { n: 10, t: 9, r: 13, a: 7, b: 8, f: 12, v: 11, '"': 34, '\\': 92 }
  const encoder = new TextEncoder()
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] !== '\\') {
      const char = String.fromCodePoint(inner.codePointAt(i) ?? 0)
      bytes.push(...encoder.encode(char))
      i += char.length - 1
      continue
    }
    const octal = /^[0-3][0-7]{2}/.exec(inner.slice(i + 1))
    if (octal) {
      bytes.push(parseInt(octal[0], 8))
      i += 3
    } else {
      bytes.push(escapes[inner[i + 1]] ?? inner.charCodeAt(i + 1))
      i++
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes))
}

const stripSide = (path: string): string => path.replace(/^[ab]\//, '')

/** Where one file's part of a diff ends and the next begins. Not `^`: that also matches after a lone \r inside a line. */
const SECTION_START = /(?<![^\n])(?=diff --git )/

/** A `git diff` cut into its files, each with the hunks alone. A file with none (binary, a mode change) has no patch. */
export function splitDiff(diff: string): ReviewFileInput[] {
  const files: ReviewFileInput[] = []
  // `diff --git` at the start of a line is always a header: a hunk's lines start with a space, + or -.
  for (const section of diff.split(SECTION_START)) {
    if (!section.startsWith('diff --git ')) continue
    const at = section.search(/^@@ /m)
    const head = (at < 0 ? section : section.slice(0, at)).split('\n')
    const field = (name: string): string | undefined => head.find((l) => l.startsWith(name))?.slice(name.length)
    const side = (name: string): string | undefined => {
      const raw = field(name)
      return raw === undefined || raw === '/dev/null' ? undefined : stripSide(unquotePath(raw))
    }
    const renamed = (name: string): string | undefined => {
      const raw = field(name)
      return raw === undefined ? undefined : unquotePath(raw)
    }
    const before = side('--- ') ?? renamed('rename from ')
    // Binary files and mode changes have only the first line, where both sides read the same.
    const same = /^diff --git a\/(.+) b\/\1$/.exec(head[0])?.[1] ?? /^diff --git "a\/(.+)" "b\/\1"$/.exec(head[0])?.[1]
    const path = side('+++ ') ?? renamed('rename to ') ?? before ?? same
    if (!path) continue
    files.push({
      path,
      ...(before && before !== path ? { oldPath: before } : {}),
      ...(at >= 0 ? { patch: section.slice(at) } : {})
    })
  }
  return files
}

/** Did this file, under its new name or its old one, look like it holds credentials? */
export function isSecretChange(file: ReviewFileInput): boolean {
  return isSecretFile(file.path) || (!!file.oldPath && isSecretFile(file.oldPath))
}

/**
 * A diff as a model may see it: a file that may hold secrets is named, never
 * shown. Text with no file header above it is dropped, since nothing says whose it is.
 */
export function hideSecretFiles(diff: string): string {
  return diff
    .split(SECTION_START)
    .filter((section) => section.startsWith('diff --git '))
    .map((section) => {
      const [file] = splitDiff(section)
      return file && isSecretChange(file)
        ? `${section.slice(0, section.indexOf('\n') + 1 || undefined)}(content left out: this file may hold secrets)\n`
        : section
    })
    .join('')
}
