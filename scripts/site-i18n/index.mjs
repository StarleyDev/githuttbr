/**
 * The website's own copy, one file per locale.
 *
 * `en` is the reference: `strings(locale)` falls back to it key by key, so a
 * half-translated locale renders the rest in English instead of printing raw
 * keys at a reader. Adding a language is a new file plus a line here.
 */
import { en } from './en.mjs'
import { ptBR } from './pt-BR.mjs'

export const SITE = {
  en,
  'pt-BR': ptBR
}

/** Endonyms, so the switcher shows each language in its own name. */
export const LOCALE_NAMES = {
  en: 'English',
  'pt-BR': 'Português (Brasil)'
}

export const RTL_LOCALES = new Set([])

/**
 * A translator bound to one locale: `t('nav.handbook')`, with `{token}`
 * substitution for the handful of strings that carry one.
 */
export function strings(locale) {
  const dict = SITE[locale] ?? en
  return (key, vars) => {
    let out = dict[key] ?? en[key] ?? key
    if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, v)
    return out
  }
}

/** How many of English's keys a locale actually carries — reported by the build. */
export function coverage(locale) {
  const dict = SITE[locale] ?? {}
  const keys = Object.keys(en)
  return { done: keys.filter((k) => dict[k] !== undefined).length, total: keys.length }
}
