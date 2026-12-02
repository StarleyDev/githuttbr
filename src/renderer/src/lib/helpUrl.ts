import type { Language } from '../../../shared/types'

/**
 * The handbook is read on the website, not inside the app: shipping it meant
 * ~19 MB of screenshots and Markdown in every installer. `docs/help/` is still
 * the source — the site renders it, one page per file, with an English copy
 * under every language for the pages a translation has not caught up with.
 */
export const HELP_SITE_URL = 'https://git.huttbr.com/help'

/** The page Help opens when nothing names one: the site has no handbook index. */
export const HELP_HOME_PAGE = 'getting-started'

/** A page id is a docs/help file name: anything else (a `#`, a `/`) is not one. */
const PAGE_ID = /^[a-z0-9-]+$/

/** The site address of one handbook page (`conflict-radar`), in the reader's language.
 *  No page, or something that is not a page id, opens the first page. */
export function getHelpUrl(lang: Language, page?: string): string {
  const dir = lang === 'en' ? '' : `${lang}/`
  return `${HELP_SITE_URL}/${dir}${page && PAGE_ID.test(page) ? page : HELP_HOME_PAGE}`
}
