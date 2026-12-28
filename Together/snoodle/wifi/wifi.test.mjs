import assert from "node:assert/strict"
import {spawnSync} from "node:child_process"
import {randomBytes, randomUUID} from "node:crypto"
import {once} from "node:events"
import {mkdir, mkdtemp, readFile, rm, writeFile} from "node:fs/promises"
import {get} from "node:http"
import {connect} from "node:net"
import {dirname, join} from "node:path"
import {PassThrough} from "node:stream"
import {after, test} from "node:test"
import {pathToFileURL} from "node:url"
import {launchLoopback} from "./loopback.mjs"
import {packageWifi} from "./package.mjs"

const folder = await mkdtemp(join(import.meta.dirname, ".Wi-Fi test "))
after(() => rm(folder, {recursive:true, force:true}))
const support = join(folder, "Support")
const html = await readFile(new URL("../../dist/Snoodle.html", import.meta.url), "utf8").catch(error => {
  if (error.code !== "ENOENT") throw error
  return '<html><head><title>Snoodle</title></head><body><script>0</script></body></html>'
})
await mkdir(support)
await writeFile(join(support, "Snoodle.html"), html)
await packageWifi(folder)
const {playLoopback} = await import(pathToFileURL(join(support, "wifi.mjs")))

function run({allows, duration} = {}) {
  const input = new PassThrough()
  const opened = []
  let log = ""
  const done = playLoopback({input, output:{write:message => {log += message}},
    allows, duration, showPairing:url => opened.push(url)})
  return {input, done, opened, transcript:() => log}
}

test("the executable refuses pipes and ships without the production service or relay", async () => {
  const code = await readFile(join(support, "wifi.mjs"), "utf8")
  assert.ok(!/nodemailer|appleid\.apple\.com|SMTP_HOST|SNOODLE_ORIGIN|WebSocketServer|node_modules/.test(code))
  const child = spawnSync(join(folder, "Play on two phones.command"), [], {
    input:"\n", encoding:"utf8", timeout:5000, env:{PATH:dirname(process.execPath) + ":/usr/bin:/bin"},
  })
  assert.equal(child.status, 1)
  assert.match(child.stderr, /in Terminal/)
  assert.equal(child.stdout, "")
})

test("requires an explicit yes after the warning and fails closed without a private network", async () => {
  for (const answer of ["", "y", "no", "yes!", "yes please", "yes", "Yes", " YES "]) {
    const trial = run({allows:null})
    assert.match(trial.transcript(), /trusted private Wi-Fi.*unencrypted HTTP/)
    assert.match(trial.transcript(), /no personal data/)
    assert.match(trial.transcript(), /example couple.*two hours/)
    assert.deepEqual(trial.opened, [])
    trial.input.end(answer + "\n")
    await trial.done
    assert.deepEqual(trial.opened, [])
    assert.match(trial.transcript(), ["yes", "Yes", " YES "].includes(answer) ? /No private network/ : /Cancelled/)
    assert.doesNotMatch(trial.transcript(), /http:\/\//)
  }
})

const getPage = (url, headers) => fetch(url, {headers, redirect:"error", signal:AbortSignal.timeout(4000)})
const post = (origin, path, body = {}, session) => {
  const headers = {origin, "content-type":"application/json"}
  if (session) headers.authorization = "Bearer " + session
  return fetch(origin + path, {method:"POST", headers, body:JSON.stringify(body), signal:AbortSignal.timeout(4000)})
}
const ticket = url => new URL(url).hash.slice(1)
const nonce = () => randomBytes(32).toString("base64url")
async function launch(t, options) {
  const trial = await launchLoopback(folder, options)
  t.after(trial.stop)
  const {origin} = new URL(trial.mia)
  const claim = (url, attempt = nonce()) => post(origin, "/seat", {ticket:ticket(url), nonce:attempt})
  const sync = (session, body) => post(origin, "/v1/sync", body, session)
  return {...trial, origin, claim, sync}
}

test("a second Return typed with consent cannot erase the demo before the codes appear", async t => {
  const {hostURL, claim, mia, input, done} = await launch(t, {consent:"Yes\n\n"})
  assert.equal((await claim(mia)).status, 200)
  input.write("\n")
  await done
  await assert.rejects(getPage(hostURL))
})

test("only the Mac shows codes, only phones serve the marked app, and neither surface trusts other origins", async t => {
  const {hostURL, origin, mia, sam, transcript} = await launch(t)
  assert.notEqual(new URL(hostURL).origin, origin)
  assert.equal(new URL(sam).origin, origin)
  assert.ok(mia !== sam)
  assert.deepEqual(transcript().match(/http:\/\/\S+/g), [hostURL])
  assert.ok(!/[\w-]{43}/.test(transcript()))
  const host = await getPage(hostURL)
  const phone = await getPage(origin + "/wifi")
  for (const page of [host, phone]) {
    assert.equal(page.status, 200)
    for (const [key, value] of Object.entries({"cache-control":"no-store", "referrer-policy":"no-referrer",
      "x-content-type-options":"nosniff", "x-frame-options":"DENY", "cross-origin-resource-policy":"same-origin"})) {
      assert.equal(page.headers.get(key), value)
    }
    assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/)
    assert.equal(page.headers.get("access-control-allow-origin"), null)
    for (const headers of [{origin:"null"}, {origin:"https://example.test"}, {"sec-fetch-site":"cross-site"}]) {
      assert.equal((await getPage(page.url, headers)).status, 403)
    }
    const request = get(page.url, {headers:{host:"example.test"}, signal:AbortSignal.timeout(4000)})
    const [response] = await once(request, "response")
    response.resume()
    assert.equal(response.statusCode, 403)
  }
  assert.match(host.headers.get("content-security-policy"), /default-src 'none'/)
  const codes = await host.text()
  const demoId = "Demo " + new URL(mia).port
  assert.ok(codes.includes(demoId) && transcript().includes(demoId))
  assert.match(ticket(mia), /^Mia\./)
  assert.match(ticket(sam), /^Sam\./)
  assert.match(codes, /Scan to play as Mia.*Scan to play as Sam/s)
  assert.ok(!codes.includes(ticket(mia)) && !codes.includes(ticket(sam)))
  assert.equal((await getPage(hostURL + "wifi.css")).status, 200)
  const marker = '<meta name="snoodle-playtest" content="wifi">'
  assert.ok(await phone.text() === html.replace("<head>", "<head>" + marker))
  assert.ok(await readFile(join(support, "Snoodle.html"), "utf8") === html)
  for (const path of ["wifi", "seat", "v1/sync", "wifi.mjs"]) {
    assert.equal((await getPage(hostURL + path)).status, 404)
  }
  for (const path of ["/", "/wifi.css", "/wifi?x", "/app", "/play", "/seat", "/v1/sync", "/invite"]) {
    assert.equal((await getPage(origin + path)).status, 404, path)
  }
  assert.equal((await post(new URL(hostURL).origin, "/seat", {ticket:ticket(mia)})).status, 404)
})

test("untrusted TCP peers cannot reach the phone listener, even with a local forwarded address", async t => {
  const peers = []
  const {origin} = await launch(t, {allows:peer => {peers.push(peer); return false}})
  await assert.rejects(getPage(origin + "/wifi", {"x-forwarded-for":"127.0.0.1"}))
  assert.ok(peers.length && peers.every(peer => peer === "127.0.0.1"))
})

test("single-use tickets are separate from bearer sessions and cannot open account or pairing routes", async t => {
  const {origin, mia, sam, claim, sync, transcript} = await launch(t)
  for (const headers of [{}, {origin:"null"}, {origin:"https://example.test"}]) {
    const response = await fetch(origin + "/seat", {method:"POST", headers:{"content-type":"application/json", ...headers},
      body:JSON.stringify({ticket:ticket(mia)})})
    assert.equal(response.status, 403)
  }
  assert.equal((await fetch(origin + "/seat", {method:"POST", headers:{origin}, body:"{}"})).status, 400)
  for (const body of [null, [], {}, {ticket:ticket(mia)}, {ticket:ticket(mia), nonce:"bad"},
    {ticket:ticket(mia), nonce:nonce(), name:"Sam"}, {ticket:"x".repeat(1500)}]) {
    assert.equal((await post(origin, "/seat", body)).status, 400)
  }
  for (const value of ["bad", "x".repeat(43), ["x"], ticket(mia).replace("Mia","Sam")]) {
    assert.equal((await post(origin, "/seat", {ticket:value, nonce:nonce()})).status, 410)
  }
  const race = await Promise.all([claim(mia), claim(mia)])
  assert.deepEqual(race.map(r => r.status).sort(), [200, 410])
  const response = race.find(r => r.ok)
  assert.equal(response.headers.get("cache-control"), "no-store")
  const result = await response.json()
  assert.deepEqual(Object.keys(result), ["session"])
  const {session} = result
  assert.ok(/^[\w-]{43}$/.test(session) && !mia.includes(session) && !sam.includes(session))
  assert.equal((await post(origin, "/seat", {ticket:session, nonce:nonce()})).status, 410)
  for (const bad of [undefined, "bad", ticket(mia), ticket(sam), "x".repeat(43)]) {
    assert.equal((await sync(bad)).status, 401)
  }
  for (const path of ["begin","verify","info","account","logout","peek","grant","widget","sync?x"]) {
    assert.equal((await post(origin, "/v1/" + path, {}, session)).status, 404)
  }
  const home = (await (await sync(session)).json()).apartment.id
  for (const type of ["create","request","approve","help","consent","unlink","confirm","cancel","withdraw"]) {
    assert.equal((await sync(session, {id:randomUUID(), command:{type, home, value:true}})).status, 400)
  }
  assert.equal((await sync(session, act(home, "name", "Other"))).status, 400)
  assert.equal((await sync(session, {padding:"x".repeat(256 * 1024)})).status, 400)
  assert.ok(!/[\w-]{43}/.test(transcript()))
  const fresh = await launch(t)
  assert.notEqual(new URL(fresh.mia).port, new URL(mia).port)
  assert.equal((await fresh.sync(session)).status, 401)
  assert.equal((await fresh.claim(sam)).status, 410)
  assert.equal((await claim(sam)).status, 200)
  assert.equal((await claim(sam)).status, 410)
})

test("a lost seat reply can be retried only with the original ticket and tab nonce", async t => {
  const {mia, sam, claim, sync} = await launch(t)
  const attempt = nonce()
  const lost = await claim(mia, attempt)
  assert.equal(lost.status, 200)
  const duplicate = await claim(mia)
  assert.equal(duplicate.status, 410)
  assert.match((await duplicate.json()).error, /Mia’s code has already been used. Scan Sam’s code/)
  assert.equal((await sync(attempt)).status, 401)
  const partner = await (await claim(sam)).json()
  const full = await claim(sam, attempt)
  assert.equal(full.status, 410)
  assert.match((await full.json()).error, /Both seats are taken/)
  const retry = await (await claim(mia, attempt)).json()
  assert.deepEqual(retry, await lost.json())
  assert.notEqual(retry.session, partner.session)
  assert.equal((await (await sync(retry.session)).json()).apartment.screen.seat, 0)
})

function act(home, area, action) {
  return {id:randomUUID(), command:{type:"act", home, command:{area, action}}}
}

test("Mia and Sam share a paired home, find the note and reveal a game without leaking picks", async t => {
  const {mia, sam, claim, sync} = await launch(t)
  async function seat(url) {
    const {session} = await (await claim(url)).json()
    return async body => {
      const response = await sync(session, body)
      assert.equal(response.status, 200)
      const status = await response.json()
      assert.equal(status.invitation, undefined)
      return status.apartment
    }
  }
  const [first, second] = await Promise.all([seat(mia), seat(sam)])
  const a = await first({parts:{}})
  const b = await second({parts:{}})
  const home = a.id
  assert.ok(home && b.id === home)
  assert.deepEqual(a.screen.names, ["Mia", "Sam"])
  assert.equal(a.screen.mode, "paired")
  assert.equal(a.screen.seat, 0)
  assert.equal(b.screen.seat, 1)
  assert.equal(a.screen.features.apartment.room.sofa, 2)
  assert.equal(a.screen.plan.pick, 0)
  assert.equal(b.screen.plan.theirPick, null)
  assert.equal((await first({home, revision:a.revision, parts:a.parts})).screen, undefined)
  assert.ok(!JSON.stringify(b).includes("the warm side"))
  const {id} = b.screen.inbox.letters[0]
  const look = spot => second(act(home, "mail", {type:"look", id, spot}))
  assert.equal((await look(0)).screen.inbox.letters[0].item, undefined)
  assert.match((await look(1)).screen.inbox.letters[0].item.text, /the warm side/)
  await second(act(home, "mail", {type:"heart", id}))
  assert.equal((await first()).screen.inbox.letters[0].loved, true)

  const {round, revision} = a.screen.features.games.shop
  const lock = value => act(home, "games", {game:"shop", type:"lock", round, revision, change:randomUUID(), value})
  const pick = lock([2, 0])
  const saved = await first(pick)
  assert.equal((await first(pick)).revision, saved.revision)
  const hidden = (await second()).screen.features.games.shop
  assert.equal(hidden.mine, null)
  assert.equal(hidden.reveal, null)
  const result = await second(lock([1, 2]))
  for (const view of [result, await first()]) {
    assert.deepEqual(view.screen.features.games.shop.reveal, [[2, 0], [1, 2]])
    assert.ok(view.screen.stamps.includes("shop"))
  }
})

for (const action of ["Return", "EOF", "close"]) {
  test(action + " stops both listeners and interrupts partial requests", {timeout:5000}, async t => {
    const {hostURL, origin, input, done, transcript} = await launch(t)
    const urls = [hostURL, origin + "/wifi"]
    const sockets = urls.map(url => connect(Number(new URL(url).port), "127.0.0.1"))
    await Promise.all(sockets.map(socket => once(socket, "connect")))
    const closed = sockets.map(socket => {
      socket.write("GET / HTTP/1.1\r\n")
      return once(socket, "close").catch(error => assert.equal(error.code, "ECONNRESET"))
    })
    if (action === "Return") input.write("\n")
    else if (action === "EOF") input.end()
    else input.destroy()
    await Promise.all([done, ...closed])
    assert.match(transcript(), /erased/)
    for (const url of urls) await assert.rejects(getPage(url))
  })
}

test("the example couple expires even if the Mac is left running", {timeout:5000}, async () => {
  const trial = run({duration:20})
  trial.input.write("yes\n")
  await trial.done
  assert.equal(trial.opened.length, 1)
  assert.match(trial.transcript(), /erased/)
  await assert.rejects(getPage(trial.opened[0]))
})

for (const signal of ["SIGHUP", "SIGINT", "SIGTERM"]) {
  test(signal + " cleans up before exiting", () => {
    // Deliver real signals only to the loopback fixture, never the test runner.
    const script = `import {playLoopback} from "./Support/wifi.mjs"
      import {PassThrough} from "node:stream"
      const input = new PassThrough()
      const done = playLoopback({input, output:process.stdout, showPairing:() => process.kill(process.pid, "${signal}")})
      input.write("yes\\n")
      await done`
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", script],
      {cwd:folder, encoding:"utf8", timeout:5000})
    assert.equal(result.status, 0)
    assert.match(result.stdout, /erased/)
    assert.ok(!/[\w-]{43}/.test(result.stdout + result.stderr))
  })
}
