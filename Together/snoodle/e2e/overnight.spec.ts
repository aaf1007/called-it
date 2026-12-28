import {expect, test, type Page} from "@playwright/test"
import {engine} from "../library.ts"
import {apartments} from "../service/apartments.ts"
import {Database} from "../service/database.ts"
import {fill, openApp, tap} from "./phones.ts"

// The New York spring clock change makes this a 23-hour day.
const evening = Date.parse("2026-03-09T03:59:30Z")
const tomorrow = Date.parse("2026-03-09T04:00:01Z")
test.use({timezoneId:"America/New_York"})

async function expectFit(page: Page) {
  const issues = await page.locator(".sn-today").evaluate(async root => {
    await document.fonts.ready
    const pane = root.parentElement!
    const bounds = pane.getBoundingClientRect()
    const problems = pane.scrollWidth > pane.clientWidth ? ["overflow"] : []
    for (const button of root.querySelectorAll("button")) {
      if (button.closest("[inert]")) continue
      const box = button.getBoundingClientRect()
      if (box.left < bounds.left || box.right > bounds.right || box.width < 44 || box.height < 44) {
        problems.push(button.dataset.sn ?? "button")
      }
    }
    return problems
  })
  expect(issues).toEqual([])
}

test("each partner can pick up a different reveal on a shared phone without delaying today", async ({page}) => {
  await page.clock.setFixedTime(evening)
  await openApp(page)
  await tap(page,"local")
  await fill(page,"name","Mia")
  await fill(page,"partner","Sam")
  await tap(page,"next")
  await fill(page,"text","See you by the lake")
  await tap(page,"store","next","pick/0","next")
  await tap(page,"question","pick/0","next","pick/1","seal","handoff","take")
  await tap(page,"pick/1","next","pick/3","seal","finish","quick","pick/1","seal","finish")
  await tap(page,"note","open","heart","back")
  await expect(page.locator(".mix-progress b")).toHaveText("3/3")
  await tap(page,"handoff","take")
  await page.clock.setFixedTime(tomorrow)
  await page.reload()
  await tap(page,"resume")
  const link = page.locator(".past-link")
  await expect(link).toContainText("Yesterday’s mix")
  await expect(link).toContainText("2 reveals · 1 chest")
  await expect(page.locator(".mix-progress b")).toHaveText("0/3")
  await expect(page.locator(".mix-feature h2")).toHaveText("What’s our perfect Sunday?")
  await expect(page.locator(".mix-feature button")).toBeInViewport({ratio:1})
  await expectFit(page)
  await tap(page,"question","pick/0","back","overnight")
  await expect(page.locator(".past-turn")).toContainText("Yesterday · Mar 8, 2026")
  await expect(page.locator(".past-turn")).toContainText("Where should we sneak off to?")
  await expect(page.locator(".turn-answer b")).toHaveText(["The beach","A cozy cabin"])
  await expect(page.locator(".past-turn")).toContainText("You guessed Sam’s pick.")
  await expect(page.locator(".past-turn")).not.toContainText("A forest")
  await expect(page.locator(".turn-reward")).toHaveCount(0)
  await tap(page,"back")
  await expect(link).toContainText("2 reveals")
  await tap(page,"overnight","handoff")
  await expect(page.locator("#app")).toHaveAttribute("inert","")
  await tap(page,"take")
  await expect(page.locator(".today-sheet")).toContainText("You earned a chest!")
  await tap(page,"past","past/question/2026-03-08")
  await expect(page.locator(".past-turn")).toContainText("You guessed “A forest” for Mia.")
  await tap(page,"back")
  await expect(link).toContainText("1 chest waiting")
  await tap(page,"handoff","take","overnight","continue")
  await expect(page.locator(".turn-answer b")).toHaveText(["Mia","Sam"])
  await expect(page.locator(".past-turn")).toContainText("steal the last fry")
  await page.reload()
  await tap(page,"resume")
  await expect(link).toContainText("1 reveal · 1 chest")
  await page.setViewportSize({width:320,height:640})
  for (const size of [16,19,23]) {
    await page.evaluate(n => document.documentElement.style.fontSize = n+"px",size)
    await expectFit(page)
    await expect(page.locator(".mix-feature button")).toBeInViewport({ratio:1})
  }
  await tap(page,"overnight")
  await expectFit(page)
  await tap(page,"past")
  await expectFit(page)
  await tap(page,"today","closet","hat/1","saved-chest")
  await expect(page.locator(".today-sheet")).toContainText("Mar 8, 2026")
  await expectFit(page)
  await tap(page,"claim-saved")
  await expect(page.locator(".today-sheet")).toContainText("You unlocked Daisy for both of you.")
  await tap(page,"continue","continue")
  await expect(link).toContainText("Revisit yesterday’s mix")
  await expect(page.locator(".today-hearts")).toHaveText("35")
  await tap(page,"overnight","past","past/chest/2026-03-08")
  await expect(page.locator("[data-sn=claim-saved]")).toHaveCount(0)
  await tap(page,"daisy")
  await expect(page.getByRole("button",{name:"Daisy, Owned"})).toBeVisible()
})

test("a sleeping phone wakes to the late answer and both phones can claim one bonus together", async ({page,browser,baseURL}) => {
  // Route both synthetic memberships through the real transaction and idle
  // cache, with an apartment clock independent of either browser.
  const db = new Database(":memory:")
  const api = apartments(db,engine)
  const guest = await browser.newPage({baseURL,hasTouch:true,isMobile:true,timezoneId:"Asia/Tokyo"})
  let now = evening
  const home = engine.create({name:"Mia",character:0,sofa:"mint",zone:"America/New_York",
    pick:0,surprise:null},"Sam","paired",now)
  home.plan.wardrobe.push(1)
  const day = home.plan.day
  for (const seat of [0,1] as const) {
    engine.apply(home,seat,{area:"mail",action:{type:"write",item:{kind:"gift",index:0}}},now)
  }
  engine.apply(home,0,{area:"daily",action:{type:"answer",day,index:0,pick:0,guess:1}},now)
  engine.apply(home,1,{area:"daily",action:{type:"vote",day,index:0,pick:1}},now)
  const id = db.open(home,"mia","sam")
  const phones = [page,guest]
  let taps = 0
  let release!: () => void
  const both = new Promise<void>(resolve => {release = resolve})
  try {
    await Promise.all(phones.map(async (phone,i) => {
      await phone.addInitScript(() => localStorage.setItem("snoodle.session","test"))
      await phone.route("**/v1/sync",async route => {
        const request = route.request().postDataJSON()
        if (request.command?.command?.action?.type === "chest") {
          if (++taps === 2) release()
          await both
        }
        await route.fulfill({json:api.request(i ? "sam" : "mia",request,now)})
      })
      await phone.goto("/app")
      await tap(phone,"question")
    }))
    await expect(page.locator(".today-sheet")).toContainText("Waiting for Sam")
    await page.evaluate(() => window.snoodleActive!(false))
    await tap(guest,"pick/1","next","pick/3","seal","finish-chest")
    await expect(guest.locator("[data-sn=claim]")).toBeVisible()
    now = tomorrow
    await page.evaluate(() => window.snoodleActive!(true))
    await tap(page,"resume")
    await expect(page.locator(".past-turn")).toContainText("You guessed Sam’s pick.")
    await expect(page.locator(".turn-answer b")).toHaveText(["The beach","A cozy cabin"])
    await tap(page,"continue","continue")
    await Promise.all(phones.map(async phone => {
      await expect(phone.locator(".today-sheet")).toContainText("Mar 8, 2026")
      await tap(phone,"claim-saved")
    }))
    for (const phone of phones) {
      await expect(phone.locator(".today-sheet")).toContainText("You unlocked 5 bonus hearts.")
      await tap(phone,"past","today")
      await expect(phone.locator(".today-hearts")).toHaveText("40")
      await expect(phone.locator(".mix-progress b")).toHaveText("0/3")
    }
    await expect(page.locator(".past-link")).toContainText("Revisit yesterday’s mix")
    await expect(guest.locator(".past-link")).toContainText("1 reveal waiting")
    expect(taps).toBe(2)
    expect(db.load(id).state.shelf.hearts).toBe(40)
  } finally {
    release()
    await Promise.all(phones.map(phone => phone.unrouteAll({behavior:"wait"})))
    await guest.close()
    db.close()
  }
})
