import type { Page } from "@playwright/test"
import { choose, control, expect, fits, join, tap, test } from "./fixture.ts"

async function adopt(page: Page) {
  await tap(page, "Pet")
  await tap(page, "Adopt")
  await page.getByLabel("Pet name").fill("Biscuit")
  await tap(page, "Bring home")
  await expect(control(page, "Rename Biscuit")).toBeVisible()
}

test("a bunny learns a duet across two phones and finishes a longer trick after one-phone fallback", async ({
  page, browser, origin, track,
}, info) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(origin)
    await choose(page, "Our Place")
    await join(page, guest)
    await adopt(page)
    await tap(page, "Tricks")
    await tap(page, "Hop")
    await expect(control(page, "Twirl")).toBeDisabled()
    await expect(guest.getByText(/Your turn! Pet/)).toBeVisible()
    await tap(guest, "Care for Biscuit")
    await tap(guest, "Tricks")
    await expect(guest.locator(".op-next")).toHaveText("Pick a move · 2/2")
    await tap(guest, "Twirl")
    for (const p of [page, guest]) {
      await expect(p.getByText("Bunny duet!")).toBeVisible()
      await expect(p.locator(".op-finale")).toHaveCount(1)
      await fits(p)
    }
    // Inspect the beats separately so the check works on both fast and slow runners.
    // The prize fades out by the end of the animation.
    const moments = await guest.locator(".op-finale").evaluate(finale => {
      const hearts = [...finale.querySelectorAll(".op-duet-heart")]
      const prize = finale.querySelector(".op-trick-prize")!
      const timeline = finale.getAnimations({ subtree: true })
      for (const animation of timeline) {
        animation.pause()
        animation.currentTime = 400
      }
      const early = hearts.map(heart => Number(getComputedStyle(heart).opacity))
      for (const animation of timeline) animation.currentTime = 1240
      return { early, prize: Number(getComputedStyle(prize).opacity) }
    })
    expect(moments.early).toEqual([1, 1])
    expect(moments.prize).toBe(1)
    if (process.env.CAPTURE_LAYOUT) await guest.screenshot({ path: info.outputPath("bunny.png") })
    await tap(guest, "Hop")
    await tap(guest, "Bunny helps")
    for (const p of [page, guest]) {
      await expect(p.getByText("Bravo, Biscuit!")).toBeVisible()
      await expect(p.locator(".op-duet-heart")).toHaveCount(0)
    }
    for (const p of [page, guest]) await tap(p, "Care")
    for (const [p, action] of [[page, "Feed"], [guest, "Play"], [page, "Pat"], [guest, "Feed"]] as const) {
      await p.getByRole("button", { name: new RegExp("^" + action + " ") }).first().tap()
    }
    await expect(page.locator(".op-meter")).toContainText("Bud")
    await tap(page, "Tricks")
    await tap(guest, "Tricks")
    await tap(guest, "Kiss")
    await expect(control(guest, "Bunny helps")).toBeVisible()
    await tap(page, "Hop")
    await expect(guest.locator(".op-next")).toHaveText("Copy Hop · 3/3")
    await expect(control(guest, "Kiss")).toBeDisabled()
    await guest.close()
    await tap(page, "Continue on one phone")
    await tap(page, "Pet")
    await tap(page, "Tricks")
    await expect(page.locator(".op-next")).toHaveText("Copy Hop · 3/3")
    await tap(page, "Hop")
    await expect(page.getByText("Bunny duet!")).toBeVisible()
    await expect(page.locator(".op-next")).toHaveText("Pick a move · 1/3")
    await fits(page)
    const stored = await page.evaluate(() => localStorage.getItem("called-it-room"))
    expect(stored).toContain("Biscuit")
    expect(stored).not.toMatch(/routine|duet|moves|trick/)
  } finally { if (!guest.isClosed()) await guest.close() }
})

test("a shared bunny game cues the next person automatically with reduced motion", async ({ page, origin }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto(origin)
  await choose(page, "Our Place")
  await tap(page, "Share one phone")
  await adopt(page)
  await tap(page, "Tricks")
  await expect(page.locator(".op-who")).toContainText("Player A")
  await tap(page, "Twirl")
  await expect(page.locator(".op-who")).toContainText("Player B")
  await expect(control(page, "Bunny helps")).toHaveCount(0)
  await tap(page, "Kiss")
  await expect(page.getByText("Bunny duet!")).toBeVisible()
  await expect(page.locator(".op-kisses")).toHaveCSS("animation-name", "none")
  await tap(page, "Care")
  await expect(control(page, "Rename Biscuit")).toBeVisible()
})
