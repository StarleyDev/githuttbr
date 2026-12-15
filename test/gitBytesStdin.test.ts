import { describe, expect, it } from 'vitest'
import { gitBytes } from '../src/main/historyPurgeText'

// More than a pipe holds, to a git that exits without reading it: the write
// fails with EPIPE, and unhandled that error takes the whole main process down.
const UNREAD_INPUT = 'x'.repeat(4 * 1024 * 1024)

describe('gitBytes with input git does not read', () => {
  it('still answers with what git printed', async () => {
    expect((await gitBytes(process.cwd(), ['version'], UNREAD_INPUT)).toString()).toContain('git version')
  })

  it('rejects with the message of git, not with the broken pipe', async () => {
    await expect(gitBytes(process.cwd(), ['no-such-command'], UNREAD_INPUT)).rejects.toThrow(/no-such-command/)
  })
})
