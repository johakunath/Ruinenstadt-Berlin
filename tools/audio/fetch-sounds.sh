#!/usr/bin/env bash
# Downloads the CC0 sound packs of the effects into assets-src/audio (not committed). Run from the repo root, then
# `node tools/audio/render-fx.mjs`. Needs curl, unzip and 7z (or Python 3, which then gets py7zr). Pages and authors: assets/LICENSES.md › Sounds.
set -euo pipefail
base=https://opengameart.org/sites/default/files
mkdir -p assets-src/audio
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

extract() { # archive, folder
  if [[ $1 == *.zip ]]; then unzip -q "$1" -d "$2"
  elif command -v 7z >/dev/null; then 7z x -y -o"$2" "$1" >/dev/null
  else
    [ -d "$tmp/py" ] || { python3 -m venv "$tmp/py" && "$tmp/py/bin/pip" install -q py7zr; }
    "$tmp/py/bin/python" -I -m py7zr x "$1" "$2" >/dev/null
  fi
}

for file in 100-CC0-SFX_0.zip 100-CC0-wood-metal-SFX.zip 25-CC0-bang-sfx.zip 25-CC0-mud-sfx.zip 60-sci-fi-sfx_0.zip \
  80-CC0-RPG-SFX_0.zip 80-CC0-creature-SFX_0.zip %5Bkdd%5DDifferentSteps_0.zip RPGsounds_Kenney.zip \
  independent_nu_ljudbank-hits_and_punches.7z qubodupImpact.7z rpg_sound_pack.zip sfx_100_v2.zip \
  sfx_breaking_and_falling.zip sfx_loops.zip swishes.zip sword_-_starninjas_1.zip sword_clash_-_starninjas_0.zip \
  swoshes.7z water-splash-slime-sfx.zip; do
  pack=${file%.*}
  pack=${pack#%5Bkdd%5D}
  [ -d "assets-src/audio/$pack" ] && continue
  curl -fsSL "$base/$file" -o "$tmp/$file"
  extract "$tmp/$file" "$tmp/$pack"
  mv "$tmp/$pack" "assets-src/audio/$pack"
done
echo "assets-src/audio ready. Next: node tools/audio/render-fx.mjs"
