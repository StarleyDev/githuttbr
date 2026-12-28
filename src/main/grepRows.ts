/**
 * The lines `git grep -z -n` prints: name, NUL, line number, NUL, text. With
 * `-z` git writes the name as it is; without it, one with an accent comes coded.
 */
export function* readGrepRows(stdout: string): Generator<{ file: string; line: number; text: string }> {
  for (const row of stdout.split('\n')) {
    const m = /^([^\0]+)\0(\d+)\0(.*)$/s.exec(row)
    if (m) yield { file: m[1], line: Number(m[2]), text: m[3].replace(/\r$/, '') }
  }
}
