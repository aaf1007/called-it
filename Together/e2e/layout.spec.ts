import { test, expect, tap, choose, fits } from "./fixture.ts"

const titles = ["Our Place", "Skyward Tails", "Picnic Crossing", "Silly Five", "Glow Patrol", "Movie Night",
  "The Five-Minute Show", "Bad Alibi", "You Know the One", "Exhibit A", "Snack Run Undercover", "Split Shift", "Date Draft"]

test("the library links phone shelves and fits both collections side by side on a laptop", async ({ page, origin }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(origin)
  const shelves = page.locator(".game-list")
  await expect(shelves).toHaveCount(2)
  await expect(shelves.first().locator(".game-cover strong")).toHaveText(titles.slice(0, 6))
  await expect(shelves.last().locator(".game-cover strong")).toHaveText(titles.slice(6))
  await shelves.first().locator(".shelf-jump").tap()
  await expect(shelves.last().locator(".shelf-title")).toBeInViewport()
  await expect(shelves.last().locator(".shelf-title")).toBeFocused()
  await shelves.last().locator(".shelf-jump").tap()
  await expect(shelves.first().locator(".shelf-title")).toBeInViewport()
  await page.setViewportSize({ width: 440, height: 841 })
  await shelves.first().locator(".shelf-jump").tap()
  await expect(shelves.last().locator(".shelf-title")).toBeInViewport({ ratio: 1 })
  await expect(shelves.last().locator(".game-cover").last()).toBeInViewport({ ratio: 1 })
  await fits(page)
  if (process.env.CAPTURE_LAYOUT) await page.screenshot({ path: info.outputPath("date-shelf.png") })
  await page.setViewportSize({ width: 1280, height: 826 })
  await expect(page.locator(".shelf-jump:visible")).toHaveCount(0)
  await fits(page)
  await expect(page.locator(".game-cover").last()).toBeInViewport({ ratio: 1 })
  const [left, right] = await shelves.evaluateAll(sections => sections.map(section => section.getBoundingClientRect().left))
  expect(right).toBeGreaterThan(left)
  if (process.env.CAPTURE_LAYOUT) await page.screenshot({ path: info.outputPath("library.png") })
  await choose(page, "Date Draft")
  await expect(page.getByRole("heading", { name: "Date Draft" })).toBeVisible()
})

test("all thirteen covers lead to working one-phone games at compact widths", async ({ page, origin }, info) => {
  test.setTimeout(95_000)
  await page.setViewportSize(info.project.name === "webkit" ? { width: 375, height: 667 } : { width: 320, height: 568 })
  await page.goto(origin)
  await expect(page.locator(".game-cover")).toHaveCount(titles.length)
  for (const [id, title] of titles.entries()) {
    await choose(page, title)
    await expect(page.getByRole("heading", { name: title })).toBeVisible()
    await expect(page.locator(".feature-art")).toHaveJSProperty("complete", true)
    expect(await page.locator(".feature-art").evaluate(img => (img as HTMLImageElement).naturalHeight)).toBeGreaterThan(0)
    await fits(page)
    await tap(page, "Share one phone")
    await expect(page.locator(".bar-title")).toHaveText(title)
    await expect(page.locator(".game-stage > *").first()).toBeVisible()
    await page.locator(".game-stage img").evaluateAll(images =>
      Promise.all(images.map(image => (image as HTMLImageElement).decode())))
    await fits(page)
    if (id === 0) {
      await tap(page, "Decor")
      await tap(page, "Plant")
      await expect(page.locator(".op-decor-tip")).toHaveText("Drag the plant or tap to place it")
      await expect(page.locator(".op-pet")).toBeHidden()
      await tap(page, "Fir tree")
      await tap(page, "Shelf")
      await tap(page, "Fireplace")
      await tap(page, "React")
      await tap(page, "Hug")
      await expect(page.locator(".op-embrace .op-hug-in")).toBeVisible()
      await expect(page.locator(".op-decor-tip")).toBeHidden()
      await expect(page.locator(".op-flame")).toBeVisible()
    }
    if (process.env.CAPTURE_LAYOUT) await page.screenshot({ animations: "disabled", path: info.outputPath("game-" + id + ".png") })
    await tap(page, "Pause and hide")
    await expect(page.getByRole("dialog", { name: "Game paused" })).toBeVisible()
    await tap(page, "Resume game")
    await tap(page, "Leave game")
    await tap(page, "Pick another game")
  }
})

test("long Unicode nicknames fit the guest screen and are always rendered as text", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Silly Five")
    await page.getByLabel("Player A nickname").fill("🧡".repeat(20))
    await expect(page.getByLabel("Player A nickname")).toHaveValue("🧡".repeat(18))
    await page.getByLabel("Player A nickname").press("Enter")
    await expect(page.getByLabel("Player B nickname")).toBeFocused()
    await page.getByLabel("Player B nickname").fill("<b>Hello</b>")
    await tap(page, "Use our own phones")
    await tap(page, "Create invite")
    await guest.goto(await page.getByLabel("Invite link").inputValue())
    await tap(guest, "Join game")
    await tap(page, "Let them in")
    await expect(guest.locator(".bar-player")).toHaveText("Playing as <b>Hello</b>")
    await expect(guest.locator(".bar-player b")).toHaveCount(0)
    await expect(page.locator(".bar-player")).toHaveText("Playing as " + "🧡".repeat(18))
    await fits(guest)
    await fits(page)
  } finally { await guest.close() }
})

test("games accommodate the largest iPhone text setting used by the host", async ({
  page, origin,
}, info) => {
  test.setTimeout(75_000)
  await page.setViewportSize({ width: 375, height: 655 })
  await page.goto(origin)
  await page.evaluate(() => { document.documentElement.style.fontSize = "23px" })
  await fits(page)
  for (const title of titles) {
    await choose(page, title)
    await fits(page)
    await tap(page, "Share one phone")
    if (title === "Silly Five") await tap(page, "I’m ready")
    if (title === "Our Place") await tap(page, "Keepsakes")
    if (title === "Skyward Tails") await tap(page, "How to play and restart")
    await fits(page)
    const overflow = await page.locator(".game-stage button:visible").evaluateAll(buttons =>
      buttons.filter(b => b.scrollWidth > b.clientWidth + 3).map(button => button.textContent))
    expect.soft(overflow, title + " button text fits").toEqual([])
    if (process.env.CAPTURE_LAYOUT) {
      await page.locator(".game-stage img").evaluateAll(images =>
        Promise.all(images.map(image => (image as HTMLImageElement).decode())))
      await page.screenshot({ path: info.outputPath("large-" + titles.indexOf(title) + ".png"), animations: "disabled" })
    }
    if (title === "Our Place") await tap(page, "Back to our room")
    if (title === "Skyward Tails") await tap(page, "Resume")
    await tap(page, "Leave game")
    await tap(page, "Pick another game")
  }
})
