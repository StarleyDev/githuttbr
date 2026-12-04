import { unlink } from 'fs/promises'
import { join } from 'path'
import { gitBytes } from './historyPurgeText'

const text = async (repoPath: string, args: string[], input?: string, env?: NodeJS.ProcessEnv): Promise<string> =>
  (await gitBytes(repoPath, args, input, env)).toString().trim()

/** Author name, email, date and full message of one commit. */
async function identityOf(repoPath: string, sha: string): Promise<{ env: NodeJS.ProcessEnv; message: string }> {
  const raw = (await gitBytes(repoPath, ['log', '-1', '--format=%an%x00%ae%x00%aI%x00%B', sha])).toString()
  const [name, email, date, ...rest] = raw.split('\0')
  return {
    env: { GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: email, GIT_AUTHOR_DATE: date },
    message: rest.join('\0').replace(/\n+$/, '')
  }
}

export interface SplitCommitPlan {
  /** The new commit holding the picked changes, placed before the original. */
  first: string
  /** The original commit, now holding the rest; same tree as before. */
  second: string
  /** The rebuilt branch tip. */
  newTip: string
}

/**
 * Split `sha` in two: a new commit with only `patch` (picked hunks of it, as
 * `git diff` prints them) on the commit's parent, then the original commit —
 * same tree, same message — on top of it. Every commit after it on HEAD's
 * history keeps its tree and is only re-parented, so nothing is replayed,
 * nothing can conflict, and the working tree does not change. No ref moves
 * here; the caller decides whether the tip becomes real.
 */
export async function planSplitCommit(
  repoPath: string,
  sha: string,
  patch: string,
  firstMessage: string
): Promise<SplitCommitPlan> {
  const parents = (await text(repoPath, ['rev-list', '--parents', '-n', '1', sha])).split(' ').slice(1)
  if (parents.length !== 1) throw new Error(parents.length ? 'A merge commit cannot be split.' : 'The first commit cannot be split.')
  const [parent] = parents
  if (!firstMessage.trim()) throw new Error('The new commit needs a message.')

  // The picked hunks, applied to the parent's tree in a throwaway index.
  const gitDir = await text(repoPath, ['rev-parse', '--absolute-git-dir'])
  const tmpIndex = join(gitDir, `githuttbr-split-${process.pid}-${Date.now()}`)
  const env = { GIT_INDEX_FILE: tmpIndex }
  let firstTree: string
  try {
    await gitBytes(repoPath, ['read-tree', parent], undefined, env)
    await gitBytes(repoPath, ['apply', '--cached', '--whitespace=nowarn', '-'], patch, env).catch((err: Error) => {
      throw new Error(`The picked changes do not apply on their own: ${err.message}`)
    })
    firstTree = await text(repoPath, ['write-tree'], undefined, env)
  } finally {
    await unlink(tmpIndex).catch(() => undefined)
  }
  const [parentTree, ownTree] = await Promise.all([
    text(repoPath, ['rev-parse', `${parent}^{tree}`]),
    text(repoPath, ['rev-parse', `${sha}^{tree}`])
  ])
  if (firstTree === parentTree) throw new Error('Pick at least one change for the new commit.')
  if (firstTree === ownTree) throw new Error('Leave at least one change in the original commit.')

  const original = await identityOf(repoPath, sha)
  const first = await text(repoPath, ['commit-tree', firstTree, '-p', parent, '-F', '-'], firstMessage.trim() + '\n', original.env)
  const second = await text(repoPath, ['commit-tree', ownTree, '-p', first, '-F', '-'], original.message + '\n', original.env)

  // Everything after it on the way to HEAD, oldest first, re-parented in turn.
  const moved = new Map<string, string>([[sha, second]])
  const chain = await text(repoPath, ['rev-list', '--ancestry-path', '--topo-order', '--reverse', '--parents', `${sha}..HEAD`])
  for (const line of chain.split('\n').filter(Boolean)) {
    const [commit, ...ps] = line.split(' ')
    const id = await identityOf(repoPath, commit)
    const tree = await text(repoPath, ['rev-parse', `${commit}^{tree}`])
    const args = ['commit-tree', tree, ...ps.flatMap((p) => ['-p', moved.get(p) ?? p]), '-F', '-']
    moved.set(commit, await text(repoPath, args, id.message + '\n', id.env))
  }
  const head = await text(repoPath, ['rev-parse', 'HEAD'])
  return { first, second, newTip: moved.get(head) ?? second }
}
