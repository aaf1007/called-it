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

for (const delivered of [true,false]) {
  test("losing the unlink "+(delivered?"reply":"request")+" only checks its status after reopening",async t=>{
    const db=new Database(":memory:")
    t.after(()=>db.close())
    const engine=homes({})
    const api=apartments(db,engine)
    const home=db.open(engine.create(draft,"K","paired",Date.now()),"a","b")
    let fail=false
    let tries=0
    const phone:StoragePort={data:disk(),signed:true,async save(){},async api<T>(_:string,payload:object){
      if ("command" in payload && payload.command) tries++
      if (fail && !delivered) throw new Offline()
      const answer=api.request("a",payload,Date.now())
      if (fail) throw new Offline()
      return answer as T
    }}
    const first=new Session(phone,engine)
    await first.refresh()
    fail=true
    await assert.rejects(first.command({type:"unlink",home}),Offline)
    assert.ok(first.needsConfirmation)
    fail=false
    const next=new Session(phone,engine)
    await next.refresh()
    assert.equal(tries,1)
    assert.equal(next.home,delivered ? undefined : home)
    assert.equal(phone.data.pending,undefined)
  })
}

test("a more recent note draft survives sending and an interrupted read never erases it",async t=>{
  const db=new Database(":memory:")
  t.after(()=>db.close())
  const engine=homes({})
  const api=apartments(db,engine)
  const home=db.open(engine.create(draft,"J","paired",Date.now()),"a","b")
  let drop=false
  const phone:StoragePort={data:disk(),signed:true,async save(){},async api<T>(_:string,payload:object){
    const answer=api.request("a",payload,Date.now())
    if (drop) throw new Offline()
    return answer as T
  }}
  const first=new Session(phone,engine)
  await first.refresh()
  first.prefs.note=write.item.text
  drop=true
  assert.equal(await first.send("mail",write),false)
  phone.data.preferences[home+"/0"].note="Next draft"
  drop=false
  await first.refresh()
  assert.equal(first.prefs.note,"Next draft")
  assert.equal(first.screen!.inbox.letters.length,1)
  drop=true
  await assert.rejects(first.refresh(),Offline)
  api.request("b",{id:"unique-unlink-request",command:{type:"unlink",home}},Date.now())
  drop=false
  await first.refresh()
  assert.equal(first.screen,undefined)
  assert.equal(first.home,undefined)
  assert.equal(phone.data.preferences[home+"/0"],undefined)
  assert.equal(first.archivedDraft(home),"Next draft")
  const reopened=new Session(phone,engine)
  assert.equal(reopened.archivedDraft(home),undefined)
  await reopened.refresh()
  assert.equal(reopened.archivedDraft(home),"Next draft")
  assert.doesNotMatch(JSON.stringify(api.request("b",{history:true},Date.now())),/Next draft/)
  await reopened.exit()
  assert.equal(phone.data.privateDrafts,undefined)
})

test("a phone merges unchanged lists, loads an older drawing and discards it on unlink", async t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const engine = homes({})
  const api = apartments(db,engine)
  const state = engine.create(draft,"Jo","paired",Date.now())
  const art = {kind:"doodle",drawing:[{color:"#666666",width:0.02,points:[[0.5,0.5]]}]}
  engine.apply(state,0,{area:"mail",action:{type:"write",item:art}},Date.now())
  const home = db.open(state,"a","b")
  const phone: StoragePort = {data:disk(),signed:true,async save(){},
    async api<T>(_:string,payload:object) {
      return JSON.parse(JSON.stringify(api.request("a",payload,Date.now()))) as T
    }}
  const client = new Session(phone,engine)
  await client.refresh()
  const item = client.screen!.inbox.letters[0].item!
  const key = item.picture!
  assert.ok(key)
  assert.equal(item.drawing,undefined)
  await client.refresh()
  assert.equal(await client.send("mail",{type:"hug"}),true)
  assert.equal(client.screen!.inbox.letters[0].item,item)
  assert.equal(client.drawing(key),undefined)
  await client.refresh()
  assert.deepEqual(client.drawing(key),art.drawing)
  api.request("b",{id:"unique-unlink-request",command:{type:"unlink",home}},Date.now())
  await client.refresh()
  assert.equal(client.screen,undefined)
  assert.equal(client.drawing(key),null)
})

test("an old saved delivery is checked rather than automatically sent weeks later",async t=>{
  const db=new Database(":memory:")
  t.after(()=>db.close())
  const engine=homes({})
  const api=apartments(db,engine)
  const home=db.open(engine.create(draft,"J","paired",Date.now()),"a","b")
  const phone:StoragePort={data:disk(),signed:true,async save(){},async api<T>(_:string,payload:object){
    return api.request("a",payload,Date.now()) as T
  }}
  const first=new Session(phone,engine)
  await first.refresh()
  phone.data.pending={account:first.status!.account,home,id:"delayed-note-1234",since:Date.now()-31*86_400_000,
    command:{type:"act",home,command:{area:"mail",action:write}}}
  const restarted=new Session(phone,engine)
  await restarted.refresh()
  assert.equal(phone.data.pending,undefined)
  assert.equal(restarted.screen!.inbox.letters.length,0)
})
