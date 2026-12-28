import test from "node:test"
import assert from "node:assert/strict"
import {Database,token} from "./database.ts"
import {apartments} from "./apartments.ts"
import {homes} from "../life/home.ts"
import {deliver} from "../life/mail.ts"
import {keep,remember} from "../life/shelf.ts"
import {Refusal,type Creation} from "../core.ts"

const start = {name:"Lee",character:1,zone:"UTC",sofa:"mint",surprise:null,pick:null} as const
const engine = homes({})
const page = (n:number): Creation => ({
  kind:"doodle",title:"Our doodle",
  drawing:[{color:"#4455FF",width:0.02,points:Array.from({length:1800},(_,i) => [(i%100)/100,n/100])}],
})

test("inking, mailing and keeping a page use one durable copy per apartment", t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const book = engine.create(start,"Taylor","paired",10)
  remember(book.shelf,10,"page",page(0),[page(0),null])
  deliver(book.post,0,page(0),10,book.plan.day)
  keep(book.shelf,0,"page",1,true)
  const id = db.transaction(() => db.open(book,"a","b"))
  const state = db.load(id,"catalog").state
  const picture = state.shelf.memories[0].picture!
  assert.ok(picture)
  assert.equal(state.post.letters[0].item.picture,picture)
  assert.equal(state.shelf.personal[0][0].item.picture,picture)
  assert.equal(state.shelf.memories[0].drawing,undefined)
  assert.deepEqual(db.load(id).state,book)
  const count = () => db.get<{n:number}>("SELECT count(*) n FROM pictures")!.n
  assert.equal(count(),1)
  assert.throws(() => db.picture(token(),picture),Refusal)
  db.transaction(() => {
    const turn = db.load(id,"turn")
    remember(turn.state.shelf,20,"page",page(0))
    assert.equal(turn.state.shelf.memories[0].kept[0],true)
    remember(turn.state.shelf,25,"page",page(1))
    assert.equal(turn.state.shelf.memories[0].version,2)
    db.save(id,turn)
  })
  assert.equal(count(),2)
  assert.throws(() => db.transaction(() => {
    const turn = db.load(id,"turn")
    remember(turn.state.shelf,30,"page",page(2))
    db.save(id,turn)
    throw Error("disk full")
  }))
  assert.deepEqual(db.load(id).state.shelf.memories[0].drawing,page(1).drawing)
  db.transaction(() => {
    const turn = db.load(id,"turn")
    remember(turn.state.shelf,35,"page",page(3))
    for (const seat of [0,1] as const) keep(turn.state.shelf,seat,"page",3,true)
    db.save(id,turn)
  })
  assert.equal(count(),2)
  apartments(db,engine).request("b",{id:token(),command:{type:"unlink",home:id}},40)
  assert.equal(count(),0)
  assert.deepEqual(db.archives("a")[0].items,{personal:book.shelf.personal[0],together:[page(3)]})
  assert.deepEqual(db.archives("b")[0].items,{personal:[],together:[page(3)]})
})
test("legacy drawings migrate on save without changing who can see a sealed delivery", t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const state = engine.create(start,"Taylor","paired",10)
  const id = db.open(state,"a","b")
  deliver(state.post,0,page(9),10,state.plan.day)
  db.run("UPDATE apartments SET body=? WHERE id=?",JSON.stringify(state),id)
  const rooms = apartments(db,engine)
  const reply = rooms.request("b",{id:token(),command:{type:"act",home:id,
    command:{area:"mail",action:{type:"hug"}}}},11)
  assert.doesNotMatch(JSON.stringify(reply),/points|picture/)
  assert.deepEqual(rooms.request("a",{},12).apartment!.screen!.inbox.letters[0].item,page(9))
  assert.ok(db.load(id,"catalog").state.post.letters[0].item.picture)
})

test("thirty framed and mailed doodles stay out of the next live update", t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const state = engine.create(start,"Taylor","paired",10)
  for (let n=0;n<30;n++) {
    remember(state.shelf,10+n,"page"+n,page(n))
    deliver(state.post,0,page(n),10+n,state.plan.day)
  }
  const home = db.open(state,"a","b")
  const rooms = apartments(db,engine)
  const big = rooms.request("a",{},41)
  const first = rooms.request("a",{parts:{}},41).apartment!
  const {parts,revision} = first
  const request = {home,parts,revision}
  assert.deepEqual(first.screen!.memories[0].drawing,page(29).drawing)
  assert.equal(first.screen!.memories[29].drawing,undefined)
  const id = first.screen!.memories[29].picture!
  const sizes = (data:unknown) => Buffer.byteLength(JSON.stringify(data))
  const album = db.get<{n:number}>("SELECT length(body) n FROM apartments WHERE id=?",home)!.n
  assert.ok(album < 25_000)
  assert.ok(sizes(first) < sizes(big)/15)
  const again = rooms.request("a",{...request,picture:id},42)
  assert.deepEqual(again.apartment!.picture?.ink,page(0).drawing)
  assert.equal(again.apartment?.screen,undefined)
  const change = rooms.request("a",{...request,id:token(),command:{type:"act",home,
    command:{area:"mail",action:{type:"hug"}}}},43)
  assert.deepEqual(change.apartment!.parts,parts)
  assert.equal(change.apartment!.screen!.memories.length,0)
  assert.equal(change.apartment!.screen!.inbox.letters.length,0)
  assert.ok(sizes(change) < 2200)
  t.diagnostic(JSON.stringify({full:sizes(big),first:sizes(first),update:sizes(change),album}))
})

test("looking up someone else's private drawing always checks the current projection", t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const state = engine.create(start,"Taylor","paired",10)
  const id = deliver(state.post,0,page(37),10,state.plan.day)
  const home = db.open(state,"a","b")
  const rooms = apartments(db,engine)
  const author = rooms.request("a",{parts:{}},10).apartment!
  const picture = author.screen!.inbox.letters[0].item!.picture
  const lookup = {home,parts:author.parts,picture}
  const recipient = rooms.request("b",lookup,11)
  assert.doesNotMatch(JSON.stringify(recipient),/points|picture|ink/)
  assert.equal(recipient.apartment!.screen!.inbox.letters[0].item,undefined)
  assert.deepEqual(rooms.request("a",lookup,12).apartment!.picture?.ink,page(37).drawing)
  const opened = rooms.request("b",{...lookup,id:token(),command:{type:"act",home,
    command:{area:"mail",action:{type:"open",id}}}},13)
  assert.deepEqual(opened.apartment!.picture?.ink,page(37).drawing)
  rooms.request("a",{id:token(),command:{type:"unlink",home}},14)
  assert.equal(rooms.request("b",lookup,15).apartment,undefined)
  db.open(engine.create(start,"Robin","paired",16),"b","c")
  assert.doesNotMatch(JSON.stringify(rooms.request("b",lookup,17)),/points|picture|ink/)
})
