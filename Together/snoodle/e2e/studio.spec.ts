import { expect, test as base, type Page, type Request } from "@playwright/test"
import { tap, together } from "./phones.ts"

const test = base.extend<{ sam: Page }>({
  sam: async ({ browser, page, baseURL, viewport, locale }, use) => {
    expect(baseURL).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
    const sam = await browser.newPage({ baseURL, viewport, locale, hasTouch: true, isMobile: true })
    const errors: string[] = []
    for (const phone of [page, sam]) {
      phone.on("pageerror", error => errors.push(error.message))
      phone.on("response", response => {
        if (response.status() >= 500) errors.push(response.status() + " " + response.url())
      })
    }
    try {
      await together(page, sam)
      await use(sam)
      expect(errors).toEqual([])
    } finally {
      await sam.close()
    }
  },
})

function button(phone: Page, name: string) {
  return phone.getByRole("button", { name, exact: true })
}

async function press(phone: Page, ...names: string[]) {
  for (const name of names) await button(phone, name).tap()
}

async function hangKeepsake(phone: Page, partner: Page, title: string) {
  await tap(phone, "back", "apartment")
  await press(phone, "Keepsakes")
  await expect(phone.locator(".apt-art title")).toHaveText(title)
  await press(phone, "Hang it up")
  await expect(button(phone, "Take down")).toBeVisible()
  await tap(partner, "back", "apartment")
  await expect(partner.locator(".apt-art title")).toHaveText(title)
}

test("a private doodle passes to the other artist and arrives in a sealed letter", async ({ page: mia, sam }) => {
  await Promise.all([tap(mia, "play", "doodle"), tap(sam, "play", "doodle")])
  await expect(sam.getByText("Mia goes first")).toBeVisible()
  const paper = sam.locator(".print svg")
  const blank = await paper.innerHTML()
  await press(mia, "Add a cat")
  await expect(button(mia, "Pass to Sam")).toBeEnabled()

  // A round trip through the other phone proves its view has caught up with the private drawing.
  await press(sam, "Leave a hint")
  await sam.getByLabel("Your hint").fill("Give it whiskers!")
  await press(sam, "Send hint")
  await expect(mia.getByText("Give it whiskers!")).toBeVisible()
  await expect(sam.getByText("“Give it whiskers!”")).toBeVisible()
  expect(await paper.innerHTML()).toBe(blank)
  await press(mia, "Pass to Sam")
  await expect(sam.getByText("Give my cat a face!")).toBeVisible()
  await press(sam, "Add face")
  await expect(button(sam, "Hang it on the fridge")).toBeEnabled()
  const strokes = await sam.locator(".ink path").count()
  expect(strokes).toBeGreaterThan(0)
  await press(sam, "Hang it on the fridge")
  for (const phone of [mia, sam]) await expect(phone.getByText("Signed, Mia & Sam")).toBeVisible()
  await press(sam, "Send to Mia")
  await expect(sam.getByRole("status")).toHaveText("Sent in a sealed envelope")
  await tap(mia, "inbox")
  await mia.getByRole("button", { name: /From Sam.*Sealed envelope/ }).tap()
  await expect(button(mia, "Open envelope")).toBeVisible()
  await expect(mia.locator(".sn-drawing")).toHaveCount(0)
  await tap(mia, "open")
  await expect(mia.getByRole("heading", { name: "Our doodle" })).toBeVisible()
  await expect(mia.locator(".sn-drawing path")).toHaveCount(strokes)
})

test("live ink appears before pen lift, supports undo and redo, and frames on both walls", async ({ page: mia, sam }) => {
  await Promise.all([tap(mia, "play", "doodle"), tap(sam, "play", "doodle")])
  await mia.getByLabel("Draw on the paper").tap()
  await expect(button(mia, "Pass to Sam")).toBeEnabled()
  await press(mia, "Draw live")
  await expect(mia.getByText(/Your unfinished lines will be visible to Sam/)).toBeVisible()
  await press(mia, "Keep it private", "Draw live", "Invite & share when they join")
  await press(sam, "Join live drawing")
  for (const phone of [mia, sam]) {
    await expect(phone.getByText("Drawing together")).toBeVisible()
    await expect(phone.locator(".ink > *")).toHaveCount(1)
  }

  const pad = sam.getByLabel("Draw on the paper")
  await pad.scrollIntoViewIfNeeded()
  const box = await pad.boundingBox()
  if (!box) throw Error("The drawing paper is missing")
  await sam.mouse.move(box.x + box.width / 4, box.y + box.height / 4)
  await sam.mouse.down()
  try {
    await sam.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.75, { steps: 6 })
    await expect(mia.getByText("Sam is drawing…")).toBeVisible()
    await expect(mia.locator(".peer > path")).toBeVisible()
  } finally {
    await sam.mouse.up()
  }
  const line = mia.locator(".ink > path")
  await expect(line).toHaveCount(1)
  const stroke = await line.getAttribute("d")
  if (!stroke) throw Error("The live stroke has no path")
  await press(sam, "Undo")
  await expect(line).toHaveCount(0)
  await press(sam, "Redo")
  await expect(line).toHaveAttribute("d", stroke)
  await press(mia, "Hang it on the fridge")
  await expect(sam.getByText("Signed, Mia & Sam")).toBeVisible()
  await hangKeepsake(mia, sam, "Our doodle")
  const wall = sam.locator(".apt-art svg path")
  await expect(wall).toHaveAttribute("d", stroke)

  // The frame follows the newest finished picture, never the draft in progress.
  await Promise.all([tap(mia, "back", "doodle"), tap(sam, "back", "doodle")])
  await press(mia, "Draw another", "Add a cat", "Pass to Sam")
  await expect(sam.locator(".print path[d]").filter({visible:true}).first()).toBeVisible()
  await expect(sam.locator(`.print path[d="${stroke}"]`)).toHaveCount(1)
  await expect(sam.getByText(/Mia started another drawing/)).toBeVisible()
  await press(sam, "See the new paper")
  await press(sam, "Add face", "Pass to Mia")
  await expect(button(mia, "Hang it on the fridge")).toBeEnabled()
  const next = await mia.locator(".ink path").count()
  expect(next).toBeGreaterThan(1)
  await tap(sam, "back", "apartment")
  await expect(wall).toHaveAttribute("d", stroke)
  await press(mia, "Hang it on the fridge")
  await expect(wall).toHaveCount(next)
})

test("the second person can start untouched paper and revisit a framed sketch after a new one starts", async ({page:mia,sam}) => {
  await tap(sam,"play","doodle")
  await press(sam,"Go first if the paper is blank","Add a cat","Pass to Mia")
  await tap(mia,"play","doodle")
  await press(mia,"Add face","Hang it on the fridge","Draw another","Add a cat")
  await expect(sam.getByText(/Mia started another drawing/)).toBeVisible()
  await sam.reload()
  await tap(sam,"play","doodle")
  const printed = sam.locator(".print path")
  expect(await printed.count()).toBeGreaterThan(1)
  await press(sam,"See the new paper")
  await expect(sam.getByText("Mia goes first")).toBeVisible()
  await press(sam,"Go first if the paper is blank")
  await expect(sam.getByText(/Your partner has this turn/)).toBeVisible()
  await press(mia,"Pass to Sam")
  await expect(button(sam,"Add face")).toBeVisible()
})

async function vote(phone: Page, picks: number[]) {
  await expect(phone.locator(".picking")).toBeVisible()
  const count = await phone.locator(".meter span").count()
  expect(count).toBeGreaterThanOrEqual(3)
  for (let card = 1; card <= count; card++) {
    await expect(phone.locator(".count")).toHaveText(card + " of " + count)
    await press(phone, picks.includes(card) ? "I’m in" : "Pass")
  }
}

async function suggestTime(phone: Page, partner: string) {
  // Avoid the first slot, which can expire just as the test starts.
  const slot = phone.locator("[data-time]").nth(1)
  await slot.tap()
  await expect(slot).toHaveAttribute("aria-pressed", "true")
  await press(phone, "Suggest to " + partner)
  await expect(phone.getByText("Waiting for " + partner)).toBeVisible()
  return phone.locator(".plan-body h2").innerText()
}

test("Date Match reveals only mutual picks and keeps the original time until both agree", async ({ page: mia, sam }) => {
  await Promise.all([tap(mia, "play", "dates"), tap(sam, "play", "dates")])
  const title = await mia.locator(".ticket h2").innerText()
  await vote(mia, [1, 2])
  await expect(mia.getByText("Waiting for Sam")).toBeVisible()
  await expect(button(sam, "I’m in")).toHaveAttribute("aria-pressed", "false")
  await vote(sam, [1, 3])
  for (const phone of [mia, sam]) {
    await expect(phone.getByText("It’s a match!")).toBeVisible()
    await expect(phone.locator(".ticket h2")).toHaveText(title)
    await expect(button(phone, "Next match")).toHaveCount(0)
  }

  await press(mia, "Pick a time")
  const original = await suggestTime(mia, "Sam")
  await press(sam, "Reply in our jar")
  const slip = sam.locator('[data-date-action="slip"]')
  await expect(slip).toHaveCount(1)
  await expect(slip).toContainText(title)
  await slip.tap()
  await expect(sam.locator(".plan-body h2")).toHaveText(original)
  await press(sam, "Works for me")
  for (const phone of [mia, sam]) {
    await expect(phone.getByText("It’s a date!")).toBeVisible()
    await expect(phone.locator(".plan-body h2")).toHaveText(original)
  }

  await press(sam, "Find another time")
  const changed = await suggestTime(sam, "Mia")
  expect(changed).not.toBe(original)
  await expect(mia.locator(".plan-body p")).toContainText("Still on for " + original)
  await expect(mia.locator(".plan-body h2")).toHaveText(changed)
  await press(mia, "Works for me")
  for (const phone of [mia, sam]) {
    await expect(phone.getByText("It’s a date!")).toBeVisible()
    await expect(phone.locator(".plan-body h2")).toHaveText(changed)
  }
  await hangKeepsake(mia, sam, title)
})

// Both partners have tapped Confirm before the sandbox receives the first purchase.
// Hold only Sam's outgoing command so the second confirmation always arrives late.
async function confirmTogether(mia: Page, sam: Page) {
  const isPurchase = (request: Request) => request.url().endsWith("/v1/sync") &&
    request.postDataJSON().command?.command?.action?.type === "confirm"
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await sam.route("**/v1/sync", async route => {
    if (isPurchase(route.request())) await gate
    await route.continue()
  })
  let pending: Request
  try {
    const [request] = await Promise.all([
      sam.waitForRequest(isPurchase, { timeout: 8000 }),
      press(sam, "Confirm · 10 hearts"),
    ])
    pending = request
    await press(mia, "Confirm · 10 hearts")
    await expect(button(mia, "Shop, 10 shared hearts")).toBeVisible()
  } finally {
    release()
  }
  expect((await pending.response())?.status()).toBe(200)
}

test("room previews stay private and racing confirmations buy one garland for both", async ({ page: mia, sam }) => {
  await Promise.all([tap(mia, "apartment"), tap(sam, "apartment")])
  await press(mia, "Mint")
  await expect(mia.getByText("Only you see this preview.")).toBeVisible()
  await press(sam, "Switch to night")
  await expect(button(mia, "Switch to day")).toBeVisible()
  await expect(button(sam, "Peach")).toHaveAttribute("aria-pressed", "true")
  await expect(button(sam, "Use Mint sofa")).toHaveCount(0)
  await press(mia, "Cancel")
  await expect(button(mia, "Peach")).toHaveAttribute("aria-pressed", "true")
  await press(mia, "Mint", "Use Mint sofa")
  await expect(button(sam, "Mint")).toHaveAttribute("aria-pressed", "true")

  for (const phone of [mia, sam]) {
    await press(phone, "Shop, 20 shared hearts", "Spend 10 hearts on Daisies")
    await expect(phone.getByText("Your shared balance will be 10 hearts.")).toBeVisible()
    await expect(button(phone, "Shop, 20 shared hearts")).toBeVisible()
  }
  await confirmTogether(mia, sam)
  for (const phone of [mia, sam]) {
    await press(phone, "Shop, 10 shared hearts")
    await expect(button(phone, "Daisies, owned")).toHaveAttribute("aria-pressed", "true")
    await expect(phone.getByText("Daisies · In your room")).toBeVisible()
  }
})

test("Clover shares care, learns Hop once and brings home a gift from the meadow", async ({ page: mia, sam }) => {
  await Promise.all([tap(mia, "apartment"), tap(sam, "apartment")])
  for (const phone of [mia, sam]) await press(phone, "Clover")
  await press(mia, "Feed")
  await expect(sam.getByText("Clover loves carrots!")).toBeVisible()
  await press(sam, "Play")
  await expect(mia.getByText("Look at that catch!")).toBeVisible()
  await press(mia, "Pet")
  await expect(sam.getByText("Clover feels loved")).toBeVisible()

  await press(mia, "Teach Clover to hop")
  await expect(mia.getByText("Clover’s in the air!")).toBeVisible()
  await press(sam, "High five Clover")
  for (const phone of [mia, sam]) {
    await expect(phone.getByText("Clover learned Hop!")).toBeVisible()
    await expect(button(phone, "Shop, 25 shared hearts")).toBeVisible()
  }
  await press(sam, "See the keepsake", "Hang it up")
  await expect(sam.getByText("Clover · In your room")).toBeVisible()
  await press(sam, "Visit Clover", "Hop together")
  await press(mia, "High five Clover")
  await expect(button(sam, "Hop together")).toBeVisible()
  await expect(button(sam, "Shop, 25 shared hearts")).toBeVisible()

  await press(mia, "Explore", "Visit the meadow")
  await expect(sam.getByText("Clover is exploring")).toBeVisible()
  await expect(button(sam, "Open together")).toBeVisible({ timeout: 15_000 })
  await press(sam, "Open together")
  await expect(mia.getByText("Clover found tulips!")).toBeVisible()
  await press(sam, "Keep in the room")
  await expect(mia.getByText("Tulips · In your room")).toBeVisible()
})

test("Home shows public drawing and high five requests without announcing a private pen",async({ page:mia, sam })=>{
  const playDot=sam.locator(".sn-nav [data-sn=play] i")
  const notesDot=sam.locator(".sn-nav [data-sn=notes] i")
  await tap(mia,"play","doodle")
  await press(mia,"Add a cat")
  await expect(button(mia,"Pass to Sam")).toBeEnabled()
  await sam.reload()
  await expect(sam.locator(".mix-deck")).toBeVisible()
  await expect(sam.locator(".sn-replies")).toHaveCount(0)
  await expect(playDot).toBeHidden()
  await press(mia,"Pass to Sam")
  await expect(playDot).toBeVisible()
  await expect(notesDot).toBeHidden()
  await expect(sam.locator(".sn-replies")).toContainText("Mia passed you the paper")
  await tap(mia,"back","apartment")
  await press(mia,"Clover","Teach Clover to hop")
  await expect(sam.locator(".sn-response")).toHaveCount(2)
  await tap(sam,"reply/apartment/clover")
  await press(sam,"High five Clover")
  await tap(sam,"back","play")
  await expect(sam.locator("[data-sn=doodle]")).toHaveClass(/needs-reply/)
  await expect(sam.locator(".sn-response")).toHaveCount(1)
  await tap(sam,"reply/doodle/")
  await press(sam,"Add face","Hang it on the fridge")
  await tap(sam,"back")
  await expect(playDot).toBeHidden()
  await tap(mia,"back")
  await expect(mia.locator(".sn-replies")).toContainText("See your finished picture")
})

test("a time proposal leads to exactly that plan and the badge clears on acceptance",async({page:mia,sam})=>{
  await Promise.all([tap(mia,"play","dates"),tap(sam,"play","dates")])
  await vote(mia,[1,2])
  await vote(sam,[1,2])
  await press(mia,"Pick a time")
  await tap(sam,"back")
  const original = await suggestTime(mia,"Sam")
  await expect(sam.locator("[data-sn=dates]")).toHaveClass(/needs-reply/)
  await tap(sam,"home")
  await sam.getByRole("button",{name:/Mia suggested a time/}).tap()
  await expect(sam.locator(".plan-body h2")).toHaveText(original)
  await press(sam,"Works for me")
  await expect(sam.getByText("It’s a date!")).toBeVisible()
  await tap(sam,"back")
  await expect(sam.locator(".sn-response")).toHaveCount(0)
  await expect(sam.locator(".sn-nav [data-sn=play] i")).toBeHidden()
})

test("live drawing invitations reach Play while the partner is away from the paper",async({page:mia,sam})=>{
  await tap(mia,"play","doodle")
  await press(mia,"Draw live")
  await expect(sam.locator(".sn-response")).toContainText("Mia wants to draw live")
  await tap(sam,"play","reply/doodle/")
  await press(sam,"Join live drawing")
  await expect(mia.getByText("Drawing together")).toBeVisible()
})

test("a sealed game turn appears on Home only after the other phone locks in",async({page:mia,sam})=>{
  await tap(mia,"play","all")
  await mia.getByRole("button",{name:/^Plot Twist/}).tap()
  await mia.getByRole("textbox").fill("a tiny runaway cake")
  await press(mia,"Back to all games")
  await sam.reload()
  await expect(sam.locator(".mix-deck")).toBeVisible()
  await expect(sam.locator(".sn-response")).toHaveCount(0)
  await mia.getByRole("button",{name:/^Plot Twist/}).tap()
  await press(mia,"Seal my half")
  await expect(sam.locator(".sn-response")).toContainText("Plot Twist")
  await tap(sam,"reply/games/plot")
  await expect(sam.getByText("a tiny runaway cake")).toHaveCount(0)
  await press(sam,"the DJ followed us home","Seal my half")
  await expect(sam.getByText("That’s our story!")).toBeVisible()
})
