import assert from "node:assert/strict"
import test from "node:test"
import type {Seat} from "../core.ts"
import {homes} from "../life/home.ts"
import {mix, moments} from "./mix.ts"

function pair() {
  const engine = homes({})
  const now = Date.parse("2026-12-27T20:00:00Z")
  const home = engine.create({
    name:"Fin", character:1, zone:"UTC", sofa:"mint", pick:null, surprise:null,
  }, "Kai", "paired", now)
  return {
    send: (seat: Seat, area: string, action: object) =>
      engine.apply(home, seat, {area, action}, now),
    read: (seat: Seat) => engine.project(home, seat, now),
    day:home.plan.day,
  }
}

for (const preferred of moments) {
  test("a fresh mix can start with " + preferred + " without changing the other partner’s order", () => {
    const {read} = pair()
    assert.equal(mix(read(0), preferred)[0].id, preferred)
    assert.deepEqual(mix(read(1)).map(card => card.id), moments)
  })
}

test("a zero vote is sealed, then moves behind playable turns and ahead of finished ones", () => {
  const {send, read, day} = pair()
  const vote = {type:"vote", day, index:0, pick:0}
  send(0, "daily", vote)
  assert.equal(mix(read(1), "quick")[0].status, "Fin made a pick")
  assert.equal(mix(read(0), "quick")[2].status, "Waiting for Kai")
  for (const seat of [0, 1] as const) send(seat, "daily", {type:"answer", day, index:0, pick:0, guess:3})
  assert.deepEqual(mix(read(0), "quick").map(card => card.id), ["note", "quick", "question"])
  send(1, "daily", vote)
  assert.equal(mix(read(0), "quick").filter(card => card.done).length, 2)
})

test("mail stays private and opening an envelope alone never checks off the moment", () => {
  const {send, read} = pair()
  send(0, "mail", {type:"write", item:{kind:"note", text:"Just between us"}})
  const note = (seat: Seat) => mix(read(seat), "note").find(card => card.id === "note")!
  const sent = note(0)
  assert.equal(sent.status, "Waiting for Kai")
  assert.equal(note(1).action, "Read note")
  send(1, "mail", {type:"open", id:"mail-1"})
  assert.deepEqual(note(0), sent)
  assert.equal(note(1).done, false)
  assert.equal(note(1).action,"Reply or send a heart")
  assert.doesNotMatch(JSON.stringify(note(1)), /Just between us/)
  send(1, "mail", {type:"heart", id:"mail-1"})
  assert.equal(note(0).done, true)
  assert.equal(note(1).done, true)
})
