import assert from "node:assert/strict"
import test from "node:test"
import {Refusal, type Seat} from "../core.ts"
import {inbox, mailAction, postbox} from "./mail.ts"
import {archive, shelf} from "./shelf.ts"

function setup() {
  const post = postbox()
  const memories = shelf("2026-12-21")
  return {
    send: (actor: Seat, action: unknown) => mailAction(post,memories,actor,action,12000,"2026-12-26"),
    seen: (actor: Seat) => structuredClone(inbox(post,actor)),
    own: (actor: Seat) => archive(memories, actor).personal,
  }
}
test("sealed until opened, silent until hearted", () => {
  const {send,seen,own} = setup()
  send(0,{type:"write",item:{kind:"note",text:"Boba date?"}})
  const before = seen(0)
  const id = seen(1).letters[0].id
  assert.doesNotMatch(JSON.stringify(seen(1)),/Boba/)
  assert.throws(() => send(1,{type:"heart",id}),Refusal)
  assert.throws(() => send(0,{type:"open",id}),Refusal)
  send(1,{type:"open",id})
  assert.deepEqual(before,seen(0))
  assert.equal(seen(1).letters[0].item?.text,"Boba date?")
  for (let i=0;i<2;i++) send(1,{type:"heart",id})
  assert.ok(seen(0).letters[0].loved)
  assert.throws(() => send(1,{type:"thanks",id}),Refusal)
  send(0,{type:"thanks",id})
  assert.equal(own(0).length,1)
  assert.equal(own(1).length,0)
})
test("stale game invites and unsolicited actions never accept a new challenge", () => {
  const {send,seen} = setup()
  send(1,{type:"invite",game:"bloom"})
  const previous = seen(0).invite!.id
  send(1,{type:"invite",game:"cookies"})
  const id = seen(0).invite!.id
  assert.throws(() => send(0,{type:"accept",id:previous}),Refusal)
  assert.throws(() => send(1,{type:"accept",id}),Refusal)
  send(0,{type:"later",id})
  assert.equal(seen(1).outgoing?.status,"later")
  assert.throws(() => send(0,{type:"accept",id}),Refusal)
  send(1,{type:"hug"})
  assert.ok(seen(0).hug)
  send(0,{type:"hug"})
  assert.equal(seen(0).hug,null)
  assert.ok(seen(1).hug)
  assert.throws(() => send(0,{type:"wave"}),Refusal)
})
test("a hidden promise keeps its contents inside the envelope", () => {
  const {send,seen} = setup()
  const item = {kind:"gift",index:1}
  assert.throws(() => send(0,{type:"write",item,reveal:{method:"hunt",spot:4}}),Refusal)
  send(0,{type:"write",item,reveal:{method:"hunt",spot:1}})
  const envelope = seen(1).letters[0]
  assert.equal(envelope.gift,true)
  assert.equal(envelope.item,undefined)
  assert.equal(envelope.search?.method,"hunt")
  send(1,{type:"open",id:envelope.id})
  assert.equal(seen(1).letters[0].item?.title,"Movie night")
})

for (const method of ["hunt","clue"]) {
  test(method+" keeps its answer and failed guesses private", () => {
    const {send,seen} = setup()
    const clue = "My favorite colour"
    send(0,{type:"write",item:{kind:"gift",index:1},reveal:{method,clue,spot:1}})
    const sender = seen(0)
    const {id,search} = seen(1).letters[0]
    assert.ok(search && search.method!=="instant")
    assert.ok(!("spot" in search))
    assert.equal(search.clue,method==="clue"?clue:undefined)
    assert.equal(search.hint,undefined)
    assert.throws(()=>send(0,{type:"hint",id}),Refusal)
    assert.throws(()=>send(1,{type:"look",id,spot:3}),Refusal)
    for(let i=0;i<2;i++) send(1,{type:"look",id,spot:0})
    send(1,{type:"hint",id})
    const recipient = seen(1).letters[0]
    assert.ok(!recipient.item && recipient.search && recipient.search.method!=="instant")
    assert.ok(recipient.search.hint)
    assert.deepEqual(recipient.search.tried,[0])
    send(1,{type:"look",id,spot:1})
    assert.equal(seen(1).letters[0].item?.title,"Movie night")
    assert.deepEqual(sender,seen(0))
  })
}
