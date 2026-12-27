import test from "node:test"
import assert from "node:assert/strict"
import {Refusal, gameIds, type Creation, type Pair} from "../core.ts"
import {archive, finishGame, keep, own, remember, reward, shelf, spend} from "./shelf.ts"

const parts: Pair<Creation> = [
  {kind:"story", title:"My opening", text:"At the seashore"},
  {kind:"story", title:"My ending", text:"we adopted an otter."},
]
const full: Creation = {kind:"story", title:"Our day", text:parts.map(p => p.text).join(" ")}

for (const decisions of [[true,false],[false,true],[false,false],[true,true]]) {
  test("unlink resolves the latest choices " + decisions, () => {
    const state = shelf("2026-12-21")
    remember(state, 0, "story", full, parts)
    keep(state, 1, "story", 1, true)
    for (const seat of [0,1] as const) keep(state, seat, "story", 1, decisions[seat])
    const left = archive(state, 0)
    const right = archive(state, 1)
    assert.deepEqual(left.together, decisions.every(Boolean) ? [full] : [])
    assert.deepEqual(right.together, left.together)
    assert.deepEqual(left.personal.map(p => p.item), [parts[0]])
    assert.deepEqual(right.personal.map(p => p.item), [parts[1]])
    left.together.length = 0
    assert.equal(right.together.length, Number(decisions.every(Boolean)))
  })
}
test("edits invalidate approvals, while duplicate events do not", () => {
  const state = shelf("2026-12-21")
  remember(state, 0, "d", full)
  keep(state, 1, "d", 1, true)
  remember(state, 1, "d", {...full})
  assert.deepEqual(state.memories[0].kept,[false,true])
  remember(state, 2, "d", {...full,title:"Changed"})
  assert.deepEqual(state.memories[0].kept,[false,false])
  assert.throws(() => keep(state, 1, "d", 1, true), Refusal)
  assert.throws(() => keep(state, 1, "d", 2, "yes"), Refusal)
  own(state, 0, "draft", parts[0], 3)
  own(state, 0, "draft", null, 4)
  assert.equal(archive(state, 0).personal.length, 0)
})
test("weekly stamps, credits and spending use the same balance", () => {
  const state = shelf("2026-12-21")
  for (const game of gameIds) {
    assert.ok(finishGame(state, game))
    assert.ok(!finishGame(state, game))
  }
  reward(state, "today", 5)
  assert.ok(!reward(state, "today", 5))
  assert.equal(state.hearts, 20 + gameIds.length * 5 + 5)
  for (const cost of [NaN, -1, .5, 1000]) assert.throws(() => spend(state, cost), Refusal)
  spend(state, state.hearts)
  assert.equal(state.hearts, 0)
})
