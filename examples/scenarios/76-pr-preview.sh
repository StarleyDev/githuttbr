# shellcheck shell=bash disable=SC2154
# 76. pr-preview — a working clone whose origin publishes pull request heads the
# way a forge does (refs/pull/<n>/head), so "Preview locally" resolves and
# fetches real refs. One earlier preview is already on disk as pr/3.
ORIGIN_BARE="$ROOT/pr-preview-origin.git"
SEED="$ROOT/_seed_prp"
new_repo "$SEED"

mkdir -p "$SEED/src"
cat > "$SEED/README.md" <<'EOF'
# notes-app
A small notes service.
EOF
cat > "$SEED/src/notes.ts" <<'EOF'
export interface Note { id: number; title: string }

export function listNotes(notes: Note[]): string[] {
  return notes.map((n) => n.title)
}
EOF
git -C "$SEED" add -A && git -C "$SEED" commit -qm "initial commit"
git clone -q --bare "$SEED" "$ORIGIN_BARE"

# Pull request #3: already previewed once (the local pr/3 below).
git -C "$SEED" checkout -q -b sort-notes
cat > "$SEED/src/sort.ts" <<'EOF'
import type { Note } from './notes'

export const byTitle = (a: Note, b: Note): number => a.title.localeCompare(b.title)
EOF
git -C "$SEED" add -A && git -C "$SEED" commit -qm "feat: sort notes by title"
git -C "$SEED" push -q "$ORIGIN_BARE" HEAD:refs/pull/3/head

# Pull request #7: from a fork, so only the PR ref reaches origin.
git -C "$SEED" checkout -q main
git -C "$SEED" checkout -q -b search
cat > "$SEED/src/search.ts" <<'EOF'
import type { Note } from './notes'

export function searchNotes(notes: Note[], q: string): Note[] {
  const needle = q.trim().toLowerCase()
  return notes.filter((n) => n.title.toLowerCase().includes(needle))
}
EOF
git -C "$SEED" add -A && git -C "$SEED" commit -qm "feat: search notes by title"
printf '\n## Search\nType part of a title to filter the list.\n' >> "$SEED/README.md"
git -C "$SEED" add -A && git -C "$SEED" commit -qm "docs: describe search"
git -C "$SEED" push -q "$ORIGIN_BARE" HEAD:refs/pull/7/head

# Pull request #12: a branch on origin itself.
git -C "$SEED" checkout -q main
git -C "$SEED" checkout -q -b export-markdown
cat > "$SEED/src/export.ts" <<'EOF'
import type { Note } from './notes'

export const toMarkdown = (notes: Note[]): string => notes.map((n) => `- ${n.title}`).join('\n')
EOF
git -C "$SEED" add -A && git -C "$SEED" commit -qm "feat: export notes as Markdown"
git -C "$SEED" push -q "$ORIGIN_BARE" HEAD:refs/heads/export-markdown HEAD:refs/pull/12/head
rm -rf "$SEED"

R="$ROOT/pr-preview"
git clone -q "$ORIGIN_BARE" "$R"
git -C "$R" config user.name "Playground"
git -C "$R" config user.email "playground@example.com"
git -C "$R" config commit.gpgsign false
git -C "$R" fetch -q origin refs/pull/3/head
git -C "$R" branch -q pr/3 FETCH_HEAD

summary "pr-preview" "Origin publishes pull request heads as refs/pull/<n>/head (#3, #7 from a fork, #12); pr/3 is an earlier local preview."
