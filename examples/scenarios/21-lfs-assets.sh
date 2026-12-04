# shellcheck shell=bash disable=SC2154
# 21. lfs-assets — a repo that tracks binaries with Git LFS, for the LFS manager:
# folders of art, video and vendored libraries, their content on a file://
# remote, and some files left as pointers only (as after a clone with
# GIT_LFS_SKIP_SMUDGE=1), so the tree shows sizes and both states. Without
# git-lfs it writes the .gitattributes by hand and the manager shows the
# "git-lfs not installed" banner.
R="$ROOT/lfs-assets"
ORIGIN="$ROOT/lfs-assets-origin.git"
new_repo "$R"

printf "# LFS Assets\n\nTracks art, video and vendored binaries via Git LFS. Open Tools → LFS.\n" > "$R/README.md"
git -C "$R" add README.md && git -C "$R" commit -qm "docs: readme"

# A file of $2 KiB, with content that differs per name so every object is its own.
blob() { mkdir -p "$(dirname "$R/$1")"; { printf '%s\n' "$1"; head -c $(($2 * 1024)) /dev/zero; } > "$R/$1"; }

if git lfs version >/dev/null 2>&1; then
  git -C "$R" lfs install --local >/dev/null 2>&1
  git -C "$R" lfs track "*.psd" "*.ai" "*.mp4" "*.bin" >/dev/null 2>&1
  git -C "$R" add .gitattributes && git -C "$R" commit -qm "chore: track art, video and binaries with LFS"
  NOTE="real LFS filters, 3 files pointer-only"
else
  printf '%s filter=lfs diff=lfs merge=lfs -text\n' '*.psd' '*.ai' '*.mp4' '*.bin' > "$R/.gitattributes"
  git -C "$R" add .gitattributes && git -C "$R" commit -qm "chore: track art, video and binaries with LFS"
  NOTE="install git-lfs to populate"
fi

blob assets/art/hero-banner.psd 184
blob assets/art/character-sheet.psd 212
blob assets/art/logo-pack.ai 64
blob assets/video/intro.mp4 512
blob vendor/lib/libcore.bin 96
blob vendor/lib/libmath.bin 48
blob asset.bin 8
git -C "$R" add -A && git -C "$R" commit -qm "feat: add art, video and vendored libraries"

# Big files committed outside LFS — what the Patterns tab suggests tracking.
# The .json is text, so it is never suggested.
blob models/hero.fbx 600
blob audio/theme.wav 520
blob data/export.json 700
git -C "$R" add -A && git -C "$R" commit -qm "feat: add a model, a theme and a data export"

if git lfs version >/dev/null 2>&1; then
  # The content lives on the remote; three files keep only their pointer here.
  git init -q --bare -b main "$ORIGIN"
  git -C "$R" remote add origin "file://$ORIGIN"
  git -C "$R" push -q -u origin main >/dev/null 2>&1
  for f in assets/art/character-sheet.psd assets/art/logo-pack.ai vendor/lib/libcore.bin; do
    oid=$(git -C "$R" lfs ls-files -l -I "$f" | awk '{print $1}')
    rm -f "$R/.git/lfs/objects/${oid:0:2}/${oid:2:2}/$oid" "$R/$f"
    GIT_LFS_SKIP_SMUDGE=1 git -C "$R" checkout -- "$f"
  done
fi

summary "lfs-assets" "Git LFS: folders of tracked binaries with sizes ($NOTE)"
