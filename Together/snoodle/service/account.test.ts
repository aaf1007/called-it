import test from "node:test"
import assert from "node:assert/strict"
import {Database,digest,token} from "./database.ts"
import {identity,SignedOut} from "./identity.ts"
import {apartments} from "./apartments.ts"
import {widgets} from "./widgets.ts"
import {Refusal} from "../core.ts"
import {keep,remember} from "../life/shelf.ts"
import {homes} from "../life/home.ts"

const setup = {name:"Jo",character:0,zone:"UTC",sofa:"mint",pick:null,surprise:null} as const
const email = {method:"email",email:"jo@example.test"}

test("a deletion proof is bound to its original provider, phone and apartment",async t=>{
  const db = new Database(":memory:")
  t.after(()=>db.close())
  const auth=identity(db,{sandbox:true})
  const code=await auth.start(email)
  const {session}=await auth.verify({key:code.key,proof:code.testCode})
  const uid=auth.authorized(session)
  const removal={uid,session,home:token()}
  const start=await auth.start(email,removal)
  const deletion={key:start.key,proof:start.testCode}
  await assert.rejects(auth.verify(deletion),Refusal)
  await assert.rejects(auth.confirmDeletion(deletion,{...removal,session:token()}),Refusal)
  await assert.rejects(auth.confirmDeletion(deletion,{...removal,home:token()}),Refusal)
  await assert.rejects(auth.start({...email,email:"different@example.test"},removal),Refusal)
  const login=await auth.start(email)
  await assert.rejects(auth.confirmDeletion({key:login.key,proof:login.testCode},removal),Refusal)
  await auth.confirmDeletion(deletion,removal)
  await assert.rejects(auth.confirmDeletion(deletion,removal),Refusal)
})

test("an Apple switch cannot revoke another identity, and revocation failure keeps the account",async t=>{
  const db=new Database(":memory:")
  t.after(()=>db.close())
  const verified:string[][]=[]
  const auth=identity(db,{verify:async sub=>sub,revoke:async (code,sub,nonce)=>{
    if (code==="fail") throw Error()
    verified.push([code,sub,nonce])
  }})
  const apple={method:"apple"}
  const {key}=await auth.start(apple)
  const {session}=await auth.verify({key,proof:"one"})
  const removal={session,uid:auth.authorized(session)}
  const request=async(proof:string,authorizationCode?:string)=>{
    const {key}=await auth.start(apple,removal)
    await auth.confirmDeletion({key,proof,authorizationCode},removal)
    return key
  }
  await assert.rejects(request("two","wrong"),Refusal)
  await assert.rejects(request("one"),Refusal)
  await assert.rejects(request("one","fail"),Refusal)
  assert.equal(auth.authorized(session),removal.uid)
  const nonce=await request("one","fresh")
  assert.deepEqual(verified,[["fresh","one",nonce]])
})

test("erasing a current account revokes sessions and grants and leaves only the partner's own contribution",async t=>{
  const db=new Database(":memory:")
  t.after(()=>db.close())
  const auth=identity(db,{sandbox:true})
  async function login(){
    const {key,testCode}=await auth.start(email)
    return (await auth.verify({key,proof:testCode})).session
  }
  const first=await login(),second=await login(),uid=auth.authorized(first)
  const engine=homes({})
  const rooms=apartments(db,engine)
  const desk=widgets(db,rooms)
  const state=engine.create(setup,"Tay","paired",10)
  const story={kind:"story" as const,title:"One day",text:"Together"}
  const theirs={...story,text:"The ending"}
  remember(state.shelf,15,"plot",story,[{...story,text:"Jo’s opening"},theirs])
  for(const seat of [0,1] as const)keep(state.shelf,seat,"plot",1,true)
  const home=db.open(state,uid,"tay")
  const grant=desk.link(first,uid,home).grant
  const staleCode=await auth.start(email)
  rooms.request(uid,{id:token(),command:{type:"consent",home,value:true}},20)
  rooms.request("tay",{id:token(),command:{type:"help",home}},21)
  db.run("INSERT INTO archives VALUES(?,?,?,?)",uid,token(),1,"{}")
  assert.throws(()=>rooms.erase(uid,token(),22),Refusal)
  assert.ok(desk.read(grant,{home},23))
  rooms.erase(uid,home,24)
  assert.equal(desk.read(grant,{home},25),null)
  for(const session of [first,second])assert.throws(()=>auth.authorized(session),SignedOut)
  await assert.rejects(auth.verify({key:staleCode.key,proof:staleCode.testCode}),Refusal)
  assert.deepEqual(db.archives(uid),[])
  assert.deepEqual(db.archives("tay")[0].items,{personal:[{id:"piece/plot",at:15,item:theirs}],together:[]})
  assert.equal(rooms.request("tay",{},26).invitation,undefined)
  assert.equal(db.get("SELECT * FROM receipts WHERE uid=?",uid),undefined)
  assert.equal(db.member(auth.authorized(await login())),undefined)
  assert.equal(db.get("SELECT * FROM challenges WHERE address=?",digest("email/"+email.email)),undefined)
})

test("erasing a guest who only knocked frees the host's welcome without claiming it",t=>{
  const db=new Database(":memory:")
  t.after(()=>db.close())
  const rooms=apartments(db,homes({}))
  const key=rooms.request("owner",{id:token(),command:{type:"create",setup,access:"ask"}},10).invitation!.key!
  rooms.request("guest",{id:token(),command:{type:"request",key,name:"Jo"}},11)
  rooms.erase("guest",undefined,12)
  const owner=rooms.request("owner",{},13)
  assert.equal(owner.invitation?.key,key)
  assert.equal(owner.invitation?.name,undefined)
  assert.equal(owner.invitation?.knock,undefined)
  assert.equal(owner.apartment,undefined)
})
