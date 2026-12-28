import assert from "node:assert/strict"
import test from "node:test"
import { gameIds, Refusal, type GameId, type Seat, type Snapshot, type Stroke } from "../core.ts"
import { countdownMs, deliveryMs, maxTrails, raceMs, readyMs, solve } from "../games/bloom.ts"
import { draft } from "../games/choices.ts"
import { starQueue } from "../games/inputs.ts"
import { maxPoints, maxRotations, palette, penWidth, seats } from "../games/puzzles.ts"
import type { View } from "../games/server.ts"
import { gamePage } from "../games/view.ts"
import { Table } from "./table.ts"

const now = Date.parse("2026-12-23T10:00:00Z")
const ready = { game: "bloom", round: 0, type: "ready", ready: true, at: now }
const start = now + countdownMs
const end = start + raceMs

function wire<T>(value: T): T {
  const copy = JSON.parse(JSON.stringify(value))
  assert.deepEqual(copy, value)
  return copy
}

function page(screen: Snapshot<View>, id: GameId) {
  const received = wire(screen)
  const html = gamePage(received, id, draft(received))
  assert.equal(html, gamePage(screen, id, draft(screen)))
  return html
}

test("room rewards survive Monday midnight without freezing game deadlines or paying twice", () => {
  const sunday = Date.parse("2026-12-27T23:59:50Z")
  const monday = sunday + 31_000
  const table = new Table("Ari", "Tess", sunday)
  const finish = (round: number, at: number) => {
    for (const seat of seats) table.apply(seat, {
      game: "plot", round, type: "lock", revision: null, change: "one", value: "A line from " + seat,
    }, at)
  }
  finish(0, sunday)
  for (const seat of seats) table.apply(seat, { game: "plot", round: 0, type: "replay", want: true }, sunday)
  table.apply(0, { ...ready, at: sunday }, sunday)
  const next = table.snapshot(1, monday)
  assert.deepEqual(next.view.bloom.ready, [false, false])
  assert.deepEqual(next.stamps, ["plot"])
  finish(1, monday)
  assert.equal(table.snapshot(0, monday).hearts, 25)
})

test("each seat gets a detached games-only snapshot with the same controls over JSON", () => {
  for (const bad of [" ", "x".repeat(25), "A\u202eB"]) {
    assert.throws(() => new Table(bad, "Tess", now), Refusal)
    assert.throws(() => new Table("Ari", bad, now), Refusal)
  }
  const table = new Table("  Ari   A ", " Te\u0301ss  ", now)
  assert.equal(table.revision, 1)
  assert.equal(JSON.stringify(table), "{}")
  for (const seat of seats) {
    const screen = table.snapshot(seat, now)
    assert.deepEqual(Object.keys(screen).sort(), [
      "characters", "day", "hearts", "looks", "memories", "mode", "names", "now", "seat",
      "stamps", "startedAt", "startedOn", "view", "week",
    ])
    assert.equal(screen.seat, seat)
    assert.equal(screen.mode, "paired")
    assert.deepEqual(screen.names, ["Ari A", "Téss"])
    assert.deepEqual(screen.memories, [])
    assert.deepEqual(Object.keys(screen.view).sort(), [...gameIds].sort())
    for (const id of gameIds) assert.match(page(screen, id), /data-game-action=/)
    assert.match(page(screen, "bloom"), /data-game-action="ready"/)
    const before = wire(screen)
    screen.names[0] = "Changed"
    screen.view.stars.turns.fill(42)
    screen.stamps.push("beach")
    assert.deepEqual(table.snapshot(seat, now), before)
  }
})

test("each of the 13 games accepts an opening move and renders the next turn for both seats", () => {
  const table = new Table("Ari", "Tess", now)
  const { stars } = table.snapshot(0, now).view
  const edit = { revision: null, change: "first" }
  const moves: Record<GameId, Record<string, unknown>> = {
    shop: { ...edit, type: "lock", value: [0, 2] },
    beach: { type: "hint" },
    stars: { type: "rotations", moves: [{ tile: 0, turn: stars.turns[0] }] },
    cookies: { type: "hide", heist: 1, cup: 2, double: false },
    claw: { type: "speed", attempts: 0, phase: "aim", since: 0, slow: true },
    bunny: { type: "guide", moves: 0, direction: 1 },
    signals: { ...edit, type: "send", clues: [0, 1, 2], value: "The balcony" },
    pairs: { type: "flip", tries: 0, index: 2 },
    auction: { ...edit, type: "lock", value: [2, 1, 2] },
    sketch: { ...edit, type: "send", drawing: [{ color: palette[0], width: penWidth, points: [[0, 1]] }] },
    radar: { ...edit, type: "lock", value: 0 },
    plot: { ...edit, type: "lock", value: "And then it rained" },
    bloom: { type: "ready", ready: true, at: now },
  }
  for (const game of gameIds) table.apply(0, wire({ game, round: 0, ...moves[game] }), now)
  for (const seat of seats) {
    const screen = table.snapshot(seat, now)
    for (const game of gameIds) {
      assert.equal(screen.view[game].started, true, game)
      assert.doesNotMatch(page(screen, game), /undefined|NaN|\[object Object\]/)
    }
  }
})

test("invalid seats, non-game requests and malformed moves leave both seats and revision intact", () => {
  const table = new Table("Ari", "Tess", now)
  const before = seats.map((seat) => table.snapshot(seat, now))
  assert.throws(() => table.snapshot(2 as Seat, now), Refusal)
  assert.throws(() => table.apply(2 as Seat, ready, now), Refusal)
  for (const action of [
    null, [], {}, { area: "name", action: "New" }, { area: "mail", action: ready },
    { area: "games", action: ready }, { ...ready, area: "daily" }, { game: "account", type: "delete" },
    { ...ready, game: "__proto__" }, { ...ready, ready: 1 }, { ...ready, type: "leave" },
    { game: "pairs", round: 0, type: "flip", tries: 0, index: 99 },
  ]) {
    assert.throws(() => table.apply(0, action, now), Refusal)
  }
  assert.equal(table.revision, 1)
  assert.deepEqual(seats.map((seat) => table.snapshot(seat, now)), before)
})

test("an expired ready tap cannot start a race or be revived by a refused move", () => {
  const table = new Table("Ari", "Tess", now)
  table.apply(0, wire(ready), now)
  const until = now + readyMs
  assert.equal(table.revision, 2)
  assert.equal(table.tick(until - 1), false)
  assert.throws(() => table.apply(0, { ...ready, ready: false, at: until }, until), Refusal)
  assert.equal(table.revision, 2)
  assert.equal(table.tick(until), true)
  assert.equal(table.tick(until), false)
  assert.equal(table.revision, 3)
  table.apply(1, { ...ready, at: until }, until)
  const race = table.snapshot(0, until).view.bloom
  assert.equal(race.phase, "ready")
  assert.deepEqual(race.ready, [false, true])
})

test("Word Bloom seals the board until start and both word lists through the delivery window", () => {
  const table = new Table("Ari", "Tess", now)
  for (const seat of seats) table.apply(seat, wire(ready), now)
  const countdowns = seats.map((seat) => table.snapshot(seat, start - 1))
  assert.equal(table.tick(start), true)
  const guest = table.snapshot(1, start)
  const { letters } = guest.view.bloom
  assert.equal(letters.length, 16)
  assert.equal(table.snapshot(0, start).view.bloom.letters, letters)
  for (const screen of countdowns) {
    assert.equal(screen.view.bloom.phase, "count")
    assert.equal(screen.view.bloom.letters, "")
    assert.equal(JSON.stringify(screen).includes(letters), false)
  }
  assert.match(page(guest, "bloom"), /data-game-action="tile:15"/)
  const [[first, path], [second, otherPath]] = solve(letters).words
  const move = { game: "bloom", round: 0, type: "trails", trails: [{ at: start, path }] }
  table.apply(0, wire(move), start)
  const mine = table.snapshot(0, start).view.bloom.mine
  assert.ok(mine.includes(first))
  assert.deepEqual(table.snapshot(1, start), guest)

  assert.equal(table.tick(end), true)
  const closing = table.snapshot(0, end + deliveryMs - 1)
  assert.equal(closing.view.bloom.phase, "closing")
  assert.equal(closing.view.bloom.reveal, null)
  const late = { ...move, trails: [{ at: end - 1, path: otherPath }] }
  table.apply(1, wire(late), closing.now)
  assert.deepEqual(table.snapshot(0, closing.now), closing)
  const theirs = table.snapshot(1, closing.now).view.bloom
  assert.ok(theirs.mine.includes(second))
  assert.equal(theirs.reveal, null)
  assert.throws(() => table.apply(1, late, end + deliveryMs), Refusal)

  const finished = end + deliveryMs
  for (const seat of seats) {
    const result = table.snapshot(seat, finished)
    assert.equal(result.view.bloom.phase, "over")
    assert.deepEqual(result.view.bloom.reveal, [mine, theirs.mine])
    assert.deepEqual(result.stamps, ["bloom"])
    assert.equal(result.hearts, guest.hearts + 5)
    assert.match(page(result, "bloom"), /data-game-action="replay"/)
  }
  const replay = { game: "bloom", type: "replay", round: 0, want: true }
  table.apply(1, replay, finished)
  assert.equal(table.snapshot(0, finished).view.bloom.complete, true)
  table.apply(0, replay, finished)
  assert.throws(() => table.apply(1, replay, finished), Refusal)
  const next = table.snapshot(0, finished)
  assert.equal(next.view.bloom.round, 1)
  assert.deepEqual(next.view.bloom.ready, [false, false])
  assert.equal(next.view.bloom.letters, "")
  assert.equal(next.view.bloom.reveal, null)
  assert.deepEqual(next.view.bloom.mine, [])
  assert.deepEqual(next.stamps, ["bloom"])
})

test("a story and its reward stay with the session, even for two tables with identical names", () => {
  const table = new Table("Ari", "Tess", now)
  const other = new Table("Ari", "Tess", now)
  const untouched = other.snapshot(0, now)
  const line = "A very private punchline"
  for (const round of [0, 1]) {
    const lock = { game: "plot", round, type: "lock", revision: null, change: "first", value: line }
    table.apply(0, wire(lock), now)
    assert.equal(JSON.stringify(table.snapshot(1, now)).includes(line), false)
    table.apply(1, { ...lock, value: "In a rowboat" }, now)
    const screen = table.snapshot(1, now)
    assert.deepEqual(screen.view.plot.reveal, [line, "In a rowboat"])
    assert.deepEqual(screen.memories, [])
    assert.equal(screen.hearts, untouched.hearts + 5)
    for (const seat of seats) table.apply(seat, { game: "plot", round, type: "replay", want: true }, now)
    assert.equal(JSON.stringify(table.snapshot(0, now)).includes(line), false)
  }
  assert.deepEqual(other.snapshot(0, now), untouched)
  const fresh = new Table("Ari", "Tess", now).snapshot(0, now)
  assert.deepEqual(fresh.stamps, [])
  assert.equal(fresh.hearts, untouched.hearts)
  assert.equal(fresh.view.plot.mine, null)
})

test("a sketch draft stays private, the picture travels on send and the answer waits for a guess", () => {
  const table = new Table("Ari", "Tess", now)
  const guest = table.snapshot(1, now)
  const drawing: Stroke[] = [{ color: palette[0], width: penWidth, points: [[0.123, 0.456]] }]
  const edit = { game: "sketch", round: 0, type: "draft", revision: null, change: "one", drawing }
  table.apply(0, edit, now)
  const artist = table.snapshot(0, now)
  drawing[0].points[0][0] = 1
  assert.deepEqual(table.snapshot(0, now), artist)
  assert.deepEqual(table.snapshot(1, now), guest)
  assert.equal(guest.view.sketch.word, null)
  const send = { ...edit, type: "send", revision: "one", change: "two" }
  assert.throws(() => table.apply(0, { ...send, drawing: [drawing[0], { points: [] }] }, now), Refusal)
  assert.deepEqual(table.snapshot(0, now), artist)
  table.apply(0, wire(send), now)
  const received = table.snapshot(1, now)
  assert.deepEqual(received.view.sketch.drawing, drawing)
  assert.equal(received.view.sketch.word, null)
  assert.match(page(received, "sketch"), /data-game-action="guess:3"/)
  const option = received.view.sketch.options.indexOf(artist.view.sketch.word!)
  table.apply(1, { game: "sketch", type: "guess", round: 0, revision: null, change: "pick", option }, now)
  const result = table.snapshot(1, now)
  assert.equal(result.view.sketch.word, artist.view.sketch.word)
  assert.equal(result.view.sketch.pick, artist.view.sketch.word)
  assert.deepEqual(result.memories, [])
})

test("rapid star rotations survive queued batches and a malformed batch cannot partially turn a tile", () => {
  const table = new Table("Ari", "Tess", now)
  const current = table.snapshot(0, now)
  const turn = current.view.stars.turns[0]
  const bad = { game: "stars", round: 0, type: "rotations", moves: [{ tile: 0, turn }, { tile: 1, turn }] }
  assert.throws(() => table.apply(0, bad, now), Refusal)
  assert.deepEqual(table.snapshot(0, now), current)

  const packets: unknown[] = []
  const queue = starQueue({
    current,
    async send(move) {
      packets.push(wire(move))
      return true
    },
  }, () => {})
  for (let i = 0; i < maxRotations + 3; i++) queue.rotate(0)
  queue.flush()
  assert.equal(packets.length, 3)
  for (const packet of packets) table.apply(0, packet, now)
  assert.equal(table.revision, 1 + packets.length)
  assert.deepEqual(table.snapshot(1, now).view.stars.turns, queue.preview())
})

for (const [kind, coordinate, idLength] of [
  ["client", 0.123, 32],
  ["full precision", 1.2345678901234567e-308, 48],
] as const) {
  test("payload with a maximum " + kind + " sketch and every word on both phones", (t) => {
    // Make the dealer use its dense fallback board for repeatable wire sizes.
    t.mock.method(Math, "random", () => 0.25)
    const table = new Table("山".repeat(24), "海".repeat(24), now)
    const drawing: Stroke[] = palette.slice(0, 3).map((color) => ({
      color,
      width: penWidth,
      points: Array.from({ length: maxPoints }, (_, i) => {
        const n = i % 2 ? coordinate : coordinate * 2
        return [n, n]
      }),
    }))
    const move = {
      game: "sketch", type: "send", round: 0, drawing,
      revision: "a".repeat(idLength), change: "b".repeat(idLength),
    }
    table.apply(0, { ...move, type: "draft", revision: null, change: move.revision }, now)
    table.apply(0, wire(move), now)
    for (const seat of seats) {
      table.apply(seat, {
        game: "plot", type: "lock", round: 0, revision: null, change: move.change, value: "鳥".repeat(80),
      }, now)
      table.apply(seat, ready, now)
    }
    const { letters } = table.snapshot(0, start).view.bloom
    const paths = [...solve(letters).words.values()]
    assert.ok(paths.length >= 400)
    for (const seat of seats) {
      for (let i = 0; i < paths.length; i += maxTrails) {
        const trails = paths.slice(i, i + maxTrails).map((path) => ({ path, at: start }))
        table.apply(seat, wire({ game: "bloom", type: "trails", round: 0, trails }), start)
      }
    }
    const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value))
    const sizes = seats.map((seat) => {
      const screen = wire(table.snapshot(seat, end + deliveryMs))
      assert.deepEqual(screen.view.bloom.reveal?.map((words) => words.length), [paths.length, paths.length])
      assert.deepEqual(screen.view.sketch.drawing, drawing)
      assert.deepEqual(screen.memories, [])
      return bytes(screen)
    })
    t.diagnostic(`${paths.length} words per seat, ${bytes(move)} action bytes, ${sizes.join("/")} snapshot bytes`)
    assert.ok(bytes(move) < (kind === "client" ? 12 : 40) * 1024)
    assert.ok(Math.max(...sizes) < (kind === "client" ? 32 : 64) * 1024)
  })
}
