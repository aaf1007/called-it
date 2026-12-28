#!/bin/sh
set -eu
cd "$(dirname "$0")/../Together"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/vite-plus/bin:$HOME/.volta/bin"
if ! command -v node >/dev/null || ! test -d node_modules/esbuild; then
    echo "error: Install Node 24.2+ and run 'cd Together && npm ci' from the project checkout."
    exit 1
fi
output="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH"
node ../QA/configure-snoodle.mjs
node snoodle/build.mjs "$output/Snoodle.html"
node snoodle/build.mjs "$output/Nearby.html" "$PWD/snoodle/nearby/main.ts"
