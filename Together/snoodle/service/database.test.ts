import test from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync, rmSync} from "node:fs"
import {join} from "node:path"
import {tmpdir} from "node:os"
import {Database, token} from "./database.ts"
import {Refusal} from "../core.ts"
import {homes} from "../life/home.ts"

test("a transaction persists across restart, including its receipt, and never crosses memberships", t => {
  const dir = mkdtempSync(join(tmpdir(),"snoodle-test-"))
  t.after(() => rmSync(dir,{recursive:true,force:true}))
  const file = join(dir,"db")
  let db = new Database(file)
  const req = token()
  const state = homes({}).create({name:"Tai",zone:"UTC",character:0,sofa:"mint",surprise:null,pick:null},"Ash","paired",0)
  const create = () => db.once("a",req,["join"],() => { db.open(state,"a","b") })
  assert.throws(() => db.transaction(() => {create(); throw new Error("interrupted")}),/interrupted/)
  assert.equal(db.member("a"),undefined)
  db.transaction(create)
  const home = db.member("a")!.home
  db.close()
  db = new Database(file)
  t.after(() => db.close())
  db.transaction(create)
  assert.equal(db.require("b",home).seat,1)
  assert.deepEqual(db.load(home).state,state)
  assert.throws(() => db.require("c",home),Refusal)
  assert.throws(() => db.require("b",token()),Refusal)
  assert.throws(() => db.transaction(() => db.once("a",req,["other"],() => {})),Refusal)
  const old = db.load(home)
  db.transaction(() => db.save(home,db.load(home)))
  assert.throws(() => db.transaction(() => db.save(home,old)), Refusal)
  assert.throws(() => db.transaction(() => db.open(state,"a","c")),Refusal)
  assert.equal(db.member("c"),undefined)
})

test("legacy receipts migrate, then only receipts older than a session are pruned",async t=>{
  const {DatabaseSync}=await import("node:sqlite")
  const dir=mkdtempSync(join(tmpdir(),"snoodle-upgrade-"))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,"legacy")
  const legacy=new DatabaseSync(file)
  legacy.exec("CREATE TABLE receipts(uid TEXT,request TEXT,fingerprint TEXT,PRIMARY KEY(uid,request)) STRICT")
  legacy.exec("INSERT INTO receipts VALUES('a','first','proof')")
  legacy.close()
  const db=new Database(file)
  t.after(()=>db.close())
  assert.ok(db.get<{created:number}>("SELECT created FROM receipts WHERE request='first'")!.created>0)
  db.run("INSERT INTO receipts VALUES(?,?,?,?)","a","old","proof",Date.now()-101*86_400_000)
  db.run("INSERT INTO receipts VALUES(?,?,?,?)","a","valid","proof",Date.now()-90*86_400_000)
  db.transaction(()=>db.once("a",token(),{},()=>{}))
  assert.equal(db.get("SELECT * FROM receipts WHERE request='old'"),undefined)
  assert.equal(db.get<{n:number}>("SELECT COUNT(*) AS n FROM receipts")!.n,3)
})
