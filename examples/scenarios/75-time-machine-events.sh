# shellcheck shell=bash disable=SC2154
# 75. time-machine-events — every kind of point the Time Machine page puts on
# its track: commits, a merge, a hard reset, an amend, checkouts, a stash and
# three tags. One file has an accented name.
#
# Every step is stamped a few hours after the last (author, committer, reflog
# and tagger alike), starting three weeks back, so the chronology is the same
# on every machine and the relative times read like real work.
#
#   tag v0.1.0        init + parser
#   merge             feature/tokens merged with --no-ff
#   reset             "wip: broken refactor" committed, then reset --hard away
#   amend             "feat: feature flags" committed, then amended
#   tag v0.2.0        lightweight
#   checkout          hotfix/encoding created, committed, back to main
#   stash             an experiment in src/parser.ts put away
#   tag v0.3.0        "chore: release 0.3.0"
#
# Verify:
#   • ⌘K → Time machine ⇒ a page on the repository's tab. The track has green
#     commits, amber reflog dots, a purple stash and cyan tags.
#   • Reflog / Undo lists the reset, the amend and the checkouts; Stashes lists
#     one entry, `stash@{0}`.
#   • Jump to `HEAD@{3}`, to a short sha, or to a date between two events.
#   • File history → docs/relatório.md ⇒ only the points that changed it.
#   • Pick "wip: broken refactor" (only the reflog still has it) → Create
#     branch from here ⇒ recovery/<sha>, checked out; undo goes back to main.
R="$ROOT/time-machine-events"
new_repo "$R"

# A clock that only moves forward: three weeks ago, plus five hours a step.
TM_T=$(( $(date +%s) - 21 * 86400 ))
tick() {
  TM_T=$(( TM_T + 5 * 3600 ))
  export GIT_AUTHOR_DATE="@$TM_T +0000" GIT_COMMITTER_DATE="@$TM_T +0000"
}
g() { git -C "$R" "$@"; }
commit() { tick; g add -A && g commit -qm "$1"; }

mkdir -p "$R/src" "$R/docs"
cat > "$R/README.md" <<'EOT'
# tiny-lexer
A small lexer and parser for a config language.
EOT
cat > "$R/src/parser.ts" <<'EOT'
export interface Node {
  key: string
  value: string
}

export function parse(src: string): Node[] {
  return src
    .split('\n')
    .filter((line) => line.includes('='))
    .map((line) => {
      const [key, value] = line.split('=')
      return { key: key.trim(), value: value.trim() }
    })
}
EOT
commit "init: parser for key = value lines"

printf '# Relatório\n\nPrimeira versão do relatório de cobertura.\n' > "$R/docs/relatório.md"
commit "docs: add the coverage report"
tick; g tag -a v0.1.0 -m "v0.1.0 — first parser"

# A feature branch, merged back with a merge commit.
tick; g checkout -q -b feature/tokens
cat > "$R/src/tokens.ts" <<'EOT'
export type Token = { kind: 'key' | 'eq' | 'value'; text: string }

export function tokenize(line: string): Token[] {
  const [key, value] = line.split('=')
  return [
    { kind: 'key', text: key.trim() },
    { kind: 'eq', text: '=' },
    { kind: 'value', text: value.trim() }
  ]
}
EOT
commit "feat: tokenizer"
printf '\nTokens: key, eq, value.\n' >> "$R/README.md"
commit "docs: describe the tokens"
tick; g checkout -q main
printf '\nSegunda versão: inclui o tokenizer.\n' >> "$R/docs/relatório.md"
commit "docs: update the report"
tick; g merge -q --no-ff -m "Merge branch 'feature/tokens'" feature/tokens

# A commit that a hard reset throws away — only the reflog still has it.
cat >> "$R/src/parser.ts" <<'EOT'

// TODO: this breaks every line without a value
export function parseStrict(src: string): Node[] {
  return parse(src).filter((n) => n.value.length > 100)
}
EOT
commit "wip: broken refactor"
tick; g reset -q --hard HEAD~1

# An amend: the first version survives only in the reflog.
cat > "$R/src/flags.ts" <<'EOT'
export const FLAGS = { strict: false }
EOT
commit "feat: feature flags"
cat > "$R/src/flags.ts" <<'EOT'
export const FLAGS = { strict: false, comments: true }
EOT
tick; g add -A && g commit -q --amend -m "feat: feature flags"
tick; g tag v0.2.0

# A hotfix branch: two checkouts in the reflog, a commit main never got.
tick; g checkout -q -b hotfix/encoding
printf '\nCodificação: UTF-8 em todos os arquivos.\n' >> "$R/docs/relatório.md"
commit "fix: state the encoding in the report"
tick; g checkout -q main

# An experiment, stashed.
cat > "$R/src/parser.ts" <<'EOT'
export interface Node {
  key: string
  value: string
}

const LINE = /^\s*([\w.]+)\s*=\s*(.*)$/

export function parse(src: string): Node[] {
  const out: Node[] = []
  for (const line of src.split('\n')) {
    const m = LINE.exec(line)
    if (m) out.push({ key: m[1], value: m[2].trim() })
  }
  return out
}
EOT
tick; g stash push -q -m "experiment: regex parser"

printf '0.3.0\n' > "$R/VERSION"
commit "chore: release 0.3.0"
tick; g tag -a v0.3.0 -m "v0.3.0"
unset GIT_AUTHOR_DATE GIT_COMMITTER_DATE

summary "time-machine-events" "Commits, a merge, a hard reset, an amend, checkouts, a stash and three tags, a few hours apart — the Time Machine page's track."
