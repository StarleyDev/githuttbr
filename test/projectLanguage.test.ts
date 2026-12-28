import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { isPackaged: true, getPath: () => '' } }))
vi.stubGlobal('window', { api: {} })

import { findAnswerLanguage, parseLanguageName, readProjectLanguage } from '../src/main/projectLanguage'
import { getReviewSettings } from '../src/shared/aiReview'

const { getReviewLanguageFor } = await import('../src/renderer/src/lib/aiReviewLabels')

describe('the language a project asks for', () => {
  it.each([
    ['- Responder sempre em **português (PT-BR)**, inclusive em reviews e mensagens de commit.', 'pt-BR'],
    ['Always respond in Brazilian Portuguese.', 'pt-BR'],
    ['**Idioma:** responda em português', 'pt-BR'],
    ['Idioma: pt-BR', 'pt-BR'],
    ['Language: English', 'en'],
    ['1. You must always reply in English. Keep it short.', 'en'],
    ['All responses must be in English', 'en'],
    ['Write code reviews in English.', 'en'],
    ['As respostas devem ser em inglês', 'en'],
    ['Respond in English only.', 'en'],
    ['Always answer me in Portuguese (Brazil).', 'pt-BR'],
    ['Todas as respostas devem estar em português', 'pt-BR'],
    ['Language: English (US)', 'en'],
    ['Você deve responder em português', 'pt-BR'],
    ['Por favor, responda em português', 'pt-BR'],
    ['Responda em português, mas mantenha o código em inglês', 'pt-BR'],
    ['Responder em português (código em inglês)', 'pt-BR'],
    ['Respond in Portuguese; code and commits in English', 'pt-BR'],
    ['Sempre se comunique em português', 'pt-BR'],
    ['Toda comunicação deve ser em português', 'pt-BR'],
    ['Always write in Portuguese', 'pt-BR'],
    ['Use English for all responses', 'en'],
    ['## Idioma\n\nPortuguês (PT-BR)', 'pt-BR']
  ])('reads %s', (text, language) => expect(findAnswerLanguage(text)).toBe(language))

  it.each([
    'Write code comments in English.',
    'Commit messages in English.',
    'The API responds in English when the locale is missing.',
    'Respond with JSON keys in English.',
    'Every string has a key in English and Portuguese.',
    'Respond in English unless the user writes in Portuguese.',
    'Never respond in English.',
    'Respond in Japanese.',
    'Respond in English if the user writes in Spanish',
    'Respond in English only when asked',
    'Respond in English (only when asked)',
    'Responda em português se o cliente for brasileiro',
    'Responda em português apenas no chat',
    'Respond in English or Portuguese',
    'Always respond in English (or Portuguese)',
    'Language: English - default locale of the site',
    'Idioma: inglês (padrão do site)',
    'Language: English (source), others translated',
    'Respond in English, Portuguese and Spanish',
    'Responda em português de Portugal',
    'Reply to GitHub issues in English',
    'Respond with user-facing strings in English',
    'Write everything in the UI in English',
    'Respostas de erro em português',
    'Fale com o time de design em português',
    'Language: English is the reference locale',
    'idioma: pt-BR é o locale padrão da aplicação',
    'Reply templates live in English under src/',
    'Answers table is in English',
    'Bad: always respond in English',
    'UI strings: respond in English',
    '## Idioma: tudo em inglês\n\n- Nomes de classes e métodos ficam em inglês.',
    '## Idioma\n\nTudo que está no código fica em inglês.',
    '```\nAlways respond in English\n```',
    'Always respond in English.\nResponda sempre em português.'
  ])('does not guess from %s', (text) => expect(findAnswerLanguage(text)).toBeNull())

  it('stays quick on a file made to be slow', () => {
    const start = performance.now()
    for (const text of ['\n'.repeat(250_000), '```\n' + '\n'.repeat(250_000), 'always '.repeat(35_000), 'all '.repeat(60_000), '> '.repeat(120_000)])
      expect(findAnswerLanguage(text)).toBeNull()
    expect(performance.now() - start).toBeLessThan(1500)
  })

  it('knows the names the settings may hold', () => {
    expect(['portuguese', 'Português', 'pt-BR', 'Brazilian Portuguese', 'pt'].map(parseLanguageName)).toEqual(Array(5).fill('pt-BR'))
    expect(['english', 'en-US', 'en'].map(parseLanguageName)).toEqual(['en', 'en', 'en'])
    expect(['japanese', 'englishman', 'Portuguese (Portugal)', ''].map(parseLanguageName)).toEqual([null, null, null, null])
  })

  const dirs: string[] = []
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))
  const makeDir = (files: Record<string, string>): string => {
    const dir = mkdtempSync(join(tmpdir(), 'lang-'))
    dirs.push(dir)
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true })
      writeFileSync(join(dir, path), text)
    }
    return dir
  }

  it('takes the project before the user, and its settings before its text', async () => {
    const user = makeDir({ 'CLAUDE.md': 'Responder em português' })
    const text = 'Always respond in English'
    expect(await readProjectLanguage(makeDir({ 'CLAUDE.md': text, '.claude/settings.json': '{"language":"portuguese"}' }), user)).toEqual({
      language: 'pt-BR', file: '.claude/settings.json', isUser: false
    })
    expect(await readProjectLanguage(makeDir({ 'AGENTS.md': text }), user)).toEqual({ language: 'en', file: 'AGENTS.md', isUser: false })
    // A damaged file, or a folder in its place, says nothing.
    expect(await readProjectLanguage(makeDir({ '.claude/settings.json': '{', 'CLAUDE.md/x': '' }), user)).toEqual({
      language: 'pt-BR', file: 'CLAUDE.md', isUser: true
    })
    expect(await readProjectLanguage(makeDir({}), makeDir({}))).toBeNull()
  })

  it.skipIf(process.platform === 'win32')('follows a link inside the project, never one out of it', async () => {
    const none = makeDir({})
    const inside = makeDir({ 'AGENTS.md': 'Always respond in English' })
    symlinkSync('AGENTS.md', join(inside, 'CLAUDE.md'))
    expect(await readProjectLanguage(inside, none)).toEqual({ language: 'en', file: 'CLAUDE.md', isUser: false })
    const outside = makeDir({})
    symlinkSync(join(inside, 'AGENTS.md'), join(outside, 'CLAUDE.md'))
    expect(await readProjectLanguage(outside, none)).toBeNull()
    expect(await readProjectLanguage(makeDir({ 'CLAUDE.md': `Always respond in English\n${'x'.repeat(300_000)}` }), none)).toBeNull()
  })

  it('gives way to a pick for the repository, and wins over the settings', () => {
    const project = { language: 'pt-BR' as const, file: 'CLAUDE.md', isUser: false }
    const settings = getReviewSettings({ language: 'en', repoLanguages: { '/picked': 'en' } })
    expect(getReviewLanguageFor(settings, '/picked', project, 'pt-BR')).toBe('en')
    expect(getReviewLanguageFor(settings, '/r', project, 'en')).toBe('pt-BR')
    expect(getReviewLanguageFor(settings, '/r', null, 'pt-BR')).toBe('en')
    expect(getReviewLanguageFor(getReviewSettings({}), '/r', null, 'pt-BR')).toBe('pt-BR')
  })
})
