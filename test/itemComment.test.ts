import { beforeEach, describe, expect, it, vi } from 'vitest'
import { en } from '../src/renderer/src/i18n/en'
import { ptBR } from '../src/renderer/src/i18n/pt-BR'
import type { TranslationKey } from '../src/renderer/src/i18n'
import {
  fillItemComment,
  getDefaultItemCommentTemplate,
  getItemCommentField,
  getItemCommentTemplate,
  getItemsToComment,
  getLinkedItemUrl,
  hasItemCommentField,
  ITEM_COMMENT_FIELDS,
  parseUnsentItemComments,
  setUnsentItemComment,
  UNSENT_ITEM_COMMENTS_KEPT
} from '../src/renderer/src/lib/itemComment'

const memory = vi.hoisted(() => {
  const data = new Map<string, string>()
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  return data
})
const hostingApi = vi.hoisted(() => ({ commentOnLinkedItems: vi.fn() }))
const ui = vi.hoisted(() => ({ toast: vi.fn() }))
vi.mock('../src/renderer/src/infrastructure/api', () => ({ hostingApi }))
vi.mock('../src/renderer/src/stores/ui', () => ({ useUIStore: { getState: () => ui } }))
vi.mock('../src/renderer/src/stores/settings', () => ({ useSettingsStore: { getState: () => ({ openPageTab: vi.fn() }) } }))
vi.mock('../src/renderer/src/i18n', () => ({
  t: (key: string) => key,
  interp: (value: string, vars: Record<string, unknown>) => `${value} ${JSON.stringify(vars)}`
}))

import { discardItemComment, getItemCommentKey, sendItemComment, useItemCommentsStore } from '../src/renderer/src/stores/itemComments'

const tEn = (k: TranslationKey): string => en[k]
const tPt = (k: TranslationKey): string => ptBR[k]

describe('the template of the comment on linked items', () => {
  it('knows every field by the name each language gives it', () => {
    for (const t of [tEn, tPt]) for (const f of ITEM_COMMENT_FIELDS) expect(getItemCommentField(t(f.nameKey))).toBe(f.field)
    expect(getItemCommentField('Descrição')).toBe('description')
    expect(getItemCommentField('ticket')).toBeNull()
  })

  it('fills the fields it has a value for and leaves the rest as written', () => {
    expect(fillItemComment('{titulo} by {author}: {link} {ticket}', { title: 'T', author: 'Ana' })).toBe('T by Ana: {link} {ticket}')
    expect(fillItemComment('[{commits}]', { commits: '' })).toBe('[]')
  })

  it('tells whether a field is still in the text, by any of its names', () => {
    expect(hasItemCommentField('n. {Número}', 'number')).toBe(true)
    expect(hasItemCommentField('{title} link', 'link')).toBe(false)
  })

  it('does not fill a field that a value brings, nor read $ in one', () => {
    expect(fillItemComment('{title} {source}', { title: '{source} $& $1', source: 'b' })).toBe('{source} $& $1 b')
  })

  it('starts from the original, its fields named in the language of the app', () => {
    expect(getDefaultItemCommentTemplate(tEn)).toContain('{title}')
    const pt = getDefaultItemCommentTemplate(tPt)
    expect(pt).toContain('{titulo}')
    expect(pt).not.toContain('{title}')
  })

  it('prefers the repository\'s own, then the general one, then the original', () => {
    const s = { prItemCommentTemplate: 'general', repoItemCommentTemplates: { '/r/own': 'own' } }
    expect(getItemCommentTemplate(s, '/r/own/', tEn)).toBe('own')
    expect(getItemCommentTemplate(s, '/r/other', tEn)).toBe('general')
    expect(getItemCommentTemplate({}, '/r/other', tEn)).toBe(getDefaultItemCommentTemplate(tEn))
  })

  it('leaves out the unticked items', () => {
    expect(getItemsToComment([{ id: 1, title: 'a' }, { id: 2, title: 'b' }], [1])).toEqual([{ id: 2, title: 'b' }])
  })
})

describe('the page of a linked item', () => {
  it.each([
    ['https://dev.azure.com/acme/Proj/_git/app/pullrequest/57', 'https://dev.azure.com/acme/_workitems/edit/12'],
    ['https://github.com/team/app/pull/57', 'https://github.com/team/app/issues/12'],
    ['https://gitlab.example.corp/group/sub/app/-/merge_requests/57', 'https://gitlab.example.corp/group/sub/app/-/issues/12'],
    ['https://forgejo.example.corp/team/app/pulls/57', 'https://forgejo.example.corp/team/app/issues/12'],
    ['not an address', null]
  ])('%s', (prUrl, page) => expect(getLinkedItemUrl(prUrl, 12)).toBe(page))
})

describe('the comments kept to send again', () => {
  const entry = (id = 1): { text: string; prUrl: string; items: { id: number; title: string; error: string }[] } => ({
    text: 'T',
    prUrl: 'u',
    items: [{ id, title: 'a', error: 'e' }]
  })

  it('drops what is malformed', () => {
    expect(parseUnsentItemComments({ ok: entry(), a: null, b: { text: 1 }, c: { ...entry(), items: [{ id: -1 }] } })).toEqual({ ok: entry() })
    expect(parseUnsentItemComments([])).toEqual({})
  })

  it('keeps the latest, up to the cap, and lets go of one with nothing left', () => {
    let all = {}
    for (let i = 0; i < UNSENT_ITEM_COMMENTS_KEPT + 2; i++) all = setUnsentItemComment(all, `k${i}`, entry())
    expect(Object.keys(all)).toHaveLength(UNSENT_ITEM_COMMENTS_KEPT)
    expect(all).not.toHaveProperty('k0')
    expect(setUnsentItemComment({ a: entry() }, 'a', { ...entry(), items: [] })).toEqual({})
  })
})

describe('sending it', () => {
  const REMOTE = 'https://ana:secret@github.com/team/app.git'
  const key = getItemCommentKey('/r', REMOTE, 57)
  const req = {
    repoPath: '/r',
    remoteUrl: REMOTE,
    tokens: {},
    number: 57,
    prTitle: 'T',
    prUrl: 'https://github.com/team/app/pull/57',
    text: 'hi',
    items: [{ id: 1, title: 'a' }, { id: 2, title: 'b' }]
  }
  beforeEach(() => {
    hostingApi.commentOnLinkedItems.mockReset()
    ui.toast.mockReset()
    discardItemComment(key)
  })

  it('keeps only the ones refused, without the remote\'s password', async () => {
    hostingApi.commentOnLinkedItems.mockResolvedValue([{ id: 2, error: 'no', isRefused: true }])
    await sendItemComment(req)
    expect(useItemCommentsStore.getState().unsent[key].items).toEqual([{ id: 2, title: 'b', error: 'no', isRefused: true }])
    expect(ui.toast.mock.calls[0][0]).toBe('error')
    const stored = [...memory.values()].join()
    expect(stored).toContain('hi')
    expect(stored).not.toContain('secret')
  })

  it('keeps all of them when the host was never reached, and none once sent', async () => {
    hostingApi.commentOnLinkedItems.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([])
    await sendItemComment(req)
    expect(useItemCommentsStore.getState().unsent[key].items).toHaveLength(2)
    await sendItemComment(req)
    expect(useItemCommentsStore.getState().unsent[key]).toBeUndefined()
    expect(ui.toast.mock.calls[1][0]).toBe('success')
  })

  it('does not comment twice when pressed again while it is on its way', async () => {
    let finish = (_: unknown[]): void => undefined
    hostingApi.commentOnLinkedItems.mockReturnValue(new Promise((r) => (finish = r)))
    const first = sendItemComment(req)
    await sendItemComment(req)
    finish([])
    await first
    expect(hostingApi.commentOnLinkedItems).toHaveBeenCalledTimes(1)
    expect(useItemCommentsStore.getState().sending).toEqual({})
  })
})
