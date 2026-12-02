/**
 * One colour per person for letter avatars — the teammate radar, pull
 * requests, the time machine — so the same name reads the same on every
 * screen and two people next to each other are told apart.
 */
// Hues that stay apart from each other and readable under white initials in every theme.
const PERSON_COLORS = ['#2f7fd8', '#c2410c', '#15803d', '#a21caf', '#0e7490', '#b45309', '#4f46e5', '#be123c', '#4d7c0f', '#7c3aed']

/** A stable colour per person: the same name always gets the same one, on every screen and run. */
export function getPersonColor(name: string): string {
  let h = 0
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return PERSON_COLORS[h % PERSON_COLORS.length]
}
