#!/bin/zsh -f
cd -- "${0:A:h}" || exit 1

if [[ ! -f server/wifi.mjs || ! -f dist/Together.html ]]; then
  print "Keep the CalledItRelay folder together and open Play on Wi-Fi.command inside it."
else
  # Finder may start Terminal without the same PATH as a development shell.
  for node in "$commands[node]" /opt/homebrew/bin/node /usr/local/bin/node \
      /{opt/homebrew,usr/local}/opt/node@*/bin/node(N) \
      "$HOME"/.nvm/versions/node/v*/bin/node(N) "$HOME/.volta/bin/node" \
      "$HOME/.local/share/vite-plus/bin/node"; do
    [[ -x "$node" ]] || continue
    if "$node" -e 'const [major, minor] = process.versions.node.split(".").map(Number)
      process.exit(major > 24 || (major === 24 && minor >= 2) ? 0 : 1)' 2>/dev/null; then
      exec "$node" server/wifi.mjs
    fi
  done
  print "Install Node.js 24.2 or newer from https://nodejs.org/ on this Mac, then try again."
fi
read -r "?Press Return to close."
exit 1
