import assert from "node:assert/strict"
import test from "node:test"
import { gameIds, Refusal, type Memory, type Mutation, type Seat, type Snapshot } from "../core.ts"
import { animal, duo } from "../art.ts"
import { choices, prices, travelSeconds, type Choice, type Slot } from "./catalog.ts"
import { awards, finds, upholstery } from "./decor.ts"
import { page, type Panel } from "./panels.ts"
import { feature, setSofa, type View } from "./server.ts"
import { homeScene } from "./view.ts"
import { homes } from "../life/home.ts"

const start = Date.UTC(2026, 0, 31, 12)

function apartment() {
  const charges: number[] = []
  const rewards: string[] = []
  const ctx: Mutation = {
    now: start, day: "2026-01-31", week: "2026-01-26", startedAt: start, mode: "paired",
    names: ["A", "B"], characters: [0, 1], looks: [0, 0], hearts: 20, stamps: [], memories: [],
    spend(amount) {
      if (amount > this.hearts) throw new Refusal()
      this.hearts -= amount
      charges.push(amount)
    },
    reward(key, amount) {
      assert.equal(rewards.includes(key), false)
      rewards.push(key)
      this.hearts += amount
      return true
    },
    finishGame: () => assert.fail(), deliver: () => assert.fail(),
    remember: () => assert.fail(), saveOwn: () => assert.fail(),
  }
  const state = feature.initial(ctx)
  const read = (seat: Seat) => feature.project(state, seat, ctx)
  const snapshot = (seat: Seat): Snapshot<View> => ({ ...ctx, seat, view: read(seat) })
  const hero = (seat: Seat) => homeScene(snapshot(seat))
  const screen = (seat: Seat, panel: Panel, inspect: Choice | null = null) =>
    page(snapshot(seat), { panel, inspect, celebrate: false, learned: false }, ctx.now)
  function send(seat: Seat, input: unknown): void {
    feature.apply(state, seat, input, ctx)
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state)
  }
  function reject(seat: Seat, input: unknown): void {
    const current = () => ({ state, hearts: ctx.hearts, charges, rewards })
    const before = structuredClone(current())
    assert.throws(() => send(seat, input), Refusal)
    assert.deepEqual(current(), before)
  }
  function preview(seat: Seat, slot: Slot, index: Choice): number {
    send(seat, { type: "preview", slot, index, version: read(seat).versions[slot] })
    const draft = read(seat).preview
    assert.ok(draft)
    return draft.id
  }
  function install(seat: Seat, slot: Slot, index: Choice): void {
    send(seat, { type: "apply", id: preview(seat, slot, index) })
  }
  function quote(seat: Seat, index: Choice) {
    const id = preview(seat, "garland", index)
    const price = prices[index]
    send(seat, { type: "quote", id, price })
    return { type: "confirm", id, price }
  }
  return { state, ctx, charges, rewards, read, hero, screen, send, reject, preview, install, quote }
}

function memory(kind: Memory["kind"], title: string, id = title): Memory {
  return { id, version: 1, at: start, kept: [false, false], kind, title }
}

test("move-in uses the approved palette, no sample memories, gifts or balance", () => {
  const { state, read, ctx, screen, hero } = apartment()
  assert.deepEqual(read(0).room, { sofa: 0, rug: 0, frame: null, garland: null, find: null, milestone: null })
  assert.deepEqual(read(0).owned, [false, false, false])
  assert.deepEqual(read(0).found, [false, false, false])
  assert.equal(read(0).preview, null)
  assert.equal(read(0).trained, false)
  assert.match(screen(0, "frame"), /data-apt="doodle"/)
  assert.match(screen(0, "frame", 1), /data-apt="dates"/)
  assert.doesNotMatch(screen(0, "frame"), /Movie picnic|Mia|Sam/)
  ctx.hearts = 2
  assert.match(screen(1, "garland"), /Shop, 2 shared hearts/)
  for (const [color, choice] of [["mint", 1], ["lilac", 2], ["peach", 0], ["blue", 2]] as const) {
    setSofa(state, color)
    assert.equal(read(1).room.sofa, choice)
    assert.ok(hero(0).includes(upholstery[choice][1]))
  }
})

test("separate previews survive a round trip and home always shows the shared room", () => {
  const { ctx, read, state, send, screen, reject, hero, preview } = apartment()
  const original = hero(0)
  const otherView = read(1)
  const id = preview(0, "sofa", 1)
  assert.deepEqual(read(1), otherView)
  assert.ok(screen(0, "sofa").includes(upholstery[1][1]))
  assert.ok(screen(1, "sofa").includes(upholstery[0][1]))
  assert.equal(hero(0), original)
  assert.equal(hero(1), original)
  assert.deepEqual(feature.project(JSON.parse(JSON.stringify(state)), 0, ctx), read(0))
  reject(1, { type: "apply", id })
  reject(1, { type: "cancel", id })
  const rug = preview(1, "rug", 2)
  send(1, { type: "apply", id: rug })
  assert.equal(read(0).preview?.changed, false)
  send(0, { type: "apply", id })
  assert.equal(read(1).room.sofa, 1)
  assert.equal(read(0).room.rug, 2)
  assert.equal(hero(0), hero(1))
  assert.notEqual(hero(0), original)
  const snapshot = read(0)
  snapshot.room.sofa = 2
  assert.equal(read(1).room.sofa, 1)
})

test("cancel, replace, stale revision and changes away and back cannot overwrite a partner", () => {
  const { preview, install, send, read, reject, screen } = apartment()
  const canceled = preview(0, "sofa", 2)
  send(0, { type: "cancel", id: canceled })
  reject(0, { type: "apply", id: canceled })
  const old = preview(0, "sofa", 2)
  const current = preview(0, "sofa", 1)
  reject(0, { type: "cancel", id: old })
  reject(0, { type: "apply", id: old })
  install(1, "sofa", 2)
  install(1, "sofa", 0)
  assert.equal(read(0).preview?.changed, true)
  assert.match(screen(0, "sofa"), /Refresh preview/)
  reject(0, { type: "apply", id: current })
  reject(0, { type: "preview", slot: "sofa", index: 2, version: 0 })
  install(0, "sofa", 1)
  assert.equal(read(1).room.sofa, 1)
})

test("prices come from the catalog, with an explicit private review before charging", () => {
  const { ctx, read, send, reject, preview, screen, charges } = apartment()
  const untouched = read(1)
  const id = preview(0, "garland", 1)
  reject(0, { type: "apply", id })
  reject(0, { type: "confirm", id, price: 15 })
  reject(0, { type: "quote", id, price: -1 })
  reject(0, { type: "quote", id, price: 10 })
  send(0, { type: "quote", id, price: 15 })
  assert.match(screen(0, "garland"), /Confirm · 15 hearts/)
  assert.match(screen(0, "garland"), /balance will be 5 hearts/)
  assert.deepEqual(read(1), untouched)
  assert.deepEqual(charges, [])
  reject(0, { type: "confirm", id, price: 1 })
  reject(1, { type: "confirm", id, price: 15 })
  ctx.hearts = 14
  reject(0, { type: "confirm", id, price: 15 })
  assert.match(screen(0, "garland"), /Play a daily game/)
  send(0, { type: "cancel", id })
  ctx.hearts = 20
  reject(0, { type: "confirm", id, price: 15 })
  assert.deepEqual(charges, [])
})

for (const index of choices) {
  test("either seat can buy garland " + index + " once, even with concurrent confirmations and retries", () => {
    const { charges, ctx, send, read, quote, install, reject } = apartment()
    ctx.hearts = 30
    const first = quote(0, index)
    const second = quote(1, index)
    send(1, second)
    send(0, first)
    send(1, second)
    assert.equal(ctx.hearts, 30 - prices[index])
    assert.equal(read(0).owned[index], true)
    assert.equal(read(1).room.garland, index)
    assert.equal(read(0).preview, null)
    const removal = { type: "remove", slot: "garland", version: read(0).versions.garland }
    send(0, removal)
    send(1, second)
    assert.equal(read(0).room.garland, null)
    install(0, "garland", index)
    reject(1, removal)
    assert.deepEqual(charges, [prices[index]])
  })
}

test("a concurrent different purchase invalidates the old quote before any charge", () => {
  const { charges, ctx, send, quote, reject, screen } = apartment()
  ctx.hearts = 60
  const a = quote(0, 0)
  const b = quote(1, 2)
  send(1, b)
  reject(0, a)
  assert.deepEqual(charges, [25])
  assert.match(screen(0, "garland"), /Refresh preview/)
  send(0, quote(0, 0))
  assert.deepEqual(charges, [25, 10])
})

test("a refused spend leaves the quote intact, and a completed week promises no replay rewards", () => {
  const { ctx, read, quote, reject, screen } = apartment()
  const purchase = quote(0, 0)
  ctx.spend = () => { throw new Refusal() }
  reject(0, purchase)
  assert.equal(read(0).preview?.price, 10)
  assert.equal(read(1).owned[0], false)
  ctx.hearts = 0
  ctx.stamps = [...gameIds]
  assert.match(screen(0, "garland"), /New game rewards next week/)
  assert.doesNotMatch(screen(0, "garland"), /Play a daily game/)
})

test("only the partner can finish the current Hop. The first earns a frame without disturbing a preview", () => {
  const { ctx, read, preview, screen, send, reject, install, rewards } = apartment()
  ctx.mode = "local"
  const id = preview(0, "sofa", 2)
  const before = read(0).preview
  send(1, { type: "hop", id: 0 })
  reject(0, { type: "stop", id: 1 })
  reject(1, { type: "highFive", id: 1 })
  reject(0, { type: "explore", trail: 0 })
  assert.match(screen(1, "clover"), /data-apt="handoff"/)
  send(1, { type: "stop", id: 1 })
  reject(1, { type: "hop", id: 0 })
  send(1, { type: "hop", id: 1 })
  reject(0, { type: "highFive", id: 1 })
  assert.match(screen(0, "sofa"), /High five with B/)
  send(0, { type: "highFive", id: 2 })
  reject(0, { type: "highFive", id: 2 })
  assert.deepEqual(read(0).preview, before)
  assert.match(screen(0, "sofa"), /Use Lilac sofa/)
  send(0, { type: "apply", id })
  assert.equal(read(1).trained, true)
  install(1, "frame", 2)
  assert.equal(read(0).room.frame, 2)
  send(0, { type: "hop", id: 2 })
  send(1, { type: "highFive", id: 3 })
  assert.equal(ctx.hearts, 25)
  assert.equal(rewards.length, 1)
})

test("care, lighting and the weekly crown appear in both scenes, with the right hats for reversed seats", () => {
  const { ctx, hero, screen, send, read, reject } = apartment()
  ctx.characters = [1, 0]
  ctx.looks = [5, 3]
  assert.ok(hero(0).includes(duo([3, 5], "open")))
  assert.ok(hero(0).includes(animal(0, "open", 3)))
  assert.ok(hero(0).includes(animal(1, "happy", 5)))
  assert.match(hero(0), /viewBox="0 0 390 320"/)
  assert.doesNotMatch(hero(0), /<button|data-apt=|onclick=/)
  for (const index of choices) {
    const before = hero(0)
    send(index === 1 ? 0 : 1, { type: "care", index })
    assert.equal(read(0).care, index)
    assert.notEqual(hero(0), before)
    assert.equal(hero(0), hero(1))
  }
  const light = { type: "light", night: true, version: 0 }
  send(1, light)
  reject(0, light)
  assert.match(hero(0), /#4e4e99/)
  ctx.stamps = ["shop", "stars", "pairs", "pairs"]
  const noCrown = hero(1)
  assert.match(screen(1, "clover"), /3 of 4 games/)
  ctx.stamps.push("sketch")
  assert.notEqual(hero(0), noCrown)
  assert.match(screen(1, "clover"), /earned a crown/)
  ctx.stamps = []
  assert.equal(hero(1), noCrown)
})

test("all trails use the server deadline. Either partner can open and place the find after returning", () => {
  const { ctx, send, read, screen, install, hero, reject, charges, rewards } = apartment()
  for (const trail of choices) {
    const start = ctx.now
    send(0, { type: "explore", trail })
    assert.deepEqual(read(1).trip, { trail, returnsAt: start + travelSeconds[trail] * 1000 })
    reject(1, { type: "hop", id: 0 })
    reject(1, { type: "care", index: 2 })
    reject(1, { type: "explore", trail })
    reject(1, { type: "unpack", trail, returnsAt: 0 })
    ctx.now = start + travelSeconds[trail] * 1000 - 1
    reject(1, { type: "unpack", trail })
    assert.match(screen(1, "find"), /Back in 1 second\./)
    assert.doesNotMatch(screen(0, "clover"), /data-apt="unpack"/)
    ctx.now++
    assert.match(screen(0, "find"), /data-apt="unpack"/)
    reject(1, { type: "unpack", trail: (trail + 1) % 3 })
    send(1, { type: "unpack", trail })
    reject(0, { type: "unpack", trail })
    reject(1, { type: "explore", trail })
    assert.equal(read(0).found[trail], true)
    assert.notEqual(read(0).room.find, trail)
    install(0, "find", trail)
    assert.ok(hero(1).includes(finds[trail]))
  }
  assert.deepEqual(charges, [])
  assert.deepEqual(rewards, [])
})

test("calendar month, 100 days and one year unlock separate exclusive decorations", () => {
  const { ctx, send, read, install, hero, reject } = apartment()
  ctx.hearts = 1000
  const dates = [Date.UTC(2026, 1, 28), Date.UTC(2026, 0, 31) + 100 * 86_400_000, Date.UTC(2027, 0, 31)]
  for (const index of choices) {
    ctx.now = dates[index] - 1
    ctx.day = new Date(ctx.now).toISOString().slice(0,10)
    const draft = { type: "preview", slot: "milestone", index, version: read(1).versions.milestone }
    reject(1, draft)
    assert.equal(read(0).milestones[index], false)
    ctx.now++
    ctx.day = new Date(ctx.now).toISOString().slice(0,10)
    assert.equal(read(1).milestones[index], true)
    send(0, draft)
    reject(0, { type: "quote", id: read(0).preview?.id, price: 10 })
    install(1, "milestone", index)
    assert.ok(hero(0).includes(awards[index]))
    assert.equal(ctx.hearts, 1000)
  }
  ctx.startedAt = Date.UTC(2024, 1, 29)
  ctx.now = Date.UTC(2025, 1, 28)
  ctx.day = "2025-02-28"
  assert.equal(read(0).milestones[2], true)
})

test("a milestone publishes once on an idle home and a clock correction cannot take it away", () => {
  const { ctx, state, read, install } = apartment()
  assert.equal(feature.tick?.(state, ctx), false)
  ctx.now = Date.UTC(2026, 1, 28, 12)
  ctx.day = "2026-02-28"
  assert.equal(feature.tick?.(state, ctx), true)
  assert.equal(feature.tick?.(state, ctx), false)
  ctx.now--
  ctx.day = "2026-02-27"
  assert.equal(feature.tick?.(state, ctx), false)
  assert.equal(read(0).milestones[0], true)
  install(1, "milestone", 0)
})

test("a late Vancouver move-in keeps its local anniversary across daylight saving and recovery", () => {
  const engine = homes({ apartment:feature })
  const room = engine.create({name:"Sam",character:0,sofa:"mint",zone:"America/Vancouver",
    pick:null,surprise:null},"Kim","paired",Date.parse("2026-03-01T07:57:00Z"))
  delete room.startedOn
  engine.tick(room,Date.parse("2026-03-28T06:59:59Z"))
  assert.equal(room.startedOn,"2026-02-28")
  const before = Date.parse("2026-03-28T06:59:59Z")
  const replacement = engine.replace(room,1,"Kim",before)
  const gifts = (now:number) => {
    engine.tick(replacement,now)
    return (engine.project(replacement,0,now).features.apartment as View).milestones
  }
  assert.deepEqual(gifts(before),[false,false,false])
  assert.deepEqual(gifts(before+1000),[true,false,false])
})

test("frames track newest shared artwork and dates, excluding sketches and private text", () => {
  const { ctx, screen, preview, install, read, reject, hero } = apartment()
  const a = memory("doodle", "First picture")
  a.drawing = [{ color: "#aabbcc", width: 0.02, points: [[0, 0], [0.5, 0.25], [1, 1]] }]
  const b = memory("date", "Movie picnic")
  b.text = "Secret mission"
  ctx.memories.push(b, a)
  const draft = preview(1, "frame", 0)
  const next = memory("doodle", 'A <picture> & "us"')
  next.drawing = [
    { color: "#abc123", width: 0.025, points: [[0.5, 0.25], [1, 1]] },
    { color: "#decafe", width: 0.01, points: [[0.5, 0.5]] },
    { color: 'red"/><script>', width: 0.01, points: [[0, 0]] },
  ]
  ctx.memories.unshift(memory("sketch", "Never frame this"), next)
  reject(1, { type: "apply", id: draft })
  assert.equal(read(1).preview?.changed, true)
  install(1, "frame", 0)
  assert.match(hero(0), /d="M160 68L320 272".*stroke="#abc123" stroke-width="8"/)
  assert.match(hero(0), /cx="160" cy="136" rx="1.6" ry="1.6" fill="#decafe"/)
  assert.doesNotMatch(hero(0), /<script>|#aabbcc|Movie picnic|Never frame this|Secret mission/)
  assert.match(screen(1, "frame"), /A &lt;picture&gt; &amp; &quot;us&quot;/)
  ctx.memories.unshift({ ...a, title: "New drawing", version: 2 })
  assert.match(hero(0), /#aabbcc/)
  assert.doesNotMatch(hero(0), /#abc123/)
  const date = preview(0, "frame", 1)
  b.version++
  reject(0, { type: "apply", id: date })
  install(1, "frame", 1)
  assert.match(hero(0), /Movie picnic/)
  ctx.memories.unshift(memory("date", "Sunset stroll"))
  assert.match(hero(0), /Sunset stroll/)
  assert.doesNotMatch(screen(0, "frame"), /Movie picnic|Secret mission|Never frame this/)
})

test("invalid payloads and locked decorations are refused without partial state changes", () => {
  const { reject } = apartment()
  const invalid: unknown[] = [
    null, [], 5, false, "hop", {}, { type: null }, { type: "toString" },
    { type: "preview", slot: "constructor", index: 0, version: 0 },
    { type: "preview", slot: "sofa", index: 1, version: "0" },
    { type: "remove", slot: "sofa", version: 0 },
    { type: "light", night: 0, version: 0 },
    { type: "hop", id: 0, actor: 1 }, { type: "care", index: 0, reward: 50 },
    { type: "confirm", id: null, price: 0 }, { type: "apply", id: 0 },
    { type: "cancel" }, { type: "highFive", id: 0 }, { type: "stop", id: 0 },
  ]
  for (const index of [-1, 3, 0.1, NaN, Infinity, "0", [], {}, true, null, undefined]) {
    invalid.push({ type: "care", index }, { type: "explore", trail: index },
      { type: "preview", slot: "garland", index, version: 0 })
  }
  for (const slot of ["frame", "find", "milestone"]) {
    for (const index of choices) invalid.push({ type: "preview", slot, index, version: 0 })
  }
  for (const input of invalid) reject(0, input)
})
