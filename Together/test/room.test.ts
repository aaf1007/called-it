import assert from "node:assert/strict"
import test from "node:test"
import sharp from "sharp"
import type { Action, GameOptions, Seat } from "../src/game.ts"
import { backdrop } from "../src/room/cottage.ts"
import { svg } from "../src/room/draw.ts"
import { furnishing, furnishings, furnitureTransform } from "../src/room/furniture.ts"
import { roomGames } from "../src/room/index.ts"
import { keepsakeArt, keepsakeDetails } from "../src/room/keepsakes.ts"
import {
  constrain, freshRoom, keepsakeKinds, petName, readView, stage, styles, tasks, trickCue, tricks, withKeepsake,
  type Keepsake, type RoomView,
} from "../src/room/state.ts"
import { trickIcon, trickScene } from "../src/room/tricks.ts"

const [game] = roomGames
const names: GameOptions["names"] = ["Sam's real name", "<img onerror=x>"]

function start(mode: GameOptions["mode"] = "paired", saved: unknown = null, playFor?: GameOptions["playFor"]) {
  const saves: unknown[] = []
  const session = game.create({ mode, saved, names, seed: 50, save: value => saves.push(value), playFor })
  const send = (seat: Seat, action: Action) => {
    assert.equal(session.act(seat, action), true, JSON.stringify(action))
    return session.view(seat)
  }
  function reject(seat: Seat, action: unknown): void {
    const before = session.view(seat)
    const count = saves.length
    assert.equal(session.act(seat, action as Action), false, JSON.stringify(action))
    assert.deepEqual(session.view(seat), before)
    assert.equal(saves.length, count)
  }
  return { session, send, reject, saves }
}

test("Our Place projects both players, keeps each seat independent and exposes no live references", () => {
  assert.deepEqual(roomGames.map(({ id, title }) => [id, title]), [["room", "Our Place"]])
  const { session, send, reject, saves } = start()
  const before = session.view(0)
  assert.equal(before.player, 0)
  assert.deepEqual(session.view(1), { ...before, player: 1 })
  reject("shared", { type: "light", night: true })
  reject(1, { type: "switch", player: 0 })
  const guest = send(1, { type: "move", player: 0, x: 307, y: 405 })
  assert.deepEqual(guest.players[0], before.players[0])
  assert.equal(guest.players[1].x, 307)
  assert.equal(session.view(0).players[1].y, 405)
  guest.players[0].hat = 800
  guest.moods[0] = "silly"
  const snapshot = saves[0] as RoomView
  snapshot.players[1].x = 600
  assert.equal(session.view(0).players[0].hat, 0)
  assert.equal(session.view(0).moods[0], "happy")
  assert.equal(session.view(1).players[1].x, 307)
})

test("hugs, sulking and switching are shared reactions without persisting personal details", () => {
  const { session, send, saves, reject } = start("shared")
  reject(0, { type: "move", x: 63, y: 333 })
  reject("shared", { type: "switch", player: "1" })
  assert.equal(send("shared", { type: "switch", player: 1 }).player, 1)
  const upset = send("shared", { type: "mood", mood: "sulk" })
  assert.deepEqual(upset.moods, ["happy", "sulk"])
  send("shared", { type: "switch", player: 0 })
  const hug = send("shared", { type: "hug", hugging: true })
  assert.equal(hug.hugging, true)
  assert.deepEqual(hug.moods, ["happy", "happy"])
  assert.equal(saves.length, 0)
  assert.equal(send("shared", { type: "move", x: 60, y: 330 }).hugging, false)
  assert.deepEqual(session.view("shared").players[1], upset.players[1])
})

test("matching requests from two phones start one hug and switch the light just once", () => {
  const { send, reject, saves, session } = start()
  reject(0, { type: "hug" })
  reject(1, { type: "light", night: 1 })
  for (const wanted of [true, false]) {
    const hug = { type: "hug", hugging: wanted }
    const light = { type: "light", night: wanted }
    send(0, hug)
    reject(1, hug)
    send(1, light)
    reject(0, light)
    assert.equal(session.view(0).night, wanted)
    assert.equal(session.view(1).hugging, wanted)
  }
  assert.equal(saves.length, 2)
})

test("falling back to one phone retains the guest's character and shuts off the old seats", () => {
  const { session, send, reject } = start()
  send(1, { type: "wear", part: "top", style: 5 })
  send(0, { type: "adopt", name: "Nori", coat: 2 })
  session.share!()
  reject(1, { type: "mood", mood: "dance" })
  const shared = send("shared", { type: "switch", player: 1 })
  assert.equal(shared.players[1].top, 5)
  assert.equal(shared.pet?.name, "Nori")
  assert.equal(send("shared", { type: "care", task: "feed" }).pet?.last?.by, 1)
})

function homeWithBunny(hearts: number) {
  return {
    ...freshRoom(),
    pet: { name: "Miso", coat: 1, hearts, last: hearts ? { by: 0, task: "feed" } : null },
  }
}

for (const [hearts, moves] of [
  [0, ["Hop", "Twirl"]],
  [6, ["Hop", "Twirl", "Twirl"]],
  [18, ["Hop", "Twirl", "Twirl", "Hop"]],
] as const) {
  test(hearts + " hearts gives both phones a turn and the bunny echoes the right moves", () => {
    const home = homeWithBunny(hearts)
    const { session, send, reject, saves } = start("paired", home)
    for (const [turn, move] of moves.entries()) {
      const player = turn % 2 ? 0 : 1
      const action = { type: "trick", turn, move }
      if (turn) {
        reject(player ? 0 : 1, { ...action, player })
        reject(player, { ...action, turn: turn - 1 })
        reject(player, { type: "bunnyHelp", turn })
      }
      if (turn >= 2) reject(player, { ...action, move: "Kiss" })
      const view = send(player, action)
      const routine = view.routine!
      assert.deepEqual(routine, {
        turn: turn + 1, lead: 1, size: moves.length, moves: moves.slice(0, turn + 1), duet: turn > 0,
      })
      assert.deepEqual(trickCue(routine), turn + 1 === moves.length ? null :
        { player: player ? 0 : 1, copy: turn ? moves[turn + 1] : undefined })
      assert.deepEqual(readView(JSON.parse(JSON.stringify(view))), view)
      assert.deepEqual(session.view(0).routine, session.view(1).routine)
      assert.deepEqual(view.pet, home.pet)
      routine.moves.length = 0
      assert.equal(session.view(player).routine?.moves.length, turn + 1)
      reject(player, action)
    }
    assert.equal(saves.length, 0)
    reject(1, { type: "trick", turn: 0, move: "Hop" })
    const again = send(0, { type: "trick", turn: moves.length, move: "Kiss" })
    assert.deepEqual(again.routine?.moves, ["Kiss"])
    assert.equal(again.routine?.duet, false)
    assert.equal(again.routine?.lead, 0)
    send(1, { type: "light", night: true })
    assert.deepEqual(saves, [{ ...home, night: true }])
    assert.equal(start("paired", again).session.view(1).routine, undefined)
  })
}

test("a bunny can fill in without claiming a duet, granting points or waiting for a timeout", () => {
  const { send, reject, saves } = start("paired", homeWithBunny(5))
  reject(1, { type: "bunnyHelp", turn: 0 })
  send(1, { type: "trick", turn: 0, move: "Kiss" })
  reject(1, { type: "bunnyHelp", turn: 1, move: "Twirl" })
  const done = send(1, { type: "bunnyHelp", turn: 1 })
  assert.deepEqual(done.routine, { turn: 2, lead: 1, size: 2, moves: ["Kiss", "Hop"], duet: false })
  reject(0, { type: "trick", turn: 1, move: "Twirl" })
  reject(1, { type: "bunnyHelp", turn: 2 })
  assert.equal(saves.length, 0)
  send(1, { type: "trick", turn: 2, move: "Hop" })
  const grown = send(1, { type: "care", task: "play" })
  assert.equal(grown.pet?.hearts, 7)
  assert.equal(grown.routine?.size, 2)
  assert.equal(saves.length, 1)
  assert.deepEqual(saves[0], { ...freshRoom(), pet: grown.pet })
  assert.deepEqual(send(1, { type: "bunnyHelp", turn: 3 }).routine?.moves, ["Hop", "Twirl"])
  assert.equal(send(0, { type: "trick", turn: 4, move: "Hop" }).routine?.size, 3)
  send(1, { type: "trick", turn: 5, move: "Kiss" })
  assert.deepEqual(send(1, { type: "bunnyHelp", turn: 6 }).routine?.moves, ["Hop", "Kiss", "Kiss"])
})

test("sharing one phone mid-trick preserves the cue and leaves the care character alone", () => {
  const { session, send, reject } = start("paired", homeWithBunny(18))
  const first = send(0, { type: "trick", turn: 0, move: "Twirl" })
  session.share!()
  assert.deepEqual(session.view("shared").routine, first.routine)
  const response = { type: "trick", turn: 1, move: "Kiss" }
  reject(1, response)
  reject(0, response)
  reject("shared", { type: "bunnyHelp", turn: 1 })
  assert.equal(send("shared", response).player, 0)
  reject("shared", response)
  send("shared", { type: "switch", player: 1 })
  reject("shared", { type: "trick", turn: 2, move: "Hop" })
  assert.equal(send("shared", { type: "trick", turn: 2, move: "Kiss" }).player, 1)
  const finish = send("shared", { type: "trick", turn: 3, move: "Twirl" })
  assert.equal(finish.routine?.duet, true)
  assert.equal(trickCue(finish.routine), null)
  assert.equal(send("shared", { type: "trick", turn: 4, move: "Hop" }).routine?.lead, 1)
  assert.equal(send("shared", { type: "care", task: "feed" }).pet?.hearts, 20)
})

test("trick actions are bounded, cannot forge the other player and expire across reset and adoption", () => {
  const { send, reject } = start()
  const move = { type: "trick", turn: 0, move: "Twirl" }
  reject(1, move)
  const adopt = { type: "adopt", name: "Miso", coat: 1 }
  send(1, adopt)
  for (const turn of [undefined, null, false, "0", NaN, Infinity, 0.1, 1, -1, [], {}]) reject(1, { ...move, turn })
  for (const value of [undefined, null, "hop", "constructor", "x".repeat(500), ["Hop"], 1, {}]) {
    reject(1, { ...move, move: value })
  }
  const first = send(1, { ...move, player: 0, size: 999, duet: true, moves: ["Kiss", "Hop"] })
  assert.deepEqual(first.routine, { turn: 1, lead: 1, size: 2, moves: ["Twirl"], duet: false })
  reject(1, { ...move, turn: 1, player: 0 })
  send(0, { type: "reset", confirm: true })
  const fresh = send(0, adopt)
  assert.equal(trickCue(fresh.routine), null)
  reject(1, move)
  reject(1, { ...move, turn: 1 })
  send(1, { ...move, turn: fresh.routine!.turn })
})

test("guest projections discard malformed tricks and rebuild only valid moves and fields", () => {
  const home = homeWithBunny(18)
  const routine = { turn: 3, lead: 0, size: 4, moves: ["Hop", "Kiss", "Kiss"], duet: true }
  assert.deepEqual(readView({ ...home, routine: { ...routine, secret: "private" } }).routine, routine)
  assert.equal(readView({ ...freshRoom(), routine }).routine, undefined)
  assert.equal(readView({ ...homeWithBunny(0), routine }).routine, undefined)
  for (const bad of [
    { turn: 0 }, { turn: 1 }, { turn: 3.5 }, { turn: 1e20 }, { lead: "1" }, { duet: 1 }, { size: 1 },
    { size: 5 }, { moves: null }, { moves: ["Hop"] }, { moves: ["<img>", "Hop"] },
    { moves: ["Kiss", "Hop", "Kiss"] }, { moves: Array(500).fill("Kiss") },
  ]) assert.equal(readView({ ...home, routine: { ...routine, ...bad } }).routine, undefined)
})

test("the three poses and the duet finale reflect the bunny, last care and framed keepsake", () => {
  const { pet, players } = readView(homeWithBunny(18))
  assert.ok(pet)
  const icons = new Set(tricks.map(move => trickIcon(pet, move)))
  assert.equal(icons.size, 3)
  const routine = { turn: 4, size: 4, lead: 0, moves: ["Kiss", "Hop", "Hop", "Kiss"], duet: true } as const
  const scenes = new Set<string>()
  for (const kind of keepsakeKinds) {
    for (const task of tasks) {
      const scene = trickScene({ ...pet, last: { by: 1, task } }, { ...routine, moves: [...routine.moves] }, players, kind)
      assert.ok(scene.includes(keepsakeArt(kind)))
      assert.equal(scene.match(/op-duet-heart/g)?.length, 2)
      assert.doesNotMatch(scene, /undefined|NaN|Infinity|<script/)
      scenes.add(scene)
    }
  }
  assert.equal(scenes.size, keepsakeKinds.length * tasks.length)
  const solo = trickScene(pet, { ...routine, moves: [...routine.moves], duet: false }, players, "star")
  assert.ok(!solo.includes(keepsakeArt("star")))
  assert.doesNotMatch(solo, /op-duet-heart/)
})

test("even the tallest plants and shelf ornaments leave the frame clear without moving the base", async () => {
  for (const item of ["Plant", "Shelf"] as const) {
    const point = constrain(item, 344, 0)
    for (const [style, name] of styles[item].entries()) {
      const position = furnitureTransform(item, style, point)
      assert.ok(position.startsWith(`translate(344 ${point.y})`))
      assert.equal(furnitureTransform(item, style, { x: 76, y: point.y }), `translate(76 ${point.y})`)
      // Rasterize just the rectangle occupied by the wall frame and its shadow.
      const wall = svg("308 76 73 71", `<g transform="${position}">${furnishing(item, style)}</g>`)
      const alpha = await sharp(Buffer.from(wall)).ensureAlpha().extractChannel("alpha").raw().toBuffer()
      assert.ok(alpha.every(value => value === 0), name)
    }
  }
})

for (const mode of ["paired", "shared"] as const) {
  test(mode + " play grows the pet, rewards partners and unlocks matching hats across sessions", () => {
    const { send, reject, saves } = start(mode)
    const a = mode === "paired" ? 0 : "shared"
    const b = mode === "paired" ? 1 : "shared"
    reject(a, { type: "care", task: "feed" })
    reject(a, { type: "wear", part: "hat", style: 4 })
    const welcome = send(a, { type: "adopt", name: "  Fêve  ", coat: 1 })
    assert.equal(welcome.pet?.name, "Fêve")
    assert.equal(stage(welcome.pet!.hearts), 0)
    reject(b, { type: "adopt", name: "New", coat: 0 })
    assert.equal(send(a, { type: "care", task: "feed" }).pet?.hearts, 1)
    reject(a, { type: "care", task: "feed" })
    assert.equal(send(a, { type: "care", task: "play" }).pet?.hearts, 2)
    for (let i = 1; i <= 8; i++) {
      const id = i % 2
      if (mode === "shared") send("shared", { type: "switch", player: id })
      const progress = send(id ? b : a, { type: "care", task: "pet" })
      assert.equal(progress.pet?.hearts, 2 + 2 * i)
      if (i === 2) {
        assert.equal(stage(progress.pet!.hearts), 1)
        send(a, { type: "wear", part: "hat", style: 4 })
        reject(a, { type: "wear", part: "hat", style: 5 })
      }
    }
    const grown = send(a, { type: "wear", part: "hat", style: 5 })
    assert.equal(stage(grown.pet!.hearts), 2)
    send(a, { type: "wear", part: "top", style: 2 })
    const matching = send(a, { type: "match" })
    assert.deepEqual(matching.players.map(p => [p.top, p.hat]), [[2, 5], [2, 5]])
    assert.notEqual(matching.players[0].x, matching.players[1].x)
    const renamed = send(a, { type: "rename", name: "豆豆" })
    const reopened = start(mode, JSON.parse(JSON.stringify(saves.at(-1))))
    assert.deepEqual(reopened.session.view(a), renamed)
    reopened.reject(a, { type: "care", task: "pet" })
  })
}

test("furniture, light, placements and clothing survive a JSON save without copying inputs", () => {
  const { session, send, saves } = start()
  for (const item of Object.keys(styles)) send(0, { type: "decorate", item, style: 2 })
  send(1, { type: "place", item: "Plant", x: 340, y: 300 })
  send(0, { type: "place", item: "Shelf", x: 67, y: 310 })
  send(1, { type: "place", item: "Sofa", x: 219, y: 295 })
  send(0, { type: "place", item: "Rug", x: 175, y: 356 })
  send(1, { type: "wear", part: "hat", style: 3, secret: names[0] })
  send(0, { type: "light", night: true })
  const raw = JSON.stringify(saves.at(-1))
  for (const value of [...names, "secret", "moods", "hugging"]) assert.ok(!raw.includes(value))
  const saved = JSON.parse(raw)
  const restored = start("paired", saved)
  saved.layout.Plant.x = 0
  assert.deepEqual(restored.session.view(1), session.view(1))
  assert.equal(restored.session.view(0).night, true)
  assert.equal(restored.saves.length, 0)
})

test("version 1 homes acquire exactly two collection fields and keep their progress on the first award", () => {
  const legacy = {
    version: 1, night: true,
    decor: { Wall: 2, Floor: 3, Rug: 2, Sofa: 1, Plant: 4, Shelf: 3 },
    layout: { ...freshRoom().layout, Plant: { x: 65, y: 301 } },
    players: [{ x: 91, y: 365, top: 3, hat: 4 }, { x: 245, y: 343, top: 2, hat: 1 }],
    pet: { name: "Clover", coat: 2, hearts: 7, last: { by: 1, task: "feed" } },
  }
  const { session, saves } = start("paired", legacy)
  assert.deepEqual(session.view(1), { ...legacy, keepsakes: [], displayed: null, player: 1, moods: ["happy", "happy"], hugging: false })
  assert.equal(saves.length, 0)
  const earned = withKeepsake({ ...legacy, answers: ["private"], moods: ["love", "nap"] }, "basket")
  assert.deepEqual(earned, { ...legacy, keepsakes: ["basket"], displayed: "basket" })
  assert.deepEqual(withKeepsake(undefined, "popcorn"), { ...freshRoom(), keepsakes: ["popcorn"], displayed: "popcorn" })
})

test("all six souvenirs are earned only once and a later award never replaces the chosen picture", () => {
  let room = freshRoom()
  const earned: Keepsake[] = ["heart", "basket", "lantern", "star", "balloon", "popcorn"]
  for (const [index, kind] of earned.entries()) {
    const previous = structuredClone(room)
    const next = withKeepsake(room, kind)
    assert.ok(next)
    assert.deepEqual(room, previous)
    assert.deepEqual(next.keepsakes, earned.slice(0, index + 1))
    assert.equal(next.displayed, index < 2 ? "heart" : "basket")
    assert.equal(withKeepsake(next, kind), null)
    room = next
    if (index === 1) room.displayed = "basket"
  }
  assert.deepEqual(readView(room).keepsakes, earned)
  assert.equal(withKeepsake({ ...room, keepsakes: ["star"], displayed: null }, "heart")?.displayed, null)
  for (const invalid of ["STAR", "constructor", "__proto__", "coin", ["star"], 0, {}, null]) {
    assert.equal(withKeepsake(null, invalid as Keepsake), null)
  }
})

test("all six locked keepsakes offer their activity and need a separate start on a shared phone", () => {
  const destinations = {
    balloon: ["climb", "Skyward Tails"], basket: ["crossing", "Picnic Crossing"],
    lantern: ["lights", "Glow Patrol"], heart: ["silly", "Silly Five"],
    star: ["show", "The Five-Minute Show"], popcorn: ["movie", "Movie Night"],
  }
  for (const kind of keepsakeKinds) {
    const detail = keepsakeDetails[kind]
    assert.deepEqual([detail.id, detail.game], destinations[kind])
    const started: Keepsake[] = []
    const { send, reject, saves } = start("shared", null, prize => started.push(prize))
    send("shared", { type: "switch", player: 1 })
    const first = send("shared", { type: "invite", kind, turn: 0 })
    assert.deepEqual(first.invitations, { turn: 1, pending: { kind, by: 1 } })
    reject("shared", { type: "cancelInvite", kind, turn: 1 })
    reject(0, { type: "acceptInvite", kind, turn: 1 })
    send("shared", { type: "declineInvite", kind, turn: 1 })
    send("shared", { type: "invite", kind, turn: 2 })
    reject("shared", { type: "acceptInvite", kind, turn: 1 })
    assert.deepEqual(started, [])
    const accept = { type: "acceptInvite", kind, turn: 3 }
    const confirmed = send("shared", accept)
    assert.deepEqual(started, [kind])
    assert.deepEqual(confirmed.invitations, { turn: 4 })
    assert.deepEqual(confirmed.keepsakes, [])
    assert.equal(confirmed.displayed, null)
    reject("shared", accept)
    reject("shared", { type: "display", kind })
    assert.deepEqual(started, [kind])
    assert.deepEqual(saves, [])
  }
})

for (const [sender, partner] of [[0, 1], [1, 0]] as const) {
  test("only player " + partner + " can accept or decline an invitation from player " + sender, () => {
    const started: Keepsake[] = []
    const home = withKeepsake(homeWithBunny(6), "lantern")!
    const { send, reject, session, saves } = start("paired", home, kind => started.push(kind))
    const invite = { type: "invite", kind: "basket", turn: 0 }
    const accept = { type: "acceptInvite", kind: "basket", turn: 1 }
    reject(partner, accept)
    reject(sender, { ...invite, kind: "lantern" })
    const view = send(sender, invite)
    assert.deepEqual(view.invitations, { turn: 1, pending: { kind: "basket", by: sender } })
    assert.deepEqual(readView(JSON.parse(JSON.stringify(view))), view)
    view.invitations!.pending!.by = partner
    assert.equal(session.view(partner).invitations?.pending?.by, sender)
    reject(sender, invite)
    reject(partner, { ...invite, turn: 1, kind: "star" })
    reject(sender, accept)
    reject(sender, { ...accept, type: "declineInvite" })
    reject(partner, { ...accept, type: "cancelInvite" })
    reject(partner, { ...accept, kind: "heart" })
    reject(partner, { type: "display", kind: "basket" })
    send(partner, { ...accept, type: "declineInvite" })
    reject(sender, invite)
    send(sender, { ...invite, turn: 2 })
    reject(partner, accept)
    send(sender, { ...accept, type: "cancelInvite", turn: 3 })
    reject(partner, { ...accept, turn: 3 })
    send(sender, { ...invite, turn: 4 })
    assert.deepEqual(started, [])
    const confirmed = send(partner, { ...accept, turn: 5 })
    reject(partner, { ...accept, turn: 5 })
    assert.deepEqual(started, ["basket"])
    assert.equal(confirmed.invitations?.pending, undefined)
    assert.deepEqual(confirmed.pet, home.pet)
    assert.deepEqual(confirmed.keepsakes, ["lantern"])
    assert.equal(confirmed.displayed, "lantern")
    assert.deepEqual(saves, [])
  })
}

test("invitations stay out of saves and expire across disconnect, sharing and reset", () => {
  const home = withKeepsake(homeWithBunny(6), "heart")!
  const invite = { type: "invite", kind: "star", turn: 0 }
  const accept = { type: "acceptInvite", kind: "star", turn: 1 }
  const unexpectedStart = () => assert.fail("expired invitation started a game")
  for (const change of ["disconnect", "share", "reset"] as const) {
    const { send, reject, session, saves } = start("paired", home, unexpectedStart)
    const pending = send(1, invite)
    send(0, { type: "light", night: true })
    assert.deepEqual(saves, [{ ...home, night: true }])
    assert.deepEqual(start("paired", pending, unexpectedStart).session.view(1).invitations, { turn: 0 })
    reject(1, { type: "reset", confirm: true })
    if (change === "disconnect") session.partnerLeft!()
    if (change === "share") session.share!()
    if (change === "reset") send(0, { type: "reset", confirm: true })
    const seat = change === "share" ? "shared" : 0
    const current = session.view(seat)
    assert.deepEqual(current.invitations, { turn: 2 })
    assert.deepEqual(current.keepsakes, change === "reset" ? [] : home.keepsakes)
    reject(seat, invite)
    reject(seat, accept)
    send(seat, { ...invite, turn: 2 })
    reject(change === "share" ? "shared" : 1, accept)
  }
})

test("invitation actions and projections reject forged seats, turns and prizes", () => {
  const invite = { type: "invite", kind: "balloon", turn: 0 }
  start().reject(1, invite)
  const { send, reject } = start("paired", null, () => assert.fail("forged start"))
  const invalid = [undefined, null, false, [], {}, "0", -1, 1.5, NaN, Infinity, 1e20]
  reject("shared", invite)
  reject(1, { ...invite, by: 0 })
  for (const turn of invalid) reject(1, { ...invite, turn })
  for (const kind of [...invalid, "constructor", "Balloon", ["balloon"]]) reject(1, { ...invite, kind })
  const view = send(1, invite)
  const accept = { ...invite, type: "acceptInvite", turn: 1 }
  for (const turn of [...invalid, "1"]) reject(0, { ...accept, turn })
  reject(0, { ...accept, id: "movie" })
  reject(1, { ...accept, player: 0 })
  reject("shared", accept)
  const pending = { kind: "balloon", by: 1 }
  const project = (invitations: unknown) => readView({ ...view, invitations }).invitations
  assert.deepEqual(project({ turn: 1, pending: { ...pending, name: names[1] }, extra: true }), { turn: 1, pending })
  for (const turn of [...invalid, 0]) assert.equal(project({ turn, pending }), undefined)
  for (const bad of [null, false, { ...pending, by: "1" }, { ...pending, kind: "__proto__" }]) {
    assert.equal(project({ turn: 1, pending: bad }), undefined)
  }
  assert.equal(readView({ ...view, keepsakes: ["balloon"] }).invitations, undefined)
})

for (const mode of ["paired", "shared"] as const) {
  test(mode + " players can display earned items but cannot grant themselves a keepsake", () => {
    const room = withKeepsake(withKeepsake(null, "heart"), "star")!
    const { session, send, reject, saves } = start(mode, room)
    const a = mode === "paired" ? 0 : "shared"
    const b = mode === "paired" ? 1 : "shared"
    reject(a, { type: "display", kind: "heart" })
    reject(a, { type: "display", kind: "lantern" })
    if (mode === "shared") send("shared", { type: "switch", player: 1 })
    reject(b, { type: "earn", kind: "balloon" })
    for (const kind of ["balloon", "__proto__", 1, null, ["star"], {}, "Star"]) {
      reject(b, { type: "display", kind, keepsakes: ["balloon"], player: 0 })
    }
    const guest = send(b, { type: "display", kind: "star", keepsakes: ["basket"], secret: "private" })
    assert.deepEqual(saves[0], { ...room, displayed: "star" })
    assert.equal(session.view(a).displayed, "star")
    guest.keepsakes.push("lantern")
    reject(b, { type: "display", kind: "lantern" })
    if (mode === "shared") send("shared", { type: "switch", player: 0 })
    send(a, { type: "display", kind: "heart" })
    assert.equal(session.view(b).displayed, "heart")
    assert.deepEqual(start(mode, JSON.parse(JSON.stringify(saves.at(-1)))).session.view(b), session.view(b))
    assert.equal(saves.length, 2)
  })
}

test("host saves and guest views discard duplicate, unknown and unearned display values", () => {
  const raw = {
    version: 1, player: 1, keepsakes: ["star", "star", names[1], null, "Star", ["basket"], "popcorn", "constructor"],
    displayed: "lantern",
  }
  const guest = readView(raw)
  assert.deepEqual(guest.keepsakes, ["star", "popcorn"])
  assert.equal(guest.displayed, null)
  assert.deepEqual(start("paired", raw).session.view(1), guest)
  assert.equal(readView({ ...raw, displayed: "popcorn" }).displayed, "popcorn")
  assert.equal(readView({ ...raw, displayed: ["star"] }).displayed, null)
  assert.deepEqual(readView({ ...raw, keepsakes: "lantern" }), start().session.view(1))
  assert.deepEqual(withKeepsake(raw, "basket"), { ...freshRoom(), keepsakes: ["star", "popcorn", "basket"], displayed: null })
})

test("only a confirmed host reset clears the room and its keepsakes", () => {
  const { send, reject, saves } = start("paired", withKeepsake(null, "lantern"))
  send(1, { type: "adopt", name: "Miso", coat: 0 })
  send(1, { type: "hug", hugging: true })
  send(0, { type: "light", night: true })
  reject(1, { type: "reset", confirm: true })
  reject(0, { type: "reset" })
  const cleared = send(0, { type: "reset", confirm: true })
  assert.deepEqual(saves.at(-1), freshRoom())
  assert.deepEqual(cleared, start().session.view(0))
})

test("malformed actions never change state or write to storage", () => {
  const { reject, send } = start()
  for (const action of [
    null, [], undefined, 0, true, "move", {}, { type: null }, { type: "constructor" },
    { type: "move", x: NaN, y: 326 }, { type: "move", x: 111, y: Infinity },
    { type: "move", x: "54", y: 335 }, { type: "move", x: -1, y: 358 },
    { type: "move", x: 80, y: 55 }, { type: "move", x: 80.2, y: 390 },
    { type: "mood", mood: "<script>" }, { type: "mood", mood: ["sulk"] },
    { type: "wear", part: "hat", style: -1 }, { type: "wear", part: "x", style: 3 },
    { type: "wear", part: "top", style: "1" }, { type: "wear", part: "hat", style: 9999 },
    { type: "decorate", item: "__proto__", style: 1 }, { type: "decorate", item: "Wall", style: -2 },
    { type: "place", item: "Wall", x: 187, y: 250 }, { type: "place", item: "Shelf", x: 900, y: 322 },
    { type: "adopt", name: "Pip", coat: {} }, { type: "adopt", name: "Pip", coat: 10 },
    { type: "care", task: "play" }, { type: "reset", confirm: "yes" },
  ]) reject(0, action)
  send(1, { type: "adopt", name: "Pip", coat: 0 })
  reject(0, { type: "care", task: "wash" })
  reject(1, { type: "rename", name: "Pip" })
})

test("pet names normalize Unicode and reject markup, control characters and excessive length", () => {
  const { send, reject } = start()
  const invalid = ["", "   ", "Q".repeat(17), "A\u202ex", "A\u0000B", "<img src=x>", "A&x;", "A\nB", 77, {}, null]
  for (const name of invalid) reject(1, { type: "adopt", name, coat: 1 })
  assert.equal(petName("  Fe\u0300ve d’or "), "Fève d’or")
  send(0, { type: "adopt", name: "Flopsy-2", coat: 1 })
  for (const name of invalid) reject(1, { type: "rename", name })
})

test("untrusted saves and received projections are rebuilt from a bounded allowlist", () => {
  const corrupt = {
    version: 1, night: "yes", secret: "hidden", player: -1, hugging: 2,
    players: [{ x: 240, y: 347, hat: 5, top: 999 }, ["garbage"]],
    moods: [names[1], "love"], decor: { Floor: 2, Sofa: -7 }, layout: { Sofa: { x: -500, y: false } },
    pet: { name: names[1], coat: 1, hearts: 40, last: { by: 1, task: "feed" } },
  }
  const { session } = start("paired", corrupt)
  const view = session.view(0)
  assert.equal(view.decor.Floor, 2)
  assert.equal(view.decor.Sofa, 0)
  assert.equal(view.pet, null)
  assert.deepEqual(view.players[0], { x: 240, y: 347, hat: 0, top: 0 })
  assert.equal(view.night, false)
  const received = readView(corrupt)
  assert.deepEqual(received, { ...view, moods: ["happy", "love"] })
  assert.ok(!JSON.stringify(received).includes("hidden"))
  assert.deepEqual(readView(JSON.parse(JSON.stringify(received))), received)
  for (const data of [null, [], false, { version: 0 }, { version: 1, layout: "bad", players: [null, 42] }]) {
    assert.deepEqual(start("paired", data).session.view(0), start().session.view(0))
  }
})

test("the art and pointer geometry cover every room variant without invalid SVG coordinates", () => {
  assert.deepEqual(constrain("player", 500, -3), { x: 346, y: 318 })
  assert.deepEqual(constrain("Rug", 32, 374.6), { x: 155, y: 375 })
  const view = start().session.view(0)
  const prints = new Set<string>()
  for (const kind of keepsakeKinds) {
    const art = keepsakeArt(kind)
    const illustration = backdrop({ ...view, keepsakes: [kind], displayed: kind })
    assert.ok(illustration.includes(art))
    assert.doesNotMatch(art, /undefined|NaN|Infinity|<script/)
    prints.add(art)
  }
  assert.equal(prints.size, 6)
  for (const name of Object.keys(styles) as (keyof typeof styles)[]) {
    const variants = new Set<string>()
    for (const style of styles[name].keys()) {
      const next = { ...view, decor: { ...view.decor, [name]: style } }
      const illustration = backdrop(next) + furnishings(next)
      assert.doesNotMatch(illustration, /undefined|NaN|Infinity|<script/)
      variants.add(illustration)
    }
    assert.equal(variants.size, styles[name].length)
  }
})
