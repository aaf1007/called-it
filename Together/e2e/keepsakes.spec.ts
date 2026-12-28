import { test, expect, choose, tap, control, join, change, fits } from "./fixture.ts"

test("a local copy works offline, with the two-phone setup reserved for hosted copies", async ({ page }) => {
  await page.context().setOffline(true)
  await page.goto(new URL("../dist/Together.html", import.meta.url).href)
  await expect(page.locator(".game-cover")).toHaveCount(13)
  await choose(page, "Bad Alibi")
  await expect(control(page, "Use our own phones")).toHaveCount(0)
  await tap(page, "Share one phone")
  await tap(page, "Hear the story")
  await tap(page, "I’m Player A")
  await expect(page.locator(".ds-choice")).toHaveCount(3)
})

test("two players bring earned items home, keep their old pet and choose a shared display", async ({
  page, origin, browser, track,
}, info) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(origin)
    await choose(page, "Our Place")
    await tap(page, "Share one phone")
    await tap(page, "Pet")
    await tap(page, "Adopt")
    await page.getByLabel("Pet name").fill("Berry")
    await tap(page, "Bring home")
    await expect(control(page, "Rename Berry")).toBeVisible()
    await page.reload()
    await choose(page, "Bad Alibi")
    await join(page, guest)
    await tap(guest, "Hear the story")
    for (const player of [guest, page]) {
      await player.locator(".ds-choice").first().tap()
      await tap(player, "Seal my excuse")
    }
    await tap(guest, "See the finish")
    for (const player of [page, guest]) {
      await expect(player.locator(".keepsake-notice")).toHaveText("Star unlocked in Our Place!")
    }
    await change(page, guest, "Movie Night")
    await tap(guest, "I’m ready")
    await tap(page, "I’m ready")
    await expect(guest.locator(".keepsake-notice")).toHaveText("Popcorn unlocked in Our Place!")
    await tap(page, "Leave game")
    await tap(page, "Visit Our Place")
    await expect(control(guest, "Care for Berry")).toBeVisible()
    for (const player of [page, guest]) {
      await tap(player, "Keepsakes")
      await expect(player.getByRole("dialog", { name: "Our keepsakes" })).toBeVisible()
      await expect(control(player, "Display Star")).toHaveAttribute("aria-pressed", "true")
      await expect(control(player, "Display Balloon")).toHaveCount(0)
      await expect(control(player, "Play for Balloon")).toBeEnabled()
      await fits(player)
    }
    await tap(guest, "Display Popcorn")
    await expect(control(page, "Display Popcorn")).toHaveAttribute("aria-pressed", "true")
    if (process.env.CAPTURE_LAYOUT) await page.screenshot({ path: info.outputPath("collection.png") })
    await tap(guest, "Back to our room")
    await tap(page, "Back to our room")
    await expect(page.locator(".op-keepsake-frame")).toBeVisible()
    const key = "called-it-room"
    expect(await guest.evaluate(name => localStorage.getItem(name), key)).toBeNull()
    const save = await page.evaluate(name => JSON.parse(localStorage.getItem(name)!), key)
    expect(save.pet.name).toBe("Berry")
    expect(save.keepsakes).toEqual(["star", "popcorn"])
    expect(save.displayed).toBe("popcorn")
    expect(JSON.stringify(save)).not.toMatch(/guess|Player A|Player B|score|answer|duration|choice|nickname/)
    await tap(page, "Leave game")
    await tap(page, "Close room")
    await page.reload()
    await choose(page, "Our Place")
    await tap(page, "Share one phone")
    await tap(page, "Keepsakes")
    await expect(control(page, "Display Popcorn")).toHaveAttribute("aria-pressed", "true")
  } finally { await guest.close() }
})

test("all six locked keepsakes lead to their game on a shared phone without awarding it on entry", async ({
  page, origin,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(origin)
  await choose(page, "Our Place")
  await tap(page, "Share one phone")
  for (const [prize, title] of [
    ["Balloon", "Skyward Tails"], ["Basket", "Picnic Crossing"], ["Lantern", "Glow Patrol"],
    ["Heart", "Silly Five"], ["Star", "The Five-Minute Show"], ["Popcorn", "Movie Night"],
  ]) {
    await tap(page, "Keepsakes")
    await tap(page, "Play for " + prize)
    await expect(control(page, "Stay here")).toBeVisible()
    await fits(page)
    await tap(page, "Start " + title)
    await expect(page.locator(".bar-title")).toHaveText(title)
    await expect(page.locator(".bar-player")).toHaveCount(0)
    await tap(page, "Leave game")
    await tap(page, "Visit Our Place")
  }
  await tap(page, "Keepsakes")
  await expect(page.locator(".op-tally")).toContainText("0 of 6")
})

test("either partner can suggest a keepsake game and only the other can accept it", async ({
  page, origin, browser, track,
}, info) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Our Place")
    await page.getByLabel("Player A nickname").fill("Sage")
    await page.getByLabel("Player B nickname").fill("Bean")
    await join(page, guest)
    await tap(page, "Switch to moonlight")
    await expect(control(guest, "Switch to sunset")).toBeVisible()
    await tap(guest, "Keepsakes")
    await tap(guest, "Play for Star")
    await expect(control(page, "Start The Five-Minute Show")).toBeVisible()
    await expect(control(guest, "Start The Five-Minute Show")).toHaveCount(0)
    await expect(control(guest, "Cancel invitation")).toBeVisible()
    await expect(page.locator(".bar-title")).toHaveText("Our Place")
    await fits(page)
    await fits(guest)
    if (process.env.CAPTURE_LAYOUT) await page.screenshot({ path: info.outputPath("invite-game.png") })
    await tap(page, "Stay here")
    await expect(control(guest, "Cancel invitation")).toHaveCount(0)
    await expect(guest.locator(".bar-title")).toHaveText("Our Place")
    if (!await control(page, "Play for Balloon").isVisible()) await tap(page, "Keepsakes")
    await tap(page, "Play for Balloon")
    await expect(control(guest, "Start Skyward Tails")).toBeVisible()
    await tap(page, "Cancel invitation")
    await expect(control(guest, "Start Skyward Tails")).toHaveCount(0)
    if (!await control(page, "Play for Lantern").isVisible()) await tap(page, "Keepsakes")
    await tap(page, "Play for Lantern")
    await tap(guest, "Start Glow Patrol")
    for (const [player, name] of [[page, "Sage"], [guest, "Bean"]] as const) {
      await expect(player.locator(".bar-title")).toHaveText("Glow Patrol")
      await expect(player.locator(".bar-player")).toHaveText("Playing as " + name)
    }
    await tap(page, "Hint")
    await page.locator(".gp-suggest").tap()
    await expect(control(guest, "Undo")).toBeEnabled()
    await tap(page, "Leave game")
    await tap(page, "Visit Our Place")
    await expect(control(page, "Switch to sunset")).toBeVisible()
    await tap(guest, "Keepsakes")
    await tap(guest, "Play for Popcorn")
    await tap(page, "Start Movie Night")
    for (const p of [guest, page]) await tap(p, "I’m ready")
    await expect(guest.locator(".keepsake-notice")).toContainText("Popcorn unlocked")
    await tap(page, "Leave game")
    await tap(page, "Visit Our Place")
    await tap(guest, "Keepsakes")
    await expect(control(guest, "Display Popcorn")).toHaveAttribute("aria-pressed", "true")
    await expect(guest.locator(".op-tally")).toContainText("1 of 6")
    const save = await page.evaluate(() => localStorage.getItem("called-it-room"))
    expect(save).not.toMatch(/invite|proposal|Sage|Bean/)
  } finally { await guest.close() }
})

test("a suggestion from a lost connection cannot launch a game when the guest returns", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Our Place")
    await join(page, guest)
    await tap(guest, "Keepsakes")
    await tap(guest, "Play for Basket")
    await expect(control(page, "Start Picnic Crossing")).toBeVisible()
    await guest.reload()
    await expect(page.locator(".connection-note")).toBeVisible()
    await expect(control(page, "Start Picnic Crossing")).toHaveCount(0)
    await tap(guest, "Join game")
    await expect(guest.locator(".bar-title")).toHaveText("Our Place")
    await expect(control(guest, "Cancel invitation")).toHaveCount(0)
    await expect(control(page, "Start Picnic Crossing")).toHaveCount(0)
  } finally { await guest.close() }
})

test("an incoming game suggestion waits while a partner finishes naming the bunny", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Our Place")
    await join(page, guest)
    await tap(guest, "Pet")
    await tap(guest, "Adopt")
    const input = guest.getByLabel("Pet name")
    await input.fill("Juniper")
    await tap(page, "Keepsakes")
    await tap(page, "Play for Lantern")
    await expect(guest.locator(".op-name-invite")).toContainText("Glow Patrol")
    await expect(input).toHaveValue("Juniper")
    await expect(control(guest, "Start Glow Patrol")).toHaveCount(0)
    await tap(guest, "Bring home")
    await expect(control(guest, "Start Glow Patrol")).toBeVisible()
    await tap(guest, "Stay here")
    await expect(control(page, "Cancel invitation")).toHaveCount(0)
    await expect(control(guest, "Rename Juniper")).toBeVisible()
    await tap(page, "Back to our room")
    await expect(control(page, "Care for Juniper")).toBeVisible()
  } finally { await guest.close() }
})
