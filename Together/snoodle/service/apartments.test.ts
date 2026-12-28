import test, {type TestContext} from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync, rmSync} from "node:fs"
import {join as filePath} from "node:path"
import {tmpdir} from "node:os"
import {Refusal} from "../core.ts"
import {homes} from "../life/home.ts"
import {Database,token} from "./database.ts"
import {apartments} from "./apartments.ts"

const draft = {name:"Sana",character:1,sofa:"mint",zone:"America/Vancouver",pick:1,
  surprise:{item:{kind:"note",text:"secret sunrise"},reveal:{method:"instant"}}}
const day = 86_400_000
function world(t: TestContext, access = "ask") {
  const dir = mkdtempSync(filePath(tmpdir(),"snoodle-"))
  const path = filePath(dir,"homes")
  let db = new Database(path)
  t.after(() => {db.close();rmSync(dir,{recursive:true,force:true})})
  let server = apartments(db,homes({}))
  const restart = () => {
    db.close()
    db = new Database(path)
    server = apartments(db,homes({}))
  }
  let now = Date.parse("2026-12-27T05:00:00Z")
  const add = (ms:number) => {now += ms}
  const get = (user:string,cmd?:unknown,id?:string) =>
    server.request(user, {id:id ?? token(),command:cmd,history:true}, now)
  const peek = (key:string,uid?:string) => server.peek(key,now,uid)
  const widget = (user:string,id:string) => server.widget(user,id)
  const offer = get("a",{type:"create",setup:draft,access}).invitation!
  const key = offer.key!
  const request = {type:"request",key,name:"Row"}
  const join = () => {
    get("b",request)
    if (access === "ask") {
      const {id,knock} = get("a").invitation!
      get("a",{type:"approve",id,knock})
    }
    return get("a").apartment!.id
  }
  const review = (uid:string,home:string) => server.request(uid,{review:home},now)
  return {get,peek,widget,add,restart,offer,key,request,join,now,review}
}

for (const [mode,days] of [["instant",1],["ask",7]] as const) {
  test(mode + " expires at its original deadline, even with a knock and a cold start", t => {
    const {add,restart,get,peek,key,offer,request,now} = world(t,mode)
    assert.equal(offer.expires,now+days*day)
    add(days*day-1)
    restart()
    assert.equal(peek(key).access,mode)
    const waiting = mode === "ask" && get("b",request).invitation
    add(1)
    assert.throws(() => peek(key),Refusal)
    if (waiting) assert.throws(() => get("a",{type:"approve",id:offer.id,knock:waiting.knock}),Refusal)
    assert.throws(() => get("c",request),Refusal)
    assert.equal(get("a").invitation,undefined)
    assert.equal(get("b").apartment,undefined)
  })
  test(mode + " survives after pairing and leaves no third seat", t => {
    const {add,restart,get,key,request,join,peek} = world(t,mode)
    const door = JSON.stringify(peek(key))
    assert.doesNotMatch(door,/secret|sunrise|Sana|mint|pick|character|key/)
    assert.throws(() => get("a",request),Refusal)
    const id = join()
    restart()
    add(8*day)
    assert.throws(() => get("c",request),Refusal)
    assert.throws(() => peek(key),Refusal)
    assert.equal(get("b").apartment!.id,id)
    assert.equal(get("a").apartment!.screen!.plan.pick,1)
    assert.equal(get("b").apartment!.screen!.plan.theirPick,null)
  })
}
test("a new knock cannot inherit approval from a withdrawn one, and cancellation closes the original link", t => {
  const {get,request,offer,peek,key,add} = world(t)
  const first = get("b",request)
  assert.doesNotMatch(JSON.stringify(first),/Sana|secret|mint/)
  const {id,knock,stickers} = first.invitation!
  assert.deepEqual(get("a").invitation!.stickers,stickers)
  assert.throws(() => get("b",{type:"approve",id,knock}),Refusal)
  assert.throws(() => get("c",request),Refusal)
  get("b",{type:"withdraw",id,knock})
  add(1200)
  assert.equal(get("c",request).invitation!.expires,offer.expires)
  assert.throws(() => get("a",{type:"approve",id,knock}),Refusal)
  get("a",{type:"cancel",id})
  assert.throws(() => peek(key),Refusal)
  const second = get("a",{type:"create",setup:draft,access:"ask"}).invitation!
  assert.notEqual(second.key,key)
  assert.throws(() => get("b",request),Refusal)
  assert.equal(get("c").invitation,undefined)
})

test("an overnight welcome, an explicit heart and exactly one copy after a dropped acknowledgement", t => {
  const {get,request,restart,add,widget} = world(t,"instant")
  restart()
  add(10*60*60*1000)
  const guest = get("b",request).apartment!
  const home = guest.id
  const id = guest.screen!.inbox.letters[0].id
  const command = (type:string,extras = {}) => ({type:"act",home,command:{area:"mail",action:{type,id,...extras}}})
  assert.equal(widget("b",home)?.mail,id)
  assert.doesNotMatch(JSON.stringify(widget("b",home)),/secret|sunrise|note|drawing/)
  assert.equal(widget("c",home),null)
  const letter = get("b",command("open")).apartment!.screen!.inbox.letters[0]
  assert.equal(letter.item!.text,"secret sunrise")
  assert.equal(widget("b",home)?.mail,undefined)
  assert.equal(get("a").apartment!.screen!.inbox.letters[0].loved,false)
  get("b",command("heart"))
  const write = command("write",{item:{kind:"note",text:"A reply"}})
  const once = token()
  get("b",write,once)
  restart()
  get("b",write,once)
  const messages = get("a").apartment!.screen!.inbox.letters
  assert.equal(messages.length,2)
  assert.equal(messages[1].loved,true)
  assert.throws(() => get("c",write),Refusal)
})

for (const leaving of ["a","b"]) {
  test(leaving + " can leave alone. Simultaneous requests and delayed actions cannot affect a later home", t => {
    const {join,get,widget,request} = world(t,"instant")
    const home = join()
    const act = (area:string,action:unknown) => ({type:"act",home,command:{area,action}})
    assert.equal(get("a").apartment!.creations,1)
    assert.equal(get("b").apartment!.creations,0)
    const day = get("a").apartment!.screen!.day
    get("b",act("daily",{type:"vote",pick:1,index:0,day}))
    const memory = get("b").apartment!.screen!.memories[0]
    const choice = (value:boolean) => act("keep",{id:memory.id,version:memory.version,value})
    get("a",choice(true))
    get("b",choice(true))
    get("a",choice(false))
    const unlink = {type:"unlink",home}
    get(leaving,unlink)
    get(leaving === "a" ? "b":"a",unlink)
    assert.equal(widget("b",home),null)
    assert.equal(get("a").history![0].items.personal[0].item.text,"secret sunrise")
    assert.equal(get("b").history![0].items.personal.length,0)
    for (const actor of ["a","b"]) {
      assert.equal(get(actor).history![0].items.together.length,0)
      assert.equal(get(actor).apartment,undefined)
      assert.throws(() => get(actor,act("mail",{type:"hug"})),Refusal)
      assert.throws(() => get(actor,request),Refusal)
    }
    const key = get("b",{type:"create",access:"instant",setup:{...draft,surprise:null}}).invitation!.key
    const next = get("c",{...request,key}).apartment!.id
    assert.notEqual(next,home)
    get("b",unlink)
    assert.equal(get("b").apartment!.id,next)
    assert.equal(get("c").apartment!.screen!.inbox.letters.length,0)
    assert.throws(() => get("b",choice(true)),Refusal)
  })
}

test("partner-assisted return requires opt-in, a verified new identity, approval and confirmation", t => {
  const {get,join,request,widget} = world(t)
  const home = join()
  const help = {type:"help",home}
  const consent = (value:boolean) => ({type:"consent",home,value})
  assert.throws(() => get("a",help),Refusal)
  get("b",consent(true))
  function ask() {
    const {key,id} = get("a",help).invitation!
    const {knock} = get("new",{...request,key}).invitation!
    return {id,knock}
  }
  const first = ask()
  assert.throws(() => get("new",{...first,type:"confirm"}),Refusal)
  get("a",{type:"approve",...first})
  assert.equal(get("new").apartment,undefined)
  get("b",consent(false))
  assert.throws(() => get("new",{...first,type:"confirm"}),Refusal)
  get("b",consent(true))
  const second = ask()
  get("a",{type:"approve",...second})
  get("new",{type:"withdraw",...second})
  assert.throws(() => get("new",{type:"confirm",...second}),Refusal)
  get("a",{type:"cancel",id:second.id})
  const last = ask()
  get("a",{type:"approve",...last})
  const confirm = {type:"confirm",...last}
  const result = get("new",confirm)
  assert.notEqual(result.apartment!.id,home)
  assert.equal(result.apartment!.help,false)
  assert.doesNotMatch(JSON.stringify(result),/secret sunrise/)
  assert.equal(get("b").apartment,undefined)
  assert.equal(widget("b",home),null)
  assert.throws(() => get("new",confirm),Refusal)
})

test("review lists personal pages only for their author and only inside the current home", t => {
  const {get,join,offer,review,now} = world(t)
  const home = join()
  assert.equal(get("a").apartment!.review,undefined)
  assert.equal(review("a",offer.id).apartment!.review,undefined)
  assert.deepEqual(review("a",home).apartment!.review,[{title:"secret sunrise",at:now}])
  const guest = review("b",home)
  assert.deepEqual(guest.apartment!.review,[])
  assert.doesNotMatch(JSON.stringify(guest),/secret sunrise/)
  assert.equal(review("c",home).apartment,undefined)
})

test("the original account can stop a replacement before any request or approval", t => {
  const {get,join,request} = world(t)
  const home = join()
  get("b",{type:"consent",home,value:true})
  const link = get("a",{type:"help",home}).invitation!
  const original = get("b")
  assert.equal(original.apartment!.recovery,link.id)
  assert.equal(original.invitation,undefined)
  assert.ok(!JSON.stringify(original).includes(link.key!))
  get("b",{type:"consent",home,value:false})
  assert.equal(get("b").apartment!.recovery,undefined)
  assert.throws(()=>get("new",{...request,key:link.key}),Refusal)
})
