import assert from "node:assert/strict"
import test from "node:test"
import { game, delayedPen } from "./fixture.ts"
import { Refusal, type Seat } from "../core.ts"
import { feature } from "./server.ts"
import { controls, prompt } from "./screens.ts"
import { batchSize, palette } from "./ink.ts"

function fill(g: ReturnType<typeof game>, seat: Seat, limit: "marks" | "points") {
  for (let i = 0; i < 160 && g.see(seat).room; i++) {
    const count = limit === "marks" ? 1 : Math.min(batchSize, g.see(seat).room)
    g.act(seat, "draw", { pen: seat, offset: 0, end: true, points: Array(count).fill([seat, 1]) })
  }
  assert.equal(g.see(seat).room, 0)
}

for (const limit of ["marks", "points"] as const) {
  test(`a live artist out of ${limit} can pass an empty private turn to the partner who has yet to draw`, () => {
    const g = game()
    g.live()
    fill(g, 0, limit)
    g.act(1, "leave")
    const full = g.see(0)
    assert.equal(full.turn, 0)
    assert.equal(full.hasDraft, false)
    assert.equal(full.canUndo, false)
    assert.equal(full.canFrame, false)
    assert.equal(full.canPass, true)
    assert.match(prompt({ ...g.context, seat: 0, view: full }), /Pass to Sam/)
    assert.match(controls({ ...g.context, seat: 0, view: full }), /data-doodle-action="pass"/)
    g.reject(0, g.action(0, "frame"))
    g.reject(0, g.action(0, "draw", { pen: 0, offset: 0, end: true, points: [[0, 0]] }))
    const pass = g.action(0, "pass")
    g.send(0, pass)
    g.reject(0, pass)
    assert.equal(g.see(1).turn, 1)
    assert.equal(g.see(1).canPass, false)
    g.reject(1, g.action(1, "pass"))
    assert.deepEqual(g.see(1).drawing, full.drawing)
    g.draw(1)
    g.act(1, "frame")
    assert.deepEqual(g.memories[0].parts?.[0]?.drawing, full.drawing)
    assert.equal(g.memories[0].parts?.[1]?.drawing?.length, 1)
    g.act(1, "another")
    assert.ok(g.see(0).room > 0)
  })
}

test("both artists out of ink can hang the picture after returning to turns", () => {
  const g = game()
  g.live()
  fill(g, 0, "marks")
  fill(g, 1, "marks")
  g.act(1, "leave")
  const view = g.see(0)
  assert.equal(view.canPass, false)
  assert.equal(view.canFrame, true)
  const markup = controls({ ...g.context, seat: 0, view })
  assert.match(markup, /data-doodle-action="frame" class="primary"/)
  assert.doesNotMatch(markup, /data-doodle-action="pass"/)
  g.act(0, "frame")
  assert.equal(g.memories[0].item.drawing?.length, 320)
})

test("an interrupted final mark closes on reconnect and reserves no extra marks for the queue", async () => {
  const g = game()
  for (let i = 0; i < 159; i++) g.draw(0)
  const { pen, commands, receive } = delayedPen(g)
  assert.equal(pen.start(0, 1, [0, 0]), true)
  pen.end(0)
  assert.equal(pen.start(1, 2, [1, 0]), false)
  assert.equal(commands.length, 1)
  await receive()
  pen.destroy()
  g.act(0, "undo")
  g.act(0, "draw", { pen: 0, offset: 0, points: [[0, 1]], end: false })
  const resumed = delayedPen(g)
  assert.equal(resumed.pen.start(2, 0, [1, 0]), false)
  await resumed.receive()
  assert.equal(g.see(0).room, 0)
  assert.equal(g.see(0).canPass, true)
  assert.equal(g.see(0).canUndo, true)
  g.act(0, "pass")
  assert.equal(g.see(1).turn, 1)
  resumed.pen.destroy()
})

test("malformed drawing payloads, unsupported seats and stale turns have no effects", () => {
  const { state, see, context, action, reject, act, draw } = game()
  for (const seat of [-1, 2, 0.5, "0", null] as unknown as Seat[]) {
    reject(seat, action(0, "pass"))
    assert.throws(() => feature.project(state, seat, context), Refusal)
  }
  const valid = { pen: 0, points: [[0, 1]], offset: 0, end: true }
  for (const params of [
    { pen: palette.length },
    { pen: -1 },
    { pen: 1.2 },
    { pen: "red" },
    { pen: "<script>" },
    { end: 1 },
    { end: null },
    { offset: 1 },
    { offset: -1 },
    { lineId: "" },
    { lineId: "x".repeat(65) },
    { lineId: 2 },
    { points: [] },
    { points: "M0,0" },
    { points: [null] },
    { points: [[1]] },
    { points: [[1, 2, 3]] },
    { points: [[1, -0.1]] },
    { points: [[1.1, 1]] },
    { points: [[NaN, 0]] },
    { points: [[0, Infinity]] },
    { points: [["0", 0]] },
    { points: Array(1000).fill([0, 1]) },
  ])
    reject(0, action(0, "draw", { ...valid, ...params }))
  for (const bad of [
    null,
    "pass",
    {},
    [],
    action(0, "unknown"),
    action(0, "stamp", { stamp: "wrong" }),
    action(0, "leave"),
    action(0, "another"),
  ])
    reject(0, bad)
  for (const text of [null, 1, "x".repeat(1000)]) reject(1, action(1, "hint", { text }))
  const stale = action(0, "draw", valid)
  draw(0)
  act(0, "pass")
  draw(1)
  act(1, "pass")
  reject(0, stale)
  assert.deepEqual(JSON.parse(JSON.stringify(see(0))), see(0))
})
