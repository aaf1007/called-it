import assert from "node:assert/strict"
import test from "node:test"
import { Refusal, type Seat } from "../core.ts"
import { homes } from "../life/home.ts"
import {
  centre,
  deal,
  deliveryMs,
  lift,
  maxTrails,
  pathWords,
  raceMs,
  readyMs,
  score,
  solve,
  spelling,
  step,
  tileAt,
} from "./bloom.ts"
import { seats } from "./puzzles.ts"
import { feature, type State, type View } from "./server.ts"
import { readyControl, trailQueue } from "./inputs.ts"

test("a checked board has 16 tiles, enough words, long words and a fresh rematch", () => {
  let letters = ""
  for (let i = 0; i < 16; i++) {
    const fresh = deal(letters)
    assert.notEqual(letters, fresh)
    letters = fresh
    assert.match(letters, /^[A-Z]{16}$/u)
    const { words } = solve(letters)
    assert.ok(words.size >= 45)
    assert.ok([...words.keys()].filter((w) => w.length >= 5).length >= 6)
    for (const [word, path] of words) {
      assert.equal(pathWords(letters, path)?.at(-1), word)
    }
  }
})

const board = solve("CATSDOGXLEAFHENY")
const cat = [0, 1, 2]
const cats = [...cat, 3]
const dog = [4, 5, 6]
test("prefixes save at their last tile during a swipe, and lifting never discards a find", () => {
  let path: number[] = []
  const found: string[] = []
  for (const tile of cats) {
    path = step(board, path, tile, tile === 0).path
    const word = spelling(board, path)
    if (board.words.has(word)) found.push(word)
  }
  assert.deepEqual(found, ["CAT", "CATS"])
  assert.deepEqual(pathWords(board.letters, path), found)
  assert.deepEqual(lift(board, path, true).path, [])
  assert.deepEqual(lift(board, cat, true).path, [])
  assert.deepEqual(lift(board, cat, false).path, cat)
  assert.deepEqual(step(board, cat, 3, true).path, cats)
  assert.deepEqual(step(board, cat, 4, true).path, [4])
  assert.deepEqual(step(board, cat, 4, false).path, cat)
  assert.deepEqual(step(board, cat, 1, false).path, [0, 1])
  assert.deepEqual(step(board, [0, 1, 5], 0, false).path, [0, 1, 5])
  assert.deepEqual(step(board, [0], 5, false).path, [0, 5])
  assert.deepEqual(step(board, [0], 15, true).path, [15])
})

test("individual taps keep valid prefixes and let the next unrelated tap begin a new word", () => {
  const found: string[] = []
  let trail: number[] = []
  for (const tile of [...cats, ...dog]) {
    trail = step(board, trail, tile, true).path
    const word = spelling(board, trail)
    if (board.words.has(word)) found.push(word)
    trail = lift(board, trail, false).path
  }
  assert.deepEqual(found, ["CAT", "CATS", "DOG"])
})

test("shared words cancel, unique longest words earn five and ties stand", () => {
  assert.deepEqual(
    score([
      ["SUN", "LEAF"],
      ["SUN", "FLOWER"],
    ]),
    {
      shared: ["SUN"],
      unique: [["LEAF"], ["FLOWER"]],
      leader: 1,
      points: [4, 11],
      winner: 1,
    },
  )
  const tie = score([
    ["CATS", "DOG"],
    ["CATS", "CAT"],
  ])
  assert.equal(tie.winner, -1)
  assert.equal(tie.leader, -1)
  assert.deepEqual(tie.points, [3, 3])
  assert.deepEqual(score([["CATS"], ["CATS"]]).points, [0, 0])
  assert.deepEqual(score([[], ["PETAL", "BLOOM"]]).points, [0, 15])
  assert.deepEqual(score([[], []]).points, [0, 0])
})

function race() {
  const host = homes({ games: feature })
  let now = Date.parse("2026-12-23T00:00:00.000Z")
  let h = host.create(
    { name: "Ari", character: 0, zone: "UTC", sofa: "mint", surprise: null, pick: null },
    "Tess",
    "paired",
    now,
  )
  const game = () => (h.features.games as State).bloom
  const snapshot = (seat: Seat) => {
    host.tick(h, now)
    return host.project(h, seat, now)
  }
  const read = (seat: Seat) => (snapshot(seat).features.games as View).bloom
  function send(seat: Seat, type: string, options: Record<string, unknown> = {}) {
    const request = { area: "games", action: { game: "bloom", round: game().round, type, ...options } }
    host.apply(h, seat, request, now)
    const copy = JSON.parse(JSON.stringify(h))
    assert.deepEqual(copy, h)
    h = copy
  }
  const ready = (seat: Seat) => send(seat, "ready", { ready: true })
  const advance = (ms: number) => {
    now += ms
  }
  function start() {
    ready(0)
    ready(1)
    game().letters = board.letters
    advance(3000)
    assert.equal(read(0).phase, "live")
  }
  return { game, snapshot, read, send, ready, advance, start, now: () => now }
}

test("swiping through a diagonal corridor skips corner tiles while edge taps still work", () => {
  const [x, y] = centre(0)
  assert.equal(tileAt(x + 30, y + 30, true), 0)
  assert.equal(tileAt(x + 30, y + 30, false), -1)
  for (const offset of [-15, 0, 15]) {
    const trail: number[] = []
    for (let t = 0; t <= 252; t += 3) {
      const tile = tileAt(x + t + offset, y + t - offset, !t)
      if (tile !== -1 && trail.at(-1) !== tile) trail.push(tile)
    }
    assert.deepEqual(trail, [0, 5, 10, 15])
  }
})

test("ready expires, a stale departure cannot cancel a fresh tap and leaving never pauses the race", () => {
  const { game, ready, read, send, advance, now } = race()
  ready(0)
  const until = now() + readyMs
  assert.equal(read(1).readyUntil, until)
  advance(readyMs - 1)
  assert.equal(read(1).ready[0], true)
  advance(1)
  assert.equal(read(1).started, false)
  assert.deepEqual(read(1).ready, [false, false])
  ready(0)
  advance(9 * 3_600_000)
  ready(1)
  assert.equal(read(1).phase, "ready")
  assert.deepEqual(read(1).ready, [false, true])
  assert.throws(() => send(0, "ready", { ready: true, at: until }), Refusal)
  send(1, "leave", { until })
  assert.equal(read(0).ready[1], true)
  send(1, "leave", { until: read(1).readyUntil })
  assert.deepEqual(read(0).ready, [false, false])
  ready(0)
  const latest = read(0).readyUntil
  ready(1)
  const deadline = game().end
  send(0, "leave", { until: latest })
  assert.equal(read(0).phase, "count")
  assert.equal(game().end, deadline)
})

test("a slow ready tap expires 30 seconds after the press, including queue time", () => {
  const { now, read, send, advance } = race()
  const at = now()
  const until = at + readyMs
  advance(1200)
  send(0, "ready", { ready: true, at })
  assert.equal(read(1).readyUntil, until)
  advance(readyMs - 1201)
  assert.deepEqual(read(1).ready, [true, false])
  advance(1)
  assert.deepEqual(read(1).ready, [false, false])
  for (const invalid of [at, at - 1, now() + 101, null, "now", NaN, Infinity, at + 1.5]) {
    assert.throws(() => send(0, "ready", { ready: true, at: invalid }), Refusal)
  }
  send(0, "ready", { ready: true, at: at + 1 })
  assert.equal(read(1).readyUntil, until + 1)
  assert.throws(() => send(0, "ready", { ready: false, at: now(), until }), Refusal)
  assert.deepEqual(read(1).ready, [true, false])
  send(0, "ready", { ready: false, at: now(), until: until + 1 })
  assert.deepEqual(read(1).ready, [false, false])
})

test("backing out before the ready receipt queues just one release for that exact tap", async () => {
  const { now, send, advance, snapshot, read, ready } = race()
  const moves: { type: string; [key: string]: unknown }[] = []
  const initial = snapshot(0)
  const control = readyControl({
    now,
    current: { ...initial, view: initial.features.games as View },
    async send(action) {
      moves.push(action as (typeof moves)[number])
      return true
    },
  })
  const started = control.toggle()
  control.leave()
  control.leave()
  await started
  assert.deepEqual(
    moves.map(({ type }) => type),
    ["ready", "leave"],
  )
  for (const move of moves) {
    advance(1200)
    send(0, move.type, move)
  }
  ready(1)
  assert.deepEqual(read(1).ready, [false, true])
  assert.equal(read(1).phase, "ready")
})

test("flushing before an early finish orders the entire burst ahead of the reveal", () => {
  const { start, snapshot, send, now, read } = race()
  start()
  send(1, "stop", { stop: true })
  const initial = snapshot(0)
  const moves: { type: string; [key: string]: unknown }[] = []
  const queue = trailQueue(
    {
      current: { ...initial, view: initial.features.games as View },
      async send(action) {
        moves.push(action as (typeof moves)[number])
        return true
      },
    },
    () => {},
  )
  for (const path of [cat, cats, dog]) queue.collect({ word: spelling(board, path), at: now(), path })
  assert.equal(moves.length, 1)
  queue.flush()
  assert.equal(moves.length, 2)
  for (const move of moves) send(0, move.type, move)
  send(0, "stop", { stop: true })
  assert.deepEqual(read(1).reveal, [["DOG", "CATS", "CAT"], []])
})

test("after a lost reply a reconnect retries only missing finds with the original timestamps", async () => {
  const { start, snapshot, send, now, advance, read } = race()
  start()
  const initial = snapshot(0)
  const at = now()
  let attempt = 0
  const client = {
    current: { ...initial, view: initial.features.games as View },
    async send(action: unknown) {
      const batch = action as { type: string; trails: { at: number; path: number[] }[] }
      attempt++
      if (attempt === 3) assert.deepEqual(batch.trails, [{ at, path: dog }])
      if (attempt !== 2) send(0, batch.type, batch)
      return attempt === 3
    },
  }
  const queue = trailQueue(client, () => {})
  for (const path of [cat, dog]) queue.collect({ word: spelling(board, path), at, path })
  await new Promise<void>((resolve) => setImmediate(resolve))
  assert.equal(attempt, 2)
  advance(5000)
  const refreshed = snapshot(0)
  client.current = { ...refreshed, view: refreshed.features.games as View }
  queue.sync()
  queue.sync()
  assert.equal(attempt, 3)
  assert.deepEqual(read(0).mine, ["DOG", "CAT"])
  assert.equal(read(1).reveal, null)
})

test("last letters must precede the bell and both lists stay sealed until delivery closes", () => {
  const { game, start, send, read, advance, snapshot } = race()
  start()
  const { start: first, end } = game()
  const before = snapshot(0).hearts
  const trail = { at: end - 80, path: cats }
  assert.throws(() => send(0, "trail", { at: first - 1, path: cats }), Refusal)
  assert.throws(() => send(0, "trails", { trails: [trail] }), Refusal)
  advance(raceMs + 200)
  for (const invalid of [
    null,
    {},
    [],
    Array(maxTrails + 1).fill(trail),
    [null],
    [{ path: dog }],
    ...[null, NaN, Infinity, first - 1, end - 0.1, end, end + 10, "now"].map((at) => [
      { at, path: dog },
    ]),
    [trail, { at: end - 2, path: [0, 1, 2, 1] }],
    [trail, { at: end, path: dog }],
  ]) {
    assert.throws(() => send(0, "trails", { trails: invalid }), Refusal)
    assert.deepEqual(read(0).mine, [])
  }
  assert.throws(() => send(0, "stop", { stop: true }), Refusal)
  send(0, "trails", { trails: [trail, trail, { at: end - 20, path: dog }], word: "FAKE", points: 500 })
  assert.deepEqual(read(0).mine, ["DOG", "CATS", "CAT"])
  assert.doesNotMatch(JSON.stringify(read(1)), /"DOG"|"CATS"|"CAT"/)
  send(1, "trail", { path: cat, at: end - 1 })
  advance(deliveryMs - 201)
  for (const seat of seats) {
    assert.equal(read(seat).phase, "closing")
    assert.equal(read(seat).reveal, null)
    assert.equal(snapshot(seat).hearts, before)
  }
  advance(1)
  assert.throws(() => send(1, "trail", { path: dog, at: end - 1 }), Refusal)
  assert.deepEqual(read(1).reveal, [["DOG", "CATS", "CAT"], ["CAT"]])
  assert.deepEqual(score(read(0).reveal!).points, [12, 0])
  assert.equal(snapshot(0).hearts, before + 5)
  assert.equal(snapshot(1).hearts, before + 5)
})

test("a final upload can mix queued and last-second finds until the shared deadline", () => {
  const { start, advance, game, send, read } = race()
  start()
  const { start: first, end } = game()
  const trails = [{ at: end - 2200, path: cats }, { at: end - 1, path: dog }]
  advance(raceMs + deliveryMs - 1)
  for (const invalid of [{ at: first - 1, path: cat }, { at: end, path: dog }, { at: first, path: [0, 1, 0] }]) {
    assert.throws(() => send(0, "trails", { trails: [...trails, invalid] }), Refusal)
    assert.deepEqual(read(0).mine, [])
  }
  send(0, "trails", { trails })
  assert.deepEqual(read(0).mine, ["DOG", "CATS", "CAT"])
  assert.equal(read(1).reveal, null)
  advance(1)
  assert.throws(() => send(1, "trails", { trails }), Refusal)
  assert.deepEqual(read(1).reveal, [["DOG", "CATS", "CAT"], []])
})

test("a reconnect during delivery retries an older path with its actual last-letter time", async () => {
  const { start, advance, snapshot, send, read, now } = race()
  start()
  advance(raceMs - 3000)
  const at = now()
  const initial = snapshot(0)
  let connected = false
  const client = {
    current: { ...initial, view: initial.features.games as View },
    async send(action: unknown) {
      if (!connected) return false
      const batch = action as { type: string; trails: unknown[] }
      assert.deepEqual(batch.trails, [{ path: dog, at }])
      send(0, batch.type, batch)
      return true
    },
  }
  const queue = trailQueue(client, () => {})
  queue.collect({ word: "DOG", path: dog, at })
  await new Promise<void>((resolve) => setImmediate(resolve))
  advance(3300)
  connected = true
  const closing = snapshot(0)
  client.current = { ...closing, view: closing.features.games as View }
  queue.sync()
  assert.deepEqual(read(0).mine, ["DOG"])
  assert.equal(read(1).reveal, null)
})

// A poll or a write occupies the same serial transport for the entire RTT.
// Run the real find queue and authority against a deterministic event clock.
async function burst(rtt: number, pollOffset: number, words: string[], spacing: number, last: number) {
  const { start, game, advance, read, now, snapshot, send } = race()
  start()
  const { end } = game()
  advance(raceMs - 2000)
  const events: { at: number; run: () => void }[] = []
  const schedule = (at: number, run: () => void) => events.push({ at, run })
  let free = now()
  function request(receive: () => void, reply: () => void) {
    free = Math.max(now(), free) + rtt
    schedule(free - rtt / 2, receive)
    schedule(free, reply)
  }
  function poll() {
    if (now() < end)
      request(
        () => read(1),
        () => schedule(now() + 175, poll),
      )
  }
  schedule(now() + pollOffset, poll)
  const initial = snapshot(0)
  const queue = trailQueue(
    {
      current: { ...initial, view: initial.features.games as View },
      send(action) {
        const batch = action as { type: string; trails: unknown[] }
        assert.equal(batch.type, "trails")
        assert.doesNotMatch(JSON.stringify(batch), /"word"|"points"/)
        return new Promise((resolve) =>
          request(
            () => send(0, batch.type, batch),
            () => resolve(true),
          ),
        )
      },
    },
    (failed) => assert.deepEqual(failed, []),
  )
  words.forEach((word, index) => {
    const at = end - last - spacing * (words.length - index - 1)
    schedule(at, () => assert.ok(queue.collect({ word, path: board.words.get(word)!, at })))
  })
  schedule(end, queue.flush)
  while (events.length) {
    events.sort((a, b) => a.at - b.at)
    const event = events.shift()!
    advance(event.at - now())
    event.run()
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
  assert.equal(queue.pending.size, 0)
  assert.deepEqual(read(0).mine, words.toReversed())
}

for (const rtt of [200, 400, 500, 600]) {
  test("closing burst and three finds on a single swipe survive " + rtt + "ms RTT", async () => {
    for (let offset = 0; offset < rtt + 175; offset += 50) {
      await burst(rtt, offset, ["COED", "COAX", "DEAF", "TACO", "TOAD", "LOAF"], 250, 100)
      await burst(rtt, offset, ["LEA", "LEAF", "LEAFY"], 90, 25)
    }
  })
}

test("a 900ms poll and an earlier save can put the first queued word over 2.1s old at receipt", async () => {
  await burst(900, 0, ["LEA", "LEAF", "LEAFY"], 90, 900)
})

test("both seats share the countdown, the unseen board and the exact deadline", () => {
  const { snapshot, read, game, send, ready, advance } = race()
  assert.equal(game().letters, "")
  ready(0)
  assert.equal(read(1).letters, "")
  send(0, "ready", { ready: false })
  ready(1)
  assert.equal(game().letters, "")
  ready(0)
  const letters = game().letters
  assert.equal(letters.length, 16)
  assert.equal(game().end - game().start, raceMs)
  advance(2999)
  for (const seat of seats) {
    assert.equal(read(seat).phase, "count")
    assert.equal(JSON.stringify(snapshot(seat)).includes(letters), false)
    assert.throws(() => send(seat, "trail", { path: cat }), Refusal)
    assert.throws(() => send(seat, "ready", { ready: false }), Refusal)
  }
  advance(1)
  assert.equal(read(0).phase, "live")
  assert.equal(read(1).letters, letters)
  assert.equal(read(0).letters, letters)
  advance(raceMs - 1)
  const word = [...solve(letters).words.values()][0]
  send(0, "trail", { path: word })
  assert.equal(read(1).reveal, null)
  assert.deepEqual(read(1).mine, [])
  advance(1)
  assert.equal(read(1).phase, "closing")
  assert.throws(() => send(1, "trail", { path: word }), Refusal)
  advance(deliveryMs)
  assert.equal(read(1).phase, "over")
  assert.deepEqual(read(1).reveal, [read(0).mine, []])
})

test("server checks touching tiles, disallows reuse and deduplicates accepted prefixes privately", () => {
  const { read, send, start } = race()
  start()
  for (const path of [
    null,
    [0],
    [0, 1],
    [0, 1, 2, 1],
    [0, 1, 15],
    [-1, 1, 2],
    [0, 1, 16],
    [0, 1, 2.1],
    [0, "1", 2],
    [0, 4, 8],
    Array(17).fill(0),
  ]) {
    assert.throws(() => send(0, "trail", { path, word: "CATS", points: 42 }), Refusal)
  }
  send(0, "trail", { path: cats })
  send(0, "trail", { path: cat })
  assert.deepEqual(read(0).mine, ["CATS", "CAT"])
  assert.doesNotMatch(JSON.stringify(read(1).mine), /CAT/)
  assert.equal(read(1).reveal, null)
  send(1, "trail", { path: cat })
  send(0, "stop", { stop: true })
  assert.throws(() => send(0, "trail", { path: dog }), Refusal)
  assert.equal(read(1).reveal, null)
  send(0, "stop", { stop: false })
  send(1, "stop", { stop: true })
  assert.equal(read(1).phase, "live")
  send(0, "trail", { path: dog })
  send(0, "stop", { stop: true })
  assert.equal(read(1).phase, "over")
  assert.deepEqual(read(1).reveal, [["DOG", "CATS", "CAT"], ["CAT"]])
})

test("returning to another feature hours later settles an abandoned race exactly once", () => {
  const { snapshot, start, send, advance, game } = race()
  start()
  const before = snapshot(0).hearts
  send(0, "trail", { path: dog })
  advance(8 * 60 * 60 * 1000)
  const home = snapshot(1)
  assert.equal(home.hearts, before + 5)
  assert.deepEqual(home.stamps, ["bloom"])
  assert.equal(game().phase, "over")
  assert.equal(snapshot(0).hearts, home.hearts)
  assert.throws(() => send(0, "stop", { stop: true }), Refusal)
})

test("empty races give no credit and a rematch needs renewed consent from both seats", () => {
  const { snapshot, read, game, ready, send, advance } = race()
  const before = snapshot(0).hearts
  ready(1)
  ready(0)
  advance(93_000 + deliveryMs)
  assert.equal(read(0).phase, "over")
  assert.equal(snapshot(0).hearts, before)
  assert.deepEqual(snapshot(0).stamps, [])
  const previous = game().letters
  send(0, "replay", { want: true })
  assert.equal(read(1).phase, "over")
  send(1, "replay", { want: true })
  assert.deepEqual(read(1).ready, [false, false])
  for (const seat of seats) {
    assert.equal(read(seat).letters, "")
    assert.equal(read(seat).reveal, null)
    assert.throws(() => send(seat, "ready", { ready: true, round: 0 }), Refusal)
    ready(seat)
  }
  assert.notEqual(game().letters, previous)
  advance(3000)
  const path = [...solve(read(0).letters).words.values()][0]
  for (const seat of seats) {
    send(seat, "trail", { path })
    send(seat, "stop", { stop: true })
  }
  assert.equal(read(1).phase, "over")
  assert.equal(snapshot(1).hearts, before + 5)
  assert.equal(score(read(1).reveal!).winner, -1)
})
