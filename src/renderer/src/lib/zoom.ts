/** Discrete zoom steps, mirroring the feel of browser zoom. 1 = 100%. */
export const ZOOM_LEVELS: readonly number[] = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]
export const ZOOM_MIN = ZOOM_LEVELS[0]
export const ZOOM_MAX = ZOOM_LEVELS[ZOOM_LEVELS.length - 1]
/** localStorage key: the zoom is per machine (screen size), not part of the synced settings. */
export const ZOOM_KEY = 'githuttbr-zoom'

/** Keep a factor inside the supported range; anything unreadable is 100%. */
export function clampZoom(factor: number): number {
  if (!Number.isFinite(factor) || factor <= 0) return 1
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, factor))
}

/** The saved zoom, from its stored text. */
export function readZoom(raw: string | null): number {
  return raw === null ? 1 : clampZoom(Number(raw))
}

/** The next step up (`1`) or down (`-1`) from a factor that may sit between steps. */
export function getNextZoom(factor: number, direction: 1 | -1): number {
  if (direction === 1) return ZOOM_LEVELS.find((l) => l > factor + 0.001) ?? ZOOM_MAX
  return [...ZOOM_LEVELS].reverse().find((l) => l < factor - 0.001) ?? ZOOM_MIN
}
