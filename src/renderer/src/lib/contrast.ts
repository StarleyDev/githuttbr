/** The contrast WCAG AA asks of body text. */
const READABLE = 4.5

function toChannels(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

function getLuminance(hex: string): number {
  const [r, g, b] = toChannels(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** The WCAG contrast ratio of two colours, 1 to 21. */
export function getContrast(a: string, b: string): number {
  const [light, dark] = [getLuminance(a), getLuminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** White on a filled button where it reads, else the better of white and near-black. */
export function getTextOnFill(fill: string): string {
  const [white, dark] = ['#ffffff', '#0b0d17']
  return getContrast(white, fill) < READABLE && getContrast(dark, fill) > getContrast(white, fill) ? dark : white
}

function mixColors(from: string, to: string, share: number): string {
  const target = toChannels(to)
  return (
    '#' +
    toChannels(from)
      .map((v, i) => Math.round(v + (target[i] - v) * share).toString(16).padStart(2, '0'))
      .join('')
  )
}

/**
 * `text` moved towards `strong` only as far as it takes to be read on every one
 * of `backgrounds`: the hue stays the palette's own, and a palette that already
 * reads well is left alone.
 */
export function getReadableText(text: string, strong: string, backgrounds: readonly string[]): string {
  for (let share = 0; share < 1; share += 0.02) {
    const color = share === 0 ? text : mixColors(text, strong, share)
    if (backgrounds.every((bg) => getContrast(color, bg) >= READABLE)) return color
  }
  return strong
}
