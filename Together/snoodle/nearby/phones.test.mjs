import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {once} from "node:events"
import {mkdtemp,readFile,rm} from "node:fs/promises"
import {createServer} from "node:http"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {after,test} from "node:test"
import {WebSocketServer} from "ws"
import {chromium,webkit} from "@playwright/test"
import {solve} from "../games/bloom.ts"
import {Reader} from "./frames.ts"

const temp=await mkdtemp(join(tmpdir(),"nearby-"))
after(()=>rm(temp,{recursive:true,force:true}))
const html=join(temp,"Nearby.html")
execFileSync(process.execPath,[join(import.meta.dirname,"../build.mjs"),html,join(import.meta.dirname,"main.ts")])
const page=await readFile(html)

// Exercise the two full documents, including the normal browser WebSocket.
// Only the native message handler is replaced. Native framing is covered
// separately by NearbyRoomTests and by the simulator-to-browser walkthrough.
async function fixture(t,host){
  const server=createServer((_,res)=>{
    res.writeHead(200,{"content-type":"text/html; charset=utf-8","cache-control":"no-store"})
    res.end(page)
  })
  const sockets=new WebSocketServer({host:"127.0.0.1",port:0,maxPayload:4096})
  await once(sockets,"listening")
  server.listen(0,"127.0.0.1")
  await once(server,"listening")
  const base="http://127.0.0.1:"+server.address().port+"/"
  let id="",key="",link="",socket,allowed=false,dismissed=false
  let network="up",departures=0
  const saved=Promise.withResolvers()
  const code=()=>key.slice(-4).toUpperCase()
  const emit=data=>host.evaluate(input=>window.receiveFromPhone(input),{id,...data})
  t.after(()=>{
    for(const client of sockets.clients)client.terminate()
    sockets.close()
    server.close()
    server.closeAllConnections()
  })
  await host.exposeFunction("ios",async message=>{
    switch(message.t){
      case "nearby":
        key=""
        allowed=false
        socket=undefined
        id=message.id
        link=base+"#room="+id+"&ws="+sockets.address().port
        return emit({t:"ready",link})
      case "approve":
        assert.equal(message.code,code())
        allowed=true
        return emit({t:"approved"})
      case "data":
        assert.ok(allowed)
        assert.ok(Buffer.byteLength(JSON.stringify(message.data))<96*1024)
        if(network!=="muted")return socket?.send(JSON.stringify(message))
        break
      case "end":socket?.send(JSON.stringify({t:"ended"}));break
      case "dismiss":dismissed=true
    }
  })
  await host.addInitScript(()=>{
    window.calledItLaunch={selected:"bloom",progress:{}}
    const bridge={postMessage:value=>window.ios(value)}
    window.webkit??={}
    window.webkit.messageHandlers??={}
    window.webkit.messageHandlers.together=bridge
  })
  sockets.on("connection",client=>{
    if(network==="down")return client.terminate()
    const reader=new Reader(1)
    client.on("message",raw=>{
      const msg=JSON.parse(raw)
      if(msg.t==="end")departures++
      if(network==="stalled")return
      if(msg.role==="guest"){
        if(msg.id!==id)return client.send('{"t":"ended"}')
        if(key && msg.key!==key)return client.send('{"t":"ended","reason":"full"}')
        socket=client
        key=msg.key
        client.send('{"t":"ready"}')
        client.send(JSON.stringify({t:"peer",code:code()}))
        void emit({t:"peer",code:code()})
      }else if(client!==socket)return
      else if(msg.t==="ping")client.send('{"t":"pong"}')
      else if(msg.t==="data" && allowed){
        const action=reader.read(msg.data)?.action
        const delivered=emit(msg)
        if(action?.type==="draft")void delivered.then(saved.resolve,saved.reject)
      }
      else if(msg.t==="end")void emit({t:"guestLeft"})
    })
    client.on("close",()=>{
      if(socket===client && !host.isClosed())void emit({t:"left"}).catch(()=>{})
    })
  })
  return {base,invite:()=>link,left:()=>dismissed,departures:()=>departures,saved:saved.promise,
    setNetwork:mode=>{network=mode;if(mode==="down")socket?.terminate()}}
}

const click=async(page,...controls)=>{
  for(const value of controls)await page.locator('[data-sn="'+value+'"]').tap()
}
const button=(page,name)=>page.getByRole("button",{name,exact:true})
const tiles=phone=>phone.getByRole("button",{name:/^[A-Z], row \d, column \d$/})

async function playing(t,engine){
  const browser=await engine.launch()
  const phone=async()=>{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:375,height:700}})
    p.setDefaultTimeout(5000)
    return p
  }
  const a=await phone(),b=await phone()
  const bridge=await fixture(t,a)
  t.after(()=>browser.close())
  await a.goto(bridge.base)
  await click(a,"begin")
  await a.locator(".sn-qr").waitFor()
  await b.goto(bridge.invite())
  await b.locator("input").fill("Blair")
  await click(b,"begin")
  await click(a,"approve")
  for(const p of [a,b])await button(p,"I’m ready").waitFor()
  return {a,b,bridge,phone}
}

for(const engine of [webkit,chromium]){
  test(engine.name()+" nearby · an invite sent during a silent drop arrives once after rejoin",{timeout:22000},async t=>{
    const {a,b,bridge}=await playing(t,engine)
    bridge.setNetwork("muted")
    await button(a,"Back to all games").tap()
    await a.locator('[data-game-action="open:plot"]').tap()
    await a.locator(".arena.plot").waitFor()
    assert.equal(await b.locator(".near-invite").count(),0)
    await b.reload()
    await button(a,"Invite again").waitFor()
    bridge.setNetwork("up")
    await click(b,"begin")
    await b.locator(".near-invite").waitFor()
    const back=button(b,"Back to all games")
    const invitation=await b.locator(".near-invite").boundingBox()
    assert.ok(invitation.y+invitation.height <= (await back.boundingBox()).y)
    await click(b,"decline")
    await b.reload()
    await click(b,"begin")
    await button(b,"I’m ready").waitFor()
    assert.equal(await b.locator(".near-invite").count(),0)
  })

  test(engine.name()+" nearby · a partner invitation cannot cancel a press on Leave",{timeout:15000},async t=>{
    const {a,b}=await playing(t,engine)
    for(const p of [a,b])await button(p,"Back to all games").tap()
    const leave=await button(a,"Leave").boundingBox()
    await a.mouse.move(leave.x+leave.width/2,leave.y+leave.height/2)
    await a.mouse.down()
    await b.locator('[data-game-action="open:plot"]').tap()
    await a.locator(".near-invite").waitFor()
    await a.mouse.up()
    await button(a,"Close for both").waitFor()
  })

  test(engine.name()+" nearby · only a new host-approved code can restore a lost tab",{timeout:25000},async t=>{
    const {a,b,bridge,phone}=await playing(t,engine)
    const old=bridge.invite()
    await button(b,"Back to all games").tap()
    await b.locator('[data-game-action="open:plot"]').tap()
    await click(a,"accept")
    const draft="apple pie on the moon"
    await b.getByRole("textbox").fill(draft)
    // Wait for server confirmation by reloading the original tab.
    await bridge.saved
    await b.reload()
    await click(b,"begin")
    await b.getByRole("textbox").waitFor()
    assert.equal(await b.getByRole("textbox").inputValue(),draft)
    await b.close()
    await button(a,"Invite again").tap()
    await button(a,"Keep waiting").tap()
    assert.equal(bridge.invite(),old)
    await button(a,"Invite again").tap()
    await button(a,"Create new code").tap()
    await a.locator(".sn-qr").waitFor()
    assert.notEqual(bridge.invite(),old)
    const c=await phone()
    await c.goto(old)
    await click(c,"begin")
    await c.getByText("Room closed",{exact:true}).waitFor()
    await c.goto(bridge.invite())
    await click(c,"begin")
    await a.locator(".near-code").waitFor()
    await c.locator(".near-code").waitFor()
    assert.equal(await c.locator(".near-code").innerText(),await a.locator(".near-code").innerText())
    // The nickname field still exists behind the inert code sheet.
    assert.equal(await c.locator(".arena, textarea").count(),0)
    assert.equal(await c.locator("#app").evaluate(el=>el.inert),true)
    assert.ok(!(await c.locator("body").innerText()).includes("Blair"))
    assert.ok((await a.locator("#cover").innerText()).includes("Blair"))
    await click(a,"approve")
    await c.locator(".arena.plot").waitFor()
    await c.getByRole("textbox").waitFor()
    assert.equal(await c.getByRole("textbox").inputValue(),draft)
    assert.equal(await a.getByRole("textbox").inputValue(),"")
    await c.getByRole("textbox").fill("With extra cinnamon")
    await button(c,"Seal my half").tap()
    await button(c,"Change my line").waitFor()
  })

  test(engine.name()+" nearby · refused connections keep the tab's approved seat for retries",{timeout:35000},async t=>{
    const {a,b,bridge}=await playing(t,engine)
    await b.reload()
    bridge.setNetwork("down")
    await click(b,"begin")
    await button(b,"Try again").waitFor({timeout:14000})
    await a.getByText("Waiting for your partner",{exact:true}).waitFor()
    await b.reload()
    await button(b,"Rejoin room").tap()
    await button(b,"Try again").waitFor({timeout:14000})
    bridge.setNetwork("up")
    await button(b,"Try again").tap()
    for(const p of [a,b])await button(p,"I’m ready").waitFor()
    assert.equal(bridge.departures(),0)
  })

  test(engine.name()+" nearby · a stalled hello does not send an end packet",{timeout:32000},async t=>{
    const {a,b,bridge}=await playing(t,engine)
    await b.reload()
    bridge.setNetwork("stalled")
    await click(b,"begin")
    await button(b,"Try again").waitFor({timeout:21500})
    bridge.setNetwork("up")
    await button(b,"Try again").tap()
    for(const p of [a,b])await button(p,"I’m ready").waitFor()
    assert.equal(bridge.departures(),0)
  })

  test(engine.name()+" nearby · privacy, two word racers, a tab reload, an invitation and leaving",{timeout:60000},async t=>{
    const browser=await engine.launch()
    const errors=[]
    const phone=async width=>{
      const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height:width===320?568:844}})
      p.setDefaultTimeout(7500)
      p.on("pageerror",e=>errors.push(e.message))
      return p
    }
    const a=await phone(390)
    const b=await phone(320)
    const bridge=await fixture(t,a)
    t.after(()=>browser.close())
    await a.goto(bridge.base)
    await a.locator("input").fill("Avery")
    await click(a,"begin")
    await a.locator(".sn-qr").waitFor()
    await b.goto(bridge.invite())
    assert.equal(new URL(b.url()).hash,"")
    await b.locator("input").fill("Blair")
    await click(b,"begin")
    for(const p of [a,b]){
      await p.locator(".near-code").waitFor()
      assert.ok(!/Avery|Blair/.test(await p.locator("#cover").innerText()))
    }
    assert.equal(await a.locator(".near-code").innerText(),await b.locator(".near-code").innerText())
    await click(a,"approve")
    await button(a,"I’m ready").tap()
    await b.getByText("Avery is ready!").waitFor()
    await button(b,"I’m ready").tap()
    for(const p of [a,b])await tiles(p).first().waitFor()
    const letters=(await tiles(a).allTextContents()).join("")
    assert.equal(letters.length,16)
    assert.equal((await tiles(b).allTextContents()).join(""),letters)
    const [word,path]=[...solve(letters).words].sort(([a],[b])=>b.length-a.length)[0]
    for(const index of path)await tiles(b).nth(index).tap()
    await b.locator(".mine").getByText(word,{exact:true}).waitFor()
    assert.equal(await a.locator(".mine").getByText(word,{exact:true}).count(),0)
    await b.reload()
    await button(b,"Rejoin room").waitFor()
    assert.equal(await b.locator("input").count(),0)
    await click(b,"begin")
    await b.locator(".mine").getByText(word,{exact:true}).waitFor()
    await a.evaluate(()=>window.receiveFromPhone({t:"active",active:false}))
    await a.locator("#cover .sn-brand").waitFor()
    await a.evaluate(()=>window.receiveFromPhone({t:"active",active:true}))
    await click(a,"continue")
    await button(a,"Finish early").tap()
    await button(b,"End round").tap()
    for(const p of [a,b])await p.getByText("Blair wins!",{exact:true}).waitFor()
    await button(b,"Back to all games").tap()
    await b.locator('[data-game-action="open:plot"]').tap()
    await a.locator('[data-sn="accept"]').waitFor()
    await click(a,"accept")
    await a.locator(".arena.plot").waitFor()
    await b.reload()
    await click(b,"begin")
    await b.locator(".arena.plot").waitFor()
    await button(a,"Back to all games").tap()
    await click(a,"ask","continue","ask","quit")
    await b.getByText("Room closed",{exact:true}).waitFor()
    assert.equal(bridge.left(),true)
    assert.deepEqual(errors,[])
  })
}
