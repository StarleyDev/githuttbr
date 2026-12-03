/**
 * Where to clone a repository whose folder is gone, so it lands exactly where
 * the tab expects it: the parent folder and the folder's own name.
 */
export function getMissingCloneTarget(path: string): { dir: string; name: string } {
  const trimmed = path.replace(/[\\/]+$/, '')
  const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'))
  if (cut < 0) return { dir: '', name: trimmed }
  // A repository right under a root ("/repo", "C:\\repo") keeps that root.
  const dir = trimmed.slice(0, cut) || trimmed.slice(0, 1)
  return { dir: /^[A-Za-z]:$/.test(dir) ? `${dir}\\` : dir, name: trimmed.slice(cut + 1) }
}
