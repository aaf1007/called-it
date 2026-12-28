import assert from "node:assert/strict"
import { spawn, execFileSync } from "node:child_process"
import { once } from "node:events"
import { access, constants, cp, mkdtemp, readFile, rm } from "node:fs/promises"
import { get } from "node:https"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { PassThrough } from "node:stream"
import { test } from "node:test"
import { pathToFileURL } from "node:url"
import WebSocket from "ws"

const timeout = () => AbortSignal.timeout(8000)

test("the extracted Wi-Fi launcher can open its pairing screen and stop without npm", { timeout: 12_000 }, async t => {
  const cwd = await mkdtemp(join(tmpdir(), "Called It Wi-Fi "))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  await cp(new URL("../dist/CalledItRelay/", import.meta.url), cwd, { recursive: true })
  await access(join(cwd, "Play on Wi-Fi.command"), constants.X_OK)
  const { playOnWifi } = await import(pathToFileURL(join(cwd, "server/wifi.mjs")))
  const page = await readFile(join(cwd, "dist/Together.html"))
  const input = new PassThrough()
  const output = new PassThrough()
  const started = Promise.withResolvers()
  const done = playOnWifi({
    page, input, output, preferredPort: 0,
    getNetwork: () => ({ address: "127.0.0.1", allows: peer => peer === "127.0.0.1" }),
    showPairing: started.resolve,
  })
  t.after(() => { input.end(); return done })
  input.write("yes\n")
  const address = await Promise.race([started.promise, done])
  assert.match(address, /^http:\/\/127\.0\.0\.1:\d+\/#wifi$/)
  const response = await fetch(address, { signal: timeout() })
  assert.equal(response.status, 200)
  assert.equal(await response.text(), page.toString())
  input.write("\n")
  await done
  await assert.rejects(fetch(address, { signal: timeout() }))
})

// Exercise the shipped folder away from the source tree and its installed dependencies.
test("standalone HTTPS bundle serves games and handles native and browser sockets", { timeout: 25_000 }, async t => {
  const cwd = await mkdtemp(join(tmpdir(), "called-it-relay-"))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  await cp(new URL("../dist/CalledItRelay/", import.meta.url), cwd, { recursive: true })
  const key = join(cwd, "key.pem")
  const cert = join(cwd, "cert.pem")
  execFileSync("openssl", [
    "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-days", "1",
    "-subj", "/CN=localhost", "-addext", "subjectAltName=IP:127.0.0.1",
  ], { stdio: "pipe" })
  const ca = await readFile(cert)
  const processUnderTest = spawn(process.execPath, ["server/start.mjs"], {
    cwd, env: { HOST: "127.0.0.1", PORT: "0", TLS_CERT_FILE: cert, TLS_KEY_FILE: key },
    stdio: ["ignore", "pipe", "inherit"],
  })
  t.after(async () => {
    if (processUnderTest.exitCode !== null || processUnderTest.signalCode !== null) return
    const exit = once(processUnderTest, "exit", { signal: timeout() })
    processUnderTest.kill("SIGTERM")
    await exit
  })
  const [announcement] = await once(processUnderTest.stdout, "data", { signal: timeout() })
  const origin = announcement.toString().match(/https:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(origin)
  const page = await new Promise((resolve, reject) => {
    get(origin, { ca, signal: timeout() }, response => {
      let body = ""
      response.setEncoding("utf8")
      response.on("data", chunk => { body += chunk })
      response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body }))
      response.on("error", reject)
    }).on("error", reject)
  })
  assert.equal(page.status, 200)
  assert.equal(page.headers["cache-control"], "no-store")
  assert.equal(page.body, await readFile(join(cwd, "dist/Together.html"), "utf8"))
  assert.match(page.body, /Content-Security-Policy/)
  assert.match(page.body, /Our Place/)
  const url = origin.replace("https:", "wss:") + "/rooms"
  const host = new WebSocket(url, { ca, origin: "null" })
  const guest = new WebSocket(url, { ca, origin })
  await Promise.all([host, guest].map(client => once(client, "open", { signal: timeout() })))
  const next = async client => JSON.parse((await once(client, "message", { signal: timeout() }))[0].toString())
  const hello = (role, key) => JSON.stringify({ version: 1, role, key: key.repeat(32), id: "b".repeat(32) })
  host.send(hello("host", "a"))
  assert.deepEqual(await next(host), { t: "ready" })
  const peer = next(host)
  guest.send(hello("guest", "c"))
  assert.deepEqual(await next(guest), { t: "ready" })
  assert.deepEqual(await peer, { t: "peer", code: "CCCC" })
  host.send(JSON.stringify({ t: "approve", code: "CCCC" }))
  assert.deepEqual(await next(host), { t: "approved" })
  const move = { t: "data", data: { kind: "action", action: { type: "hug", hugging: true } } }
  guest.send(JSON.stringify(move))
  assert.deepEqual(await next(host), move)
  const finished = once(guest, "close", { signal: timeout() })
  host.send(JSON.stringify({ t: "end" }))
  assert.equal((await finished)[0], 4001)
})
