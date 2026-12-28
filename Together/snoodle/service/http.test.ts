import test from "node:test"
import assert from "node:assert/strict"
import {request} from "node:http"
import {once} from "node:events"
import {mkdtempSync,rmSync} from "node:fs"
import {join} from "node:path"
import {tmpdir} from "node:os"
import {engine} from "../library.ts"
import {token,Database} from "./database.ts"
import {caller, service} from "./http.ts"
import type {Providers} from "./identity.ts"
import type {Status} from "../life/api.ts"
import type {View as Room} from "../apartment/server.ts"

async function listen(file:string, origin:string, providers:Providers) {
  const db = new Database(file)
  const server = service(db,engine,providers,{origin,appId:"TEAM.ca.calledit.pilot"})
  server.listen(0,"127.0.0.1")
  await once(server,"listening")
  async function close() {
    server.close()
    await once(server,"close")
    db.close()
  }
  const address = server.address()
  if (!address || typeof address === "string") throw Error()
  const http = async (path:string, body?:object, session="", source=origin) => {
    const req = request({port:address.port,hostname:"127.0.0.1",path,method:body?"POST":"GET",
      headers:{host:new URL(origin).host,origin:source,authorization:"Bearer " + session,"content-type":"application/json"}})
    req.end(body && JSON.stringify(body))
    const [res] = await once(req,"response")
    let data = ""
    for await (const chunk of res) data += chunk
    return {status:res.statusCode as number, data}
  }
  async function call<T>(endpoint:string, params:object, session = ""):Promise<T> {
    const r = await http("/v1/" + endpoint,params,session)
    assert.equal(r.status,200,endpoint + " failed " + (r.status !== 200 ? r.data : ""))
    return JSON.parse(r.data)
  }
  return {http,call,close}
}

test("three network clients race one key, enter the real apartment and lose access on unlink", async t => {
  const {http,call,close} = await listen(":memory:","http://127.0.0.1:8787",{sandbox:true})
  t.after(close)
  async function login(name:string) {
    const challenge = await call<{key:string,testCode:string}>("begin",{method:"email",email:name+"@example.test"})
    const {session} = await call<{session:string}>("verify",{key:challenge.key,proof:challenge.testCode})
    return {session,sync:(command?:object) => call<Status>("sync",{id:token(),command},session)}
  }
  assert.equal((await http("/v1/sync",{})).status,401)
  assert.equal((await http("/v1/begin",{},"","https://example.org")).status,400)
  assert.match((await http("/.well-known/apple-app-site-association")).data,/TEAM.ca.calledit.pilot/)
  const owner = await login("home")
  const setup = {character:0,name:"Avery",zone:"UTC",sofa:"mint",pick:null,
    surprise:{item:{kind:"note",text:"A secret"},reveal:{method:"instant"}}}
  const {key} = (await owner.sync({type:"create",access:"instant",setup})).invitation!
  const page = await http("/invite")
  assert.doesNotMatch(page.data,/Avery|A secret|mint/)
  assert.ok(key && !page.data.includes(key))
  const users = await Promise.all([login("b"),login("c")])
  const race = await Promise.all(users.map(({session}) => http("/v1/sync",
    {id:token(),command:{type:"request",key,name:"Guest"}},session)))
  assert.deepEqual(race.map(r=>r.status).sort(),[200,410])
  const partner = users[race.findIndex(r=>r.status===200)]
  const home = (await owner.sync()).apartment!.id
  const view = (await partner.sync()).apartment!.screen!
  assert.doesNotMatch(JSON.stringify(view),/A secret/)
  assert.deepEqual(Object.keys(view.features).sort(),["apartment","dates","doodle","games"])
  assert.equal((view.features.apartment as Room).room.sofa,1)
  const action = {type:"preview",slot:"rug",index:1,version:0}
  const preview = await owner.sync({type:"act",home,command:{area:"apartment",action}})
  assert.equal((preview.apartment!.screen!.features.apartment as Room).preview?.index,1)
  assert.equal(((await partner.sync()).apartment!.screen!.features.apartment as Room).preview,null)
  const {grant} = await call<{grant:string}>("grant",{home},partner.session)
  const mail = await http("/v1/widget",{home},grant)
  assert.match(mail.data,/mail-1/)
  assert.doesNotMatch(mail.data,/A secret/)
  await partner.sync({type:"unlink",home})
  assert.equal((await owner.sync()).apartment,undefined)
  assert.deepEqual(await call("widget",{home},grant),{state:null})
})

test("email partners return to the same apartment after a service restart and fresh sign-ins", async t => {
  const folder = mkdtempSync(join(tmpdir(),"snoodle-pair-"))
  const mailbox = new Map<string,string>()
  const origin = "https://play.example.test"
  const start = () => listen(join(folder,"homes.sqlite"),origin,{
    send:async (email,code) => {mailbox.set(email,code)},
  })
  let api = await start()
  t.after(async () => {
    await api.close()
    rmSync(folder,{recursive:true,force:true})
  })
  async function login(email:string) {
    mailbox.delete(email)
    const challenge = await api.call<{key:string}>("begin",{method:"email",email})
    assert.deepEqual(Object.keys(challenge),["key"])
    const proof = mailbox.get(email)
    assert.ok(proof)
    const {session} = await api.call<{session:string}>("verify",{...challenge,proof})
    return {session,sync:(command?:object) => api.call<Status>("sync",{id:token(),command},session)}
  }
  assert.deepEqual(await api.call("info",{}),{origin,sandbox:false,email:true,apple:false})
  const emails = ["ada@example.test","bo@example.test"]
  const [owner,guest] = await Promise.all(emails.map(login))
  const setup = {name:"Ada",character:0,sofa:"mint",zone:"UTC",pick:null,
    surprise:{item:{kind:"note",text:"Moon picnic"},reveal:{method:"instant"}}}
  const {key} = (await owner.sync({type:"create",access:"ask",setup})).invitation!
  const waiting = await guest.sync({type:"request",key,name:"Bo"})
  assert.equal(waiting.apartment,undefined)
  const {id,knock} = (await owner.sync()).invitation!
  const home = (await owner.sync({type:"approve",id,knock})).apartment!.id
  assert.doesNotMatch(JSON.stringify(await guest.sync()),/Moon picnic/)
  const mail = (type:string) => guest.sync({type:"act",home,command:{area:"mail",action:{type,id:"mail-1"}}})
  await mail("open")
  await mail("heart")
  await api.close()
  api = await start()
  for (const account of [owner,guest]) {
    assert.equal((await account.sync()).apartment?.id,home)
    await api.call("logout",{},account.session)
    assert.equal((await api.http("/v1/sync",{},account.session)).status,401)
  }
  for (const account of await Promise.all(emails.map(login))) {
    const room = (await account.sync()).apartment!
    assert.equal(room.id,home)
    const letters = room.screen!.inbox.letters
    assert.equal(letters.length,1)
    assert.equal(letters[0].loved,true)
    assert.match(JSON.stringify(letters[0].item),/Moon picnic/)
  }
})

test("only an isolated loopback service may return sandbox codes and internal test pages", () => {
  const db = new Database(":memory:")
  try {
    for (const origin of ["http://example.org","https://example.org","http://127.0.0.1:9000/host"]) {
      assert.throws(() => service(db,engine,{sandbox:true},{origin}))
    }
    assert.throws(() => service(db,engine,{}, {origin:"https://example.org",preview:async () => ""}))
    assert.throws(() => service(db,engine,{}, {origin:"http://example.org"}))
  } finally { db.close() }
})

test("only a local proxy can supply the last verified client address",()=>{
  assert.equal(caller("198.51.100.4","203.0.113.6"),"198.51.100.4")
  assert.equal(caller("127.0.0.1","203.0.113.5, 198.51.100.14"),"198.51.100.14")
  assert.equal(caller("::1","203.0.113.5, not an address"),"0:0:0:0")
  assert.equal(caller("::1","::ffff:192.0.2.1"),"192.0.2.1")
  assert.equal(caller("::1","2001:db8::1"),caller("::1","2001:0db8::ffff:3:b"))
  assert.notEqual(caller("::1","2001:db8::1"),caller("::1","2001:db8:1::1"))
})

test("checking a busy key cannot block sign-ins or another visitor behind the proxy",async t=>{
  const db = new Database(":memory:")
  const server = service(db,engine,{send:async()=>{}},{origin:"https://demo.example.test"})
  server.listen(0,"127.0.0.1")
  await once(server,"listening")
  t.after(async () => {server.close(); await once(server,"close"); db.close()})
  const addr = server.address()
  if (!addr || typeof addr === "string") throw Error()
  const {port}=addr
  async function status(path:string,ip="192.0.2.1") {
    const req = request({hostname:"127.0.0.1",port,path:"/v1/"+path,method:"POST",
      headers:{"host":"demo.example.test","content-type":"application/json","x-forwarded-for":ip}})
    req.end(JSON.stringify(path==="peek" ? {key:token()} : {method:"email",email:"test@example.test"}))
    const [res] = await once(req,"response")
    res.resume()
    return res.statusCode
  }
  for (let i=0;i<180;i++) assert.equal(await status("peek"),410)
  assert.equal(await status("peek"),429)
  assert.equal(await status("peek","192.0.2.2"),410)
  assert.equal(await status("begin"),200)
})
