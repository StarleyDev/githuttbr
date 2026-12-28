import { unquoteGitPath } from './diffFiles'

/**
 * A commit's diff, cut into files and hunks a person can pick from, and the
 * patch of just the picked ones — what "Split commit" sends to git. Binary
 * files have no hunks to pick and stay with the original commit.
 */
export interface PatchHunk {
  /** `<file index>:<hunk index>`, stable for one diff. */
  id: string
  header: string
  lines: string[]
}

export interface PatchFile {
  path: string
  /** The name it had before, when the diff renames or copies it. */
  oldPath?: string
  /** Everything before the first hunk: `diff --git`, modes, `---`/`+++`. */
  head: string[]
  hunks: PatchHunk[]
  binary: boolean
}

export function parsePatchFiles(diff: string): PatchFile[] {
  const files: PatchFile[] = []
  let file: PatchFile | null = null
  let hunk: PatchHunk | null = null
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      const m = / (b\/.*|"b\/.*")$/.exec(line)
      file = { path: m ? unquoteGitPath(m[1]).slice(2) : line, head: [line], hunks: [], binary: false }
      files.push(file)
      hunk = null
      continue
    }
    if (!file) continue
    if (line.startsWith('@@')) {
      hunk = { id: `${files.length - 1}:${file.hunks.length}`, header: line, lines: [] }
      file.hunks.push(hunk)
      continue
    }
    if (hunk) {
      // A trailing empty line ends the diff; inside a hunk every line has a prefix.
      if (line === '' ) continue
      hunk.lines.push(line)
    } else {
      if (line.startsWith('Binary files ') || line === 'GIT binary patch') file.binary = true
      const from = /^(?:rename|copy) from (.*)$/.exec(line)
      if (from) file.oldPath = unquoteGitPath(from[1])
      if (line.startsWith('+++ ')) {
        // A name with a space is followed by a tab here.
        const name = unquoteGitPath(line.slice(4).replace(/\t$/, ''))
        if (name.startsWith('b/')) file.path = name.slice(2)
      }
      file.head.push(line)
    }
  }
  return files
}

/** The patch holding only `picked` hunks, each file's header once. */
export function buildPartialPatch(files: PatchFile[], picked: Set<string>): string {
  const out: string[] = []
  for (const f of files) {
    if (f.binary) continue
    const hunks = f.hunks.filter((h) => picked.has(h.id))
    if (!hunks.length) continue
    out.push(...f.head)
    for (const h of hunks) out.push(h.header, ...h.lines)
  }
  return out.length ? out.join('\n') + '\n' : ''
}
