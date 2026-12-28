# Called It room server

Try all 13 games in two phone browsers over home Wi-Fi, or host the games online. If you already have the iPhone app, it can host nearby games on its own.

## Try two phones with a Mac

1. Connect the Mac and both phones to the same **trusted home Wi-Fi**. Keep the Mac awake. The Mac needs Node.js 24.2 or newer from [nodejs.org](https://nodejs.org/) or Homebrew. The standalone folder needs no npm install.
2. In the extracted **CalledItRelay** folder, double-click **Play on Wi-Fi.command**. Read the warning and type `yes` followed by Return to start. This uses **unencrypted HTTP**. Others on the network could read or change invites and game messages, including private picks. Avoid public and guest networks.
3. A pairing screen opens in your Mac’s browser. **Phone A** scans its QR code or types the address underneath. Pick a game and tap **Use our own phones → Create invite**. Keep this tab open. Phone A runs the game. A longer Auto-Lock setting can help both players.
4. **Phone B** scans the new code on phone A and taps **Join game**. Compare the four characters on both screens. If they match, tap **Let them in** on phone A.
5. Press Return or Control-C in Terminal, or close its window, to stop playing. Scan the Mac code each time you start.

If the command file won’t open, run `node server/wifi.mjs` in Terminal from the standalone folder. If the pairing page doesn’t open automatically after you confirm, open the address ending in `/#wifi` in a browser on the Mac. The first phone can also use the address on the **Phone A** line in Terminal.

The launcher uses one private IPv4 address on a Mac Wi-Fi or Ethernet interface (preferring `en0`). It only accepts peers on that subnet. It ignores `HOST` and `PORT`. The Mac code opens the lobby and contains no room invite.

**To return to your saved home**, use the same host phone, browser and Mac address. The launcher prefers port 7480 so the browser can find its saved data. If that port is busy, the launcher shows a warning and picks another port. A different port, a new Mac address or private browsing can make your saved room unavailable.

If the page won’t load, check that all three devices share the same network and can reach each other. If macOS prompts you, allow incoming connections for Node on your trusted network. Guest Wi-Fi, a VPN or a separate wired connection can interfere. Reopen the launcher after switching networks. Keep the files together if you move the folder.

## Try two windows on one computer

Use Node.js 24.2 or newer. The standalone folder includes the games, artwork and WebSocket runtime. From the folder that contains this file, run the following.

```sh
node server/start.mjs
```

Open http://127.0.0.1:7480/ in a browser, choose a game, tap **Use our own phones** and create an invite. Copy the link into a second browser window, join and compare the four characters. Tap **Let them in** on the host. The default address accepts connections from this computer only.

For a source checkout, run `npm ci`, `npm run package:relay` and `cd dist/CalledItRelay` from the Together directory first. The package runs without npm or a source checkout. Rebuild and replace the package when you update the iPhone client.

## Let two phones connect online

Use a server you control with a domain and a trusted HTTPS certificate. Serve the app at the root of its own origin. Leave the Node process on loopback behind an HTTPS reverse proxy that preserves the Host header and forwards WebSocket upgrades. For example, a Caddy configuration can use the following site block with your domain.

```caddyfile
games.example.com {
    reverse_proxy 127.0.0.1:7480
}
```

Alternatively, run the Node server directly with a certificate chain and matching private key in PEM format. Keep the private key outside this folder. Set the host and port to the interface and port you intend to serve.

```sh
HOST=0.0.0.0 PORT=8443 \
TLS_CERT_FILE=/etc/called-it/fullchain.pem \
TLS_KEY_FILE=/etc/called-it/privkey.pem \
node server/start.mjs
```

On the host iPhone, open **Settings → Two phones → Long-distance play**. Save the HTTPS origin, such as `https://games.example.com` or `https://games.example.com:8443`. Choose a game, then **Use our own phones → Online → Create invite**. Share the invite only with your partner. The guest opens the link in a browser. Compare codes before approving.

## Operating limits and privacy

- Run one process. Each room lives in memory and holds two seats. An unapproved invitation expires two hours after creation, even if someone reconnects. The host can switch away to share the link and return to the same session. A guest who leaves before approval frees the seat for another scan. The relay forwards game data only after host approval.
- The host device owns the running game. After approval the room stays open while the host is connected, no matter how long the guest phone is asleep. If the host disconnects, they have five minutes to reconnect. Returning in time cancels the countdown even if the guest is still away. Guest reconnects cannot extend the countdown. The room closes if either player chooses to leave or the server stops.
- Reopen the original guest tab to reclaim the approved seat. If that tab is gone, the host can tap **Invite again** to bring the same partner back into the unfinished game with a new room link. If the host closes the game, a new link starts a new session.
- The server serves `GET /` and `HEAD /` and accepts WebSockets at `/rooms`. Allow long-lived WebSocket connections. A room ID is in the invite fragment and sent during the socket handshake. A separate seat token is used for reconnection.
- HTTPS protects the network connection. The server operator and any TLS-terminating proxy can read game messages, including choices, nicknames and shared room details. The code keeps no game logs or database. Keep payload logging disabled on the proxy too. Local videos stay on each phone.
- At the 256-room cap, creating a new room retires the oldest unapproved invitation with both phones disconnected. If none qualify, the server rejects the new room. Occupied invitations and approved rooms keep their seats.
- This is an account-free pilot. Limit connection rates and restrict access at the network edge for a private deployment. Outside the trusted Wi-Fi trial, keep plain HTTP on loopback. Stop the process with Ctrl-C or SIGTERM.
