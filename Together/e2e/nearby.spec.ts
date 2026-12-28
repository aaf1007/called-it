import { test, expect } from "@playwright/test"

// Companion for a manual host. With the default nicknames, pick the first option
// for every question and prediction, and continue to the third card on the iPhone.
test("live quiz partner locks private picks and leaves the next turn to the iPhone", async ({ page }) => {
  const invite = process.env.CALLED_IT_NEARBY_SILLY
  test.skip(!invite, "Needs a live Silly Five invitation on a host iPhone")
  test.setTimeout(420_000)
  const hostTurn = { timeout: 120_000 }
  const button = (name: string) => page.getByRole("button", { name, exact: true })
  await page.goto(invite!)
  await button("Join game").tap()
  const code = await page.locator(".pairing-code").innerText()
  console.log("Approve the matching code on the iPhone", code)
  await expect(page.locator(".quiz-option")).toHaveCount(4, hostTurn)
  await expect(page.locator(".bar-player")).toHaveText("Playing as Player B")
  const first = page.locator(".quiz-option").first()
  for (let turn = 1; turn <= 3; turn++) {
    await expect(page.locator(".quiz-progress")).toHaveText("Card " + turn + " of 5", hostTurn)
    await first.tap()
    const predicts = turn % 2 === 1
    if (predicts) {
      await button("Next, guess Player A").tap()
      await first.tap()
    }
    await button("Lock in").tap()
    await expect(page.getByText("Locked in", { exact: true })).toBeVisible()
    await expect(page.locator(".quiz-pair,.quiz-option,.quiz-saved-pick")).toHaveCount(0)
    console.log("Guest has locked card", turn)
    if (turn === 3) break
    await expect(page.getByText(predicts ? "You both called it!" : "Unanimous!", { exact: true })).toBeVisible(hostTurn)
    for (const name of ["Player A", "Player B"]) {
      await expect(page.locator(".quiz-scores")).toContainText(name + " " + turn)
    }
    console.log("Matching scores on card", turn, "– continue on the iPhone")
  }
  await button("Leave game").tap()
  await button("Leave room").tap()
  await expect(page.getByText("Room closed", { exact: true })).toBeVisible()
  console.log("Guest left. Continue on one phone and check the cover before picking.")
})

// Optional live test. Start an Our Place invite on an iPhone and approve the matching code.
// The guest should automatically return. Keep invite URLs out of reports and fixtures.
test("nearby guest joins the iPhone and rejoins the same seat", async ({ page, browser }) => {
  const invite = process.env.CALLED_IT_NEARBY
  test.skip(!invite, "Needs a live Our Place invitation on a host iPhone")
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on("pageerror", error => errors.push(error.message))
  const firstScan = await browser.newPage()
  try {
    await firstScan.goto(invite!)
    await firstScan.getByRole("button", { name: "Join game" }).click()
    await expect(firstScan.locator(".pairing-code")).toBeVisible()
    await expect(firstScan.locator(".game-stage")).toHaveCount(0)
    await firstScan.getByRole("button", { name: "Leave room" }).click()
    await expect(firstScan.getByText("Room closed", { exact: true })).toBeVisible()
  } finally { await firstScan.close() }
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click()
  await page.goto(invite!)
  await click("Join game")
  const code = await page.locator(".pairing-code").innerText()
  console.log("Approve the matching code on the iPhone", code)
  await expect(page.locator(".our-place")).toBeVisible({ timeout: 80_000 })
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 80_000 })
  await expect(page.locator(".bar-player")).toHaveText("Playing as Player B")
  const toggle = page.getByRole("button", { name: /^Switch to (moonlight|sunset)$/ })
  const before = await toggle.getAttribute("aria-label")
  await toggle.click()
  await expect(toggle).not.toHaveAttribute("aria-label", before!)
  await click("Pause and hide")
  await expect(page.getByRole("dialog", { name: "Game paused" })).toBeVisible()
  await click("Resume game")
  console.log("Guest moved to the other time of day, paused and resumed. Refreshing guest.")
  await page.reload()
  await click("Join game")
  await expect(page.locator(".our-place")).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  console.log("Guest rejoined without a host tap")
  await expect(toggle).not.toHaveAttribute("aria-label", before!)
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-label", before!)
  await click("Leave game")
  await click("Leave room")
  await expect(page.getByText("Room closed", { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

// The companion stops delivering heartbeats to the real iPhone listener.
// Keep the browser connection alive locally until the iPhone itself drops it.
test("live keepsake partners can start a game and recover a half-filled ballot after guest silence", async ({ page }) => {
  const invite = process.env.CALLED_IT_NEARBY_CHALLENGE
  test.skip(!invite, "Needs an iPhone hosting Our Place and an unearned game keepsake")
  test.setTimeout(300_000)
  const waitForHost = { timeout: 90_000 }
  let sockets = 0
  let quiet = false
  let missed = 0
  const errors: string[] = []
  page.on("pageerror", error => errors.push(error.message))
  await page.routeWebSocket("**/rooms", async client => {
    const first = ++sockets === 1
    if (!first) {
      console.log("Guest connection dropped. Check the host’s tokens and reconnect message.")
      // Briefly hold the replacement connection so the host can inspect and use its controls.
      await new Promise(resolve => setTimeout(resolve, 8000))
    }
    const server = client.connectToServer()
    client.onMessage(frame => {
      if (first && quiet && JSON.parse(frame.toString()).t === "ping") {
        missed++
        return client.send(JSON.stringify({ t: "pong" }))
      }
      server.send(frame)
    })
  })
  const button = (name: string) => page.getByRole("button", { name, exact: true })
  await page.goto(invite!)
  await button("Join game").tap()
  const code = await page.locator(".pairing-code").innerText()
  console.log("Approve the matching code on the iPhone", code)
  await expect(page.locator(".our-place")).toBeVisible(waitForHost)
  await button("Keepsakes").tap()
  const available = page.getByRole("button", { name: /^Play for (Lantern|Balloon|Basket)$/ }).first()
  await available.tap()
  await expect(button("Cancel invitation")).toBeVisible()
  console.log("Accept the guest’s game in Our Place.")
  await expect(page.locator(".bar-title")).toHaveText(/^(Skyward Tails|Picnic Crossing|Glow Patrol)$/, waitForHost)
  console.log("Game started. Choose Leave game → Pick another game → Date Draft on the iPhone.")
  await expect(button("Deal five dates")).toBeVisible(waitForHost)
  await button("Deal five dates").tap()
  const add = page.getByRole("button", { name: /^Add a token/ }).first()
  await add.tap()
  await add.tap()
  const amounts = page.locator(".ds-amount")
  await expect(amounts).toHaveText(["2", "0", "0", "0", "0"])
  quiet = true
  console.log("Guest going quiet. Add two tokens to the first idea on the iPhone.")
  await expect(page.getByRole("dialog", { name: "Reconnecting…" })).toBeVisible({ timeout: 24000 })
  expect(missed).toBeGreaterThanOrEqual(3)
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 20000 })
  await expect(amounts).toHaveText(["2", "0", "0", "0", "0"])
  await expect(page.locator(".bar-player")).toHaveText("Playing as Player B")
  expect(sockets).toBe(2)
  for (let i = 0; i < 3; i++) await add.tap()
  await button("Seal my ballot").tap()
  console.log("Guest recovered and voted. Spend the remaining tokens on the first date and seal on the iPhone.")
  await expect(button("Play this date")).toBeVisible(waitForHost)
  await button("Leave game").tap()
  await button("Leave room").tap()
  await expect(page.getByText("Room closed", { exact: true })).toBeVisible()
  expect(errors).toEqual([])
  console.log("Matched. Guest left intentionally. Check the host’s exit message.")
})
