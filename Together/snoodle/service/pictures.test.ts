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
