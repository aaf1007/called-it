import {test,expect,type Page} from "@playwright/test"
import {tap,fill,together,read} from "./phones.ts"

async function interruptPoll(page:Page) {
  await page.route("**/v1/sync",route=>route.abort(),{times:1})
  await expect(page.locator("#cover")).toContainText("reconnect")
  await expect(page.locator("#app")).toHaveAttribute("inert","")
  await expect(page.locator("#cover")).toBeHidden()
}

test("interrupted private work resumes in place, a lost Send reply delivers one note",async({page,browser,baseURL})=>{
  const other=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  try {
    await together(page,other)
    await tap(page,"notes","compose")
    const send=page.locator("[data-sn=send]")
    await expect(send).toBeDisabled()
    await fill(page,"letter"," \n ")
    await expect(send).toBeDisabled()
    const body="Corner table at five?"
    await fill(page,"letter",body)
    await expect(send).toBeEnabled()
    await interruptPoll(page)
    await expect(page.locator("[name=letter]")).toHaveValue(body)
    let dropped=false
    await page.route("**/v1/sync",async route=>{
      const content=route.request().postDataJSON()
      if (dropped || content.command?.command?.action?.type!=="write") return route.continue()
      expect((await route.fetch()).status()).toBe(200)
      dropped=true
      await route.abort()
    })
    await tap(page,"send")
    await expect(page.locator("#cover")).toContainText("reconnect")
    await expect(page.locator("#toast")).toHaveText("Your note was sent.")
    expect(dropped).toBeTruthy()
    await tap(page,"compose")
    await expect(page.locator("[name=letter]")).toHaveValue("")
    await expect(send).toBeDisabled()
    await page.reload()
    const inbox=(await read(other)).apartment!.screen!.inbox
    expect(inbox.letters).toHaveLength(1)
    expect(inbox.letters[0].item).toBeUndefined()
    expect(JSON.stringify(inbox)).not.toContain(body)
    await tap(other,"inbox","letter/"+inbox.letters[0].id,"open")
    await expect(other.getByText(body)).toBeVisible()
  } finally {await other.close()}
})

test("losing a poll preserves the live Word Bloom race and its current board",async({page,browser,baseURL})=>{
  const other=await browser.newPage({baseURL,hasTouch:true,isMobile:true})
  try {
    await together(page,other)
    for (const phone of [page,other]) {
      await tap(phone,"play","all")
      await phone.locator('[data-game-action="open:bloom"]').tap()
      await phone.locator('[data-game-action="ready"]').tap()
    }
    const tiles=page.locator('[data-game-action^="tile:"]')
    await expect(tiles).toHaveCount(16,{timeout:10000})
    const before=await tiles.allTextContents()
    await interruptPoll(page)
    await expect(tiles).toHaveCount(16)
    expect(await tiles.allTextContents()).toEqual(before)
  } finally {await other.close()}
})
