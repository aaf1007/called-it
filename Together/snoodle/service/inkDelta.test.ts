import assert from "node:assert/strict"
import test, {type TestContext} from "node:test"
import type {Seat} from "../core.ts"
import {feature, type View} from "../doodle/server.ts"
import {batchSize} from "../doodle/ink.ts"
import type {Status} from "../life/api.ts"
import {homes} from "../life/home.ts"
import {Session} from "../ui/session.ts"
import {fresh, Offline, type StoragePort} from "../ui/device.ts"
import {apartments} from "./apartments.ts"
import {Database,token} from "./database.ts"

const start = {name:"Lee",character:1,zone:"UTC",sofa:"mint",surprise:null,pick:null} as const
const engine = homes({doodle:feature})
const bytes = (value:unknown) => Buffer.byteLength(JSON.stringify(value))
const draw = (pen:number, offset=0, end=true, length=1) => ({
  type:"draw",pen,offset,end,
  points:Array.from({length},(_,i)=>[((i+offset+pen)%999)/1000,0.789]),
})
function action(view:View, change:object) {
  return {area:"doodle",action:{session:view.session,revision:view.revision,...change}}
}

function setup(t:TestContext, batches=0) {
  const db = new Database(":memory:")
  t.after(()=>db.close())
  const rooms = apartments(db,engine)
  const state = engine.create(start,"Sam","paired",10)
  function add(seat:Seat,change:object) {
    const view = engine.project(state,seat,10).features.doodle as View
    engine.apply(state,seat,action(view,change),10)
  }
  if (batches) {
    add(0,{type:"invite",share:false})
    add(1,{type:"join",id:1,share:false})
    for (const seat of [0,1] as const) {
      for (let i=0;i<batches;i++) add(seat,draw(seat,0,true,batchSize))
    }
  }
  const home = db.open(state,"a","b")
  const network = {uid:"a",offline:false,commands:0}
  let response:Status
  const storage:StoragePort = {data:{draft:fresh(),preferences:{}},signed:true,async save(){},
    async api<T>(_:string,request:object) {
      if ("command" in request && request.command) network.commands++
      response = rooms.request(network.uid,request,20)
      if (network.offline) throw new Offline()
      return JSON.parse(JSON.stringify(response)) as T
    }}
  const client = new Session(storage,engine)
  const view = () => client.screen!.features.doodle as View
  const read = (uid:string,parts:object={}) => rooms.request(uid,{home,parts},20)
  const full = (uid:string) => read(uid).apartment!.screen!.features.doodle as View
  function partner(change:object) {
    rooms.request("b",{id:token(),command:{type:"act",home,command:action(full("b"),change)}},20)
  }
  async function update(change?:object) {
    if (change) assert.equal(await client.send("doodle",action(view(),change).action),true)
    else await client.refresh()
    assert.deepEqual(view(),full(network.uid))
    return response
  }
  return {db,rooms,client,network,home,view,update,partner,read}
}

test("a near-full live paper sends only new points on polls, writes and pen lifts",async t=>{
  const {update,client,read,partner,view} = setup(t,44)
  await update()
  const previous = client.status!.apartment!.parts!
  partner(draw(1,0,false,batchSize))
  const poll = await update()
  const legacy = read("a",previous)
  assert.deepEqual(legacy.apartment!.screen!.features.doodle,view())
  // Remove new response tokens for a byte-for-byte legacy payload comparison.
  for (const key of ["ink","pen0","pen1"]) delete legacy.apartment!.parts![key]
  const before = bytes(legacy)
  assert.ok(before>145_000)
  assert.ok(bytes(poll)<before/30)
  const first = view()
  const write = await update(draw(0,0,false,batchSize))
  const next = await update(draw(0,batchSize,false,2))
  assert.equal(first.active[0],null)
  assert.ok(bytes(write)<before/30)
  assert.ok(bytes(next)<before/50)
  partner(draw(1,batchSize,true))
  const lift = await update(draw(0,batchSize+2,true))
  assert.equal(view().drawing.length,90)
  assert.ok(bytes(lift)<before/50)
  t.diagnostic(JSON.stringify({before,poll:bytes(poll),write:bytes(write),append:bytes(next),lift:bytes(lift)}))
})

test("unchanged polls and unrelated sections keep the open pen base until it closes",async t=>{
  const {update,client,view,partner} = setup(t,1)
  await update()
  partner(draw(1,0,false,32))
  await update()
  const before = view()
  await update()
  assert.equal(await client.send("mail",{type:"hug"}),true)
  assert.equal(view(),before)
  partner(draw(1,32,false,2))
  partner(draw(1,34,true,3))
  partner(draw(4,0,false,2))
  const response = await update()
  const suffix = response.apartment!.screen!.features.doodle as View
  assert.equal(suffix.drawing[0].points.length,5)
  assert.equal(before.active[1]?.points.length,32)
  assert.equal(view().active[1]?.points.length,2)
})

test("non-tail undo, same-size replacement, redo, new page and stale tokens restore exactly",async t=>{
  const {update,partner,client,read,view} = setup(t,1)
  await update()
  await update({type:"undo"})
  await update({type:"redo"})
  const tokens:Record<string,string> = {...client.status!.apartment!.parts,inkV1:"1"}
  partner({type:"undo"})
  partner(draw(4))
  await update()
  for (const ink of [tokens.ink, "999999.bad", null, ["bad"]]) {
    const result = read("a",{...tokens,ink})
    assert.deepEqual(result.apartment!.screen!.features.doodle,view())
  }
  await update({type:"frame"})
  await update({type:"another"})
  assert.equal(view().drawing.length,0)
})

test("private turns never change the partner's ink keys or expose hidden points on seat or home switches",async t=>{
  const {db,home,rooms,network,client,update,read,view} = setup(t)
  await update()
  const before = read("b").apartment!.parts
  await update(draw(2))
  await update(draw(2,0,false))
  const mine = {...client.status!.apartment!.parts,inkV1:"1"}
  const other = read("b",mine)
  assert.deepEqual(other.apartment!.parts,before)
  assert.doesNotMatch(JSON.stringify(other),/0\.789|inkPrefix|pen0/)
  network.uid = "b"
  await update()
  assert.deepEqual(view().active,[null,null])
  assert.equal(view().drawing.length,0)
  network.uid = "a"
  await update()
  assert.ok(view().active[0])
  rooms.request("a",{id:token(),command:{type:"unlink",home}},20)
  db.open(engine.create(start,"New","paired",20),"a","c")
  await update()
  assert.equal(view().drawing.length,0)
  assert.deepEqual(view().active,[null,null])
})

test("a missing prefix triggers a read-only recovery and reconnect starts with full ink",async t=>{
  const {client,update,network,view} = setup(t,1)
  await update()
  view().drawing.pop()
  const recovered = await update(draw(0))
  assert.equal(network.commands,1)
  assert.deepEqual(recovered.apartment!.screen!.features.doodle,view())
  network.offline = true
  await assert.rejects(client.refresh(),Offline)
  assert.equal(client.screen,undefined)
  network.offline = false
  const cold = await update()
  assert.deepEqual(cold.apartment!.screen!.features.doodle,view())
})
