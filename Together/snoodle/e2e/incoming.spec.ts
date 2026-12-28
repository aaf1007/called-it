import {randomUUID} from "node:crypto"
import {test,expect,type Page} from "@playwright/test"
import {fill,tap,read,openApp,signIn,spareKey} from "./phones.ts"

async function invite(page:Page,email?:string) {
  await openApp(page)
  await tap(page,"createHome")
  await fill(page,"name","Mia")
  await tap(page,"next","skip","skip","instant","create")
  await signIn(page,email)
  await tap(page,"create")
  return spareKey(page)
}

function follow(page:Page,url:string) {
  return page.evaluate(href=>window.snoodleLink?.(href),url)
}

for (const signedIn of [true,false]) {
  test("crossed invitations wait for a choice when signed "+(signedIn?"in":"out"),async({page,browser,baseURL})=>{
    const phone=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
    const email=randomUUID()+"@example.test"
    try {
      const [own,incoming]=await Promise.all([invite(page,email),invite(phone)])
      if (!signedIn) {
        await tap(page,"logout","confirmLogout")
        await expect(page.locator("[data-sn=restore]")).toBeVisible()
      }
      await follow(page,incoming)
      if (!signedIn) {
        await fill(page,"guestName","Sam")
        await tap(page,"request")
        await signIn(page,email)
      }
      const waiting=page.getByText("Another spare key is waiting")
      await expect(waiting).toBeVisible()
      await page.reload()
      await expect(waiting).toBeVisible()
      expect(await spareKey(page)).toBe(own)
      await tap(page,"cancel")
      await expect(page.locator("[name=guestName]")).toBeVisible()
      expect((await read(page)).apartment).toBeUndefined()
      await fill(page,"guestName","Sam")
      await tap(page,"request")
      for (const p of [page,phone]) await expect(p.locator(".mix-deck")).toBeVisible()
    } finally { await phone.close() }
  })
}

test("a key opened over a shared apartment survives a lost first online check",async({page,browser,baseURL})=>{
  const partner=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  try {
    const incoming=await invite(partner)
    await openApp(page)
    await tap(page,"local")
    await fill(page,"name","Eli")
    await fill(page,"partner","Ash")
    await tap(page,"next","skip","skip","settings","ask","exit","restore")
    await signIn(page)
    await tap(page,"resume")
    await page.getByRole("button",{name:/Continue as/}).tap()
    await expect(page.locator(".mix-deck")).toBeVisible()
    await page.route("**/v1/sync",route=>route.abort(),{times:1})
    await follow(page,incoming)
    await expect(page.locator("[name=guestName]")).toBeVisible()
    await page.reload()
    await expect(page.locator("[name=guestName]")).toBeVisible()
    expect((await read(page)).apartment).toBeUndefined()
    await tap(page,"decline")
    await expect(page.locator("[data-sn=resume]")).toBeVisible()
  } finally { await partner.close() }
})
