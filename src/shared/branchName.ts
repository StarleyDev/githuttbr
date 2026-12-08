/**
 * The shape a branch name from outside (a hosting API) must have before it goes
 * into a refspec. Checked in JS first, so a hostile name is refused without
 * running anything: `-` would be an option, `:` and `+` rewrite the refspec,
 * `..`, whitespace and `@{` are rejected by git anyway but `@{-1}` would be
 * *expanded* by `check-ref-format --branch` inside a repository.
 */
export function isPlainBranchName(name: string): boolean {
  if (!name || name.length > 255) return false
  if (name.startsWith('-') || name.startsWith('+') || name.startsWith('/') || name.endsWith('/')) return false
  if (/[\s:\x00-\x1f\x7f~^?*[\\]/.test(name)) return false
  if (name.includes('..') || name.includes('@{') || name.includes('//')) return false
  if (name === '@' || name === 'HEAD' || name.endsWith('.lock') || name.endsWith('.')) return false
  return true
}
