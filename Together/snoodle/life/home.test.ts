import test from "node:test"
import assert from "node:assert/strict"
import {check, Refusal, type Feature, type Seat} from "../core.ts"
import {homes, workingCopy} from "./home.ts"
import {welcome} from "./setup.ts"
import {archive} from "./shelf.ts"

const playground: Feature<{private:string,until:number},boolean> = {
  initial:ctx => ({private:"unfinished",until:ctx.now + 1000}),
  apply(_state,actor,action,ctx) {
    check(action === "picture")
    ctx.finishGame("sketch")
    ctx.reward("first",2)
    const item = {kind:"sketch" as const, title:"My postcard"}
    ctx.remember("drawing",item,actor === 0 ? [item,null] : [null,item])
    ctx.deliver(actor,item)
    ctx.saveOwn(actor,"trial",{kind:"story",title:"Unsent"})
  },
  project:state => state.until === 0,
  tick(state,ctx) {
    if (!state.until || ctx.now < state.until) return false
    state.until = 0
    return true
  },
}
const engine = homes({example:playground})
const now = Date.parse("2026-12-27T23:59:58Z")
const draft = welcome({name:"M",character:1,sofa:"mint",zone:"UTC",pick:1,
  surprise:{item:{kind:"note",text:"Us at dawn"},reveal:{method:"clue",spot:2,clue:"near the books"}}})
function setup() {
  const h = engine.create(draft,"S","paired",now)
  const send = (seat:Seat,area:string,action:unknown) => engine.apply(h,seat,{area,action},now)
  return {h,send,read:(seat:Seat) => engine.project(h,seat,now)}
}
test("a private welcome, module internals, approval records and drafts stay in their correct seats", () => {
  const {h,send,read} = setup()
  assert.doesNotMatch(JSON.stringify(read(1)),/Us at dawn|unfinished/)
  assert.equal(read(1).inbox.letters[0].search?.method,"clue")
  assert.equal(read(1).plan.theirPick,null)
  send(1,"mail",{type:"open",id:"mail-1"})
  assert.match(JSON.stringify(read(1)),/Us at dawn/)
  for (let i=0;i<2;i++) send(1,"example","picture")
  assert.equal(read(1).hearts,32) // first stamp, first drawing, and today’s two-way mail
  assert.equal(read(1).memories.length,1)
  assert.doesNotMatch(JSON.stringify(read(0)),/Unsent/)
  assert.equal(archive(h.shelf,0).personal.length,1)
  assert.equal(archive(h.shelf,1).personal.length,2)
  const id = read(1).memories[0].id
  for (const seat of [0,1] as const) send(seat,"keep",{id,version:1,value:true})
  assert.equal(archive(h.shelf,0).together.length,1)
  const next = engine.replace(h,1,"J",now)
  assert.deepEqual(next.names,["M","J"])
  assert.equal(next.shelf.hearts,32)
  assert.doesNotMatch(JSON.stringify(next),/Us at dawn|Unsent|My postcard/)
  for (const area of ["__proto__","constructor","toString","unknown"]) {
    assert.throws(() => send(0,area,{}), Refusal)
  }
})
test("clock advances without taps, and a new week allows a fresh stamp", () => {
  const {h,send} = setup()
  send(0,"example","picture")
  assert.equal(engine.tick(h,now+999),false)
  assert.equal(engine.tick(h,now+1000),true)
  assert.equal(engine.tick(h,now+1001),false)
  assert.equal(engine.tick(h,now+2000),true)
  assert.deepEqual(h.shelf.stamps,[])
  engine.apply(h,1,{area:"example",action:"picture"},now+2001)
  assert.equal(h.shelf.hearts,32)
})
test("an older save initializes a new activity just once and a newer schema stays untouched", () => {
  const h = homes({}).create(draft,"S","local",now)
  delete h.schema
  assert.equal(engine.tick(h,now),true)
  assert.equal(engine.project(h,0,now).features.example,false)
  assert.equal(engine.tick(h,now+2),false)
  assert.equal(h.post.letters[0].item.text,"Us at dawn")
  h.schema = 99
  const before = structuredClone(h)
  assert.throws(() => engine.apply(h,0,{area:"example",action:"picture"},now+1001),/Update Snoodle/)
  assert.deepEqual(h,before)
})
test("working copies share immutable ink and isolate changes to mail, keepsakes and turns", () => {
  const {h,send} = setup()
  send(0,"example","picture")
  const saved = structuredClone(h)
  const next = workingCopy(h)
  assert.equal(next.post.letters[1].item,h.post.letters[1].item)
  const {id,version} = next.shelf.memories[0]
  engine.apply(next,1,{area:"keep",action:{id,version,value:true}},now)
  engine.apply(next,1,{area:"mail",action:{type:"look",id:"mail-1",spot:1}},now)
  engine.apply(next,0,{area:"example",action:"picture"},now+1200)
  assert.deepEqual(next.shelf.memories[0].kept,[false,true])
  assert.deepEqual(h,saved)
})
