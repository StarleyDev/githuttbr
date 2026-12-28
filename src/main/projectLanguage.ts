import { open, realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, relative } from 'node:path'
import type { ProjectLanguage } from '../shared/aiReview'
import type { Language } from '../shared/types'
import { isShotMode } from './shotMode'

/**
 * The language a project asks its assistant to answer in, from the files Claude
 * Code reads. Only the answer leaves this file: the text of those files, the
 * user's own among them, is sent to nobody.
 */

const MAX_BYTES = 256 * 1024

// Portuguese from Portugal is not what the app writes.
const LANGUAGE_WORDS: Record<Language, string> = {
  'pt-BR':
    '(?:brazilian portuguese|portugu[eê]s(?: brasileiro| do brasil)?|portuguese|pt[-_]br)(?![\\p{L}\\p{N}]| ?\\(?(?:de |from |european|europeu|portugal|pt[-_]pt))',
  en: '(?:(?:american |british )?english|ingl[eê]s|en[-_]us|en[-_]gb)(?![\\p{L}\\p{N}])'
}
const LANGUAGES = Object.keys(LANGUAGE_WORDS) as Language[]
const ANY_LANGUAGE = LANGUAGES.map((l) => LANGUAGE_WORDS[l]).join('|')

/** The `language` of Claude Code's settings: free text there, such as "portuguese". Null for one reviews are not written in. */
export function parseLanguageName(name: string): Language | null {
  const text = name.trim().toLowerCase()
  if (text === 'pt' || text === 'en') return text === 'pt' ? 'pt-BR' : 'en'
  return LANGUAGES.find((l) => new RegExp(`^${LANGUAGE_WORDS[l]}`, 'u').test(text)) ?? null
}

/*
 * What an order may look like, from its first word to the language. Only known
 * words are let through: a file talks about languages for many other reasons,
 * and a list of what to refuse would never end.
 */
const LEAD = '(?:(?:please|por favor|always|sempre|(?:you|claude|você) (?:must|should|deve)|deve),? )*'
const FILLER =
  '(?: (?:always|sempre|only|somente|apenas|me|to me|to the user|to users|with me|with the user|comigo|ao usuário|para o usuário|com o usuário|tudo|everything))*'
const ANSWERS = '(?:code reviews?|pr reviews?|reviews?|responses|replies|answers|respostas|revisões|comunicação|communication)'
const ALL = '(?:(?:all|your|the|as|suas|minhas|todas|toda|a) )*'
const ORDERS = [
  `${LEAD}(?:respond|reply|answer|communicate|speak|talk|responda|responder|responde|(?:se )?comunique(?:-se)?|comunicar(?:-se)?|fale|falar|converse|conversar)${FILLER} (?:in|em)`,
  `${ALL}${ANSWERS}(?: (?:always|sempre|must|should|devem|deve|be|ser|estar|are|is))* (?:in|em)`,
  `${LEAD}(?:write|escreva|escrever) (?:${ALL}${ANSWERS}|everything|tudo) (?:in|em)`,
  `(?:always write|sempre escreva|escreva sempre) (?:in|em)`,
  `(?:(?:response|reply|answer|review) )?language ?[:=]`,
  `idioma(?: d[aeo]s? (?:respostas?|revis(?:ão|ões)))? ?[:=]`
].map((order) => ({
  order,
  languages: LANGUAGES.map((language) => ({ language, re: new RegExp(`^${order} ?${LANGUAGE_WORDS[language]}`, 'u') }))
}))
/** "Use English for all responses". */
const USES = LANGUAGES.map((language) => ({
  language,
  re: new RegExp(`^${LEAD}(?:use|usar) ${LANGUAGE_WORDS[language]} (?:for|in|para|em|nas) ${ALL}${ANSWERS}`, 'u')
}))
/** Labels an order may stand behind: "Idioma: responda em português". "Bad: respond in English" is an example. */
const LABEL = /^(?:idioma|language|important|importante|regra|rule|respostas|responses) ?: ?/u
const LANGUAGE_HEADING = /^(?:(?:response )?language|idioma(?: d[aeo]s? respostas?)?)$/u
const CONDITION = /(?<!\p{L})(?:if|when|only|unless|except|depending|se|quando|apenas|somente|exceto|caso|salvo)(?!\p{L})/u
/** Another language as good as the first: "in English, or Portuguese". */
const ALTERNATIVE = new RegExp(`^(?:or|ou|and|e|then) |^(?:${ANY_LANGUAGE})`, 'u')

/** Orders that are only a label, which a file about a site also uses: "Language: English - the site's default". */
const LABEL_ORDER = /^[^:=]*[:=]/u
const VARIANT = /^ ?(?:\((?:pt[-_]br|en[-_](?:us|gb)|brazil|brasil|us|uk)\))?[.!]?$/u

/** Whether nothing after the language takes the order back or limits it. */
function isWholeOrder(rest: string): boolean {
  if (/^ ?\((?:or|ou) /.test(rest)) return false
  const after = rest.replace(/^ ?\([^)]*\)/, '').replace(/^ (?:only|always|somente|apenas|sempre|at all times)(?=$|[,.])/, '')
  if (CONDITION.test(rest.slice(0, rest.length - after.length).replace(/^ (?:only|somente|apenas)$/, '')) || CONDITION.test(after)) return false
  if (!after.trim()) return true
  const said = /^ ?(?:[,.;!]|[-–—] ) ?(.*)$/u.exec(after)?.[1]
  return said !== undefined && !ALTERNATIVE.test(said)
}

function getSentenceLanguage(sentence: string): Language | null {
  for (const { language, re } of [...ORDERS.flatMap((o) => o.languages), ...USES]) {
    const match = re.exec(sentence)
    if (!match) continue
    const rest = sentence.slice(match[0].length)
    return (LABEL_ORDER.test(match[0]) ? VARIANT.test(rest) : isWholeOrder(rest)) ? language : null
  }
  return null
}

/**
 * The language a CLAUDE.md or AGENTS.md tells the assistant to answer in. Only
 * a clear order counts, and two that disagree are none.
 */
export function findAnswerLanguage(text: string): Language | null {
  const found = new Set<Language>()
  let fence = ''
  let isUnderLanguage = false
  for (const line of text.split(/\r?\n/)) {
    const mark = /^[ \t]*(`{3}|~{3})/.exec(line)?.[1]
    if (mark && (!fence || fence === mark)) fence = fence ? '' : mark
    if (mark || fence || !line.trim()) continue
    const plain = line.trim().toLowerCase().replace(/[*`]/g, '').replace(/^(?:[-+] |\d{1,3}[.)] |> )+/, '').trim()
    // A heading names a subject, "Idioma: tudo em inglês" may be about the code. The line under it can answer it.
    const heading = /^#{1,6} (.*)$/.exec(plain)?.[1]
    if (heading !== undefined) {
      isUnderLanguage = LANGUAGE_HEADING.test(heading.trim())
      continue
    }
    for (const sentence of [...plain.split(/[.;!?] +/), ...(isUnderLanguage ? [`language: ${plain}`] : [])]) {
      const language = getSentenceLanguage(sentence.trim()) ?? getSentenceLanguage(sentence.trim().replace(LABEL, ''))
      if (language) found.add(language)
    }
    isUnderLanguage = false
  }
  return found.size === 1 ? [...found][0] : null
}

/**
 * A small regular file's text, or nothing. A repository may hold anything at
 * these paths: a link out of it, to a device, a file that grows as it is read.
 */
async function readSmallFile(dir: string, file: string, isUser: boolean): Promise<string> {
  try {
    const [root, path] = await Promise.all([realpath(dir), realpath(join(dir, file))])
    const inside = relative(root, path)
    // The user may keep their own files elsewhere, behind links.
    if (!isUser && (inside.startsWith('..') || isAbsolute(inside))) return ''
    if (!(await stat(path)).isFile()) return ''
    const handle = await open(path, 'r')
    try {
      const { buffer, bytesRead } = await handle.read(Buffer.alloc(MAX_BYTES + 1), 0, MAX_BYTES + 1, 0)
      return bytesRead > MAX_BYTES ? '' : buffer.toString('utf-8', 0, bytesRead)
    } finally {
      await handle.close()
    }
  } catch {
    return ''
  }
}

function readSettingsLanguage(text: string): Language | null {
  try {
    const { language } = JSON.parse(text) as { language?: unknown }
    return typeof language === 'string' ? parseLanguageName(language) : null
  } catch {
    return null
  }
}

/** The project's own files first, in the order Claude Code gives them, then the user's. Null when none says it. */
export async function readProjectLanguage(repoPath: string, userDir = getClaudeUserDir()): Promise<ProjectLanguage | null> {
  const places = [
    ...['.claude/settings.local.json', '.claude/settings.json', 'CLAUDE.local.md', 'CLAUDE.md', '.claude/CLAUDE.md', 'AGENTS.md'].map(
      (file) => ({ file, dir: repoPath, isUser: false })
    ),
    ...(userDir ? ['settings.json', 'CLAUDE.md'].map((file) => ({ file, dir: userDir, isUser: true })) : [])
  ]
  const answers = await Promise.all(
    places.map(async ({ file, dir, isUser }) => {
      const text = await readSmallFile(dir, file, isUser)
      return file.endsWith('.json') ? readSettingsLanguage(text) : findAnswerLanguage(text)
    })
  )
  const at = answers.findIndex((a) => a)
  const language = answers[at]
  return language ? { language, file: places[at].file, isUser: places[at].isUser } : null
}

/** Where Claude Code keeps the user's settings. A screenshot never reads this machine's. */
function getClaudeUserDir(): string | null {
  return isShotMode() ? null : process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude')
}
