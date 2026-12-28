import { gaps, launches, trafficSeed } from "./launches.ts"
import assert from "node:assert/strict"
import { test } from "node:test"
import type { Action, GameOptions, GameSession, Player, Seat } from "../src/game.ts"
import { arcadeGames } from "../src/arcade/index.ts"
import type { ClimbView } from "../src/arcade/climb.ts"
import { hopFrames, rescueFrames, shieldFrames } from "../src/arcade/crossing.ts"
import { routes } from "../src/arcade/routes.ts"
import type { Clock, Direction } from "../src/arcade/session.ts"

const [climb, crossing] = arcadeGames
const [{ flags, hearts, summit }] = routes
type Mode = GameOptions["mode"]

function options(mode: Mode = "paired"): GameOptions {
  return { mode, names: ["Host", "Guest"], saved: null, seed: trafficSeed, save() {} }
}

function step(session: GameSession<Clock>, count: number) {
  for (let i = 0; i < count; i++) session.tick!(1 / 60)
}

function move(player: Player, dir: Direction): Action {
  return { type: "move", player, dir }
}

function tap(session: GameSession<Clock>, mode: Mode, player: Player, dir: Direction) {
  const action = move(player, dir)
  const seat: Seat = mode === "shared" ? "shared" : player
  assert.equal(session.act(seat, JSON.parse(JSON.stringify(action))), true,
    "Rejected " + JSON.stringify(action) + " on frame " + session.view(seat).frame)
}

test("new visits rotate through played courses without changing a restart or saving a player's actions", () => {
  let saved: unknown = null
  for (const route of [0, 1, 2, 0]) {
    const writes: unknown[] = []
    const session = climb.create({ ...options(), saved, save: value => writes.push(value) })
    assert.equal(session.view(0).route, route)
    assert.equal(session.view(1).route, route)
    assert.deepEqual(writes, [])
    tap(session, "paired", 1, 0)
    step(session, 9)
    assert.deepEqual(writes, [{ nextRoute: (route + 1) % 3 }])
    saved = writes[0]
    assert.ok(session.act(1, { type: "pause" }))
    assert.ok(session.act(1, { type: "restart" }))
    assert.equal(session.view(0).route, route)
  }
  for (const nextRoute of [-1, 3, 1.5, "1", false, null]) {
    const session = climb.create({ ...options(), saved: { nextRoute } })
    assert.equal(session.view(0).route, 0)
  }
})

for (const game of arcadeGames) {
  test(game.id + " validates seats, commands and projections across a reconnect and one-phone fallback", () => {
    const session = game.create(options())
    const initial = session.view(0)
    assert.equal(session.tick!(0.1), false)
    for (const bad of [
      move(0, -1), { type: "assist", player: 0 }, { type: "move", dir: 1 },
      { type: "move", player: "1", dir: 1 }, { type: "move", player: 1, dir: 999 },
      { type: "move", player: 1, dir: "1" }, { type: "move", player: 1, dir: NaN },
      { type: "skip" }, { type: "win" }, { type: "resume" }, { type: "restart" },
    ]) assert.equal(session.act(1, bad), false)
    assert.equal(session.act(0, move(1, -1)), false)
    assert.equal(session.act("shared", move(1, 0)), false)
    assert.deepEqual(session.view(0), initial)

    tap(session, "paired", 1, 0)
    step(session, 3)
    const beforePause = session.view(0)
    const packet = JSON.stringify(session.view(1))
    assert.ok(packet.length < 340)
    assert.ok(!packet.includes("Guest"))
    assert.deepEqual(JSON.parse(packet), beforePause)
    const disposable = session.view(1)
    if ("team" in disposable) disposable.team[0].x = 999
    else disposable.pair[0].row = 999
    assert.deepEqual(session.view(1), beforePause)

    assert.equal(session.act(1, { type: "pause" }), true)
    assert.equal(session.tick!(0.15), false)
    assert.equal(session.act(0, move(0, 0)), false)
    assert.equal(session.view(1).status, "paused")
    assert.equal(session.act(0, { type: "resume" }), true)
    assert.deepEqual(session.view(1), beforePause)
    session.pause!()
    session.share!()
    assert.equal(session.act(1, move(1, 1)), false)
    tap(session, "shared", 0, 0)
    tap(session, "shared", 1, 1)
    assert.equal(session.act("shared", { type: "pause" }), true)
    assert.equal(session.act("shared", { type: "restart" }), true)
    assert.equal(session.view("shared").status, "ready")
    assert.equal(session.view("shared").frame, 0)
  })

  test(game.id + " uses deterministic fixed steps regardless of host frame grouping", () => {
    const a = game.create(options())
    const b = game.create(options())
    for (const session of [a, b]) {
      tap(session, "paired", 0, -1)
      tap(session, "paired", 1, 0)
      assert.equal(session.tick!(Number.NaN), false)
      assert.equal(session.tick!(-1), false)
    }
    for (let i = 0; i < 20; i++) {
      for (let j = 0; j < 6; j++) a.tick!(1 / 120)
      b.tick!(1 / 20)
      assert.deepEqual(a.view(1), b.view(0))
    }
    assert.equal(a.view(0).frame, 60)
  })
}

// Kite Trail. In paired play Cat jumps 11 frames before Dog, so they reach
// the moving platforms at different points of their swing.
const jumpRoute: Direction[] = [-1, 1, 1, 0, -1, -1, 1, 1, -1, -1, 1, 1, -1, -1, 1, 1, -1, -1, 1, 1, -1, -1, 1]

function jumpTo(session: GameSession<ClimbView>, mode: Mode, index: number) {
  const dir = jumpRoute[index - 1]
  const catBrakes = mode === "shared" ? [12, 13] : [8, 9]
  const dogBrakes = mode === "paired" && [18, 19].includes(index)
  tap(session, mode, 1, catBrakes.includes(index) ? 0 : dir)
  if (mode === "paired") step(session, 11)
  tap(session, mode, 0, dogBrakes ? 0 : dir)
  for (let i = 0; i < 75; i++) {
    step(session, 1)
    const v = session.view(1)
    if (index === summit && mode === "paired" && i === 44) {
      assert.equal(v.team[1].on, summit)
      assert.equal(v.team[0].on, -1)
      assert.equal(v.status, "playing")
    }
    if (v.team.every(p => p.on === index)) return
  }
  assert.fail("Missed ledge " + index + " with " + JSON.stringify(session.view(0).team))
}

for (const mode of ["shared", "paired"] as const) {
  test("climb · both board the balloon, collect every heart and rematch · " + mode, () => {
    const keepsakes: string[] = []
    const session = climb.create({ ...options(mode), earn: kind => keepsakes.push(kind) })
    const seat = mode === "shared" ? "shared" : 1
    for (let index = 1; index <= summit; index++) {
      if (mode === "shared" && index === 22) step(session, 15) // Let the last thorn pass.
      jumpTo(session, mode, index)
      if (flags.includes(index)) assert.equal(session.view(seat).flag, index)
    }
    const win = session.view(seat)
    assert.equal(win.status, "won")
    assert.equal(win.falls, 0)
    assert.deepEqual(keepsakes, ["balloon"])
    assert.equal(hearts.filter(i => win.collected & (1 << i)).length, hearts.length)
    assert.equal(session.tick!(0.1), false)
    assert.equal(session.act(seat, move(1, 1)), false)
    assert.equal(session.act(seat, { type: "restart" }), true)
    assert.deepEqual(session.view(seat), climb.create(options(mode)).view(seat))
  })
}

test("climb · only a valid restart can change the route, which stays selected on one phone", () => {
  const session = climb.create(options())
  const choose = { type: "restart", route: 1 }
  assert.equal(session.view(0).route, 0)
  assert.equal(session.act(1, choose), false)
  tap(session, "paired", 0, -1)
  step(session, 20)
  assert.equal(session.act(1, choose), false)
  assert.equal(session.act(0, { type: "pause" }), true)
  const paused = session.view(1)
  for (const route of [-1, routes.length, 1.5, "1", null, [], "constructor"]) {
    assert.equal(session.act(1, { type: "restart", route }), false)
    assert.deepEqual(session.view(0), paused)
  }
  assert.equal(session.act(1, choose), true)
  const start = session.view(0)
  assert.equal(start.route, 1)
  session.share!()
  tap(session, "shared", 0, 1)
  step(session, 25)
  assert.equal(session.act("shared", { type: "pause" }), true)
  assert.equal(session.act("shared", { type: "restart" }), true)
  assert.deepEqual(session.view("shared"), start)
})

for (const [route, path] of routes.entries()) {
  if (route === 0) continue // Kite Trail has individual steering inputs above.
  for (const mode of ["shared", "paired"] as const) {
    test("climb · every flag and heart on " + path.name + " · " + mode, () => {
      const keepsakes: string[] = []
      const session = climb.create({ ...options(mode), earn: kind => keepsakes.push(kind) })
      const host = mode === "shared" ? "shared" : 0
      const guest = mode === "shared" ? "shared" : 1
      const original = session.view(host)
      assert.equal(session.act(host, { type: "pause" }), true)
      assert.equal(session.act(guest, { type: "restart", route }), true)
      const jumps = launches[path.name]
      assert.equal(jumps.length, path.summit)
      for (const [index, [frame, dir]] of jumps.entries()) {
        step(session, frame - session.view(host).frame)
        const v = session.view(host)
        assert.equal(v.frame, frame)
        assert.equal(v.route, route)
        assert.deepEqual(v.team.map(p => p.on), [index, index], "Missed ledge " + index)
        if (path.flags.includes(index)) assert.equal(v.flag, index)
        const packet = JSON.stringify(session.view(guest))
        assert.ok(packet.length < 340)
        assert.deepEqual(JSON.parse(packet), v)
        tap(session, mode, 1, dir)
        if (mode === "paired") step(session, 11)
        tap(session, mode, 0, dir)
      }
      step(session, 75)
      const win = session.view(guest)
      assert.equal(win.status, "won")
      assert.deepEqual(win.team.map(p => p.on), [path.summit, path.summit])
      assert.equal(win.falls, 0)
      assert.ok(path.hearts.every(i => win.collected & (1 << i)))
      assert.deepEqual(keepsakes, ["balloon"])
      assert.equal(session.act(host, { type: "restart", route: 0 }), true)
      assert.deepEqual(session.view(guest), original)
    })
  }
}

test("climb · elastic arrest, a braced landing and an animated partner pull", () => {
  const session = climb.create(options())
  tap(session, "paired", 0, -1)
  step(session, 30)
  const [dog, cat] = session.view(1).team
  assert.ok(dog.vx > -100 && dog.vx < 0)
  assert.deepEqual([cat.x, cat.y, cat.on], [203, 0, 0])
  step(session, 14)
  assert.equal(session.view(0).team[0].on, 1)
  const pull = { type: "assist", player: 0 }
  assert.equal(session.act(1, pull), false)
  assert.equal(session.act(1, { type: "assist", player: 1 }), false)
  assert.equal(session.act(0, pull), true)
  step(session, 8)
  const lifting = session.view(1).team[1]
  assert.ok(lifting.pull > 0 && lifting.y > 0 && lifting.y < 70)
  assert.equal(session.act(0, pull), false)
  step(session, 42)
  assert.deepEqual(session.view(1).team.map(p => p.on), [1, 1])
  assert.equal(session.view(1).pulls, 1)
})

test("climb · a thorn knocks both back to the latest flag and keeps the hearts", () => {
  const session = climb.create(options("shared"))
  for (let index = 1; index <= 21; index++) jumpTo(session, "shared", index)
  const before = session.view("shared")
  tap(session, "shared", 0, -1)
  tap(session, "shared", 1, -1)
  step(session, 20)
  assert.ok(session.view("shared").reset > 0)
  assert.equal(session.act("shared", move(0, -1)), false)
  step(session, 45)
  const after = session.view("shared")
  assert.equal(after.falls, 1)
  assert.equal(after.collected, before.collected)
  assert.deepEqual(after.team.map(p => p.on), [17, 17])
})

test("climb · a long fall stops at full extension, swings and can still be rescued", () => {
  const session = climb.create(options("shared"))
  for (let index = 1; index <= 3; index++) jumpTo(session, "shared", index)
  tap(session, "shared", 0, 1)
  let farthest = 0
  for (let frame = 0; frame < 300; frame++) {
    step(session, 1)
    const [a, b] = session.view("shared").team
    farthest = Math.max(farthest, Math.hypot(a.x - b.x, a.y - b.y))
    assert.ok(Math.abs(a.vy) < 900)
  }
  assert.ok(farthest >= 189 && farthest < 190.2)
  assert.equal(session.act("shared", { type: "assist", player: 1 }), true)
  step(session, 50)
  assert.deepEqual(session.view("shared").team.map(p => p.on), [3, 3])
})

for (const mode of ["shared", "paired"] as const) {
  test("crossing · meet at all four picnics without taking a hit · " + mode, () => {
    const keepsakes: string[] = []
    const session = crossing.create({ ...options(mode), earn: kind => keepsakes.push(kind) })
    const seat = mode === "shared" ? "shared" : 1
    const waiting = new Set<number>()
    for (let frame = 0; frame < 1600; frame++) {
      const v = session.view(seat)
      if (v.status === "won") break
      if (v.pair[0].home !== v.pair[1].home) {
        assert.equal(v.cheer, 0)
        waiting.add(v.wave)
      }
      for (const id of [0, 1] as const) {
        if (v.cheer || !gaps[v.wave][id].includes(v.time)) continue
        const sideways = (id + v.wave) % 2 ? -1 : 1
        tap(session, mode, id, v.pair[id].row === 0 ? sideways : 0)
      }
      step(session, 1)
    }
    const win = session.view(seat)
    assert.equal(win.status, "won")
    assert.equal(win.wave, 3)
    assert.deepEqual(keepsakes, ["basket"])
    assert.equal(win.bumps, 0)
    assert.ok(win.pair.every(p => p.home))
    assert.equal(waiting.size, 4)
    assert.equal(session.act(seat, { type: "restart" }), true)
    const next = session.view(seat)
    assert.equal(next.wave, 0)
    assert.equal(next.status, "ready")
    assert.equal(next.bumps, 0)
    assert.notEqual(next.phase, win.phase)
  })
}

test("crossing · a partner can rescue from traffic or let the bubble drift back", () => {
  for (const rescue of [true, false]) {
    const session = crossing.create(options())
    tap(session, "paired", 0, 0)
    step(session, 90)
    assert.ok(session.view(1).pair[0].hit > 0)
    assert.equal(session.act(0, move(0, 0)), false)
    assert.equal(session.act(0, { type: "assist", player: 1 }), false)
    if (rescue) assert.equal(session.act(1, { type: "assist", player: 1 }), true)
    else step(session, rescueFrames)
    const after = session.view(0)
    assert.equal(after.pair[0].row, rescue ? 2 : 4)
    assert.equal(after.pair[0].hit, 0)
    assert.equal(after.saves, Number(rescue))
    assert.equal(after.bumps, 1)
  }
})

test("crossing · the early arriver has a single timed shield for their partner", () => {
  const session = crossing.create(options())
  for (let t = 0; t < 90; t++) {
    if (gaps[0][0].includes(t)) tap(session, "paired", 0, 0)
    step(session, 1)
  }
  const gift = { type: "assist", player: 0 }
  assert.equal(session.view(0).pair[0].home, true)
  assert.equal(session.act(0, gift), true)
  assert.equal(session.act(0, gift), false)
  tap(session, "paired", 1, 0)
  step(session, shieldFrames - 1)
  assert.equal(session.view(1).pair[1].shield, 1)
  assert.equal(session.view(1).bumps, 0)
  step(session, 1)
  // The next vehicle catches Cat exactly as the shield runs out. The same
  // button now offers a rescue, then stays unavailable for a second shield.
  assert.equal(session.view(1).bumps, 1)
  assert.equal(session.act(0, gift), true)
  assert.equal(session.view(1).saves, 1)
  assert.equal(session.view(1).pair[1].shield, 0)
  assert.equal(session.act(0, gift), false)
})

test("crossing · suspension clears a buffered tap without cancelling a hop in flight", () => {
  const session = crossing.create(options())
  tap(session, "paired", 1, -1)
  tap(session, "paired", 1, -1)
  assert.equal(session.act(1, move(1, -1)), false)
  step(session, 3)
  session.pause!()
  step(session, hopFrames * 2)
  assert.equal(session.view(0).pair[1].col, 5)
})
