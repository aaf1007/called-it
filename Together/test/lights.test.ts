import assert from "node:assert/strict"
import test from "node:test"
import type { Action, GameOptions, GameSession, Player, Seat } from "../src/game.ts"
import { layout } from "../src/nights/lights-art.ts"
import { lights, type LightsView } from "../src/nights/lights.ts"

const options: GameOptions = { mode: "shared", seed: 0, names: ["Fern", "Ivy"], saved: null, save() {} }
type Game = GameSession<LightsView>

function act(game: Game, type: string, to?: number, seat: Seat = "shared"): LightsView {
  const { token } = game.view(seat)
  assert.ok(game.act(seat, { type, to, token }), `${seat} could not ${type} ${to ?? ""}`)
  return game.view(seat)
}

function follow(game: Game, path: number[]): LightsView {
  for (const to of path) act(game, "move", to)
  return game.view("shared")
}

// Reconstruct the legal choices from the actual hop history, independently of
// the game's bit mask, adjacency calculation and hint search.
function possible(pond: string, positions: number[], player: Player, visited: Set<number>): number[] {
  const other = positions[1 - player]
  const here = positions[player]
  const done = [...pond].every((tile, i) => !["*", "s", "m"].includes(tile) || visited.has(i))
  const targets: number[] = []
  for (let i = 0; i < pond.length; i++) {
    const distance = Math.abs(i % 5 - here % 5) + Math.abs(Math.floor(i / 5) - Math.floor(here / 5))
    if (distance !== 1 || pond[i] === "-") continue
    if (i === other ? done : !visited.has(i) && pond[i] !== (player === 0 ? "m" : "s")) targets.push(i)
  }
  return targets
}

for (const mode of ["paired", "shared"] as const) {
  test("Glow Patrol · " + mode + " partners can finish all gardens and all four replay layouts", () => {
    const saves: unknown[] = []
    const game = lights.create({ ...options, mode, seed: mode === "shared" ? 0 : 0xffffffff, save: data => saves.push(data) })
    const boards = new Set<string>()
    assert.equal(lights.id, "lights")
    assert.equal(lights.title, "Glow Patrol")
    assert.equal(game.view(0).count, 12)
    for (let replay = 0; replay < 4; replay++) {
      for (let level = 1; level <= 12; level++) {
        let state = game.view(mode === "shared" ? "shared" : 0)
        assert.equal(state.level, level)
        assert.equal(state.turn, level % 2 ? 0 : 1)
        assert.equal(state.hops, 0)
        assert.equal(state.closed, 0)
        assert.match(state.pond, /^[-.*sm]{25}$/)
        assert.ok(state.pond.includes("*"))
        assert.equal(state.pond.includes("s") && state.pond.includes("m"), level >= 6)
        const key = state.pond + state.flies.join(",")
        assert.ok(!boards.has(key), "repeat layout for " + state.name)
        boards.add(key)
        const { spots, size } = layout(state.pond)
        assert.ok(size * 290 / 400 >= 44, "pads fit small phones")
        for (const [i, spot] of spots) {
          assert.notEqual(state.pond[i], "-")
          assert.ok(spot.x >= size / 2 && spot.x + size / 2 <= 400)
          assert.ok(spot.y >= 120 + size / 2 && spot.y + size / 2 < 560)
        }

        const positions = [...state.flies]
        const visited = new Set(positions)
        let player = state.turn
        let hops = 0
        while (positions[0] !== positions[1]) {
          assert.equal(state.phase, "playing", state.name)
          assert.equal(state.turn, player)
          assert.equal(state.hops, hops)
          assert.deepEqual(state.flies, positions)
          assert.deepEqual(JSON.parse(JSON.stringify(state)), state)
          assert.deepEqual(game.view(1), state)
          const seat = mode === "shared" ? "shared" : player
          const legal = possible(state.pond, positions, player, visited)
          assert.deepEqual([...state.moves].sort((a, b) => a - b), legal)
          const { hint, token } = act(game, "hint", undefined, seat)
          assert.ok(typeof hint === "number" && legal.includes(hint), state.name)
          assert.equal(game.act(seat, { type: "hint", token }), false)
          const move = { type: "move", to: hint, token }
          assert.equal(game.act(player === 0 ? 1 : 0, move), false)
          assert.equal(game.act(seat, move), true)
          assert.equal(game.act(seat, move), false)
          positions[player] = hint
          visited.add(hint)
          player = player ? 0 : 1
          state = game.view(seat)
          assert.equal(state.hint, null)
          assert.ok(++hops < 25)
        }
        assert.equal(state.phase, "won")
        assert.deepEqual(state.moves, [])
        assert.deepEqual(state.flies, positions)
        assert.equal(state.hops, hops)
        if (level === 1) assert.equal(hops, 4)
        if (level === 12) assert.equal(hops, 20)
        assert.equal(saves.length, replay * 12 + level)
        assert.deepEqual(saves.at(-1), { nextGarden: level % 12 + 1 })
        const seat = mode === "shared" ? "shared" : state.turn
        const last = level === state.count
        for (const type of ["move", "undo", "retry", "hint", last ? "next" : "again"]) {
          assert.equal(game.act(seat, { type, token: state.token, to: 1 }), false)
        }
        act(game, last ? "again" : "next", undefined, seat)
        assert.equal(game.act(seat, { type: last ? "again" : "next", token: state.token }), false)
      }
    }
  })
}

test("Glow Patrol rejects forged moves, skipping, stale tokens, the wrong seat and wrong turn controls", () => {
  const game = lights.create({ ...options, mode: "paired" })
  const before = game.view(0)
  const move = { type: "move", token: before.token, to: 1 }
  for (const seat of [1, "shared", 2, "0", null] as Seat[]) assert.equal(game.act(seat, move), false)
  for (const to of [-1, 0, 2, 6, 12, 25, 33, NaN, Infinity, 1.2, "1", [1], null, {}, true]) {
    assert.equal(game.act(0, { ...move, to }), false)
  }
  for (const action of [null, {}, { type: "move", to: 1 }, { ...move, token: "0" }, { ...move, token: 1 }] as Action[]) {
    assert.equal(game.act(0, action), false)
  }
  for (const type of ["undo", "retry", "next", "again", "solved"]) assert.equal(game.act(0, { ...move, type }), false)
  assert.deepEqual(before, game.view(0))
  const snapshot = game.view(1)
  snapshot.moves.push(12)
  snapshot.flies[0] = 11
  assert.deepEqual(before, game.view(0))
  const after = act(game, "move", 1, 0)
  for (const type of ["move", "hint", "undo", "retry"]) {
    assert.equal(game.act(0, { type, token: after.token, to: 11, player: 1 }), false)
  }
  assert.deepEqual(game.view(1), after)
  const undone = act(game, "undo", undefined, 1)
  assert.deepEqual(undone, { ...before, token: after.token + 1 })
  assert.equal(game.act(0, move), false)
})

test("Glow Patrol blocks early meetings, spent leaves and dead ends, and recovers with undo or retry", () => {
  const game = lights.create(options)
  const start = game.view("shared")
  const wrong = act(game, "move", 5)
  assert.equal(act(game, "hint").hint, "undo")
  const recovered = act(game, "undo")
  assert.deepEqual(recovered, { ...start, token: wrong.token + 2 })
  const fork = follow(game, [5, 11])
  assert.equal(game.act("shared", { type: "move", token: fork.token, to: 0 }), false)
  const blocked = act(game, "move", 6)
  assert.equal(blocked.phase, "blocked")
  assert.deepEqual(blocked.moves, [])
  assert.equal(game.act("shared", { type: "move", token: blocked.token, to: 6 }), false)
  assert.equal(game.act("shared", { type: "hint", token: blocked.token }), false)
  assert.deepEqual(act(game, "undo"), { ...fork, token: blocked.token + 1 })
  const fresh = act(game, "retry")
  assert.deepEqual(fresh, { ...start, token: blocked.token + 2 })
  assert.equal(follow(game, [1, 11, 6, 6]).phase, "won")
})

test("Glow Patrol reserves closed sun and moon buds for their own firefly and allows a reunion after opening", () => {
  const game = lights.create({ ...options, saved: { nextGarden: 7 } })
  const gold = follow(game, [10, 3, 11, 2])
  assert.equal(gold.turn, 0)
  assert.equal(gold.pond[12], "m")
  assert.equal(game.act("shared", { type: "move", to: 12, token: gold.token }), false)
  const lavender = act(game, "move", 6)
  assert.equal(lavender.turn, 1)
  assert.equal(lavender.pond[1], "s")
  assert.equal(game.act("shared", { type: "move", to: 1, token: lavender.token }), false)
  const reunion = lights.create({ ...options, saved: { nextGarden: 9 } })
  const state = follow(reunion, [5, 13, 10, 8, 15, 3, 16, 2, 17, 7, 12, 6, 11])
  assert.equal(state.pond[11], "s")
  assert.equal(state.turn, 1)
  assert.equal(act(reunion, "move", 11).phase, "won")
})

test("Glow Patrol keeps the turn, hints and history when two phones become one", () => {
  const game = lights.create({ ...options, mode: "paired" })
  act(game, "move", 1, 0)
  const guest = act(game, "hint", undefined, 1)
  assert.equal(guest.turn, 1)
  assert.equal(guest.hint, 11)
  game.share!()
  const shared = game.view("shared")
  assert.deepEqual(shared, { ...guest, token: guest.token + 1 })
  assert.equal(game.act("shared", { type: "move", to: 11, token: guest.token }), false)
  for (const seat of [0, 1] as const) assert.equal(game.act(seat, { type: "move", to: 11, token: shared.token }), false)
  assert.equal(act(game, "undo").turn, 0)
  assert.equal(follow(game, [1, 11, 6, 6]).phase, "won")
})

test("Glow Patrol accepts only valid local garden progress", () => {
  for (const saved of [false, 5, {}, ...[0, -1, 1.3, 13, "6", NaN, {}].map(nextGarden => ({ nextGarden }))]) {
    assert.equal(lights.create({ ...options, saved }).view(0).level, 1)
  }
})
