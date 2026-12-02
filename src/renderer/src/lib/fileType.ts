/**
 * The kind of a file and the colour its icon is drawn in, from its name —
 * what makes a file tree scannable at a glance (a `.scss` reads pink, a `.ts`
 * blue). Shades are mid-tone so they hold up on light and dark themes alike.
 */
export type FileKind = 'code' | 'data' | 'doc' | 'image' | 'style' | 'markup' | 'config' | 'plain'

export interface FileType {
  kind: FileKind
  /** A CSS colour, or a theme variable for files with no colour of their own. */
  color: string
}

const PLAIN: FileType = { kind: 'plain', color: 'var(--text-2)' }

const BY_EXT: Record<string, FileType> = {
  ts: { kind: 'code', color: '#3178c6' },
  mts: { kind: 'code', color: '#3178c6' },
  cts: { kind: 'code', color: '#3178c6' },
  tsx: { kind: 'code', color: '#1a9bc7' },
  jsx: { kind: 'code', color: '#1a9bc7' },
  js: { kind: 'code', color: '#c9a20a' },
  mjs: { kind: 'code', color: '#c9a20a' },
  cjs: { kind: 'code', color: '#c9a20a' },
  vue: { kind: 'code', color: '#3fb27f' },
  svelte: { kind: 'code', color: '#e8542f' },
  py: { kind: 'code', color: '#3572a5' },
  java: { kind: 'code', color: '#b07219' },
  kt: { kind: 'code', color: '#8f6ae8' },
  swift: { kind: 'code', color: '#f05138' },
  go: { kind: 'code', color: '#00a3c7' },
  rs: { kind: 'code', color: '#c7774a' },
  rb: { kind: 'code', color: '#cc342d' },
  php: { kind: 'code', color: '#7a86b8' },
  cs: { kind: 'code', color: '#68217a' },
  c: { kind: 'code', color: '#5c6bc0' },
  h: { kind: 'code', color: '#5c6bc0' },
  cpp: { kind: 'code', color: '#d34a7a' },
  dart: { kind: 'code', color: '#0f9fd6' },
  sh: { kind: 'code', color: '#4caf50' },
  bash: { kind: 'code', color: '#4caf50' },
  sql: { kind: 'code', color: '#e38c00' },
  gradle: { kind: 'config', color: '#1ba989' },
  kts: { kind: 'code', color: '#8f6ae8' },
  properties: { kind: 'config', color: '#c08b30' },
  plist: { kind: 'config', color: '#8a8f98' },
  bat: { kind: 'code', color: '#4caf50' },
  ps1: { kind: 'code', color: '#3b78c4' },
  gitkeep: { kind: 'config', color: '#e84e32' },
  html: { kind: 'markup', color: '#e44d26' },
  htm: { kind: 'markup', color: '#e44d26' },
  xml: { kind: 'markup', color: '#e37933' },
  svg: { kind: 'image', color: '#f39c12' },
  css: { kind: 'style', color: '#2965f1' },
  scss: { kind: 'style', color: '#c6538c' },
  sass: { kind: 'style', color: '#c6538c' },
  less: { kind: 'style', color: '#3b6aa6' },
  json: { kind: 'data', color: '#c99a06' },
  jsonc: { kind: 'data', color: '#c99a06' },
  csv: { kind: 'data', color: '#3e9f5a' },
  yml: { kind: 'config', color: '#cb4b4b' },
  yaml: { kind: 'config', color: '#cb4b4b' },
  toml: { kind: 'config', color: '#9c4221' },
  ini: { kind: 'config', color: '#8a8f98' },
  env: { kind: 'config', color: '#e0a800' },
  lock: { kind: 'config', color: '#8a8f98' },
  md: { kind: 'doc', color: '#4a90b8' },
  mdx: { kind: 'doc', color: '#4a90b8' },
  txt: { kind: 'doc', color: '#8a8f98' },
  pdf: { kind: 'doc', color: '#d93831' },
  png: { kind: 'image', color: '#9b59b6' },
  jpg: { kind: 'image', color: '#9b59b6' },
  jpeg: { kind: 'image', color: '#9b59b6' },
  gif: { kind: 'image', color: '#9b59b6' },
  webp: { kind: 'image', color: '#9b59b6' },
  ico: { kind: 'image', color: '#9b59b6' }
}

// Names that say more than their extension (or have none).
const BY_NAME: Record<string, FileType> = {
  dockerfile: { kind: 'config', color: '#2496ed' },
  makefile: { kind: 'config', color: '#6d8086' },
  '.gitignore': { kind: 'config', color: '#e84e32' },
  '.gitattributes': { kind: 'config', color: '#e84e32' },
  '.editorconfig': { kind: 'config', color: '#8a8f98' },
  license: { kind: 'doc', color: '#c9a20a' }
}

export function getFileType(path: string): FileType {
  const name = (path.split('/').pop() ?? path).toLowerCase()
  const named = BY_NAME[name]
  if (named) return named
  if (name.startsWith('.env')) return BY_EXT.env
  const dot = name.lastIndexOf('.')
  if (dot <= 0) return PLAIN
  return BY_EXT[name.slice(dot + 1)] ?? PLAIN
}
