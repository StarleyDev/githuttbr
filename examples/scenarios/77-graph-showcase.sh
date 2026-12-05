# shellcheck shell=bash disable=SC2154
# 77. graph-showcase — "a team's week, the way the graph is meant to look"
#
# The repository behind the hero shot (README, website, handbook, share card).
# The other scenarios each stage one git state; this one exists to be looked at:
# what a reader sees first has to show what the graph draws, not a lone lane.
#   • four authors, commits spread over days, interleaved across branches
#   • pull-request merges, a hotfix merged back from a release branch, and an
#     octopus merge of three small branches
#   • tags v1.0.0, v1.1.0 and v1.1.1
#   • open work at the top: three pushed feature branches still running beside
#     main, so the newest rows carry several lanes
#   • main one commit ahead of origin/main
#
# Verify: open it ⇒ the first screen shows four to five lanes, branch badges on
# both sides of the graph column, tags, and merges joining lanes back to main.
SHOWCASE_SKIP=1 # no screenshot background history: the hero shot, laid out by hand
R="$ROOT/graph-showcase"
REMOTE="$ROOT/graph-showcase-origin.git"

rm -rf "$REMOTE"
git init -q --bare -b main "$REMOTE"
new_repo "$R"

# A clock one step per commit, so the date column reads like real work instead
# of one burst of "now". It starts 23 days before the day the scenario runs (at
# 09:00 UTC), not on a fixed date: the hero shot keeps reading "weeks ago"
# however long after it is retaken. Within one day, re-runs build identical history.
T=$(( ($(date -u +%s) / 86400 - 23) * 86400 + 32400 ))
tick() { T=$((T + 5400)); }

# A function, not an associative array: macOS ships bash 3.2, which has none.
email_of() {
  case "$1" in
    'Ana Souza') echo ana@example.com ;;
    'Bruno Lima') echo bruno@example.com ;;
    'Carla Mendes') echo carla@example.com ;;
    'Diego Rocha') echo diego@example.com ;;
  esac
}

as() { # as <author> <git args…> — run git as that author, at the next tick
  local who="$1" email; shift
  email=$(email_of "$who")
  tick
  GIT_AUTHOR_NAME="$who" GIT_AUTHOR_EMAIL="$email" GIT_AUTHOR_DATE="@$T +0000" \
    GIT_COMMITTER_NAME="$who" GIT_COMMITTER_EMAIL="$email" GIT_COMMITTER_DATE="@$T +0000" \
    git -C "$R" "$@"
}

commit_as() { # commit_as <author> <message>
  as "$1" commit -q -m "$2"
}

c() { # c <branch> <author> <file> <message>
  git -C "$R" checkout -q "$1"
  mkdir -p "$R/$(dirname "$3")"
  printf '%s\n' "$4" >> "$R/$3"
  git -C "$R" add -A
  commit_as "$2" "$4"
}

branch() { git -C "$R" branch "$1" "${2:-main}"; }

merge() { # merge <into> <author> <message> <branch…>
  local into="$1" who="$2" msg="$3"; shift 3
  git -C "$R" checkout -q "$into"
  as "$who" merge -q --no-ff -m "$msg" "$@" >/dev/null
}

# ── v1.0.0 ───────────────────────────────────────────────────────────────────
printf '# Ticket desk\n' > "$R/README.md"
git -C "$R" add -A && commit_as "Ana Souza" "chore: scaffold the ticket desk"
c main "Bruno Lima" src/api/client.ts "feat(api): typed request client"
c main "Ana Souza" src/ui/app.tsx "feat(ui): ticket list"
git -C "$R" tag -a v1.0.0 -m "v1.0.0" main

# ── Auth and search run side by side, merged as pull requests ───────────────
branch feature/auth
branch feature/search
c feature/auth "Carla Mendes" src/auth/session.ts "feat(auth): session store"
c feature/search "Diego Rocha" src/search/index.ts "feat(search): fuzzy ticket titles"
c feature/auth "Carla Mendes" src/auth/login.tsx "feat(auth): login form"
c main "Ana Souza" docs/setup.md "docs: local setup"
c feature/search "Diego Rocha" src/search/index.ts "perf(search): debounce the query"
c feature/auth "Carla Mendes" src/auth/session.ts "test(auth): session expiry"
merge main "Ana Souza" "Merge pull request #12 from feature/auth" feature/auth
merge main "Ana Souza" "Merge pull request #14 from feature/search" feature/search

# ── Release 1.1, with a hotfix merged back ──────────────────────────────────
branch release/1.1
branch fix/login-redirect
c release/1.1 "Bruno Lima" CHANGELOG.md "chore(release): 1.1.0"
git -C "$R" tag -a v1.1.0 -m "v1.1.0" release/1.1
c fix/login-redirect "Carla Mendes" src/auth/login.tsx "fix(auth): keep the redirect after login"
c main "Diego Rocha" src/ui/app.tsx "feat(ui): empty state"
merge release/1.1 "Bruno Lima" "Merge pull request #19 from fix/login-redirect" fix/login-redirect
git -C "$R" tag -a v1.1.1 -m "v1.1.1" release/1.1
merge main "Bruno Lima" "Merge branch 'release/1.1'" release/1.1

# ── Three small branches, one octopus merge ─────────────────────────────────
branch feat/i18n
branch feat/a11y
branch feat/shortcuts
c feat/i18n "Ana Souza" src/i18n/pt-BR.ts "feat(i18n): Portuguese strings"
c feat/a11y "Diego Rocha" src/ui/app.tsx "feat(a11y): focus rings"
c feat/shortcuts "Bruno Lima" src/ui/keys.ts "feat(ui): keyboard shortcuts"
merge main "Ana Souza" "Merge branches 'feat/i18n', 'feat/a11y' and 'feat/shortcuts'" \
  feat/i18n feat/a11y feat/shortcuts
git -C "$R" branch -q -D feat/i18n feat/a11y feat/shortcuts

# ── Open work: three branches still running beside main ─────────────────────
branch feature/billing
branch feature/dark-mode
branch fix/export-quotes
c feature/billing "Bruno Lima" src/billing/plans.ts "feat(billing): plans and prices"
c feature/dark-mode "Carla Mendes" src/ui/theme.ts "feat(ui): dark palette"
c main "Ana Souza" src/api/client.ts "refactor(api): retry with backoff"
c fix/export-quotes "Diego Rocha" src/export/csv.ts "fix(export): quote fields with commas"
c feature/billing "Bruno Lima" src/billing/invoice.ts "feat(billing): invoice preview"
c feature/dark-mode "Carla Mendes" src/ui/theme.ts "feat(ui): follow the system setting"
merge main "Ana Souza" "Merge pull request #27 from fix/export-quotes" fix/export-quotes
c feature/billing "Bruno Lima" src/billing/invoice.ts "test(billing): invoice totals"
c main "Diego Rocha" src/ui/app.tsx "feat(ui): ticket filters"
c feature/dark-mode "Carla Mendes" src/ui/theme.ts "chore(ui): contrast tokens"

# Relative, so no absolute path of the machine that built it ends up on screen.
git -C "$R" remote add origin ../graph-showcase-origin.git
git -C "$R" push -q --tags origin main~1:refs/heads/main release/1.1 feature/billing feature/dark-mode
git -C "$R" checkout -q main
git -C "$R" fetch -q origin
git -C "$R" branch -q -u origin/main main
git -C "$R" branch -q -u origin/feature/billing feature/billing
git -C "$R" branch -q -u origin/feature/dark-mode feature/dark-mode

summary "graph-showcase" "four authors, PR merges, a hotfix, an octopus merge, tags and three open branches — the hero shot of the commit graph"
