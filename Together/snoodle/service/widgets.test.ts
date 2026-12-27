import test from "node:test"
import assert from "node:assert/strict"
import {Database,token} from "./database.ts"
import {apartments} from "./apartments.ts"
import {widgets} from "./widgets.ts"
import {identity, SignedOut} from "./identity.ts"
import {homes} from "../life/home.ts"

test("widgets get a restricted envelope and hug grant that expires on sign-out or unlink",async t => {
  const db = new Database(":memory:")
  t.after(() => db.close())
  const auth = identity(db,{sandbox:true},() => 100)
  const {key,testCode} = await auth.start({method:"email",email:"m@example.test"})
  const {session} = await auth.verify({key, proof:testCode})
  const uid = auth.authorized(session)
  const engine = homes({})
  const rooms = apartments(db,engine)
  const desk = widgets(db,rooms)
  const start = () => db.open(engine.create({name:"Fay",character:0,sofa:"mint",zone:"UTC",pick:1,
    surprise:{item:{kind:"note",title:"private"},reveal:{method:"instant"}}},"Amy","paired",100),"other",uid)
  const home = start()
  const {grant} = desk.link(session,uid,home)
  assert.throws(() => auth.authorized(grant), SignedOut)
  assert.equal(desk.read(session,{home},101),null)
  assert.equal(desk.read(grant,{home:"other"},101),null)
  assert.equal(desk.read(grant,{home},101)?.mail,"mail-1")
  assert.doesNotMatch(JSON.stringify(desk.read(grant,{home},101)), /private/)
  const input = {home,hug:token()}
  desk.read(grant,input,102)
  desk.read(grant,input,103)
  assert.equal(rooms.widget("other",home)?.hug,"hug-2")
  rooms.request("other",{id:token(),command:{type:"unlink",home}},104)
  assert.equal(desk.read(grant,input,105),null)
  const next = start()
  const fresh = desk.link(session,uid,next)
  auth.signOut(session)
  assert.equal(desk.read(fresh.grant,{home:next},110),null)
})
