type Rgb = readonly [number, number, number]

const GREEN: Rgb = [22, 163, 74]
const BLUE: Rgb = [59, 130, 246]
const YELLOW: Rgb = [224, 168, 0]
const ORANGE: Rgb = [234, 106, 12]
const RED: Rgb = [220, 38, 38]

/** From here on the colour moves a little with every percent. */
const WARM: { from: number; color: Rgb }[] = [
  { from: 55, color: YELLOW },
  { from: 80, color: ORANGE },
  { from: 100, color: RED }
]

const toHex = (color: Rgb): string => `#${color.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`

/**
 * The colour of a share used up, 0-100: green, blue, then yellow turning orange
 * and red as the limit gets near. Its own colours rather than the theme's, where
 * "yellow" is often an orange and the scale would lose a step. Green and blue do
 * not blend: between blue and yellow there is only grey.
 */
export function getUsageColor(percent: number): string {
  if (percent < 30) return toHex(GREEN)
  if (percent < WARM[0].from) return toHex(BLUE)
  const next = WARM.findIndex((stop) => percent < stop.from)
  if (next === -1) return toHex(RED)
  const a = WARM[next - 1]
  const b = WARM[next]
  const share = (percent - a.from) / (b.from - a.from)
  const mix = (i: 0 | 1 | 2): number => a.color[i] + (b.color[i] - a.color[i]) * share
  return toHex([mix(0), mix(1), mix(2)])
}
