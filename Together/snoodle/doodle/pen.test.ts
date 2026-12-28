import { feature } from "./server.ts"
import assert from "node:assert/strict"
import test from "node:test"
import { game, delayedPen } from "./fixture.ts"
import { penQueue } from "./pen.ts"
import { invitation } from "./screens.ts"

for (const phase of ["turn", "live"]) {
  for (const legacy of [true, false]) {
    test(`${legacy ? "legacy" : "current"} ${phase} pens can draw before recovery is acknowledged`, async () => {
      const g = game()
      if (phase === "live") g.live()
      const before = g.see(1)
      const old = { pen: 1, points: [[0, 1]], offset: 0, end: false, ...(legacy ? {} : { lineId: "old" }) }
      g.act(0, "draw", old)
      const { pen, commands, receive } = delayedPen(g)
      pen.recover()
      pen.recover()
      assert.equal(commands.length, 1)
      assert.equal(pen.start(8, 1, [0.5, 0.5]), true)
      pen.move(8, [1, 0])
      pen.end(8)
      await receive()
      assert.deepEqual(g.see(0).drawing[0].points, old.points)
      if (phase === "live") {
        await receive()
        // The interrupted gesture has the right colour, offset and even revision.
        g.reject(0, g.action(0, "draw", { ...old, offset: 1, end: true }))
      }
      await receive()
      assert.equal(commands.length, 0)
      assert.equal(pen.busy(), false)
      assert.equal(g.see(0).active[0], null)
      assert.deepEqual(g.see(0).drawing.map((line) => line.points), [old.points, [[0.5, 0.5], [1, 0]]])
      assert.deepEqual(g.drafts[0]?.drawing, g.see(0).drawing)
      if (phase === "turn") assert.deepEqual(g.see(1), before)
      else assert.deepEqual(g.see(1).drawing, g.see(0).drawing)
      g.act(0, "undo")
      assert.deepEqual(g.see(0).drawing.map((line) => line.points), [old.points])
      g.reject(1, g.action(1, "undo"))
      pen.destroy()
    })
  }
}

test("the idle deadline winning a recovery race does not drop the next gesture", async () => {
  const g = game()
  g.live()
  g.act(0, "draw", { pen: 1, offset: 0, points: [[0, 1]], end: false, lineId: "old" })
  const { pen, commands, receive } = delayedPen(g)
  pen.recover()
  assert.ok(pen.start(1, 1, [0.5, 0.5]))
  g.context.now += 12_000
  assert.equal(feature.tick!(g.state, g.context), true)
  const stale = commands.shift()!
  g.reject(0, stale.payload)
  stale.resolve(false)
  await Promise.resolve()
  assert.ok(pen.held(1))
  await receive()
  assert.ok(pen.move(1, [1, 1]))
  pen.end(1)
  await receive()
  assert.deepEqual(g.see(1).drawing.map((stroke) => stroke.points), [[[0, 1]], [[0.5, 0.5], [1, 1]]])
  assert.equal(pen.busy(), false)
  pen.destroy()
})

test("a ready-to-hang action cannot frame a withdrawn line or race into a private turn", () => {
  const g = game()
  g.live()
  g.draw(0)
  g.draw(1)
  const frame = g.action(0, "frame")
  assert.equal(g.see(0).canFrame, true)
  g.act(1, "undo")
  g.reject(0, frame)
  g.act(1, "redo")
  g.act(1, "leave")
  g.draw(0)
  g.reject(0, frame)
  assert.equal(g.see(1).drawing.length, 2)
  assert.equal(g.see(0).drawing.length, 3)
  assert.equal(g.memories.length, 0)
})

test("recovering a private pen during an invitation still requires explicit consent for the finished line", async () => {
  const g = game()
  g.act(0, "draw", { pen: 1, points: [[0, 0]], offset: 0, end: false, lineId: "secret" })
  g.act(1, "invite", { share: false })
  const id = g.see(0).invite!.id
  const stale = g.action(0, "join", { id, share: false })
  const { pen, receive } = delayedPen(g)
  pen.recover()
  await receive()
  g.reject(0, stale)
  g.reject(0, g.action(0, "join", { id, share: false }))
  assert.equal(g.see(0).hasDraft, true)
  assert.match(invitation({ ...g.context, seat: 0, view: g.see(0) }, false), /Share my lines/)
  assert.deepEqual(g.see(1).drawing, [])
  g.act(0, "decline", { id })
  assert.deepEqual(g.see(1).drawing, [])
  assert.deepEqual(g.drafts[0]?.drawing, g.see(0).drawing)
  pen.destroy()
})

test("delayed acknowledgements preserve the tail of each gesture across navigation", async () => {
  const { context, see, live, send } = game()
  live()
  const commands: unknown[] = []
  const releases: ((ok: boolean) => void)[] = []
  const pen = penQueue(
    {
      get current() {
        return { ...context, seat: 0 as const, view: see(0) }
      },
      send(payload) {
        commands.push(payload)
        return new Promise((resolve) => releases.push(resolve))
      },
    },
    () => assert.fail("A destroyed paper should not receive updates"),
  )
  assert.equal(pen.start(0, 1, [0.5, 0.5]), true)
  assert.equal(pen.start(1, 2, [0.2, 0.2]), false)
  assert.equal(commands.length, 1)
  for (let i = 0; i < 310; i++) pen.move(0, [i % 2, 0.7])
  assert.equal(pen.preview()[0].points.length, 311)
  pen.end(0)
  assert.equal(pen.start(1, 2, [0, 1]), true)
  pen.end(1)
  pen.destroy()
  for (const [i, payload] of commands.entries()) {
    send(0, payload)
    releases[i](true)
    await Promise.resolve()
  }
  assert.equal(see(1).active[0], null)
  assert.equal(see(1).drawing.length, 2)
  assert.equal(see(1).drawing[0].points.length, 311)
  assert.deepEqual(see(1).drawing[1].points, [[0, 1]])
})
