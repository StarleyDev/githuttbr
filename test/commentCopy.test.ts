import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PrCommentHandle, PrDetail } from '../src/shared/types'
import type { CommentEditDraft } from '../src/renderer/src/lib/commentEdit'

vi.mock('../src/renderer/src/components/MarkdownEditor', () => ({ MarkdownEditor: () => null }))
vi.mock('../src/renderer/src/components/HostUserAvatar', () => ({ HostUserAvatar: () => null }))
vi.mock('../src/renderer/src/stores/ui', () => ({ useUIStore: { getState: () => ({}) } }))
// No DOM to click a filter with: the timeline draws every item, reviews included.
vi.mock('../src/renderer/src/lib/prTimeline', async (load) => ({
  ...(await load<typeof import('../src/renderer/src/lib/prTimeline')>()),
  filterPrTimeline: (items: unknown) => items
}))
vi.mock('../src/renderer/src/i18n', async () => {
  const { en } = await import('../src/renderer/src/i18n/en')
  const t = (k: keyof typeof en): string => en[k]
  return { t, useT: () => t, interp: (s: string) => s }
})

import { EditableComment } from '../src/renderer/src/components/EditableComment'
import { PrConversationTimeline } from '../src/renderer/src/components/PrConversationTimeline'
import { copyCommentSource, getCommentKey } from '../src/renderer/src/lib/commentEdit'

const COPY = 'aria-label="Copy as Markdown"'
const handle: PrCommentHandle = { id: 7, kind: 'conversation' }

const renderComment = (body: string, mine: boolean, drafts: Record<string, CommentEditDraft> = {}): string =>
  renderToStaticMarkup(
    createElement(EditableComment, {
      handle, body, mine, head: 'ana', headClassName: 'head', bodyClassName: 'body', rendered: 'drawn',
      drafts: { current: drafts }, busy: false, mentions: [], getReferences: () => [],
      onSave: async () => true, onDelete: () => undefined
    })
  )

describe('copying a comment', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('writes the source untouched, blank lines and trailing spaces included', async () => {
    const writeText = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const body = '\n- **a**  \n\n```ts\nconst x = `1`\n```\r\n&lt;b&gt;\n'
    expect(await copyCommentSource(body)).toBe(true)
    expect(writeText).toHaveBeenCalledExactlyOnceWith(body)
  })

  it('says so when the clipboard refuses, or is not there', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } })
    expect(await copyCommentSource('x')).toBe(false)
    vi.stubGlobal('navigator', {})
    expect(await copyCommentSource('x')).toBe(false)
  })

  it('is on anyone’s comment, beside Edit and Delete only on yours', () => {
    const theirs = renderComment('hi', false)
    expect(theirs).toContain(COPY)
    expect(theirs).not.toContain('Edit comment')
    const own = renderComment('hi', true)
    expect(own.indexOf(COPY)).toBeGreaterThan(-1)
    expect(own.indexOf(COPY)).toBeLessThan(own.indexOf('Edit comment'))
  })

  it('is not on an empty comment, nor on one being edited', () => {
    expect(renderComment(' \n', false)).not.toContain('comment-actions')
    const empty = renderComment('', true)
    expect(empty).not.toContain(COPY)
    expect(empty).toContain('Delete comment')
    const draft = { [getCommentKey(handle)]: { text: 'hi!', original: 'hi' } }
    expect(renderComment('hi', true, draft)).not.toContain(COPY)
  })

  it('is on the description and on a review summary, when there is one', () => {
    const render = (body: string, summary = ''): string =>
      renderToStaticMarkup(
        createElement(PrConversationTimeline, {
          pr: { number: 1, author: 'ana', body, createdAt: '2026-01-01T00:00:00Z', comments: [], reviewThreads: [],
            reviews: [{ author: 'bo', state: 'COMMENTED', submittedAt: '2026-01-02T00:00:00Z', body: summary }] } as unknown as PrDetail,
          commits: [], lastVisit: null, renderMarkdown: (b: string) => b, renderComment: () => null,
          renderThread: () => null, onViewInFiles: () => undefined, onOpenCommits: () => undefined
        })
      )
    expect(render('why')).toContain(COPY)
    expect(render('')).not.toContain(COPY)
    expect(render('', 'looks fine')).toContain(COPY)
  })
})
