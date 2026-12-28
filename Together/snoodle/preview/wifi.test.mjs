import assert from "node:assert/strict"
import {execFileSync} from "node:child_process"
import {mkdtemp, rm} from "node:fs/promises"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {after, test} from "node:test"
import {chromium, webkit} from "@playwright/test"
import {launchLoopback} from "../wifi/loopback.mjs"

const output = await mkdtemp(join(tmpdir(), "Snoodle Wi-Fi UI "))
after(() => rm(output, {recursive:true,force:true}))
execFileSync(process.execPath,[join(import.meta.dirname,"package.mjs"),output])

async function tap(phone,...ids) {
  for (const id of ids) await phone.locator('[data-sn="'+id+'"]').first().tap()
}

for (const engine of [webkit,chromium]) {
  test(engine.name()+" · the packaged QR page opens two private seats, a note and a daily reveal", {timeout:45000}, async t=>{
    const {hostURL,mia,sam,stop} = await launchLoopback(output)
    const browser = await engine.launch()
    t.after(async()=>{await browser.close();await stop()})
    const mac = await browser.newPage({viewport:{width:1280,height:720}})
    await mac.goto(hostURL)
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
      assert.match(await phone.locator("#cover").innerText(),/unencrypted/)
      assert.equal(new URL(phone.url()).hash,"")
      assert.deepEqual(posts,[])
      return {phone,posts}
    }
    const {phone:a,posts}=await open(mia,320)
    const {phone:b}=await open(sam,390)
    const {phone:copy}=await open(mia,360)
    await tap(a,"joinDemo")
    await a.locator(".mix-deck").waitFor()
    await tap(copy,"joinDemo")
    await copy.getByText(/code has already been used/).waitFor()
    assert.equal(await copy.locator(".mix-deck").count(),0)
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
