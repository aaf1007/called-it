import { expect, type Page } from "@playwright/test"
import { gameIds } from "../core.ts"
import { solve } from "../games/bloom.ts"
import { button, chooseGame, gameTest as test, tap } from "./game-fixture.ts"

// Reproduce the three root font sizes from the iOS bridge. Mobile browser
// emulation doesn't include the status bar or home indicator in CSS env().
const compact = { width: 320, height: 640, top: 20, bottom: 0 }
const phones = [
  compact,
  { width: 375, height: 667, top: 20, bottom: 0 },
  { width: 390, height: 844, top: 47, bottom: 34 },
].flatMap(size => [16, 19, 23].map(text => ({ ...size, text })))
type Phone = (typeof phones)[number]

async function resize(page: Page, phone: Phone) {
  await page.setViewportSize({ width: phone.width, height: phone.height })
  await page.locator("#app").evaluate(async (app, size) => {
    app.style.setProperty("--sat", size.top + "px")
    app.style.setProperty("--sab", size.bottom + "px")
    document.documentElement.style.fontSize = size.text + "px"
    await document.fonts.ready
  }, phone)
}

async function checkControls(page: Page, screen: string, phone: Phone) {
  await resize(page, phone)
  const name = screen + " at " + phone.width + " × " + phone.height + ", " + phone.text + "px text"
  const issues = await page.locator(".daily-games").evaluate((games, size) => {
    const scroller = games.parentElement!
    const problems: string[] = []
    const live = games.querySelector(".raceTrack")
    const allowScroll = !live && (size.text > 16 || !!games.querySelector(".lobby"))
    if (scroller.scrollWidth > scroller.clientWidth) problems.push("horizontal overflow")
    if (live && scroller.scrollHeight > scroller.clientHeight) problems.push("race needs page scrolling")
    for (const control of games.querySelectorAll<HTMLElement>("button, input")) {
      if (!control.getClientRects().length) continue
      const label = control.getAttribute("aria-label") || control.innerText
      let rect = control.getBoundingClientRect()
      if (rect.width < 44 || rect.height < 44) problems.push(label + " smaller than 44 × 44")
      if (allowScroll && (rect.top < size.top || rect.bottom > size.height - size.bottom)) {
        control.scrollIntoView({ block: "center" })
        rect = control.getBoundingClientRect()
      }
      if (rect.left < 0 || rect.right > size.width || rect.top < size.top - 1 || rect.bottom > size.height - size.bottom + 1) {
        problems.push(label + " outside the safe area")
      }
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
      if (!control.contains(hit)) problems.push(label + " covered at its center")
    }
    const back = games.querySelector(".returnBtn")
    if (back && back.getBoundingClientRect().top < size.top - 1) problems.push("exit scrolled away")
    scroller.scrollTop = 0
    // The two colours must share the same rows and columns on both seats.
    const tiles = [...games.querySelectorAll(".starTile")].map(tile => tile.getBoundingClientRect())
    for (const [index, tile] of tiles.entries()) {
      const row = tiles[index - index % 3]
      const column = tiles[index % 3]
      if (Math.abs(tile.y - row.y) > 1 || Math.abs(tile.x - column.x) > 1) {
        problems.push("misaligned star tile " + (index + 1))
      }
    }
    return problems
  }, phone)
  expect.soft(issues, name).toEqual([])
}

test("both seats can reach every game control at standard and larger text sizes", async ({ game }) => {
  const first = gameIds[0]
  const { a, b } = await game(first)
  for (const id of gameIds) {
    await Promise.all([a, b].map(async (page, seat) => {
      if (id !== first) {
        await tap(page, "Back to all games")
        await chooseGame(page, id)
      }
      for (const phone of phones) await checkControls(page, id + "-" + seat, phone)
    }))
  }
  await tap(a, "Back to all games")
  for (const phone of phones) await checkControls(a, "library", phone)
})

test("Word Bloom keeps all letters, controls and new finds together as the list grows", async ({ game }) => {
  const { a, b } = await game("bloom")
  const small = { ...compact, text: 23 }
  await resize(a, small)
  await Promise.all([tap(a, "I’m ready"), tap(b, "I’m ready")])
  await expect(a.locator(".duelCount")).toBeInViewport({ ratio: 1 })
  const tiles = a.locator(".wordBed button")
  await expect(tiles).toHaveCount(16, { timeout: 8000 })
  const board = a.locator(".wordBed")
  const list = a.getByRole("region", { name: "Your words" })
  const { words } = solve((await tiles.allTextContents()).join(""))
  const emptyBoard = await board.boundingBox()
  for (const [word, path] of [...words].slice(0, 12)) {
    for (const i of path) await tiles.nth(i).tap()
    await expect(list.getByText(word, { exact: true })).toBeVisible()
    // A word that is also a prefix leaves its trail open for another letter.
    if (await button(a, "Clear trail").isEnabled()) await tap(a, "Clear trail")
  }
  await tiles.first().tap()
  await expect(button(a, "Clear trail")).toBeEnabled()
  expect(await board.boundingBox()).toEqual(emptyBoard)
  for (const phone of phones) {
    await checkControls(a, "live", phone)
    const rect = (await board.boundingBox())!
    expect(Math.abs(rect.width - rect.height)).toBeLessThan(1)
    await expect(list.locator("span").first()).toBeInViewport({ ratio: 1 })
  }
  await resize(a, small)
  const oldest = list.locator("span").last()
  await oldest.scrollIntoViewIfNeeded()
  await expect(oldest).toBeInViewport({ ratio: 1 })
  await tap(a, "Clear trail")
  await tap(a, "Finish early")
  await expect(button(b, "End round")).toBeVisible()
  await tap(a, "Keep playing")
  await expect(tiles.first()).toBeEnabled()
})
