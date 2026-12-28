import {randomUUID} from "node:crypto"
import {expect,type Page} from "@playwright/test"

export async function openApp(page:Page) {
  await page.goto("/app")
  await expect(page.locator('[data-sn="createHome"]')).toBeVisible()
}

export async function tap(page:Page,...ids:string[]) {
  for (const id of ids) await page.locator('[data-sn="'+id+'"]').first().tap()
}

export async function fill(page:Page,name:string,value:string) {
  await page.locator('[name="'+name+'"]').fill(value)
}

export async function signIn(page:Page,email=randomUUID()+"@example.test") {
  await fill(page,"email",email)
  await tap(page,"email")
  await expect(page.locator("[name=otp]")).toBeVisible()
  const text = await page.locator(".test-code").innerText()
  const code = text.match(/\d{6,8}/)?.[0]
  if (!code) throw new Error("A local-only sign-in code was expected")
  await fill(page,"otp",code)
  await tap(page,"verify")
}

export async function spareKey(page:Page) {
  await expect(page.locator(".sn-qr")).toBeVisible()
  return page.evaluate(async()=>{
    const r=await fetch("/v1/sync",{method:"POST",headers:{
      "Content-Type":"application/json",Authorization:"Bearer "+localStorage.getItem("snoodle.session")
    },body:"{}"})
    return location.origin+"/invite#"+(await r.json()).invitation.key
  })
}

// Set up both accounts through the product's actual sign-in and spare-key UI.
// Every test has a clean browser context per partner and its own two accounts.
export async function together(owner:Page,guest:Page,ownerEmail?:string) {
  await Promise.all([openApp(owner),openApp(guest)])
  await tap(owner,"createHome")
  await fill(owner,"name","Mia")
  await tap(owner,"next","skip","skip","instant","create")
  await signIn(owner,ownerEmail)
  await tap(owner,"create")
  const key=await spareKey(owner)
  await tap(guest,"paste")
  await fill(guest,"link",key)
  await tap(guest,"look")
  await fill(guest,"guestName","Sam")
  await tap(guest,"request")
  await signIn(guest)
  await tap(guest,"request")
  for (const phone of [owner,guest]) await expect(phone.locator(".mix-deck")).toBeVisible()
}

export async function read(page:Page) {
  return page.evaluate(async()=>{
    const response=await fetch("/v1/sync",{method:"POST",headers:{
      "Content-type":"application/json",Authorization:"Bearer "+localStorage.getItem("snoodle.session")
    },body:"{}"})
    if (!response.ok) throw Error("Could not read this partner's projection")
    return await response.json() as import("../life/api.ts").Status
  })
}
