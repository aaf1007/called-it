import { readFile } from "node:fs/promises"
import { test, expect, control, choose, tap, join, fits } from "./fixture.ts"

test("a couple solves a garden in turns, then the next garden is saved on the host", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Glow Patrol")
    await join(page, guest)
    await tap(page, "How to play Glow Patrol")
    await expect(page.getByText("Meet in the flowers")).toBeVisible()
    await tap(page, "Got it")
    await expect(guest.locator(".gp-pad:enabled")).toHaveCount(0)
    await tap(page, "Hint")
    await page.locator(".gp-suggest").tap()
    await expect(control(guest, "Undo")).toBeEnabled()
    await tap(guest, "Undo")
    await expect(control(page, "Undo")).toBeDisabled()
    for (let move = 0; move < 10; move++) {
      const who = move % 2 === 0 ? page : guest
      await tap(who, "Hint")
      await who.locator(".gp-suggest").tap()
      await expect(page.locator(".gp-game")).toHaveAttribute("data-turn", String(1 - move % 2))
      if (await control(page, "Next garden").isVisible()) break
    }
    await expect(control(guest, "Next garden")).toBeVisible()
    await tap(guest, "Next garden")
    await expect(page.getByText("Garden 2 of 12")).toBeVisible()
    await fits(page)
    await fits(guest)
    await tap(page, "Leave game")
    await tap(page, "Close room")
    await page.reload()
    await choose(page, "Glow Patrol")
    await tap(page, "Share one phone")
    await expect(page.getByText("Garden 2 of 12")).toBeVisible()
  } finally { await guest.close() }
})

test("Movie Night syncs a TV countdown, transport controls and reactions", async ({ page, origin, browser, track }) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Movie Night")
    await join(page, guest)
    await tap(guest, "Go to time")
    await guest.getByLabel("Jump to hours, minutes and seconds").fill("00:01:00")
    await tap(guest, "Go")
    await expect(page.locator(".movie-clock")).toHaveText("00:01:00")
    await tap(page, "I’m ready")
    await expect(guest.locator(".movie-hint")).toContainText("Player A is ready")
    await tap(guest, "I’m ready")
    await expect(guest.locator(".movie-count")).toBeVisible()
    await expect(control(page, "Pause for both")).toBeVisible()
    await tap(guest, "Love it")
    await expect(page.locator(".movie-response")).toHaveText("Player B · Love it")
    await tap(page, "Pause for both")
    await tap(guest, "+10s")
    await expect(page.locator(".movie-clock")).toHaveText(/^00:01:1\d/)
    await tap(guest, "Resume with countdown")
    await tap(page, "Cancel countdown")
    await expect(control(guest, "Resume with countdown")).toBeVisible()
    await tap(guest, "Resume with countdown")
    await expect(page.locator(".movie-count")).toHaveText("3")
    await tap(page, "Too funny")
    await expect(guest.locator(".movie-response")).toHaveText("Player A · Too funny")
    await expect(guest.locator(".movie-count")).toHaveText("2")
    await tap(guest, "Plot twist")
    await expect(page.locator(".movie-count")).toHaveText("1")
    await expect(guest.locator(".movie-count")).toHaveText("GO")
    await expect(page.locator(".movie-count")).toBeHidden()
    await expect(page.locator(".movie-hint")).toContainText("Watching together")
    await expect(control(guest, "Pause for both")).toBeVisible()
    await expect(page.locator(".movie-clock")).toHaveText(/^00:01:1\d/)
    await fits(page)
    await fits(guest)
  } finally { await guest.close() }
})

test("two local videos play together without relaying filenames or media", async ({ page, origin, browser, track }) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    const bytes = await readFile(new URL("../../AppTests/Fixtures/TooLong.mov", import.meta.url))
    const frames: string[] = []
    for (const p of [page, guest]) {
      p.on("websocket", socket => socket.on("framesent", ({ payload }) => frames.push(payload.toString())))
    }
    await page.goto(origin)
    await choose(page, "Movie Night")
    await join(page, guest)
    for (const [i, p] of [page, guest].entries()) {
      await p.getByLabel("Local video").setInputFiles({
        name: "secret-movie-" + i + ".mp4", mimeType: "video/mp4", buffer: bytes,
      })
      await expect(p.locator("video")).toBeVisible()
      await tap(p, "I’m ready")
    }
    await expect(control(guest, "Pause for both")).toBeVisible()
    for (const p of [page, guest]) {
      await expect(p.locator("video")).toHaveJSProperty("paused", false)
      await expect.poll(() => p.locator("video").evaluate(video => (video as HTMLVideoElement).currentTime)).toBeGreaterThan(0.1)
    }
    await tap(guest, "+10s")
    for (const p of [page, guest]) {
      await expect.poll(() => p.locator("video").evaluate(v => (v as HTMLVideoElement).currentTime)).toBeGreaterThan(10)
    }
    await tap(page, "−10s")
    for (const p of [page, guest]) {
      await expect.poll(() => p.locator("video").evaluate(v => (v as HTMLVideoElement).currentTime)).toBeLessThan(9)
    }
    await tap(guest, "Pause and hide")
    await expect(page.getByRole("dialog", { name: "Partner paused" })).toBeVisible()
    for (const p of [page, guest]) await expect(p.locator("video")).toHaveJSProperty("paused", true)
    await tap(guest, "Resume game")
    await expect(control(page, "I’m ready")).toBeVisible()
    await tap(guest, "I’m ready")
    await tap(page, "I’m ready")
    await expect(control(page, "Pause for both")).toBeVisible()
    await guest.reload()
    await expect(page.getByRole("dialog", { name: "Reconnecting…" })).toBeVisible()
    await expect(page.locator("video")).toHaveJSProperty("paused", true)
    await tap(guest, "Join game")
    await expect(guest.getByText("Partner paused")).toBeVisible()
    await tap(page, "Resume game")
    await expect(control(guest, "I’m ready")).toBeVisible()
    await expect(control(page, "I’m ready")).toBeVisible()
    await expect(guest.locator("video")).not.toHaveAttribute("src")
    await tap(page, "Use another screen")
    await expect(page.locator("video")).not.toHaveAttribute("src")
    expect(frames.join("")).not.toMatch(/secret-movie|blob:|base64,/)
    expect(Math.max(...frames.map(frame => frame.length))).toBeLessThan(2048)
  } finally { await guest.close() }
})
