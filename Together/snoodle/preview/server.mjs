import {readFileSync} from "node:fs"
import {createServer} from "node:http"
import {createInterface} from "node:readline"
import {engine} from "../library.ts"
import {Database} from "../service/database.ts"
import {service} from "../service/http.ts"

const read = file => readFileSync(new URL(file, import.meta.url))
const app = read("Snoodle.html")
const files = new Map([
  ["/play", ["text/html", read("play.html")]],
  ["/play.css", ["text/css", read("play.css")]],
  ["/play.js", ["text/javascript", read("play.js")]],
  ["/app?phone=A", ["text/html", app]],
  ["/app?phone=B", ["text/html", app]],
  ["/app?phone=A&demo=1", ["text/html", app]],
  ["/app?phone=B&demo=1", ["text/html", app]],
])
const policy = "default-src 'none'; style-src 'self'; script-src 'self'; frame-src 'self'; connect-src 'self'; " +
  "base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

// Bind once to a free loopback port. Only the outer server listens for connections.
const server = createServer({requestTimeout: 20_000, headersTimeout: 10_000})
server.listen(0, "127.0.0.1", () => {
  const host = "127.0.0.1:" + server.address().port
  const origin = "http://" + host
  const db = new Database(":memory:")
  const sandbox = service(db, engine, {sandbox: true}, {origin})
  server.on("request", (req, res) => {
    if (req.method === "POST" && req.url.startsWith("/v1/")) {
      sandbox.emit("request", req, res)
      return
    }
    res.setHeader("Cache-Control", "no-store")
    res.setHeader("Referrer-Policy", "no-referrer")
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("X-Frame-Options", "DENY")
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin)) {
      return res.writeHead(403).end()
    }
    const file = files.get(req.url)
    if (req.method !== "GET" || !file) return res.writeHead(404).end()
    const [type, body] = file
    if (body === app) res.setHeader("X-Frame-Options", "SAMEORIGIN")
    res.setHeader("Content-Security-Policy", body === app ? "frame-ancestors 'self'" : policy)
    res.setHeader("Content-Type", type + "; charset=utf-8")
    res.end(body)
  })

  const terminal = createInterface({input: process.stdin, terminal: false})
  const stop = () => terminal.close()
  terminal.once("line", stop)
  terminal.once("close", () => {
    process.stdin.destroy()
    server.close(() => db.close())
    server.closeAllConnections()
  })
  for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"]) process.once(signal, stop)
  console.log([
    "\nSnoodle · Two-phone playtest",
    "Open this address in a private browser window on this Mac.\n",
    "    " + origin + "/play\n",
    "Click Try Mia & Sam to play now, or pair your own two test accounts.",
    "No email is sent. Close the private window to clear browser data.",
    "Press Return here to stop Snoodle and erase the test database.\n",
  ].join("\n"))
})
