import { once } from "node:events"
import { execFile } from "node:child_process"
import { readFile } from "node:fs/promises"
import { selectNetwork } from "./network.mjs"
import { networkInterfaces } from "node:os"
import { createInterface } from "node:readline"
import { createRelay } from "./relay.mjs"

export { selectNetwork }

function instructions(url) {
  return [
    "Phone A — Scan the Mac screen or open " + url,
    "Pick a game → Use our own phones → Create invite.",
    "Phone B — Scan the code on phone A and tap Join game.",
    "Compare the four characters. If they match, tap Let them in on phone A.",
    "To reopen the pairing screen on this Mac, visit " + url + "#wifi",
    "Keep this Mac awake. Press Return (Enter) or Control-C here to stop.",
  ].join("\n") + "\n"
}

async function listen(server, address, port) {
  server.listen(port, address)
  await once(server, "listening")
}

export async function playOnWifi({ page, input, output, getNetwork, preferredPort = 7480, showPairing }) {
  const lines = createInterface({ input, terminal: false })
  const stop = () => lines.close()
  const signals = ["SIGHUP", "SIGINT", "SIGTERM"]
  for (const signal of signals) process.once(signal, stop)
  input.once("close", stop)
  let relay
  try {
    output.write("Called It!  •  Connect this Mac and both phones to the same trusted Wi-Fi.\n" +
      "This opens a local server over plain, unencrypted HTTP. Others on this\n" +
      "network could read or change invites and game messages, including private picks.\n" +
      "Type yes to confirm you trust this network and accept unencrypted HTTP.\n" +
      "The pairing screen will open in your Mac’s browser. Press Return to cancel.\n> ")
    for await (const answer of lines) {
      if (relay) break
      if (answer.trim().toLowerCase() !== "yes") {
        output.write("Cancelled. No server started.\n")
        return
      }
      const network = getNetwork()
      if (!network) {
        output.write("No private network found. Join your home Wi-Fi and try again.\n")
        return
      }
      relay = createRelay({ page })
      // Check the TCP peer before HTTP requests or WebSocket upgrades reach the relay.
      relay.server.prependListener("connection", socket => {
        if (!network.allows(socket.remoteAddress)) socket.destroy()
      })
      // A phone's saved home belongs to its browser origin, including the port.
      // Keep that origin stable when this Mac stays on the same address.
      try {
        await listen(relay.server, network.address, preferredPort)
      } catch (error) {
        if (error.code !== "EADDRINUSE" || !preferredPort) throw error
        output.write("The usual port is busy. Saved homes may be unavailable at this temporary address.\n")
        await listen(relay.server, network.address, 0)
      }
      const url = "http://" + network.address + ":" + relay.server.address().port + "/"
      output.write(instructions(url))
      // A browser canvas keeps the QR legible across Terminal fonts and line heights.
      showPairing?.(url + "#wifi")
    }
  } finally {
    lines.close()
    input.off("close", stop)
    for (const signal of signals) process.off(signal, stop)
    if (relay) {
      const closed = relay.close()
      relay.server.closeAllConnections()
      await closed
      output.write("Wi-Fi play stopped.\n")
    }
  }
}

if (import.meta.main) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error("Open Play on Wi-Fi.command in Terminal to start a game.")
    process.exitCode = 1
  } else {
    try {
      await playOnWifi({
        page: await readFile(new URL("../dist/Together.html", import.meta.url)),
        input: process.stdin, output: process.stdout,
        getNetwork: () => selectNetwork(networkInterfaces()),
        showPairing: url => execFile("/usr/bin/open", [url], error => {
          if (error) console.error("Open the pairing address above in a browser on this Mac.")
        }),
      })
    } catch {
      console.error("Couldn’t start Wi-Fi play. Check your connection and reopen the launcher.")
      process.exitCode = 1
    }
  }
}
