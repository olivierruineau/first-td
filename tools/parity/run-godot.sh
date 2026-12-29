#!/usr/bin/env bash
# Replays tools/parity/runs.json in godot-final and writes tests/fixtures/godot-runs.json.
# Runs in a throwaway copy under a different project name, so real save slots are untouched.
set -euo pipefail
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
mkdir -p "$HOME/.cache"
work="$(mktemp -d "$HOME/.cache/first-td-parity.XXXXXX")"
sandbox="FirstTDParity"
userdata="$HOME/.var/app/org.godotengine.Godot/data/godot/app_userdata/$sandbox"
trap 'rm -rf "$work" "$userdata"' EXIT

mkdir "$work/project" "$work/out"
git -C "$repo" archive godot-final | tar -x -C "$work/project"
cp "$repo/tools/parity/godot_bot.gd" "$repo/tools/parity/runs.json" "$work/project/"
sed -i "s/^config\/name=.*/config\/name=\"$sandbox\"/" "$work/project/project.godot"
sed -i 's/^Sfx=.*/&\nBot="*res:\/\/godot_bot.gd"/' "$work/project/project.godot"

godot() { flatpak run --filesystem="$work" org.godotengine.Godot --headless --path "$work/project" "$@"; }
godot --import >"$work/out/import.log" 2>&1
for level in 1 2 3 4 5 6; do
  godot --fixed-fps 60 -- runs=res://runs.json level=$level out="$work/out/$level.json" \
    >"$work/out/$level.log" 2>&1 &
done
wait

node -e '
const fs = require("fs");
const [dir, target] = process.argv.slice(1);
const all = {};
for (let level = 1; level <= 6; level++) {
  Object.assign(all, JSON.parse(fs.readFileSync(`${dir}/${level}.json`, "utf8")));
}
const lines = Object.entries(all).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`);
fs.writeFileSync(target, `{\n${lines.join(",\n")}\n}\n`);
' "$work/out" "$repo/tests/fixtures/godot-runs.json"
