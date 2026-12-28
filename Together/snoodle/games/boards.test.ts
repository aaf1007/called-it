import test from "node:test"
import assert from "node:assert/strict"
import { other } from "../core.ts"
import { hopQueue, starQueue } from "./inputs.ts"
import { maxPressAgeMs, maxRotations, nextHop, owner, seats, traceStars } from "./puzzles.ts"
import { phone, room } from "./round-fixture.ts"

test("a failed pair stays visible until the original lead sees it, and six matches complete the game", () => {
  const { send, read, state, reject, replay } = room()
  const { decks } = state().pairs
  const id = "pairs"
  for (const seat of seats) assert.deepEqual(read(seat).view.pairs.cards, Array(6).fill(null))
  reject(1, id, "flip", { tries: 0, index: 0 })
  send(0, id, "flip", { tries: 0, index: 0 })
  assert.deepEqual(read(1).view.pairs.cards, Array(6).fill(null))
  const mismatch = decks[1].findIndex((card) => card !== decks[0][0])
  send(1, id, "flip", { tries: 0, index: mismatch })
  reject(1, id, "next", { tries: 1 })
  assert.deepEqual(state().pairs.matches, [])
  send(0, id, "next", { tries: 1 })
  for (let card = 0; card < 6; card++) {
    const { lead, tries } = state().pairs
    for (const seat of [lead, other(lead)]) {
      send(seat, id, "flip", { tries, index: decks[seat].indexOf(card) })
      assert.equal(read(seat).view.pairs.cards.filter((c) => c !== null).length, card + 1)
    }
    if (card < 5) send(lead, id, "next", { tries: tries + 1 })
  }
  assert.equal(state().pairs.tries, 7)
  replay(id)
  assert.equal(state().pairs.lead, 1)
  assert.deepEqual(state().pairs.matches, [])
})

test("each beach shows only its own picture, with exactly three shared finds and private hints", () => {
  const { send, read, reject, replay, page } = room()
  const before = read(0).view.beach.scene
  const after = read(1).view.beach.scene
  const changes = [0, 1, 2, 3, 4, 5].filter((i) => before[i] !== after[i])
  assert.equal(changes.length, 3)
  assert.equal(Object.hasOwn(read(1).view.beach, "beaches"), false)
  send(0, "beach", "hint")
  assert.equal(read(1).view.beach.hint, null)
  send(0, "beach", "spot", { index: before.findIndex((x, i) => x === after[i]) })
  assert.equal(read(1).view.beach.wrong, null)
  const hearts = read(0).hearts
  for (const [i, index] of changes.entries()) {
    const finder = i === 1 ? 1 : 0
    send(finder, "beach", "spot", { index })
    const snapshot = read(other(finder))
    send(other(finder), "beach", "spot", { index })
    assert.deepEqual(read(other(finder)), snapshot)
    for (const seat of seats) assert.deepEqual(read(seat).view.beach.found, changes.slice(0, i + 1))
  }
  assert.equal(read(0).hearts, hearts + 5)
  assert.deepEqual(read(0).stamps, ["beach"])
  for (const index of [null, -1, 6, 0.5, String(changes[0]), before.findIndex((v, i) => v === after[i])]) {
    reject(1, "beach", "spot", { index })
  }
  reject(1, "beach", "hint")
  reject(1, "beach", "spot", { index: changes[0], round: 1 })
  for (const seat of seats) {
    assert.equal(page("beach", seat).match(/data-game-action="spot:\d"[^>]*disabled/g)?.length, 6)
  }
  replay("beach")
  const next = read(0).view.beach.scene
  assert.notDeepEqual(
    changes,
    [0, 1, 2, 3, 4, 5].filter((i) => next[i] !== read(1).view.beach.scene[i]),
  )
})

test("both colours must rotate their own stars to light a through path", () => {
  const { send, read, state, reject, replay } = room()
  assert.equal(traceStars(Array(9).fill(0)).connected, true)
  assert.equal(traceStars([0, 0, 0, 0, 0, 0, 0, 0, 1]).connected, false)
  const id = "stars"
  for (let tile = 0; tile < 9 && !state().stars.complete; tile++) {
    const seat = owner(tile)
    let turn = read(seat).view.stars.turns[tile]
    reject(other(seat), id, "rotate", { tile, turn })
    while (turn !== 0 && !state().stars.complete) {
      send(seat, id, "rotate", { tile, turn })
      reject(seat, id, "rotate", { tile, turn })
      turn = state().stars.turns[tile]
    }
  }
  assert.equal(traceStars(state().stars.turns).connected, true)
  replay(id)
  assert.equal(traceStars(state().stars.turns).connected, false)
})

test("three quick turns stay visible and reach the server despite a partner move and slow receipts", async () => {
  const r = room()
  r.state().stars.turns.fill(1)
  const { client, receive, pending } = phone(r)
  const queue = starQueue(client, () => {})
  for (const expected of [2, 3, 0]) {
    queue.rotate(2)
    assert.equal(queue.preview()[2], expected)
    r.advance(180)
  }
  assert.equal(pending.length, 1)
  r.send(1, "stars", "rotate", { tile: 1, turn: 1 })
  await receive(() => assert.equal(queue.preview()[2], 0))
  assert.equal(queue.preview()[1], 2)
  assert.equal(queue.preview()[2], 0)
  assert.deepEqual(pending[0].move.moves, [
    { tile: 2, turn: 2 },
    { tile: 2, turn: 3 },
  ])
  await receive()
  assert.deepEqual(queue.preview(), r.state().stars.turns)
  assert.equal(r.read(1).view.stars.turns[2], 0)
})

test("rotation bursts reject stale or forged moves atomically and stop at the first solution", () => {
  const r = room()
  r.state().stars.turns.fill(0)
  r.state().stars.turns[2] = 3
  const last = { tile: 2, turn: 3 }
  for (const moves of [
    [],
    Array(maxRotations + 1).fill(last),
    [null],
    [last, last],
    [last, { tile: 1, turn: 0 }],
  ]) {
    r.reject(0, "stars", "rotations", { moves })
  }
  r.send(0, "stars", "rotations", { moves: [last, { tile: 2, turn: 0 }] })
  assert.equal(r.read(0).view.stars.complete, true)
  assert.equal(r.read(1).view.stars.turns[2], 0)
  assert.deepEqual(r.read(1).stamps, ["stars"])
})

test("rapid hops follow confirmed squares and stop at the first hidden puddle", async () => {
  const r = room()
  r.state().bunny.puddles = [3]
  const { client, pending, receive } = phone(r, 1)
  const hops = hopQueue(client)
  for (let i = 0; i < 4; i++) hops.tap(1)
  for (const position of [1, 2, 2]) {
    assert.equal(pending.length, 1)
    await receive()
    assert.equal(r.read(1).view.bunny.position, position)
  }
  assert.equal(pending.length, 0)
  assert.equal(r.read(1).view.bunny.moves, 3)
})

test("only the previous square's legal guide arrows can arrive after a hop", () => {
  const { state, read, send, reject } = room()
  state().bunny.puddles = []
  const old = { moves: 0, direction: 1 }
  reject(0, "bunny", "guide", { ...old, moves: -1 })
  send(1, "bunny", "hop", old)
  send(0, "bunny", "guide", { moves: 1, direction: 2 })
  const before = read(1).view.bunny
  assert.equal(Object.hasOwn(before, "previousPosition"), false)
  assert.equal(before.signal, 2)
  send(0, "bunny", "guide", old)
  assert.deepEqual(read(1).view.bunny, before)
  // Left works on the new square, but was never possible on the old one.
  for (const direction of [0, 3, 4, -1, "1", 1.5, null]) {
    reject(0, "bunny", "guide", { ...old, direction })
  }
  for (const moves of [-1, "0", 0.5, 2, null]) reject(0, "bunny", "guide", { ...old, moves })
  reject(0, "bunny", "guide", { ...old, round: 1 })
  reject(1, "bunny", "guide", old)
  reject(1, "bunny", "hop", old)
  reject(0, "bunny", "hop", old)
  send(1, "bunny", "hop", { moves: 1, direction: 2 })
  reject(0, "bunny", "guide", old)
})

function route(start: number, target: number, puddles: number[]) {
  const routes = new Map<number, number[]>([[start, []]])
  for (const [position, path] of routes) {
    if (position === target) return path
    if (position === 24) continue
    for (let dir = 0; dir < 4; dir++) {
      const next = nextHop(position, dir)
      if (next !== null && !puddles.includes(next) && !routes.has(next)) routes.set(next, [...path, dir])
    }
  }
  throw new Error("No route to " + target)
}

test("Bunny Rescue maps are solvable and only the guide gets puddle locations", () => {
  const { send, reject, read, replay } = room()
  for (const guide of seats) {
    const mover = other(guide)
    const map = read(guide).view.bunny
    assert.deepEqual(read(mover).view.bunny.puddles, [])
    reject(guide, "bunny", "hop", { direction: 1, moves: 0 })
    reject(mover, "bunny", "guide", { direction: 1, moves: 0 })
    reject(mover, "bunny", "hop", { direction: 0, moves: 0 })
    for (const goal of [map.keyAt, 24]) {
      const directions = route(read(guide).view.bunny.position, goal, map.puddles)
      for (const direction of directions) {
        const moves = read(guide).view.bunny.moves
        send(guide, "bunny", "guide", { moves, direction })
        assert.equal(read(mover).view.bunny.signal, direction)
        send(mover, "bunny", "hop", { moves, direction })
        const arrived = read(mover)
        send(guide, "bunny", "guide", { moves, direction })
        assert.deepEqual(read(mover), arrived)
        assert.equal(arrived.view.bunny.signal, null)
      }
      assert.equal(read(guide).view.bunny.position, goal)
    }
    replay("bunny")
    reject(mover, "bunny", "guide", { moves: -1, direction: 1 })
  }
  assert.equal(read(0).stamps.length, 1)
})

test("Double Claw derives catches from time, swaps controls and rejects stale presses", () => {
  const { send, reject, read, replay, now, advance } = room()
  const id = "claw"
  const stop = () => {
    const { phase, since, attempts } = read(0).view.claw
    return { phase, since, attempts, at: now() }
  }
  reject(0, id, "next", { phase: "swap", attempts: 0 })
  for (const attempts of [0, 1, 2]) {
    const aim = read(0).view.claw.aim
    assert.equal(aim, attempts % 2)
    reject(other(aim), id, "stop", stop())
    send(aim, id, "speed", { ...stop(), slow: false })
    advance((1550 * attempts) / 2)
    const press = stop()
    send(aim, id, "stop", press)
    reject(aim, id, "stop", press)
    assert.equal(read(aim).view.claw.column, attempts * 2)
    advance(460)
    send(other(aim), id, "stop", stop())
    assert.equal(read(aim).view.claw.caught, true)
    if (attempts < 2) {
      const swap = { phase: "swap", attempts: attempts + 1 }
      send(aim, id, "next", swap)
      const swapped = read(aim).view.claw
      send(other(aim), id, "next", swap)
      assert.deepEqual(read(aim).view.claw, swapped)
      reject(aim, id, "next", { ...swap, attempts })
    }
  }
  assert.deepEqual(read(1).view.claw.prizes, [0, 2, 4])
  replay(id)
  assert.equal(read(1).view.claw.aim, 1)
  for (let attempts = 0; attempts < 5; attempts++) {
    const { aim } = read(0).view.claw
    send(aim, id, "stop", stop())
    send(other(aim), id, "stop", stop())
    if (attempts < 4) send(aim, id, "next", { phase: "swap", attempts: attempts + 1 })
  }
  assert.equal(read(1).view.claw.complete, true)
  assert.deepEqual(read(1).view.claw.prizes, [])
})

test("Double Claw scores the frame pressed behind a 500ms poll and rejects forged timing", () => {
  const r = room()
  const params = () => {
    const { phase, attempts, since } = r.read(0).view.claw
    return { phase, attempts, since, at: r.now() }
  }
  const first = params()
  r.send(0, "claw", "speed", { ...first, slow: false })
  r.reject(0, "claw", "speed", { ...first, slow: true })
  r.advance(775)
  const aim = params()
  r.advance(750)
  r.send(0, "claw", "stop", aim)
  assert.equal(r.read(0).view.claw.column, 2)
  r.advance(460)
  const grip = params()
  r.advance(750)
  for (const at of [NaN, Infinity, "now", grip.since - 1, r.now() + 500, r.now() - maxPressAgeMs - 1]) {
    r.reject(1, "claw", "stop", { ...grip, at, caught: true })
  }
  r.send(1, "claw", "stop", grip)
  assert.deepEqual(r.read(0).view.claw.prizes, [2])
})
