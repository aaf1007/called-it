import {expect, test, type Locator, type Page} from "@playwright/test"
import sharp from "sharp"
import {fill, openApp, read, tap, together} from "./phones.ts"

const compact = {width:320, height:640}
const standard = {width:390, height:844}

async function sharePhone(page:Page, partner = "Sam") {
  await openApp(page)
  await tap(page,"local")
  await fill(page,"name","Mia")
  await fill(page,"partner",partner)
  await tap(page,"next","skip","skip")
  await expect(page.locator(".mix-deck")).toBeVisible()
}

async function expectFeature(page:Page, moment:string) {
  await expect(page.locator(".mix-feature button")).toHaveAttribute("data-sn",moment)
}

async function expectName(label:Locator, name:string) {
  await expect(label).toHaveText(name)
  if (!name.includes(" ")) return
  const lines = await label.evaluate(el => {
    const text = document.createRange()
    text.selectNodeContents(el)
    return text.getClientRects().length
  })
  expect(lines).toBeLessThanOrEqual(2)
}

async function expectLayout(page:Page) {
  const issues = await page.locator(".sn-today").evaluate(async root => {
    await document.fonts.ready
    const pane = root.parentElement!
    const problems:string[] = []
    if (pane.scrollWidth > pane.clientWidth) problems.push("horizontal overflow")
    const bounds = pane.getBoundingClientRect()
    for (const button of root.querySelectorAll("button")) {
      if (button.closest("[inert]")) continue
      const box = button.getBoundingClientRect()
      if (box.left < bounds.left || box.right > bounds.right || box.width < 44 || box.height < 44) {
        problems.push(button.dataset.sn + " is clipped or too small")
      }
    }
    return problems
  })
  expect(issues).toEqual([])
}

// The apartment has a translucent scrim. A layering regression can darken
// the entire sheet even while its buttons are visible and still accept taps.
async function expectWhiteSheet(page:Page) {
  const sheet = page.locator(".today-sheet")
  await expect(sheet).toBeVisible()
  const sample = await sheet.evaluate(el => {
    const box = el.getBoundingClientRect()
    return {x:Math.round(box.left + box.width/2),y:Math.round(box.top + 10),width:1,height:1}
  })
  const pixel = await page.screenshot({clip:sample,scale:"css"})
  const color = await sharp(pixel).removeAlpha().raw().toBuffer()
  expect([...color]).toEqual([255,255,255])
}

test("saved turns lead to a covered pass and only joint finishes fill the chest", async ({page}) => {
  await openApp(page)
  await tap(page,"local")
  await fill(page,"name","Mia")
  await fill(page,"partner","Sam")
  await tap(page,"next")
  await fill(page,"text","See you by the lake")
  await tap(page,"store","next","pick/0","next")
  const score = page.locator(".mix-progress b")
  const hearts = page.locator(".today-hearts")
  await expect(score).toHaveText("0/3")
  await expect(page.locator(".mix-track .started")).toHaveCount(2)
  await tap(page,"hug","question","pick/0","next","pick/1","seal","back")
  await expect(score).toHaveText("0/3")
  await expect(hearts).toHaveText("20")
  await expect(page.locator(".mix-saved")).toContainText("3 turns saved")
  await expect(page.locator(".mix-track .started")).toHaveCount(3)
  await page.locator(".mix-feature button").tap()
  await expect(page.locator("#cover")).not.toContainText("See you by the lake")
  await tap(page,"take")
  await expect(page.locator(".mix-saved")).toHaveCount(0)
  await tap(page,"question","pick/1","next","pick/3","seal","finish")
  await expect(score).toHaveText("1/3")
  await tap(page,"quick","pick/1","seal","finish")
  await expect(score).toHaveText("2/3")
  await tap(page,"note","open","back")
  await expect(score).toHaveText("2/3")
  await tap(page,"note","heart","back")
  await expect(score).toHaveText("3/3")
  await expect(hearts).toHaveText("35")
  await tap(page,"chest","claim")
  await expect(page.locator(".today-sheet")).toContainText("Daisy for both of you")
})

test("a shared phone keeps each partner’s favorite on Home and Journey across a restart", async ({page}) => {
  await sharePhone(page)
  await tap(page,"personalize","prefer/quick")
  await expectFeature(page,"quick")
  await tap(page,"journey")
  await expect(page.locator(".journey-stop[aria-current]")).toHaveAttribute("data-sn","quick")
  await tap(page,"home","handoff","take")
  await expectFeature(page,"question")
  await tap(page,"personalize","prefer/note")
  await expectFeature(page,"note")
  await page.reload()
  await tap(page,"resume")
  await expectFeature(page,"note")
  await tap(page,"handoff","take")
  await expectFeature(page,"quick")
  await tap(page,"quick","pick/0","seal","back")
  await expectFeature(page,"question")
  await expect(page.locator('[data-sn="quick"] small')).toHaveText("Waiting for Sam")
  await tap(page,"journey")
  await expect(page.locator(".journey-stop[aria-current]")).toHaveAttribute("data-sn","question")
})

for (const partner of ["Alexandria Montgomery","AlexandriaMontgomery"]) {
  test("long names reflow through a handoff for " + partner, async ({page}) => {
    await page.setViewportSize(compact)
    await sharePhone(page,partner)
    await page.evaluate(() => document.documentElement.style.fontSize = "23px")
    await tap(page,"quick")
    await expectName(page.locator(".turn-option span").last(),partner)
    await expectLayout(page)
    await tap(page,"pick/1","seal")
    await expect(page.locator(".today-sheet h1")).toHaveText("Waiting for " + partner)
    await expectLayout(page)
    await tap(page,"handoff","take","pick/0","seal")
    await expectName(page.locator(".turn-answer b").first(),partner)
    await expectLayout(page)
    await tap(page,"back","closet")
    await expectName(page.locator(".closet-switch [aria-pressed=true]"),partner)
    await expectLayout(page)
  })
}

for (const viewport of [compact,standard]) for (const font of [16,19,23]) {
  test("daily turns and rewards at " + viewport.width + " × " + viewport.height + ", " + font + "px text",
    async ({page}) => {
      await page.setViewportSize(viewport)
      await sharePhone(page)
      await page.evaluate(size => {
        document.documentElement.style.fontSize = size + "px"
        if (innerWidth === 390) {
          document.body.style.setProperty("--sat","47px")
          document.body.style.setProperty("--sab","34px")
        }
      },font)

      await expectLayout(page)
      await expect(page.locator(".mix-feature button")).toBeInViewport({ratio:1})
      const count = page.locator(".mix-progress b")
      expect(await count.evaluate(el => el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)))).toBe(true)
      await tap(page,"journey")
      await expectLayout(page)
      await expect(page.locator(".today-lock")).toBeVisible()
      await tap(page,"chest")
      await expect(page.getByText(/Finish all three moments/)).toBeVisible()
      await expectWhiteSheet(page)
      await expectLayout(page)

      await tap(page,"question")
      await expectLayout(page)
      await expect(page.locator("[data-sn=next]")).toBeDisabled()
      await tap(page,"pick/2","next")
      await expect(page.locator("[data-sn=seal]")).toBeDisabled()
      await tap(page,"change")
      await expect(page.locator('[data-sn="pick/2"]')).toHaveAttribute("aria-pressed","true")
      await tap(page,"pick/0","next","pick/1")
      await expectLayout(page)
      if (font === 16) await expect(page.locator("[data-sn=seal]")).toBeInViewport({ratio:1})
      await tap(page,"seal")
      await expectWhiteSheet(page)
      await expectLayout(page)
      await tap(page,"handoff")
      await expect(page.locator("#app")).toHaveAttribute("inert","")
      await expect(page.locator("#cover")).toContainText("Pass to Sam")
      await tap(page,"take")
      await expect(page.locator(".turn-option[aria-pressed=true]")).toHaveCount(0)
      await tap(page,"pick/1","next","pick/0","seal")
      await expect(page.locator(".turn-answer b")).toHaveText(["The beach","A cozy cabin"])
      await expectLayout(page)
      if (font === 16) await expect(page.locator("footer .sn-primary")).toBeInViewport({ratio:1})

      await tap(page,"back","journey","streak")
      await expectWhiteSheet(page)
      await expectLayout(page)
      await expect(page.locator(".today-week [aria-current] .today-check")).toBeVisible()
      await expect(page.locator(".today-summary b")).toHaveText(["25","1/6"])
      await tap(page,"back","closet","hat/1")
      await expectLayout(page)
      const chest = page.locator(".today-closet [data-sn=chest]")
      if (font === 16) await expect(chest).toBeInViewport({ratio:1})
      await chest.tap()
      await expect(page.locator(".chest-tasks .today-check")).toHaveCount(1)
    })
}

test("two phones reveal each turn, open one chest and share their outfits", async ({page:mia,browser,baseURL}) => {
  expect(baseURL).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
  const sam = await browser.newPage({baseURL,viewport:compact,isMobile:true,hasTouch:true})
  try {
    await mia.setViewportSize(standard)
    await together(mia,sam)
    await tap(mia,"personalize","prefer/quick","quick","pick/0","seal")
    await expect(mia.getByRole("heading",{name:"Waiting for Sam"})).toBeVisible()
    await expectFeature(sam,"question")
    await expect(sam.locator("[data-sn=quick] small")).toHaveText("Mia made a pick")
    expect((await read(sam)).apartment?.screen?.plan).toMatchObject({voted:true,theirPick:null})
    await tap(sam,"quick","pick/1","seal")
    for (const phone of [mia,sam]) {
      await expect(phone.locator(".turn-answer b")).toHaveText(["Mia","Sam"])
      await expect(phone.locator(".turn-reward")).toHaveText("+5 shared hearts")
      await tap(phone,"back")
      await expect(phone.locator(".mix-progress b")).toHaveText("1/3")
    }

    await tap(mia,"question","pick/0","next","pick/1","seal")
    await expect(sam.locator(".mix-feature .sn-caption")).toHaveText("Mia answered")
    expect((await read(sam)).apartment?.screen?.plan).toMatchObject({answered:true,theirAnswer:null})
    await tap(sam,"journey","question","pick/1","next","pick/0","seal")
    for (const phone of [mia,sam]) {
      await expect(phone.getByRole("heading",{name:"You called it!"})).toBeVisible()
      await expect(phone.locator(".turn-answer b")).toHaveText(["The beach","A cozy cabin"])
      await tap(phone,"back")
    }
    await expect(sam.locator(".journey-stop .today-check")).toHaveCount(2)
    await expect(sam.locator(".journey-stop[aria-current]")).toHaveAttribute("data-sn","note")

    await tap(mia,"note")
    const note = "Meet me on the balcony for a star count."
    await fill(mia,"letter",note)
    await tap(mia,"send","home")
    await tap(sam,"home")
    await expect(sam.locator(".mix-feature h2")).toHaveText("A note from Mia")
    await tap(sam,"note","open")
    await expect(sam.getByText(note)).toBeVisible()
    await expect(sam.getByText(/Reading is private. Send a heart or write back/)).toBeVisible()
    await expect(mia.locator(".mix-progress b")).toHaveText("2/3")
    await tap(sam,"back")
    await expect(sam.locator(".mix-feature [data-sn=note]")).toHaveText("Reply or send a heart")
    await tap(sam,"note","heart")
    await expect(sam.getByRole("button",{name:"Open daily chest"})).toBeVisible()
    await tap(sam,"chest","back","back")
    for (const phone of [mia,sam]) {
      await expect(phone.locator(".mix-progress b")).toHaveText("3/3")
      await expectFeature(phone,"chest")
      await expect(phone.locator(".today-hearts")).toHaveText("35")
    }
    await tap(sam,"closet","hat/1")
    await expect(sam.locator(".closet-preview")).toContainText("Preview for Sam")
    await expect(sam.locator(".closet-preview")).toContainText("Ready in your daily chest.")
    await tap(sam,"chest")
    await tap(mia,"chest")
    await expect(mia.locator("[data-sn=claim]")).toBeVisible()
    await tap(sam,"claim")
    await tap(sam,"back","home","chest")
    for (const phone of [mia,sam]) {
      await expect(phone.getByText("You unlocked Daisy for both of you.")).toBeVisible()
      await tap(phone,"daisy")
      await expect(phone.locator(".closet-preview h2")).toHaveText("Daisy")
    }
    await tap(sam,"wear")
    await tap(mia,"dress/1")
    await expect(mia.getByRole("button",{name:"Daisy, Wearing"})).toBeVisible()

    await tap(mia,"dress/0","hat/2")
    await expect(mia.locator("[data-sn=wear]")).toHaveText("Get for 15 hearts")
    await tap(mia,"hat/0")
    await expect(mia.locator("[data-sn=wear]")).toBeDisabled()
    await expect(mia.locator(".today-hearts")).toHaveText("35")
    await tap(mia,"hat/2","wear")
    await expect(sam.getByRole("button",{name:"Berry bow, Owned"})).toBeVisible()
    await tap(sam,"hat/2","wear")
    await expect(sam.getByRole("button",{name:"Berry bow, Wearing"})).toBeVisible()
    await tap(sam,"journey")
    await expect(sam.locator(".journey-stop .today-check")).toHaveCount(4)
    await expect(sam.locator(".today-hearts")).toHaveText("20")
    await tap(sam,"streak")
    await expect(sam.getByRole("heading",{name:"1 day together"})).toBeVisible()
    await expect(sam.locator(".today-summary b")).toHaveText(["20","3/6"])
    expect((await read(mia)).apartment?.screen).toMatchObject({looks:[2,2],hearts:20,plan:{opened:true,streak:1}})
  } finally {
    await sam.close()
  }
})
