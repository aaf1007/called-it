import { expect, type Page } from "@playwright/test"
import { solve } from "../games/bloom.ts"
import { button, chooseGame, expectResult, gameTest as test, tap } from "./game-fixture.ts"

function tiles(phone: Page) {
  return phone.getByRole("button", { name: /^[A-Z], row \d, column \d$/ })
}

async function tapWord(phone: Page, path: number[]) {
  for (const index of path) await tiles(phone).nth(index).tap()
}

// Continuous pointer input also exercises the diagonal hit test between keys.
async function swipeWord(phone: Page, path: number[]) {
  const centres = await tiles(phone).evaluateAll(keys => keys.map(key => {
    const { left, top, width, height } = key.getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2 }
  }))
  const start = centres[path[0]]
  await phone.mouse.move(start.x, start.y)
  await phone.mouse.down()
  for (const index of path.slice(1)) {
    const { x, y } = centres[index]
    await phone.mouse.move(x, y, { steps: 3 })
  }
  await phone.mouse.up()
}

test("Word Bloom cancels readiness on leaving, hides live words and scores shared and unique trails", async ({ game }) => {
  const { a, b, read } = await game("bloom")
  await tap(a, "I’m ready")
  await expect(b.getByRole("heading")).toHaveText("Avery is ready!")
  await tap(a, "Back to all games")
  await expect(b.getByRole("heading")).toHaveText("Blair vs Avery")
  await chooseGame(a, "bloom")
  await tap(b, "I’m ready")
  await expect(a.getByRole("heading")).toHaveText("Blair is ready!")
  await tap(a, "I’m ready")
  await expect(a.getByRole("heading")).toHaveText("Here we go!")
  await expect(tiles(a)).toHaveCount(0)
  expect((await read(b)).bloom).toMatchObject({ phase: "count", letters: "", reveal: null })
  for (const phone of [a, b]) {
    await expect(tiles(phone)).toHaveCount(16, { timeout: 8000 })
    await expect(phone.getByRole("timer")).toHaveText(/^[01]:\d\d$/)
  }

  const letters = (await tiles(a).allTextContents()).join("")
  expect((await tiles(b).allTextContents()).join("")).toBe(letters)
  // Use the dictionary only to pick legal paths from the visible random deal.
  // A shortest word cannot earn any additional points from valid prefixes.
  const { words } = solve(letters)
  const paths = [...words].sort(([x], [y]) => x.length - y.length)
  const [shared, shortPath] = paths[0]
  const [solo, longPath] = paths.at(-1)!
  const unique = paths.filter(([word]) => solo.startsWith(word) && word !== shared).map(([word]) => word)
  const points = unique.join("").length + 5

  await tiles(a).first().tap()
  await tiles(a).last().tap()
  await expect(tiles(a).first()).toHaveAttribute("aria-pressed", "false")
  await expect(tiles(a).last()).toHaveAttribute("aria-pressed", "true")
  await tap(a, "Clear trail")
  await tapWord(a, shortPath)
  await expect(a.getByRole("status")).toContainText(shared + " saved")
  await expect(b.getByText("Your words will appear here")).toBeVisible()
  expect((await read(b)).bloom).toMatchObject({ mine: [], reveal: null })
  await tapWord(b, shortPath)
  await expect(b.getByRole("status")).toContainText(shared + " saved")

  await tap(b, "Finish early")
  await expect(tiles(b).first()).toBeDisabled()
  await expect(button(a, "End round")).toBeVisible()
  await tap(b, "Keep playing")
  await expect(tiles(b).first()).toBeEnabled()
  await expect(button(a, "Finish early")).toBeVisible()

  if (await button(a, "Clear trail").isEnabled()) await tap(a, "Clear trail")
  await swipeWord(a, longPath)
  await expect(a.locator(".mine").getByText(solo, { exact: true })).toBeVisible()
  await tap(a, "Finish early")
  await expect(button(b, "End round")).toBeVisible()
  expect((await read(b)).bloom).toMatchObject({ mine: [shared], reveal: null })
  await tap(b, "End round")
  await expectResult([a, b], "Avery wins!")
  for (const phone of [a, b]) {
    await expect(phone.getByText("1 shared word cancelled")).toBeVisible()
    await expect(phone.getByText("Avery +5 for " + solo)).toBeVisible()
    await expect(phone.locator(".raceColumn strong")).toHaveText(["Avery " + points + " pts", "Blair 0 pts"])
    await expect(phone.locator(".crossed s")).toHaveText([shared, shared])
  }
})

test("a real 90-second round delivers an older queued word with the final tap and keeps both sealed", async ({ game }) => {
  const { a, b, read } = await game("bloom")
  await Promise.all([tap(a, "I’m ready"), tap(b, "I’m ready")])
  await expect(tiles(a)).toHaveCount(16, { timeout: 8000 })
  const { start, end } = (await read(a)).bloom
  expect(end - start).toBe(90_000)
  const board = (await tiles(a).allTextContents()).join("")
  // Shortest first means any additional prefixes have already been found.
  const paths = [...solve(board).words].sort(([x], [y]) => x.length - y.length).slice(0, 3)
  const words = paths.map(([word]) => word)
  const [[, first], [, queued], [, last]] = paths
  await tapWord(a, first.slice(0, -1))
  let uploads = 0
  await a.route("**/v1/sync", async route => {
    if (route.request().postDataJSON().command?.command?.action?.type === "trails") {
      // Delay the first save across the bell. The real phone queues the
      // other two finds behind it and flushes them together on its timer.
      const deliver = end + (++uploads === 1 ? 40 : 350)
      await new Promise(resolve => setTimeout(resolve, Math.max(0, deliver - Date.now())))
    }
    await route.continue()
  })
  await expect(a.getByRole("timer")).toHaveText("0:07", { timeout: 90_000 })
  await tiles(a).nth(first.at(-1)!).tap()
  if (await button(a, "Clear trail").isEnabled()) await tap(a, "Clear trail")
  await tapWord(a, queued)
  if (await button(a, "Clear trail").isEnabled()) await tap(a, "Clear trail")
  await tapWord(a, last.slice(0, -1))
  await expect(a.getByRole("timer")).toHaveText("0:01", { timeout: 8000 })
  const reply = a.waitForResponse(r => r.url().endsWith("/v1/sync") &&
    r.request().postDataJSON().command?.command?.action?.trails?.length === 2, { timeout: 5000 })
  await tiles(a).nth(last.at(-1)!).tap()
  const result = await reply
  expect(result.ok()).toBeTruthy()
  const status = await result.json()
  const [old, final] = result.request().postDataJSON().command.command.action.trails
  expect(status.now - old.at).toBeGreaterThan(2100)
  expect(final.at).toBeLessThan(end)
  expect(status.now).toBeGreaterThanOrEqual(end)
  expect(status.now).toBeLessThan(end + 1500)
  expect(status.apartment.screen.features.games.bloom).toMatchObject({
    phase: "closing", mine: words.toReversed(), reveal: null,
  })
  expect((await read(b)).bloom).toMatchObject({ mine: [], reveal: null })
  await expectResult([a, b], "Avery wins!")
  for (const phone of [a, b]) {
    await expect(phone.locator(".raceColumn strong")).toHaveText(["Avery " + (words.join("").length + 5) + " pts", "Blair 0 pts"])
  }
})
