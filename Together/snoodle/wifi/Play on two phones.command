#!/bin/zsh -f
cd -- "${0:A:h}" || exit 1
if [[ ! -f Support/wifi.mjs || ! -f Support/Snoodle.html || ! -f Support/wifi.css ]]; then
  print "Keep the Support folder next to Play on two phones.command."
else
  # Finder may not have the PATH from the user's interactive shell.
  for node in "$commands[node]" /opt/homebrew/bin/node /usr/local/bin/node \
      /{opt/homebrew,usr/local}/opt/node@*/bin/node(N) \
      "$HOME"/.nvm/versions/node/v*/bin/node(N) "$HOME/.volta/bin/node" \
      "$HOME/.local/share/vite-plus/bin/node"; do
    [[ -x "$node" ]] || continue
    if "$node" -e 'const [major, minor] = process.versions.node.split(".").map(Number)
      process.exit(major > 24 || (major === 24 && minor >= 2) ? 0 : 1)' 2>/dev/null; then
      exec "$node" --disable-warning=ExperimentalWarning Support/wifi.mjs
    fi
  done
  print "Install Node.js 24.2 or newer on this Mac, then try again."
fi
read -r "?Press Return to close."
exit 1
