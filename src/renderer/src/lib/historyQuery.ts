/**
 * The toolbar search's small language: plain words match a commit's message,
 * author or hash as before; `author:`, `message:` (`msg:`), `path:`,
 * `contents:` and `sha:` narrow to one field, and all of them combine (AND).
 * A value with spaces goes in quotes: `message:"fix login"`.
 */
export interface HistoryQuery {
  /** Plain words: each must appear in the message, the author or start the hash. */
  words: string[]
  author: string[]
  message: string[]
  sha: string[]
  /** Commits that touched this path (asked of git). */
  path: string | null
  /** Commits that added or removed this text (`git log -S`, asked of git). */
  contents: string | null
}

const KEYS: Record<string, 'author' | 'message' | 'sha' | 'path' | 'contents'> = {
  author: 'author',
  a: 'author',
  message: 'message',
  msg: 'message',
  m: 'message',
  sha: 'sha',
  hash: 'sha',
  path: 'path',
  file: 'path',
  p: 'path',
  contents: 'contents',
  content: 'contents',
  code: 'contents',
  c: 'contents'
}

export function parseHistoryQuery(text: string): HistoryQuery {
  const q: HistoryQuery = { words: [], author: [], message: [], sha: [], path: null, contents: null }
  // key:"quoted value" | key:value | "quoted words" | word
  const re = /(\w+):"([^"]*)"|(\w+):(\S+)|"([^"]*)"|(\S+)/g
  for (const m of text.matchAll(re)) {
    const key = (m[1] ?? m[3])?.toLowerCase()
    const value = (m[2] ?? m[4] ?? m[5] ?? m[6] ?? '').trim()
    const field = key ? KEYS[key] : undefined
    if (key && !field) {
      // An unknown "key:value" is just text — a URL or a time in a message.
      q.words.push(`${key}:${value}`.toLowerCase())
      continue
    }
    if (!value) continue
    if (field === 'path') q.path = value
    else if (field === 'contents') q.contents = value
    else if (field) q[field].push(value.toLowerCase())
    else q.words.push(value.toLowerCase())
  }
  return q
}

/** Whether the query asks anything at all. */
export function isHistoryQueryEmpty(q: HistoryQuery): boolean {
  return !q.words.length && !q.author.length && !q.message.length && !q.sha.length && !q.path && !q.contents
}

/** The fields a commit row can answer itself; `path` and `contents` are git's. */
export function matchesHistoryQuery(c: { subject: string; author: string; hash: string }, q: HistoryQuery): boolean {
  const subject = c.subject.toLowerCase()
  const author = c.author.toLowerCase()
  const hash = c.hash.toLowerCase()
  return (
    q.words.every((w) => subject.includes(w) || author.includes(w) || hash.startsWith(w)) &&
    q.author.every((a) => author.includes(a)) &&
    q.message.every((m) => subject.includes(m)) &&
    q.sha.every((s) => hash.startsWith(s))
  )
}
