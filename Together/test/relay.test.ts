import { test, type TestContext } from "node:test"
import assert from "node:assert/strict"
import { on, once } from "node:events"
import WebSocket from "ws"
import { createRelay } from "../server/relay.mjs"

const hostHello = { role: "host", version: 1, id: "a".repeat(32), key: "b".repeat(32) }
const guestHello = { ...hostHello, role: "guest", key: "c".repeat(32) }
const resumeHost = { ...hostHello, resume: true }
const resumeGuest = { ...guestHello, resume: true }
const grace = 5 * 60 * 1000
const lifetime = 2 * 60 * 60 * 1000

async function start(t: TestContext) {
  // Advance invitation and reconnect deadlines without speeding up socket I/O or heartbeats.
  t.mock.timers.enable({ apis: ["setTimeout"] })
  const relay = createRelay({ page: "app" })
  const connections = new Map<WebSocket, Promise<unknown>>()
  t.after(async () => {
    for (const socket of connections.keys()) socket.terminate()
    await relay.close()
    await Promise.all(connections.values())
  })
  relay.server.listen(0, "127.0.0.1")
  await once(relay.server, "listening")
  const address = relay.server.address()
  assert(address && typeof address !== "string")
  const url = "ws://127.0.0.1:" + address.port + "/rooms"

  async function connect(handshake: object) {
    const upgrade = once(relay.server, "upgrade")
    const socket = new WebSocket(url)
    await once(socket, "open")
    const [, serverSocket] = await upgrade
    // Wait for the relay's close handler before advancing time or claiming a released seat.
    const closed = once(socket, "close")
    const detached = Promise.all([once(serverSocket, "close"), closed])
    connections.set(socket, detached)
    detached.then(() => connections.delete(socket))
    // ready and peer can arrive together. Queue every frame so an unexpected data frame fails the test.
    const frames = on(socket, "message", { close: ["close"] })
    const send = (message: object) => socket.send(JSON.stringify(message))
    send(handshake)
    return {
      socket, send,
      async expect(message: object) {
        const { value, done } = await frames.next()
        assert.ok(!done, "Socket closed while waiting for " + JSON.stringify(message))
        assert.deepEqual(JSON.parse(value[0].toString()), message)
      },
      async expectClose(reason: string) {
        const [code, description] = await closed
        assert.equal(code, 4001)
        assert.equal(description.toString(), reason)
        assert.ok((await frames.next()).done, "Received another frame before closing")
        await detached
      },
      async disconnect() {
        socket.close()
        await detached
      },
    }
  }

  async function join(handshake: object) {
    const client = await connect(handshake)
    await client.expect({ t: "ready" })
    return client
  }

  async function reject(handshake: object, reason: string) {
    const client = await connect(handshake)
    await client.expectClose(reason)
  }

  async function pair(id = hostHello.id) {
    const host = await join({ ...hostHello, id })
    const guest = await join({ ...guestHello, id })
    await paired(host, guest)
    return { host, guest }
  }

  return { join, reject, pair, tick: (ms: number) => t.mock.timers.tick(ms) }
}

type Relay = Awaited<ReturnType<typeof start>>
type Client = Awaited<ReturnType<Relay["join"]>>

function relayTest(name: string, run: (relay: Relay) => Promise<void>) {
  test(name, { timeout: 5000 }, async t => run(await start(t)))
}

async function paired(host: Client, guest: Client, code = "CCCC") {
  await host.expect({ t: "peer", code })
  await guest.expect({ t: "peer", code })
}

async function approve(host: Client, code = "CCCC") {
  host.send({ t: "approve", code })
  await host.expect({ t: "approved" })
}

async function ping(client: Client) {
  client.send({ t: "ping" })
  await client.expect({ t: "pong" })
}

relayTest("A late close from a replaced guest cannot release the seat twice or crash another room", async ({ pair, join }) => {
  const other = await join({ ...hostHello, id: "e".repeat(32) })
  const { host, guest } = await pair()
  guest.socket.pause() // Hold the close handshake until the replacement has left.
  const replacement = await join(resumeGuest)
  await paired(host, replacement)
  await replacement.disconnect()
  await host.expect({ t: "left" })
  guest.send({ t: "end" })
  guest.socket.resume()
  await guest.expectClose("Rejoined elsewhere")
  await ping(other)
  await ping(host)
  const rescan = await join({ ...guestHello, key: "d".repeat(32) })
  await paired(host, rescan, "DDDD")
  await approve(host, "DDDD")
})

relayTest("An approved guest can sleep past both deadlines and reload with the same seat", async ({ pair, join, reject, tick }) => {
  const { host, guest } = await pair()
  await approve(host)
  guest.send({ t: "data", data: { guess: 2 } })
  await host.expect({ t: "data", data: { guess: 2 } })
  await guest.disconnect()
  await host.expect({ t: "left" })
  tick(lifetime + grace)
  await ping(host)
  await reject({ ...guestHello, key: "d".repeat(28) + "cccc" }, "Room full")
  const reloaded = await join(guestHello)
  await paired(host, reloaded)
  host.send({ t: "data", data: { score: 1 } })
  await reloaded.expect({ t: "data", data: { score: 1 } })
  host.send({ t: "end" })
  await reloaded.expectClose("Room closed")
  await reject(resumeGuest, "Room closed")
})

relayTest("A host returning while the guest is away clears grace and gets a fresh window next time", async ({ pair, join, tick }) => {
  const { host, guest } = await pair()
  await approve(host)
  await guest.disconnect()
  await host.expect({ t: "left" })
  tick(grace - 1)
  await host.disconnect()
  tick(grace - 1)
  const back = await join(resumeHost)
  tick(grace + 1)
  await ping(back)
  const partner = await join(resumeGuest)
  await paired(back, partner)
  await back.disconnect()
  await partner.expect({ t: "left" })
  tick(grace - 1)
  await ping(partner)
  tick(1)
  await partner.expectClose("Room closed")
})

relayTest("Guest reconnects and failed host claims cannot extend a missing host's deadline", async ({ pair, join, reject, tick }) => {
  const { host, guest } = await pair()
  await approve(host)
  host.socket.terminate()
  await guest.expect({ t: "left" })
  tick(grace / 2)
  await guest.disconnect()
  const back = await join(resumeGuest)
  await reject({ ...resumeHost, key: "d".repeat(32) }, "Room full")
  tick(grace / 2 - 1)
  await ping(back)
  tick(1)
  await back.expectClose("Room closed")
  await reject(resumeHost, "Room closed")
  await reject(guestHello, "Room closed")
})

relayTest("The host deadline also closes an approved room with both phones offline", async ({ pair, reject, tick }) => {
  const { host, guest } = await pair()
  await approve(host)
  await guest.disconnect()
  await host.expect({ t: "left" })
  await host.disconnect()
  tick(grace)
  await reject(resumeHost, "Room closed")
  await reject(resumeGuest, "Room closed")
})

relayTest("Replacing a live host preserves approval and its stale close cannot start grace", async ({ pair, join, tick }) => {
  const { host, guest } = await pair()
  await approve(host)
  host.socket.pause()
  const back = await join(resumeHost)
  await paired(back, guest)
  host.send({ t: "end" })
  host.socket.resume()
  await host.expectClose("Rejoined elsewhere")
  tick(grace + 1)
  guest.send({ t: "data", data: { guess: 3 } })
  await back.expect({ t: "data", data: { guess: 3 } })
  guest.send({ t: "end" })
  await back.expectClose("Guest left")
})

relayTest("A disconnected host can reclaim an approved room with a guest still online", async ({ pair, join, tick }) => {
  const { host, guest } = await pair()
  await approve(host)
  await host.disconnect()
  await guest.expect({ t: "left" })
  tick(grace - 1)
  const back = await join(resumeHost)
  await paired(back, guest)
  tick(lifetime)
  back.send({ t: "data", data: { round: 4 } })
  await guest.expect({ t: "data", data: { round: 4 } })
})

for (const departure of ["close tab", "leave"] as const) {
  relayTest("A pending guest can rescan after " + departure + " without receiving private data", async ({ pair, join }) => {
    const { host, guest } = await pair()
    host.send({ t: "approve", code: "DDDD" })
    guest.send({ t: "approve", code: "CCCC" })
    for (const client of [host, guest]) {
      client.send({ t: "data", data: { pick: 1 } })
      await ping(client)
    }
    await ping(host)
    if (departure === "close tab") await guest.disconnect()
    else {
      guest.socket.pause()
      guest.send({ t: "end" })
    }
    await host.expect({ t: "left" })
    const next = await join({ ...guestHello, key: "d".repeat(32) })
    await paired(host, next, "DDDD")
    if (departure === "leave") {
      guest.socket.resume()
      await guest.expectClose("Left invitation")
    }
    host.send({ t: "approve", code: "CCCC" })
    host.send({ t: "data", data: { pick: 2 } })
    await ping(host)
    await ping(next)
    await approve(host, "DDDD")
    next.send({ t: "data", data: { turn: 2 } })
    await host.expect({ t: "data", data: { turn: 2 } })
  })
}

relayTest("A host can share the link, return to a waiting guest and play past the invite deadline", async ({ join, reject, tick }) => {
  const first = await join(hostHello)
  await first.disconnect()
  tick(grace + 1)
  const guest = await join(guestHello)
  await reject({ ...resumeHost, key: "d".repeat(32) }, "Room full")
  const host = await join(resumeHost)
  await paired(host, guest)
  await approve(host)
  tick(lifetime)
  guest.send({ t: "data", data: { playing: true } })
  await host.expect({ t: "data", data: { playing: true } })
})

relayTest("Returning to a pending invite never renews its two-hour deadline", async ({ pair, join, reject, tick }) => {
  const { host, guest } = await pair()
  await host.disconnect()
  await guest.expect({ t: "left" })
  tick(lifetime - 1)
  const back = await join(resumeHost)
  await paired(back, guest)
  guest.socket.pause()
  tick(1)
  await back.expectClose("Room expired")
  await reject(resumeHost, "Room closed")
  await reject(resumeGuest, "Room closed")
  const fresh = await join(hostHello)
  guest.send({ t: "end" })
  guest.socket.resume()
  await guest.expectClose("Room expired")
  await ping(fresh)
})

relayTest("At 256 rooms only the oldest completely empty pending invite can be evicted", async ({ pair, join, reject }) => {
  const online = await join(hostHello)
  const waiting = await pair("1".repeat(32))
  await waiting.host.disconnect()
  await waiting.guest.expect({ t: "left" })

  // Fill the rest with approved rooms in host grace, keeping only a few sockets open at once.
  for (let i = 0; i < 256 - 4; i++) {
    const { host, guest } = await pair(i.toString(16).padStart(32, "0"))
    await approve(host)
    await guest.disconnect()
    await host.disconnect()
  }
  const oldest = { ...hostHello, id: "2".repeat(32) }
  const newer = { ...hostHello, id: "3".repeat(32) }
  for (const invite of [oldest, newer]) {
    const client = await join(invite)
    await client.disconnect()
  }

  const fresh = await join({ ...hostHello, id: "4".repeat(32) })
  await reject({ ...oldest, resume: true }, "Room closed")
  const kept = await join({ ...newer, resume: true })
  await reject({ ...hostHello, id: "5".repeat(32) }, "Server busy")
  const returned = await join({ ...resumeHost, id: "0".repeat(32) })
  for (const client of [online, waiting.guest, fresh, kept, returned]) await ping(client)
})
