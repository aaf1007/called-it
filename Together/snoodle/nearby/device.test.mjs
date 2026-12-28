// Optional live companion. Open Play nearby on an iPhone simulator on this
// Mac, create a room and supply the local QR screenshot in SNOODLE_HOST_QR.
// Compare the two codes, accept, and follow the printed prompts on the host.
import assert from "node:assert/strict"
import {networkInterfaces} from "node:os"
import {test} from "node:test"
import jsQR from "jsqr"
import sharp from "sharp"
import {webkit} from "@playwright/test"
import {solve} from "../games/bloom.ts"

const screenshot=process.env.SNOODLE_HOST_QR

async function localInvite() {
  const {data,info}=await sharp(screenshot).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const qr=jsQR(new Uint8ClampedArray(data),info.width,info.height)
  assert.ok(qr,"Could not read the invite on the simulator")
  const link=new URL(qr.data)
  const own=Object.values(networkInterfaces()).flat().some(entry=>entry?.address===link.hostname)
  assert.ok(own && link.protocol==="http:" && link.port && link.pathname==="/" && !link.search &&
    !link.username && !link.password && /^#room=[0-9a-f]{32}&ws=\d{1,5}$/.test(link.hash),
    "This test accepts only a nearby room on the same Mac")
  return link.href
}

test("WebKit guest joins the native room, plays Word Bloom and reconnects",{
  skip:!screenshot, timeout:300000
},async t=>{
  const link=await localInvite()
  const browser=await webkit.launch()
  t.after(()=>browser.close())
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:375,height:730}})
  page.setDefaultTimeout(60000)
  const errors=[]
  page.on("pageerror",e=>errors.push(e.message))
  const tap=async name=>page.getByRole("button",{name,exact:true}).tap()
  const tiles=page.getByRole("button",{name:/^[A-Z], row \d, column \d$/})
  await page.goto(link).catch(()=>assert.fail("Local room did not load"))
  assert.ok(!new URL(page.url()).hash)
  await page.locator("input").fill("Sky")
  await page.locator('[data-sn="begin"]').tap()
  const code=await page.locator(".near-code").innerText()
  assert.ok(/^[0-9A-F]{4}$/.test(code))
  console.info("Approve only the matching simulator code",code)
  await page.locator('[data-game-action="open:bloom"]').tap()
  console.info("Accept Sky’s invitation and tap I’m ready")
  await page.getByText(/ is ready!$/).waitFor()
  await tap("I’m ready")
  await tiles.first().waitFor()
  const letters=(await tiles.allTextContents()).join("")
  assert.equal(letters.length,16)
  const [word,path]=[...solve(letters).words].sort(([a],[b])=>b.length-a.length)[0]
  for(const index of path)await tiles.nth(index).tap()
  const saved=page.locator(".mine").getByText(word,{exact:true})
  await saved.waitFor()
  console.info("Automatic collection succeeded. Reloading.")
  await page.reload()
  await page.locator('[data-sn="begin"]').tap()
  const game=page.locator('[data-game-action="open:bloom"]')
  await game.or(tiles.first()).first().waitFor()
  if(await game.isVisible())await game.tap()
  await saved.waitFor()
  assert.equal((await tiles.allTextContents()).join(""),letters)
  console.info("Saved word survived reconnect. Tap Finish early or let the clock run out.")
  const scores=page.locator(".scoreLists")
  const end=page.getByRole("button",{name:"End round",exact:true})
  await end.or(scores).first().waitFor({timeout:105000})
  if(await end.isVisible())await end.tap()
  await scores.getByText(word,{exact:false}).first().waitFor()
  console.info("Score and word verified. Return to all games and close for both.")
  await page.getByText("Room closed",{exact:true}).waitFor()
  assert.deepEqual(errors,[])
})
