import { expect, test, type Page } from "@playwright/test"
import { chooseGame } from "./game-fixture.ts"
import { fill, openApp, tap } from "./phones.ts"

// At the top the artwork can extend underneath the status bar. After a
// scroll the same pixels must not be interactive or show a second title.
async function checkInset(page: Page, title: string) {
  const scroll = page.locator(".sn-scroll")
  const heading = page.locator(title).first()
  const before = await heading.boundingBox()
  if (!before) throw Error("Missing page title")
  expect(before.y).toBeGreaterThanOrEqual(59)
  await scroll.evaluate((el, y) => { el.scrollTop = y - 11 }, before.y)
  const after = await heading.boundingBox()
  if (!after) throw Error("Missing scrolled title")
  expect(after.y).toBeLessThan(38)
  const target = await page.evaluate(({ x, y }) =>
    document.elementFromPoint(x, y)?.closest(".sn-brand,h1,button")?.tagName ?? "",
    {x: after.x + 8, y: after.y + 10})
  expect(target).toBe("")
  await scroll.evaluate(el => { el.scrollTop = 0 })
}

test("scrolled titles stay out of the phone status area without covering controls",async({page})=>{
  await page.setViewportSize({width:375,height:675})
  await openApp(page)
  await page.evaluate(()=>document.body.style.setProperty("--sat","59px"))
  await tap(page,"local")
  await fill(page,"name","Mia")
  await fill(page,"partner","Sam")
  await tap(page,"next","skip","skip")
  await expect(page.locator(".mix-deck")).toBeVisible()
  await checkInset(page,".mix-room .sn-brand")
  await tap(page,"play")
  await checkInset(page,".sn-play h1")
  await tap(page,"all")
  await expect(page.getByRole("heading",{name:"Daily games"})).toBeVisible()
  await chooseGame(page,"radar")
  const match = page.locator(".sn-scroll.sn-match")
  await match.evaluate(el => { el.scrollTop = el.scrollHeight })
  expect((await match.boundingBox())?.y).toBeGreaterThanOrEqual(59)
})
