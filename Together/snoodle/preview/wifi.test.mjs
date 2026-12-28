import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {mkdtemp, rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {after, test} from "node:test"
import {chromium, webkit} from "@playwright/test"
import {launchLoopback} from "../wifi/loopback.mjs"
import {packageWifi} from "../wifi/package.mjs"

const output = await mkdtemp(join(tmpdir(), "Snoodle Wi-Fi UI "))
after(() => rm(output, {recursive:true,force:true}))
execFileSync(process.execPath,[join(import.meta.dirname,"../build.mjs"),join(output,"Support/Snoodle.html")])
await packageWifi(output)

async function tap(phone,...ids) {
  for (const id of ids) await phone.locator('[data-sn="'+id+'"]').first().tap()
}

for (const engine of [webkit,chromium]) {
  test(engine.name()+" · a lost seat response survives reload and requires another tap", {timeout:25000}, async t=>{
    const {mia,stop} = await launchLoopback(output)
    t.after(stop)
    const browser = await engine.launch()
    t.after(()=>browser.close())
    const phone = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:320,height:640}})
    phone.setDefaultTimeout(6000)
    const attempts = []
    phone.on("request",request=>{
      if(new URL(request.url()).pathname==="/seat") attempts.push(request.postDataJSON())
    })
    let lost
    await phone.route("**/seat",async route=>{
      lost = await route.fetch()
      await route.abort()
    },{times:1})
    await phone.goto(mia)
    await tap(phone,"joinDemo")
    await phone.getByText(/try again in this tab/).waitFor()
    assert.equal(lost.status(),200)
    await phone.reload()
    await phone.getByText("Join as Mia",{exact:true}).waitFor()
    assert.equal(phone.url(),new URL(mia).origin+"/wifi")
    assert.equal(attempts.length,1)
    await tap(phone,"joinDemo")
    await phone.locator(".mix-deck").waitFor()
    assert.equal(attempts.length,2)
    assert.deepEqual(attempts[1],attempts[0])
    assert.equal(await phone.evaluate(()=>sessionStorage.getItem("snoodle.session.wifi")),(await lost.json()).session)
    assert.equal(await phone.evaluate(()=>sessionStorage.getItem("snoodle.join.wifi")),null)
    assert.equal(await phone.evaluate(()=>localStorage.length),0)
  })

  test(engine.name()+" · the packaged QR page opens two private seats, a note and a daily reveal", {timeout:45000}, async t=>{
    const {hostURL,mia,sam,stop} = await launchLoopback(output)
    const browser = await engine.launch()
    t.after(async()=>{await browser.close();await stop()})
    const mac = await browser.newPage({viewport:{width:1280,height:720}})
    await mac.goto(hostURL)
    const demoId="Demo "+new URL(mia).port
    await mac.getByText(demoId,{exact:true}).waitFor()
    assert.equal(await mac.locator(".phones [role=img] svg").count(),2)
    assert.ok(await mac.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))

    const errors=[]
    async function open(url,width) {
      const phone = await browser.newPage({hasTouch:true,isMobile:true,viewport:{width,height:700}})
      phone.setDefaultTimeout(6000)
      phone.on("pageerror",error=>errors.push(error.message))
      const posts=[]
      phone.on("request",request=>{
        const {origin,pathname,hash}=new URL(request.url())
        if(origin!==new URL(url).origin || hash) errors.push("Unexpected destination")
        if(request.method()==="POST") posts.push(pathname)
      })
      await phone.goto(url)
      await phone.getByText("Play on two phones",{exact:true}).waitFor()
      await phone.getByText(url===mia?"Join as Mia":"Join as Sam",{exact:true}).waitFor()
      assert.ok((await phone.locator("#cover").innerText()).includes(demoId))
      assert.match(await phone.locator("#cover").innerText(),/unencrypted/)
      assert.equal(new URL(phone.url()).hash,"")
      assert.deepEqual(posts,[])
      return {phone,posts}
    }
    const {phone:a,posts}=await open(mia,320)
    const {phone:b}=await open(sam,390)
    const {phone:copy,posts:copyPosts}=await open(mia,360)
    await a.reload()
    await a.getByText("Join as Mia",{exact:true}).waitFor()
    assert.deepEqual(posts,[])
    await tap(a,"joinDemo")
    await a.locator(".mix-deck").waitFor()
    await tap(copy,"joinDemo")
    await copy.getByText(/Mia’s code has already been used. Scan Sam’s code/).waitFor()
    assert.equal(await copy.evaluate(()=>sessionStorage.getItem("snoodle.join.wifi")),null)
    assert.equal(await copy.locator(".mix-deck").count(),0)
    await copy.goto(sam)
    await copy.getByText("Join as Sam",{exact:true}).waitFor()
    assert.equal(new URL(copy.url()).hash,"")
    assert.deepEqual(copyPosts,["/seat"])
    await tap(b,"joinDemo")
    await b.locator(".mix-deck").waitFor()
    for(const [phone,name] of [[a,"Mia"],[b,"Sam"]]){
      await tap(phone,"settings")
      await phone.getByText("Playing as "+name).waitFor()
      assert.equal(await phone.locator('[data-sn="account"],[data-sn="name"],[data-sn="recovery"]').count(),0)
      await tap(phone,"keepsakes")
      assert.equal(await phone.locator('[data-sn="leave"]').count(),0)
      await tap(phone,"back","back")
      assert.equal(await phone.evaluate(()=>localStorage.length),0)
    }
    await tap(b,"inbox","letter/mail-1","spot/0")
    assert.doesNotMatch(await b.locator("body").innerText(),/the warm side/)
    await tap(b,"spot/1","heart")
    await a.getByText("1/3",{exact:true}).waitFor()
    await b.reload()
    await b.getByText("1/3",{exact:true}).waitFor()
    await tap(a,"question","pick/0","next","pick/1","seal")
    await tap(b,"question","pick/1","next","pick/0","seal")
    for(const phone of [a,b]) await phone.getByText("+5 shared hearts",{exact:true}).waitFor()
    await a.reload()
    await a.getByText("2/3",{exact:true}).waitFor()
    assert.deepEqual([...new Set(posts)],["/seat","/v1/sync"])
    assert.equal(posts.filter(path=>path==="/seat").length,1)
    assert.deepEqual(errors,[])
    await a.evaluate(()=>sessionStorage.setItem("snoodle.session.wifi","x".repeat(43)))
    await a.getByText(/This seat has closed/).waitFor()
    assert.equal(await a.locator("#app button").count(),0)
  })
}
