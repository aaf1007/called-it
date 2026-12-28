import {execFile} from "node:child_process"
import {once} from "node:events"
import {readFileSync} from "node:fs"
import {createServer} from "node:http"
import {networkInterfaces} from "node:os"
import {createInterface} from "node:readline"
import {selectNetwork} from "../../server/network.mjs"
import {Database} from "../service/database.ts"
import {api, demo} from "./demo.mjs"
import {pairingPage} from "./pairing.mjs"

const mac = {address:"127.0.0.1", allows:peer => peer === "127.0.0.1"}
const lifetime = 2 * 60 * 60 * 1000
const read = file => readFileSync(new URL(file, import.meta.url), "utf8")
const marker = '<meta name="snoodle-playtest" content="wifi">'

function allowed(req) {
  const host = req.socket.localAddress + ":" + req.socket.localPort
  const {origin} = req.headers
  const site = req.headers["sec-fetch-site"]
  if (req.headers.host !== host || req.headersDistinct.host.length !== 1) return false
  if (site && site !== "none" && site !== "same-origin") return false
  if (req.method === "POST" || origin !== undefined) return origin === "http://" + host
  return true
}

async function listen(network, handle) {
  const server = createServer({requestTimeout:20_000, headersTimeout:10_000}, (req, res) => {
    res.setHeader("Cache-Control", "no-store")
    res.setHeader("Referrer-Policy", "no-referrer")
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("X-Frame-Options", "DENY")
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin")
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'")
    if (!allowed(req)) return res.writeHead(403).end()
    return handle(req, res)
  })
  // Drop other subnets before Node's HTTP parser sees the connection.
  server.prependListener("connection", socket => {
    if (!network.allows(socket.remoteAddress)) socket.destroy()
  })
  server.maxConnections = 32
  server.listen(0, network.address)
  await once(server, "listening")
  return server
}

const origin = server => "http://" + server.address().address + ":" + server.address().port

function close(server) {
  return new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  })
}

function phonePage(game) {
  const html = read("Snoodle.html")
  if (!html.includes("<head>")) throw Error("Missing app header")
  const app = Buffer.from(html.replace("<head>", "<head>" + marker))
  return (req, res) => {
    if (req.method === "GET" && req.url === "/wifi") {
      return res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"}).end(app)
    }
    if (req.method === "POST" && (req.url === "/seat" || req.url === "/v1/sync")) {
      return api(game, req, res)
    }
    return res.writeHead(404).end()
  }
}

function macPage(phoneOrigin, seats) {
  const page = pairingPage(phoneOrigin, seats)
  const css = read("wifi.css")
  return (req, res) => {
    res.setHeader("Content-Security-Policy",
      "default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
    if (req.method !== "GET") return res.writeHead(404).end()
    if (req.url === "/") return res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"}).end(page)
    if (req.url === "/wifi.css") return res.writeHead(200, {"Content-Type":"text/css; charset=utf-8"}).end(css)
    return res.writeHead(404).end()
  }
}

async function play({input, output, getNetwork, showPairing, duration = lifetime}) {
  const lines = createInterface({input, terminal:false})
  const stop = () => lines.close()
  const signals = ["SIGHUP", "SIGINT", "SIGTERM"]
  for (const signal of signals) process.on(signal, stop)
  input.once("close", stop)
  let db, phones, pairing, timer
  try {
    output.write("\nSnoodle · Play on two phones\n\n" +
      "Only use a trusted private Wi-Fi network. This Mac will serve unencrypted HTTP.\n" +
      "Others could read or change your messages and turns. Enter no personal data.\n" +
      "Mia and Sam are an example couple. This demo lasts up to two hours.\n\n" +
      "Type yes to start, or press Return to cancel.\n> ")
    const closed = once(lines, "close")
    const [answer = ""] = await Promise.race([once(lines, "line"), closed])
    if (answer.trim().toLowerCase() !== "yes") {
      output.write("Cancelled. No server started.\n")
      return
    }
    const network = getNetwork()
    if (!network) {
      output.write("No private network found. Join your home Wi-Fi and try again.\n")
      return
    }
    if (lines.closed) return
    db = new Database(":memory:")
    const game = demo(db)
    phones = await listen(network, phonePage(game))
    if (lines.closed) return
    pairing = await listen(mac, macPage(origin(phones), game.seats))
    if (lines.closed) return
    const url = origin(pairing) + "/"
    timer = setTimeout(stop, duration)
    // Ignore extra Returns buffered with consent while the servers start.
    lines.once("line", stop)
    output.write("\nDemo " + phones.address().port + " · Scan one code per phone. Reopen the codes on this Mac at " + url +
      "\nKeep this Mac awake. Press Return here to stop and erase the demo.\n")
    showPairing(url)
    await closed
  } finally {
    clearTimeout(timer)
    lines.close()
    input.off("close", stop)
    await Promise.all([phones, pairing].filter(Boolean).map(close))
    db?.close()
    for (const signal of signals) process.off(signal, stop)
    if (db) output.write("Snoodle stopped. The demo apartment was erased.\n")
  }
}

// Programmatic callers can exercise the packaged launcher only on loopback.
export function playLoopback({input, output, showPairing, allows = mac.allows, duration}) {
  return play({input, output, showPairing, duration,
    getNetwork:() => allows && {address:mac.address, allows}})
}

if (import.meta.main) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error("Open Play on two phones.command in Terminal to start the demo.")
    process.exitCode = 1
  } else {
    try {
      await play({
        input:process.stdin, output:process.stdout,
        getNetwork:() => selectNetwork(networkInterfaces()),
        showPairing:url => execFile("/usr/bin/open", [url], error => {
          if (error) console.error("Open the address above in a browser on this Mac.")
        }),
      })
    } catch {
      console.error("Couldn’t start Snoodle. Check your Wi-Fi and the Support folder, then try again.")
      process.exitCode = 1
    } finally {
      process.stdin.destroy()
    }
  }
}
