import test from "node:test"
import assert from "node:assert/strict"
import {Refusal} from "../core.ts"
import {welcome} from "../life/setup.ts"
import {fresh} from "./device.ts"
import {moveAction,movePage,publishSetup,setUp} from "./move.ts"

test("back, skip and retry preserve a welcome and never send unchosen fields", () => {
  const d = fresh()
  assert.throws(() => moveAction("make",d,true,"next"),Refusal)
  d.name = "Ren"
  d.partner = "Cam"
  assert.equal(moveAction("make",d,true,"next"),"surprise")
  d.text = "Hey Cam!"
  assert.equal(moveAction("surprise",d,true,"store"),"reveal")
  moveAction("reveal",d,true,"reveal/clue")
  assert.equal(moveAction("reveal",d,true,"back"),"surprise")
  assert.equal(moveAction("surprise",d,true,"skip"),"first")
  assert.equal(publishSetup(d).surprise,null)
  assert.equal(d.text,"Hey Cam!")
  moveAction("surprise",d,true,"kind/gift")
  moveAction("surprise",d,true,"store")
  assert.doesNotMatch(JSON.stringify(publishSetup(d)),/Hey Cam/)
  assert.deepEqual(welcome(publishSetup(d)),setUp(d))
  moveAction("first",d,true,"pick/0")
  assert.equal(moveAction("first",d,true,"next"),"done")
  assert.equal(setUp(d).pick,0)
  for (const page of ["make","surprise","reveal","first"] as const)
    assert.match(movePage(page,d,true),/Move in/)
})
