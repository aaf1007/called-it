import assert from "node:assert/strict"
import test from "node:test"
import {Database} from "../service/database.ts"
import {apartments} from "../service/apartments.ts"
import {homes} from "../life/home.ts"
import {Session} from "./session.ts"
import {fresh, Offline, type Saved, type StoragePort} from "./device.ts"

const draft = {name:"El",character:0,zone:"UTC",sofa:"mint",surprise:null,pick:null} as const
const write = {type:"write",item:{kind:"note",text:"Sky train"}}
const disk = (): Saved => ({draft:fresh(),preferences:{}})

test("one-phone queued moves never switch owners, saved turns survive a reopen", async () => {
  let failed = false
  let saved = disk()
  const app:StoragePort = {
    data:disk(),signed:false,async save(){
      if (failed) throw Error("disk full")
      saved = structuredClone(app.data)
    },async api(){throw Error("no network")},
  }
  const engine = homes({})
  const session = new Session(app,engine)
  await session.startLocal(draft,"J")
  const message = session.send("mail",write)
  const swap = session.switchSeat()
  const late = session.send("mail",write)
  assert.equal(await message,true)
  await swap
  assert.equal(await late,false)
  assert.equal(session.screen!.seat,1)
  assert.equal(session.screen!.inbox.letters.length,1)
  assert.equal(session.screen!.inbox.letters[0].item,undefined)
  failed = true
  assert.equal(await session.send("mail",{type:"open",id:"mail-1"}),false)
  assert.equal(session.screen!.inbox.letters[0].item,undefined)
  const reopened = new Session({...app,data:saved},engine)
  await reopened.refresh()
  assert.equal(reopened.screen!.seat,1)
  assert.equal(reopened.screen!.inbox.letters.length,1)
})

test("a lost response seals the screen. Restart retries once and unlink clears the projection",async t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const engine = homes({})
  const api = apartments(db,engine)
  let drop = false
  let saved = disk()
  const phone: StoragePort = {data:disk(),signed:true,async save(){saved = structuredClone(phone.data)},
    async api<T>(_:string,payload:object):Promise<T>{
      const result = api.request("a",payload,Date.now())
      if (drop) throw new Offline()
      return result as T
    }}
  const home = db.open(engine.create(draft,"Jo","paired",Date.now()),"a","b")
  let session = new Session(phone,engine)
  await session.refresh()
  drop = true
  assert.equal(await session.send("mail",write),false)
  assert.ok(saved.pending)
  assert.equal(session.screen,undefined)
  drop = false
  phone.data = saved
  session = new Session(phone,engine)
  await session.refresh()
  assert.equal(session.screen!.inbox.letters.length,1)
  assert.equal(phone.data.pending,undefined)
  api.request("b",{id:"unique-unlink-request",command:{type:"unlink",home}},Date.now())
  await session.refresh()
  assert.equal(session.screen,undefined)
})
