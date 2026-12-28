import type { Page } from "@playwright/test"
import { gaps, launches, trafficSeed } from "../test/launches.ts"
import { celebrationFrames, hopFrames } from "../src/arcade/crossing.ts"
import { test, expect, control, choose, tap, join, fits } from "./fixture.ts"

test("a keyboard can move both players from an offline copy", async ({ browser, track }, info) => {
  const laptop = await browser.newPage({ isMobile: false, hasTouch: false, viewport: { width: 1280, height: 800 } })
  try {
    track(laptop)
    await laptop.context().setOffline(true)
    await laptop.goto(new URL("../dist/Together.html", import.meta.url).href)
    await laptop.locator(".game-cover").filter({ hasText: "Skyward Tails" }).click()
    await control(laptop, "Share one phone").click()
    await expect(laptop.locator(".arcade-keys:visible")).toHaveText(["A W D", "Arrow keys"])
    await expect(control(laptop, "Player A · Jump left")).toHaveAttribute("aria-keyshortcuts", "A")
    await expect(control(laptop, "Player B · Jump left")).toHaveAttribute("aria-keyshortcuts", "ArrowLeft")
    if (process.env.CAPTURE_LAYOUT) await laptop.screenshot({ path: info.outputPath("keyboard.png") })
    await laptop.keyboard.press("a")
    await laptop.keyboard.press("ArrowLeft")
    await expect(laptop.locator(".arcade-score")).toHaveText("♥ 1/11")
    await expect(laptop.locator(".arcade-clock")).not.toHaveText("0:00")
    await expect(laptop.locator(".arcade-assist:enabled")).toHaveCount(0)
  } finally { await laptop.close() }
})

test("both phones can choose a course and see the other player change it", async ({
  page, origin, browser, track,
}, info) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.setViewportSize({ width: 320, height: 568 })
    await guest.setViewportSize({ width: 720, height: 355 })
    await page.goto(origin)
    await choose(page, "Skyward Tails")
    await join(page, guest)
    for (const [from, to, hearts, who, direction] of [
      ["Kite Trail", "Bloom Path", "13", guest, "right"],
      ["Bloom Path", "Cloud Ride", "12", page, "straight up"],
      ["Cloud Ride", "Kite Trail", "11", guest, "left"],
    ] as const) {
      await tap(who, "Choose route · " + from)
      for (const p of [page, guest]) {
        await expect(p.locator(".arcade-current")).toHaveText(from)
        await expect(control(p, "Start " + to)).toBeVisible()
        await fits(p)
        if (from === "Kite Trail" && process.env.CAPTURE_LAYOUT) {
          await p.screenshot({ path: info.outputPath(p === page ? "routes-small.png" : "routes-landscape.png") })
        }
      }
      await tap(who, "Start " + to)
      if (from !== "Kite Trail") {
        await expect(who.getByRole("heading", { name: "Start " + to + "?" })).toBeVisible()
        await expect((who === guest ? page : guest).locator(".arcade-current")).toHaveText(from)
        await tap(who, "Restart for both")
      }
      for (const p of [page, guest]) {
        await expect(control(p, "Choose route · " + to)).toBeVisible()
        await expect(p.locator(".arcade-score")).toHaveText("♥ 0/" + hearts)
        await expect(p.locator(".arcade-clock")).toHaveText("0:00")
        await expect(p.locator(".arcade-hint")).toContainText("Jump " + direction)
      }
      await tap(page, "Player A · Jump " + direction)
      await tap(guest, "Player B · Jump " + direction)
      await expect(page.locator(".arcade-clock")).not.toHaveText("0:00")
      await expect(guest.locator(".arcade-clock")).not.toHaveText("0:00")
    }
  } finally { await guest.close() }
})

test("a fresh visit rotates the course after a jump and both arcades protect a run from stray taps", async ({
  page, origin,
}) => {
  await page.goto(origin)
  for (const [game, action] of [["Skyward Tails", "Jump left"], ["Picnic Crossing", "Hop forward"]]) {
    await choose(page, game)
    await tap(page, "Share one phone")
    await tap(page, "Player A · " + action)
    await expect(page.locator(".arcade-clock")).not.toHaveText("0:00")
    await tap(page, "How to play and restart")
    await tap(page, "Start over")
    await expect(page.getByRole("heading", { name: "Restart this run?" })).toBeVisible()
    await tap(page, "Keep playing")
    await expect(page.locator(".arcade-clock")).not.toHaveText("0:00")
    await tap(page, "How to play and restart")
    await tap(page, "Start over")
    await tap(page, "Restart for both")
    await expect(page.locator(".arcade-clock")).toHaveText("0:00")
    await page.reload()
  }
  await choose(page, "Skyward Tails")
  await tap(page, "Share one phone")
  await expect(control(page, "Choose route · Bloom Path")).toBeVisible()
})

type Touch = { frame: number; buttons: (number | null)[] }

async function playArcade(page: Page, touches: Touch[], route?: string) {
  // Advance both the canvas and the game on a repeatable 60 Hz timeline. Use
  // only public button events for player input, including simultaneous taps.
  await page.evaluate(({ touches, route, trafficSeed }) => {
    let handle = 0
    const callbacks = new Map<number, FrameRequestCallback>()
    const { requestAnimationFrame, cancelAnimationFrame } = window
    window.requestAnimationFrame = callback => {
      callbacks.set(++handle, callback)
      return handle
    }
    window.cancelAnimationFrame = id => { callbacks.delete(id) }
    function advanceFrame(frame: number) {
      const batch = [...callbacks.values()]
      callbacks.clear()
      for (const call of batch) call(1000 + frame * 1000 / 60)
    }
    const start = document.querySelector<HTMLButtonElement>(".mode-picker .cta")!
    // Select a repeatable traffic pattern just for this offline game.
    if (!route) Object.defineProperty(crypto, "getRandomValues", {
      configurable: true, value: (value: Uint32Array) => value.fill(trafficSeed),
    })
    start.click()
    if (route) {
      document.querySelector<HTMLButtonElement>(".arcade-picker")!.click()
      document.querySelector<HTMLButtonElement>('[aria-label="Start ' + route + '"]')!.click()
    } else Reflect.deleteProperty(crypto, "getRandomValues")
    const pads = Array.from(document.querySelectorAll(".arcade-pad"))
    let frame = 0
    advanceFrame(0)
    for (const { frame: when, buttons } of touches) {
      while (frame < when) advanceFrame(++frame)
      for (const type of ["pointerdown", "pointerup"]) {
        buttons.forEach((dir, id) => {
          if (dir === null) return
          const button = pads[id].querySelectorAll(".arcade-move")[dir + 1]
          button.dispatchEvent(new PointerEvent(type, {
            pointerType: "touch", pointerId: id + 1, isPrimary: id === 0, bubbles: true, cancelable: true,
          }))
        })
      }
    }
    for (let i = 0; i < 75; i++) advanceFrame(++frame)
    Object.assign(window, { requestAnimationFrame, cancelAnimationFrame })
  }, { touches, route, trafficSeed })
}

test("two independent touch pointers can climb all of Bloom Path and bring the balloon home", async ({
  page, origin,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto(origin)
  await choose(page, "Skyward Tails")
  const jumps = launches["Bloom Path"].map(([frame, dir]) => ({ frame, buttons: [dir, dir] }))
  await playArcade(page, jumps, "Bloom Path")
  await expect(page.getByText("Up, up and away!", { exact: true })).toBeVisible()
  await expect(page.locator(".arcade-card")).toContainText("13/13 hearts")
  await expect(page.locator(".arcade-card")).toContainText("0 falls")
  if (process.env.CAPTURE_LAYOUT) await page.screenshot({ path: info.outputPath("balloon.png") })
  await page.locator(".arcade-secondary").tap()
  await tap(page, "Visit Our Place")
  await page.locator(".op-keepsake-frame").tap()
  await expect(control(page, "Display Balloon")).toHaveAttribute("aria-pressed", "true")
})

test("both sets of hop controls reach all four picnics and unlock the basket", async ({ page, origin }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto(origin)
  await choose(page, "Picnic Crossing")
  const hops: Touch[] = []
  let start = 0
  for (const street of gaps) {
    const frames = [...new Set(street.flat())].sort((a, b) => a - b)
    for (const time of frames) {
      // On the grass, the middle button takes a step toward the blanket.
      hops.push({ frame: start + time, buttons: street.map(pad => pad.includes(time) ? 0 : null) })
    }
    start += frames.at(-1)! + hopFrames + celebrationFrames
  }
  await playArcade(page, hops)
  await expect(page.getByText("A picnic for two!", { exact: true })).toBeVisible()
  await expect(page.locator(".arcade-card")).toContainText("4 picnics")
  await expect(page.locator(".arcade-card")).toContainText("0 bumps")
  if (process.env.CAPTURE_LAYOUT) await page.screenshot({ path: info.outputPath("basket.png") })
  await page.locator(".arcade-secondary").tap()
  await tap(page, "Visit Our Place")
  await page.locator(".op-keepsake-frame").tap()
  await expect(control(page, "Display Basket")).toHaveAttribute("aria-pressed", "true")
})
