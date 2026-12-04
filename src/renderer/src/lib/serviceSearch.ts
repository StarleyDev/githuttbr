/** Lowercased, accents removed: "execuções" matches "execucoes". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/**
 * The services a toolbar search names, best match first. Stricter than the
 * palette's fuzzy match, because the same box filters the graph: every word
 * typed must start a word of the service's title or keywords ("ci run" finds
 * "CI runs"; "fix" alone does not list half the app). Two characters at least.
 * A service whose title holds every word ranks above one found by keywords.
 */
export function getServiceMatches<T extends { title: string; subtitle?: string; keywords?: string }>(
  query: string,
  services: T[],
  limit = 6
): T[] {
  const words = fold(query).split(/[\s/_.-]+/).filter(Boolean)
  if (words.join('').length < 2) return []
  const starts = (text: string): ((w: string) => boolean) => {
    const parts = fold(text).split(/[^a-z0-9#]+/).filter(Boolean)
    return (w) => parts.some((p) => p.startsWith(w))
  }
  const scored: { s: T; score: number }[] = []
  for (const s of services) {
    const inTitle = starts(s.title)
    const inAll = starts(`${s.title} ${s.subtitle ?? ''} ${s.keywords ?? ''}`)
    if (!words.every(inAll)) continue
    scored.push({ s, score: words.filter(inTitle).length * 10 - s.title.length / 100 })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.s)
}
