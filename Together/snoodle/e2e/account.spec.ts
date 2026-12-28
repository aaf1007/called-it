import {randomUUID} from "node:crypto"
import {test,expect,type Page} from "@playwright/test"
import {fill,tap,together,read,openApp,signIn,spareKey} from "./phones.ts"

const address=()=>randomUUID()+"@example.test"
test("a successful sign-in survives a failed first refresh",async({page})=>{
  await openApp(page)
  await tap(page,"restore")
  await page.route("**/v1/sync",route=>route.abort(),{times:1})
  await signIn(page)
  await expect(page.locator('[data-sn="account"]')).toBeVisible()
  await expect(page.getByText("Sign in to Snoodle")).toHaveCount(0)
  await expect(page.locator("#app")).toContainText("Expected an apartment?")
})

test("sign-out cancellation preserves a pending key and a new link survives an expired session",async({page,browser,baseURL})=>{
  const guest=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  try {
    await openApp(page)
    await tap(page,"createHome")
    await fill(page,"name","Mia")
    await tap(page,"next","skip","skip","instant","create")
    await signIn(page)
    await tap(page,"create")
    const key=await spareKey(page)
    await tap(page,"logout")
    await expect(page.locator("#app")).toContainText("Unsent notes and drafts")
    await tap(page,"cancelLogout")
    expect(await spareKey(page)).toBe(key)
    await openApp(guest)
    await tap(guest,"restore")
    await signIn(guest)
    await expect(guest.locator('[data-sn="account"]')).toBeVisible()
    await guest.evaluate(url=>{
      localStorage.setItem("snoodle.session","x".repeat(43))
      window.snoodleLink?.(url)
    },key)
    await expect(guest.getByText("Move in together?")).toBeVisible()
    await expect(guest.locator('[data-sn="request"]')).toContainText("Sign in to continue")
    await tap(page,"logout","confirmLogout")
    await expect(page.locator('[data-sn="restore"]')).toBeVisible()
  } finally {await guest.close()}
})

async function verifyDeletion(page:Page,email:string) {
  await fill(page,"email",email)
  await tap(page,"sendCode")
  await expect(page.locator("[name=otp]")).toBeVisible()
  const digits=(await page.locator(".test-code").innerText()).match(/\d{8}/)?.[0]
  if (!digits) throw Error("No test code")
  await fill(page,"otp",digits)
}

test("disconnect a lost phone, then verify deletion without removing the partner’s account",async({page,browser,baseURL})=>{
  const guest=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  const lost=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  const email=address()
  try {
    await together(page,guest,email)
    await openApp(lost)
    await tap(lost,"restore")
    await signIn(lost,email)
    await expect(lost.locator(".mix-deck")).toBeVisible()
    const first=await read(page)
    const other=await read(guest)
    await tap(page,"settings","account","phones","disconnect")
    await expect(lost.locator('[data-sn="restore"]')).toBeVisible()
    expect((await read(page)).apartment?.id).toEqual(first.apartment?.id)
    expect((await read(guest)).account).toBe(other.account)
    await tap(guest,"notes","compose")
    await fill(guest,"letter","One private idea")
    await tap(guest,"send")
    await tap(page,"review")
    await expect(page.locator("#app")).toContainText("Both of you will move out")
    await tap(page,"continue")
    await fill(page,"email",address())
    await tap(page,"sendCode")
    await expect(page.getByText("Use the email address you signed in with.")).toBeVisible()
    await verifyDeletion(page,email)
    await tap(page,"erase")
    await expect(page.locator('[data-sn="restore"]')).toBeVisible()
    await tap(guest,"archive")
    await expect(guest.getByText("One private idea")).toBeVisible()
    expect((await read(guest)).account).toBe(other.account)
    expect((await read(guest)).apartment).toBeUndefined()
    await tap(page,"restore")
    await signIn(page,email)
    await expect(page.locator('[data-sn="account"]')).toBeVisible()
    expect((await read(page)).archives).toBe(0)
    expect((await read(page)).apartment).toBeUndefined()
  } finally {await guest.close();await lost.close()}
})

test("an interrupted deletion cannot run later and a fresh decision works without a partner",async({page})=>{
  const email=address()
  await openApp(page)
  await tap(page,"restore")
  await signIn(page,email)
  await tap(page,"account","review","continue")
  await verifyDeletion(page,email)
  let sent=0
  await page.route("**/v1/account",async route=>{
    if(route.request().postDataJSON().action!=="delete")return route.continue()
    if(++sent===1)return route.abort()
    return route.continue()
  })
  await tap(page,"erase")
  await expect(page.getByText(/won’t retry automatically/)).toBeVisible()
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("snoodle.v1")!).pending)).toBeUndefined()
  await page.reload()
  await tap(page,"account","review","continue")
  await verifyDeletion(page,email)
  expect(sent).toBe(1)
  await tap(page,"erase")
  await expect(page.locator('[data-sn="restore"]')).toBeVisible()
  expect(sent).toBe(2)
  expect(await page.evaluate(()=>localStorage.getItem("snoodle.session"))).toBeNull()
})

test("signing out offline clears the private view and its saved draft on this phone",async({page,browser,baseURL})=>{
  const guest=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  try {
    await together(page,guest)
    const draft="This stays on one phone"
    await tap(page,"notes","compose")
    await fill(page,"letter",draft)
    await page.route("**/v1/**",route=>route.abort())
    await tap(page,"offlineLogout","confirmLogout")
    await expect(page.locator('[data-sn="restore"]')).toBeVisible()
    expect(await page.evaluate(()=>localStorage.getItem("snoodle.session"))).toBeNull()
    expect(await page.evaluate(()=>localStorage.getItem("snoodle.v1"))).not.toContain(draft)
    await page.reload()
    await expect(page.locator('[data-sn="restore"]')).toBeVisible()
    expect((await read(guest)).apartment!.screen!.inbox.letters).toHaveLength(0)
  } finally {await guest.close()}
})
