import assert from "node:assert/strict"
import { once } from "node:events"
import { connect } from "node:net"
import type { NetworkInterfaceInfoIPv4 } from "node:os"
import { PassThrough } from "node:stream"
import { test, type TestContext } from "node:test"
import WebSocket from "ws"
import { playOnWifi, selectNetwork } from "../server/wifi.mjs"

function device(address: string, netmask = "255.255.255.0"): NetworkInterfaceInfoIPv4 {
  return { family: "IPv4", address, netmask, internal: false, cidr: null, mac: "" }
}

test("prefer en0 and use the actual subnet, including non-/24 masks", () => {
  const en1 = [device("10.0.0.42")]
  const network = selectNetwork({ en1, en0: [device("192.168.3.1", "255.255.254.0")] })
  assert.equal(network?.address, "192.168.3.1")
  for (const peer of ["192.168.2.1", "192.168.2.255", "192.168.3.254"]) {
    assert.equal(network.allows(peer), true, peer)
  }
  for (const peer of ["192.168.2.0", "192.168.3.255", "192.168.4.1", "10.0.0.4", "::1", undefined]) {
    assert.equal(network.allows(peer), false, peer)
  }
  assert.equal(selectNetwork({ en1, en0: [device("203.0.113.1")] })?.address, "10.0.0.42")
  assert.equal(selectNetwork({ en2: [device("172.31.4.10")] })?.address, "172.31.4.10")
})

test("no fallback to a VPN, bridge, public address or ambiguous subnet", () => {
  const privateIP = device("10.0.0.7")
  assert.equal(selectNetwork({
    utun0: [privateIP], tun0: [privateIP], bridge0: [privateIP], awdl0: [privateIP],
    en0: [
      { ...privateIP, internal: true }, device("0.0.0.0"), device("127.0.0.1"), device("169.254.1.2"),
      device("172.15.1.2"), device("172.32.1.2"), device("100.64.0.1"), device("192.168.1.255"),
      device("10.0.0.7", "255.255.255.255"), device("10.0.0.7", "255.0.255.0"),
      device("192.168.1.1", "255.0.0.0"), device("10.0.0.7", "0.0.0.0"),
    ],
  }), undefined)
})

function launch(getNetwork: () => ReturnType<typeof selectNetwork>, preferredPort = 0) {
  const input = new PassThrough()
  const output = new PassThrough()
  let text = ""
  output.on("data", chunk => { text += chunk })
  const opened: string[] = []
  const done = playOnWifi({
    page: "games", input, output, getNetwork, preferredPort, showPairing: url => { opened.push(url) },
  })
  return { input, output, done, opened, transcript: () => text }
}

test("requires an explicit yes after the HTTP warning and fails closed without a network", async () => {
  for (const answer of ["", "no", "y", "yes"]) {
    let checked = false
    const trial = launch(() => { checked = true; return undefined })
    assert.match(trial.transcript(), /trust .*network.*unencrypted HTTP/)
    assert.equal(checked, false)
    trial.input.end(answer + "\n")
    await trial.done
    assert.equal(checked, answer === "yes")
    assert.deepEqual(trial.opened, [])
    assert.match(trial.transcript(), answer === "yes" ? /No private network/ : /Cancelled/)
    assert.doesNotMatch(trial.transcript(), /http:\/\//)
  }
})

async function loopback(t: TestContext, allows: (peer?: string) => boolean = peer => peer === "127.0.0.1", port = 0) {
  const trial = launch(() => ({ address: "127.0.0.1", allows }), port)
  t.after(() => { trial.input.end(); return trial.done })
  const ready = new Promise<void>(resolve => {
    trial.output.on("data", () => {
      if (trial.transcript().includes("Phone B")) resolve()
    })
  })
  trial.input.write("YES\n")
  await ready
  const message = trial.transcript()
  const url = message.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0]
  assert.ok(url)
  assert.deepEqual(trial.opened, [url + "#wifi"])
  return { ...trial, message, url, socketURL: url.replace("http:", "ws:") + "rooms" }
}

test("the lobby keeps its browser origin across launches and announces a busy port", { timeout: 5000 }, async t => {
  const first = await loopback(t)
  const port = Number(new URL(first.url).port)
  const second = await loopback(t, undefined, port)
  assert.notEqual(second.url, first.url)
  assert.match(second.message, /temporary address/)
  assert.ok(second.message.includes(second.url + "#wifi"))
  first.input.end()
  await first.done
  const reopened = await loopback(t, undefined, port)
  assert.equal(reopened.url, first.url)
  assert.doesNotMatch(reopened.message, /temporary address/)
})

test("the launcher opens the pairing page and Return closes even unfinished requests and live rooms", { timeout: 5000 }, async t => {
  const trial = await loopback(t)
  assert.ok(trial.message.includes(trial.url + "#wifi"))
  assert.match(trial.message, /Use our own phones → Create invite/)
  assert.match(trial.message, /Phone B .*code on phone A/)
  assert.equal(await (await fetch(trial.url)).text(), "games")
  const host = new WebSocket(trial.socketURL)
  await once(host, "open")
  const ready = once(host, "message")
  const id = "b".repeat(32)
  host.send(JSON.stringify({ version: 1, role: "host", id, key: "c".repeat(32) }))
  assert.deepEqual(JSON.parse((await ready)[0].toString()), { t: "ready" })
  const partial = connect(Number(new URL(trial.url).port), "127.0.0.1")
  await once(partial, "connect")
  partial.write("GET / HTTP/1.1\r\n")
  // A close before the server has read the partial header can reset the TCP connection.
  const disconnected = once(partial, "close").catch(error => assert.equal(error.code, "ECONNRESET"))
  const closed = Promise.all([once(host, "close"), disconnected, trial.done])
  trial.input.write("\n")
  await closed
  assert.doesNotMatch(trial.transcript(), /#room=|b{32}|c{32}/)
  await assert.rejects(fetch(trial.url))
})

test("a rejected peer gets neither HTTP nor WebSockets and closing Terminal stops the listener", { timeout: 5000 }, async t => {
  const trial = await loopback(t, () => false)
  await assert.rejects(fetch(trial.url))
  await assert.rejects(once(new WebSocket(trial.socketURL), "open"))
  trial.input.destroy()
  await trial.done
  assert.match(trial.transcript(), /stopped/)
})
