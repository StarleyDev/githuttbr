import type { Plugin } from 'vite'

/** Drop every `, url(….woff) format('woff')` fallback from a stylesheet. */
export function stripWoffFallback(css: string): string
/** Vite plugin: applies stripWoffFallback to the font stylesheets the renderer imports. */
export function woff2Only(): Plugin
