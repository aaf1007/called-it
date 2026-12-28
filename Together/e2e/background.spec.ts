import { test, expect, control, choose, tap, join, change, visibility } from "./fixture.ts"

test("leaving and staying on the guest phone cannot reset a TV clock with no host frames", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    const start = Date.UTC(2026, 0, 1)
    await page.clock.install({ time: start })
    await page.addInitScript(() => {
      window.WebSocket = class extends WebSocket {
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols)
          this.addEventListener("message", event => {
            if (JSON.parse(event.data).data?.kind === "resume") document.body.dataset.resumed = "yes"
          })
        }
      }
    })
    await page.goto(origin)
    await choose(page, "Movie Night")
    await join(page, guest)
    await page.clock.pauseAt(start + 30_000)
    await tap(guest, "I’m ready")
    await tap(page, "I’m ready")
    await expect(guest.locator(".movie-count")).toBeVisible()
    await visibility(page, true)
    await tap(guest, "Leave game")
    await tap(guest, "Keep playing")
    await expect(page.locator("body")).toHaveAttribute("data-resumed", "yes")
    // Let wall time pass without running timers or animation frames.
    await page.clock.setSystemTime(start + 96_000)
    await visibility(page, false)
    for (const p of [page, guest]) await expect(p.locator(".movie-clock")).toHaveText("00:01:03")
  } finally { await guest.close() }
})

test("locking during a partner pause still protects the brief and holds an arcade run", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Exhibit A")
    await join(page, guest)
    await tap(page, "Open our briefs")
    await tap(guest, "Pause and hide")
    await expect(page.getByText("Partner paused")).toBeVisible()
    await visibility(page, true)
    await tap(guest, "Resume game")
    await expect(page.getByText("Your picks are covered")).toBeVisible()
    await visibility(page, false)
    await expect(page.locator("#app")).toHaveAttribute("inert", "")
    await tap(page, "Resume game")
    await expect(page.getByText("Your secret brief")).toBeVisible()
    await change(page, guest, "Skyward Tails")
    await tap(guest, "Pause and hide")
    await expect(page.getByText("Partner paused")).toBeVisible()
    await visibility(page, true)
    await tap(guest, "Resume game")
    await expect(guest.getByText("Partner paused")).toBeVisible()
    await visibility(page, false)
    await tap(page, "Resume game")
    await expect(guest.getByRole("dialog")).toHaveCount(0)
  } finally { await guest.close() }
})

test("private choices stay covered on the inactive phone without hiding the partner’s secret brief", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Exhibit A")
    await join(page, guest)
    await tap(page, "Open our briefs")
    await expect(guest.getByText("Your secret brief")).toBeVisible()
    const brief = await guest.locator(".ds-panel").innerText()
    await visibility(guest, true)
    await expect(guest.locator("#app")).toHaveAttribute("inert", "")
    await expect(guest.locator("#app")).toHaveAttribute("aria-hidden", "true")
    await visibility(guest, false)
    await tap(guest, "Resume game")
    // The host has done nothing and sends no fresh projection.
    await expect(guest.getByText("Your secret brief")).toBeVisible()
    expect(await guest.locator(".ds-panel").innerText()).toEqual(brief)
    await visibility(page, true)
    await expect(page.locator("#app")).toHaveAttribute("aria-hidden", "true")
    await expect(guest.getByRole("dialog")).toHaveCount(0)
    await tap(guest, "Found mine")
    await visibility(page, false)
    await tap(page, "Resume game")
    await expect(page.getByText("Your secret brief")).toBeVisible()
    await visibility(guest, true)
    await tap(page, "Found mine")
    await expect(page.locator(".ds-choice").first()).toBeVisible()
    await visibility(guest, false)
    await expect(guest.getByRole("dialog", {name: "Your picks are covered"})).toBeVisible()
    await tap(guest, "Resume game")
    await expect(guest.locator(".ds-choice").first()).toBeVisible()
    await change(page, guest, "Skyward Tails")
    await visibility(guest, true)
    await expect(page.getByText("Partner paused")).toBeVisible()
    await visibility(guest, false)
    await tap(guest, "Resume game")
    await expect(page.getByRole("dialog")).toHaveCount(0)
  } finally { await guest.close() }
})

test("TV time survives sleep, a cancelled exit and a guest tab reload while deliberate pause holds", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Movie Night")
    await join(page, guest)
    await tap(guest, "I’m ready")
    await tap(page, "I’m ready")
    await expect(page.locator(".movie-count")).toBeVisible()
    await visibility(page, true)
    await visibility(page, false, 66)
    for (const p of [page, guest]) {
      await expect(control(p, "Pause for both")).toBeVisible()
      await expect(p.locator(".movie-clock")).toHaveText(/^00:01:0[3-9]/)
    }
    await tap(page, "Leave game")
    await tap(page, "Keep playing")
    await expect(control(guest, "Pause for both")).toBeVisible()
    await guest.reload()
    await tap(guest, "Join game")
    await expect(control(guest, "Pause for both")).toBeVisible()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await tap(guest, "Pause for both")
    await expect(control(page, "Resume with countdown")).toBeVisible()
    const time = await page.locator(".movie-clock").innerText()
    await visibility(guest, true)
    await visibility(page, true)
    await visibility(page, false, 90)
    await visibility(guest, false)
    await expect(guest.locator(".movie-clock")).toHaveText(time)
    await expect(page.locator(".movie-clock")).toHaveText(time)
  } finally { await guest.close() }
})

test("the shared phone always re-covers a private pick after a lock", async ({page, origin}) => {
  await page.goto(origin)
  await choose(page, "Silly Five")
  await tap(page, "Share one phone")
  await tap(page, "I’m ready")
  await page.locator(".quiz-option").first().tap()
  await visibility(page, true)
  await visibility(page, false)
  await tap(page, "Resume game")
  await expect(page.getByText("Pass to Player A")).toBeVisible()
  await expect(page.locator(".quiz-option")).toHaveCount(0)
})
