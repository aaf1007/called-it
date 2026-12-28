#!/bin/sh
set -eu
cd "$(dirname "$0")/../Together"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/vite-plus/bin:$HOME/.volta/bin"
if ! command -v node >/dev/null || ! test -d node_modules/esbuild; then
    echo "error: Install Node 24.2+ and run 'cd Together && npm ci' from the project checkout."
    exit 1
fi
node build.mjs "$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Together.html"
