import test from "node:test"
import assert from "node:assert/strict"
import { gameIds, Refusal, type Stroke } from "../core.ts"
import { draft } from "./choices.ts"
import { catalog, order } from "./catalog.ts"
import { draftQueue } from "./drafts.ts"
import { library, suggestions, type Filters } from "./library.ts"
import { palette, penWidth, seats } from "./puzzles.ts"
import { phone, room } from "./round-fixture.ts"
import { feature } from "./server.ts"

test("an older save adds missing games without replaying a ready flag or clearing an existing draft", () => {
  const r = room()
  r.send(0, "plot", "draft", { value: "Still ours" })
  r.send(0, "bloom", "ready", { ready: true })
  const state = r.state()
  Reflect.deleteProperty(state, "shop")
  Reflect.deleteProperty(state, "stars")
  Reflect.deleteProperty(state.plot, "revisions")
  Reflect.deleteProperty(state.bloom, "readyUntil")
  assert.equal(r.tick(), true)
  assert.equal(r.tick(), false)
  assert.equal(r.read(0).view.plot.mine, "Still ours")
  assert.equal(r.read(1).view.plot.mine, null)
  assert.equal(r.read(0).view.stars.turns.length, 9)
  assert.deepEqual(r.read(1).view.bloom.ready, [false, false])
  assert.equal(r.read(1).view.shop.locked, false)
  Reflect.deleteProperty(state, "bloom")
  assert.equal(r.tick(), true)
  assert.equal(r.read(0).view.bloom.phase, "ready")
  assert.equal(r.tick(), false)
})

test("a waiting partner's race comes first, and shared phones only suggest playable games", () => {
  const filters: Filters = { page: "today", mood: "All", time: "All times", offset: 0 }
  const r = room()
  r.send(1, "shop", "lock", { value: [0, 0] })
  r.send(1, "bloom", "ready", { ready: true })
  assert.equal(suggestions(r.read(0), filters)[0], "bloom")
  r.advance(60_000)
  assert.equal(suggestions(r.read(0), filters)[0], "shop")
  assert.equal(suggestions(room("local").read(0), filters).includes("bloom"), false)
})

test("a late Plot Twist save refreshes a clean remount and invalidates any stale save or seal", async () => {
  const r = room()
  r.send(0, "plot", "draft", { value: "the cake moved" })
  const { client, receive } = phone(r)
  const first = draftQueue(client, "plot")
  const value = "the cake moved and sang to us"
  first.save({ value }, 350)
  first.flush()
  const reopened = draftQueue(client, "plot")
  const stale = { ...reopened.commit(), value: "the cake moved" }
  await receive(() => assert.equal(reopened.sync(), "refresh"))
  assert.equal(draft(client.current).line, value)
  for (const type of ["draft", "lock"]) r.reject(0, "plot", type, stale)
  assert.equal(r.read(1).view.plot.revision, null)
  assert.doesNotMatch(JSON.stringify(r.read(1)), /cake moved/)
  r.send(0, "plot", "lock", { ...reopened.commit(), value })
  assert.equal(r.read(0).view.plot.mine, value)
  assert.equal(r.read(1).view.plot.reveal, null)
})

test("600ms receipts preserve active edits, coalesce draft changes and order the final seal", async () => {
  const r = room()
  const { client, pending, receive } = phone(r)
  const editor = draftQueue(client, "plot")
  editor.save({ value: "a" })
  editor.save({ value: "a tiny" })
  editor.save({ value: "a tiny boat" })
  assert.equal(pending.length, 1)
  await receive(() => assert.equal(editor.sync(), "unchanged"))
  assert.equal(pending.length, 1)
  assert.equal(pending[0].move.value, "a tiny boat")
  const value = "a tiny boat capsized"
  editor.save({ value }, 350)
  const seal = editor.commit()
  await receive(() => assert.equal(editor.sync(), "unchanged"))
  assert.equal(pending.length, 0)
  r.send(0, "plot", "lock", { ...seal, value })
  assert.equal(r.read(0).view.plot.mine, value)
})

test("a concurrent draft leaves active typing alone and cannot be overwritten by a delayed timer", () => {
  const r = room()
  const { client, pending } = phone(r)
  const editor = draftQueue(client, "plot")
  editor.save({ value: "Still typing" }, 350)
  r.send(0, "plot", "draft", { value: "Other phone" })
  client.current = r.read(0)
  assert.equal(editor.sync(), "conflict")
  assert.ok(editor.conflicted)
  editor.flush()
  assert.equal(pending.length, 0)
  assert.equal(r.read(0).view.plot.mine, "Other phone")
  editor.resolve()
  r.send(0, "plot", "lock", { ...editor.commit(), value: "Still typing" })
  assert.equal(r.read(0).view.plot.mine, "Still typing")
})

test("new sketch strokes survive a preceding receipt and a competing draft", async () => {
  const r = room()
  const { client, receive } = phone(r)
  const editor = draftQueue(client, "sketch")
  editor.save({ drawing: [{ color: palette[0], width: penWidth, points: [[0.5, 0.5]] }] })
  editor.beginStroke()
  await receive(() => assert.equal(editor.sync(), "unchanged"))
  r.send(0, "sketch", "draft", { drawing: [] })
  client.current = r.read(0)
  assert.equal(editor.sync(), "conflict")
  assert.deepEqual(r.read(1).view.sketch.drawing, [])
  assert.equal(r.read(1).view.sketch.revision, null)
})

test("the library contains every registered game with an illustration and working filters", () => {
  const { read, page, advance, send } = room()
  assert.deepEqual([...order].sort(), [...gameIds].sort())
  for (const id of order) {
    for (const seat of seats) {
      const html = page(id, seat)
      assert.ok(html.includes(catalog[id].title))
      assert.match(html, /<svg/)
    }
  }
  const filters: Filters = { page: "all", mood: "All", time: "All times", offset: 0 }
  const html = library(read(0), filters)
  for (const id of order) assert.ok(html.includes("open:" + id))
  assert.deepEqual(suggestions(read(0), { ...filters, mood: "Duel", time: "Together" }), ["bloom"])
  assert.deepEqual(suggestions(read(0), { ...filters, time: "Anytime" }).length, 8)
  filters.page = "today"
  const pick = suggestions(read(0), filters)[0]
  assert.notEqual(pick, suggestions(read(1), filters)[0])
  advance(86_400_000)
  assert.notEqual(pick, suggestions(read(0), filters)[0])
  send(0, "shop", "lock", { value: [1, 0] })
  assert.equal(suggestions(read(1), filters)[0], "shop")
  assert.notEqual(suggestions(read(0), filters)[0], "shop")
  const local = room("local")
  assert.match(local.page("bloom", 0), /two paired phones/)
  local.reject(0, "bloom", "ready", { ready: true })
  for (const id of gameIds) if (id !== "bloom") assert.match(local.page(id, 0), /data-game-action="pass"/)
})

test("untrusted requests cannot invent games, award points or advance the wrong round", () => {
  const { reject, state } = room()
  for (const game of ["__proto__", "constructor", "toString", "unknown"])
    assert.throws(() => feature.apply(state(), 0, { game, type: "win" }, {} as never), Refusal)
  for (const value of [null, {}, 42, [], undefined, "shop"])
    assert.throws(() => feature.apply(state(), 0, value, {} as never), Refusal)
  for (const id of gameIds) {
    reject(0, id, "finish", { score: 123 })
    reject(1, id, "replay", { want: true })
    reject(1, id, "lock", { round: 1 })
  }
})

const choices = [
  { id: "shop", first: [0, 1], second: [0, 2], invalid: [[0], [0, 1, 2], [3, 0], [-1, 0], [false, 1]] },
  {
    id: "auction",
    first: [2, 1, 2],
    second: [2, 3, 0],
    invalid: [
      [1, 1, 1],
      [3, 2, 1],
      [0, 1.5, 3.5],
      [6, -1, 0],
    ],
  },
  { id: "radar", first: 98, second: 93, invalid: [-5, 101, NaN, 1.5, "99"] },
  {
    id: "plot",
    first: "Clover <jumped>",
    second: "we ran",
    invalid: ["", " ".repeat(4), "x".repeat(81), {}, ["a"]],
  },
] as const
for (const { id, first, second, invalid } of choices)
  test(id + " seals one choice, reveals both and earns only once per week", () => {
    const { read, send, advance, reject, replay, page } = room("local")
    const hearts = read(0).hearts
    for (const value of invalid) reject(1, id, "lock", { value })
    send(0, id, "draft", { value: first })
    assert.deepEqual(read(0).view[id].mine, first)
    assert.equal(read(1).view[id].mine, null)
    assert.equal(read(1).view[id].started, false)
    send(0, id, "lock", { value: first })
    reject(0, id, "lock", { value: second })
    send(0, id, "edit")
    send(0, id, "lock", { value: first })
    assert.equal(read(1).view[id].reveal, null)
    advance(8 * 60 * 60 * 1000)
    send(1, id, "lock", { value: second })
    assert.deepEqual(read(0).view[id].reveal, [first, second])
    assert.deepEqual(read(1).view[id].reveal, [first, second])
    if (id === "radar") assert.match(page(id, 0), /In sync!/)
    if (id === "auction") assert.match(page(id, 1), /Share/)
    if (id === "plot") assert.match(page(id, 0), /Clover &lt;jumped&gt;/)
    assert.equal(read(0).hearts, hearts + 5)
    reject(1, id, "edit")
    replay(id)
    assert.equal(read(0).view[id].mine, null)
    for (const seat of seats) send(seat, id, "lock", { value: second })
    assert.equal(read(0).hearts, hearts + 5)
    replay(id)
    advance(7 * 86_400_000)
    for (const seat of seats) send(seat, id, "lock", { value: first })
    assert.equal(read(0).hearts, hearts + 10)
  })

test("independent unfinished games, private story drafts and original halves survive switching activities", () => {
  const { send, read, own } = room()
  send(0, "plot", "draft", { value: "Secret opening" })
  assert.doesNotMatch(JSON.stringify(read(1)), /Secret opening/)
  assert.equal(own(0).personal[0].item.text, "Secret opening")
  send(1, "auction", "lock", { value: [1, 3, 1] })
  send(1, "plot", "lock", { value: "Secret ending" })
  assert.doesNotMatch(JSON.stringify(read(0)), /Secret ending/)
  assert.equal(read(0).view.plot.mine, "Secret opening")
  send(0, "plot", "lock", { value: "Final opening" })
  assert.deepEqual(read(1).view.auction.mine, [1, 3, 1])
  assert.match(read(1).memories[0].text!, /Final opening, and then Secret ending/)
  for (const seat of seats) {
    assert.equal(own(seat).personal.length, 1)
    assert.equal(own(seat).personal[0].item.text, seat ? "Secret ending" : "Final opening")
    assert.deepEqual(own(seat).together, [])
  }
})

test("three simultaneous cookie heists guard claims, guesses, doubling, and acknowledgements", () => {
  const { send, reject, read, state, replay } = room()
  for (const heist of [1, 2, 3]) {
    reject(0, "cookies", "claim", { heist, cup: 2 })
    send(0, "cookies", "hide", { heist, cup: 0 })
    send(0, "cookies", "claim", { heist, cup: 1 })
    assert.equal(read(1).view.cookies.hidden, null)
    assert.equal(read(1).view.cookies.claim, null)
    reject(0, "cookies", "guess", { heist, cup: 2, double: true })
    send(1, "cookies", "hide", { heist, cup: 2 })
    send(1, "cookies", "claim", { heist, cup: 2 })
    assert.equal(read(1).view.cookies.claim, 1)
    send(0, "cookies", "guess", { heist, cup: 2, double: true })
    assert.equal(read(1).view.cookies.guess, null)
    assert.equal(read(1).view.cookies.reveal, null)
    reject(1, "cookies", "guess", { heist, cup: 1, double: 1 })
    send(1, "cookies", "guess", { heist, cup: 1, double: true })
    assert.deepEqual(read(1).view.cookies.reveal?.hidden, [0, 2])
    assert.deepEqual(state().cookies.scores, [heist * 3, 0])
    if (heist === 3) break
    send(0, "cookies", "next", { heist })
    assert.ok(read(1).view.cookies.reveal)
    send(1, "cookies", "next", { heist })
    reject(1, "cookies", "hide", { heist, cup: 0 })
  }
  replay("cookies")
  assert.deepEqual(state().cookies.scores, [0, 0])
})

test("only the writer can judge Tiny Signals, even when the guess was wrong", () => {
  const { send, reject, read, own, replay } = room()
  const value = "Last train to Portland"
  for (const clues of [
    [-1, 0, 1],
    [4, 4, 1],
    [0, 2],
    [1, 2, 12],
  ])
    reject(0, "signals", "send", { value, clues })
  send(0, "signals", "draft", { value, clues: [1, 3] })
  assert.deepEqual(read(1).view.signals.clues, [])
  send(0, "signals", "send", { value, clues: [1, 3, 8] })
  assert.deepEqual(read(1).view.signals.clues, [1, 3, 8])
  assert.doesNotMatch(JSON.stringify(read(1)), /Portland/)
  reject(0, "signals", "guess", { value })
  send(1, "signals", "draft", { value: "Summer camp" })
  assert.doesNotMatch(JSON.stringify(read(0)), /Summer camp/)
  send(1, "signals", "guess", { value: "Winter camp" })
  assert.equal(read(0).view.signals.guess, "Winter camp")
  assert.doesNotMatch(JSON.stringify(read(1)), /Portland/)
  reject(1, "signals", "judge", { correct: true })
  send(0, "signals", "judge", { correct: false })
  assert.equal(read(1).view.signals.phrase, value)
  assert.equal(own(1).personal[0].item.text, "Winter camp")
  assert.equal(own(0).personal[0].item.text, value)
  replay("signals")
  reject(0, "signals", "send", { value, clues: [1, 3, 8] })
})

test("a sketch stays private until sent, the word stays secret until guessed", () => {
  const { send, reject, read, own, replay } = room()
  const line: Stroke = {
    points: [
      [0, 0.1],
      [0.8, 0.4],
    ],
    color: palette[0],
    width: penWidth,
  }
  const word = read(0).view.sketch.word
  const bad = [
    [line, line, line, line],
    [],
    [null],
    [{ ...line, width: 2 }],
    [{ ...line, color: "<svg>" }],
    ...[[[-0.1, 0.5]], [[0, NaN]], [[1, 2]], [[0.5]], [], Array(257).fill([0.3, 0.3])].map((points) => [
      { ...line, points },
    ]),
  ]
  for (const drawing of bad) reject(0, "sketch", "send", { drawing })
  send(0, "sketch", "draft", { drawing: [line] })
  assert.deepEqual(own(0).personal[0].item.drawing, [line])
  assert.deepEqual(read(1).view.sketch.drawing, [])
  assert.deepEqual(read(1).view.sketch.options, [])
  send(0, "sketch", "send", { drawing: [line, line, line] })
  const visible = read(1).view.sketch
  assert.equal(visible.word, null)
  assert.equal(visible.drawing.length, 3)
  assert.equal(new Set(visible.options).size, 4)
  reject(0, "sketch", "guess", { option: 0 })
  reject(1, "sketch", "guess", { option: 4 })
  send(1, "sketch", "guess", { option: visible.options.findIndex((o) => o !== word) })
  assert.equal(read(1).view.sketch.word, word)
  assert.equal(own(0).personal.length, 1)
  assert.equal(own(0).personal[0].item.drawing?.length, 3)
  assert.equal(own(1).personal[0].item.drawing, undefined)
  assert.equal(read(1).memories[0].kind, "sketch")
  replay("sketch")
  assert.notEqual(read(1).view.sketch.word, word)
  assert.equal(read(0).view.sketch.word, null)
})

test("four different finishes unlock the crown, later games still earn hearts and the next week starts fresh", () => {
  const { send, read, advance } = room()
  const quest = () => library(read(1), { page: "quest", mood: "All", time: "All times", offset: 0 })
  const initial = read(0).hearts
  for (const [index, { id, first, second }] of choices.entries()) {
    send(0, id, "lock", { value: first })
    assert.match(quest(), /Finish 4 different games/)
    send(1, id, "lock", { value: second })
    assert.equal(read(0).stamps.length, index + 1)
  }
  assert.match(quest(), /Unlocked for Clover/)
  send(0, "signals", "send", { value: "An afternoon at the beach", clues: [3, 4, 5] })
  send(1, "signals", "guess", { value: "Our concert" })
  send(0, "signals", "judge", { correct: false })
  assert.equal(read(1).hearts, initial + 25)
  assert.match(quest(), /4 of 4 stamps/)
  advance(7 * 86_400_000)
  assert.match(quest(), /0 of 4 stamps/)
  assert.equal(read(1).hearts, initial + 25)
})
