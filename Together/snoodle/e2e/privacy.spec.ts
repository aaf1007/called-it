import {test,expect} from "@playwright/test"
import {fill,tap,together,read,spareKey,openApp,signIn} from "./phones.ts"

test("each partner reviews and keeps only their own letters when either unlinks",async({page,browser,baseURL})=>{
  const guest=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  try {
    await together(page,guest)
    const mine="Blueberry pancakes & <tea>"
    const theirs="I picked the strawberries"
    for (const [phone,body] of [[page,mine],[guest,theirs]] as const) {
      await tap(phone,"notes","compose")
      await fill(phone,"letter",body)
      await tap(phone,"send","home","settings","keepsakes","leave")
      await expect(phone.locator(".archive-review")).toContainText(body)
    }
    await expect(page.locator(".archive-review")).not.toContainText(theirs)
    await expect(guest.locator(".archive-review")).not.toContainText(mine)
    await tap(page,"stay")
    await expect(page.getByText("Review unlinking")).toBeVisible()
    await tap(guest,"unlink")
    for (const [phone,own,other] of [[page,mine,theirs],[guest,theirs,mine]] as const) {
      await tap(phone,"archive")
      await expect(phone.getByText(own)).toBeVisible()
      await expect(phone.locator("#app")).not.toContainText(other)
      await phone.locator('[data-sn^="item/"]').tap()
      await expect(phone.locator(".letter-paper")).toContainText(own)
    }
  } finally { await guest.close() }
})

test("the original phone can stop recovery and the helper sees what disappears before approving",async({page,browser,baseURL})=>{
  const guest=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  const replacement=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  try {
    await together(page,guest)
    await tap(guest,"settings","recovery","consent")
    await tap(page,"settings","recovery","help")
    await expect(guest.getByText("Was this you?")).toBeVisible()
    await tap(guest,"stopHelp")
    await expect(page.locator(".sn-qr")).toHaveCount(0)
    await tap(guest,"consent")
    await tap(page,"help")
    await tap(guest,"aware")
    const key=await spareKey(page)
    await openApp(replacement)
    await tap(replacement,"paste")
    await fill(replacement,"link",key)
    await tap(replacement,"look")
    await fill(replacement,"guestName","River")
    await tap(replacement,"request")
    await signIn(replacement)
    await tap(replacement,"request")
    await expect(page.getByText("What changes for both of you")).toBeVisible()
    await expect(page.locator("#app")).toContainText("inboxes, scheduled dates and unfinished games start empty")
    await tap(page,"approve")
    expect((await read(replacement)).apartment).toBeUndefined()
    await tap(replacement,"confirm")
    await expect(replacement.locator(".mix-deck")).toBeVisible()
    await expect(guest.locator('[data-sn="restore"]')).toBeVisible()
    const pair=(await read(page)).apartment!
    expect(pair.screen!.names).toEqual(["Mia","River"])
    expect(pair.canHelp).toBeFalsy()
    expect(pair.help).toBeFalsy()
  } finally { await guest.close(); await replacement.close() }
})

test("a draft survives the partner leaving even while this phone is closed",async({page,browser,baseURL})=>{
  const guest=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  const note="I saved it for us, not for sending"
  try {
    await together(page,guest)
    await tap(page,"notes","compose")
    await fill(page,"letter",note)
    await page.goto("about:blank")
    await tap(guest,"settings","keepsakes","leave","unlink","archive")
    await expect(guest.locator("#app")).not.toContainText(note)
    await page.goto("/app")
    await tap(page,"archive")
    await expect(page.getByText("Only on this phone")).toBeVisible()
    await page.locator('[data-sn^="item/"]').first().tap()
    await expect(page.locator(".letter-paper")).toContainText(note)
    await tap(page,"back","back","logout")
    await expect(page.locator("#app")).toContainText("Unsent notes and drafts")
    await tap(page,"cancelLogout","archive")
    await expect(page.getByText("Only on this phone")).toBeVisible()
    await tap(page,"back","logout","confirmLogout")
    await expect(page.locator('[data-sn="restore"]')).toBeVisible()
    expect(await page.evaluate(()=>localStorage.getItem("snoodle.v1"))).not.toContain(note)
  } finally {await guest.close()}
})
