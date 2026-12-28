import { test, expect, control, choose, tap, fits } from "./fixture.ts"

test("finish a shared Silly Five, reveal only together and display the earned heart", async ({
  page, origin,
}, info) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 375, height: 710 })
  await page.goto(origin)
  await choose(page, "Silly Five")
  await page.getByLabel("Player A nickname").fill("Ash")
  await page.getByLabel("Player B nickname").fill("Cherry")
  await tap(page, "Share one phone")
  const questions = new Set<string>()
  for (let i = 0; i < 5; i++) {
    const pair = i % 2 === 0 ? ["Ash", "Cherry"] : ["Cherry", "Ash"]
    let card = ""
    for (const [index, name] of pair.entries()) {
      await expect(page.getByText("Pass to " + name)).toBeVisible()
      await expect(page.locator(".quiz-option,.quiz-question,.quiz-pair")).toHaveCount(0)
      await tap(page, "I’m ready")
      if (!index) {
        card = await page.locator(".quiz-question").innerText()
        expect(questions.has(card)).toBe(false)
        questions.add(card)
      } else await expect(page.locator(".quiz-question")).toHaveText(card)
      await expect(page.locator(".quiz-option[aria-pressed=true]")).toHaveCount(0)
      await page.locator(".quiz-option").first().tap()
      if (i % 2 === 0) {
        await tap(page, "Next, guess " + pair[1 - index])
        await expect(page.locator(".quiz-saved-pick")).toContainText("Your answer is")
        await expect(control(page, "Lock in")).toBeDisabled()
        await page.locator(".quiz-option").first().tap()
      }
      await tap(page, "Lock in")
    }
    await expect(page.getByText("Look together")).toBeVisible()
    await expect(page.locator(".quiz-pair")).toHaveCount(0)
    await tap(page, "Reveal")
    await expect(page.locator(".quiz-scores")).toContainText("Ash " + (i+1))
    await expect(page.locator(".quiz-scores")).toContainText("Cherry " + (i+1))
    await fits(page)
    if (i === 0 && process.env.CAPTURE_LAYOUT) {
      await page.screenshot({ path: info.outputPath("silly-five.png"), animations: "disabled" })
    }
    await tap(page, i === 4 ? "See scores" : "Continue")
  }
  await expect(page.getByText("You both win!")).toBeVisible()
  await expect(page.locator(".keepsake-notice")).toHaveText("Heart unlocked in Our Place!")
  await tap(page, "Rematch")
  await expect(page.getByText("Pass to Cherry")).toBeVisible()
  await tap(page, "I’m ready")
  expect(questions.has(await page.locator(".quiz-question").innerText())).toBe(false)
  await tap(page, "Leave game")
  await tap(page, "Visit Our Place")
  await tap(page, "Keepsakes")
  await expect(control(page, "Display Heart")).toHaveAttribute("aria-pressed", "true")
})
