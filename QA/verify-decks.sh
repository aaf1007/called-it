#!/bin/sh
# Compare the app that will be installed, not the package bundle next to it.
set -eu
app=${1:?Pass the built iOS app path}
sources=$(dirname "$0")/../Sources/DateGame/Decks
bundle="$app/DateGame_DateGame.bundle"
for deck in "$sources"/*.json
do
    name=$(basename "$deck")
    if ! cmp -s "$deck" "$bundle/$name"; then
        echo "error: $name is missing or stale inside $app. Clean the build folder and rebuild." >&2
        exit 1
    fi
done
