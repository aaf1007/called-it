import type { Page } from "@playwright/test"
import { test, expect, control, choose, tap, join, change, fits } from "./fixture.ts"

async function pick(page: Page, lock: string, index = 0) {
  await page.locator(".ds-choice").nth(index).tap()
  await tap(page, lock)
}

async function actOut(page: Page, guest: Page) {
  await pick(page, "Seal my excuse", 0)
  await expect(page.getByText("You’re all set")).toBeVisible()
  await expect(guest.locator(".ds-choice[aria-pressed=true]")).toHaveCount(0)
  await pick(guest, "Seal my excuse", 1)
  await expect(page.getByText("Busted!")).toBeVisible()
  const line = await page.locator(".ds-screen-story h1").innerText()
  await tap(guest, "We sold it!")
  await expect(page.getByText("Smooth save • +1")).toBeVisible()
  return line
}

async function memories(host: Page, guest: Page) {
  await tap(host, "Pick a memory")
  for (const [giver, guesser] of [[host, guest], [guest, host]]) {
    await expect(giver.getByText("Think of a moment")).toBeVisible()
    await tap(giver, "Another idea")
    await expect(guesser.getByText("Feeling bold?")).toBeVisible()
    await pick(guesser, "Lock my challenge")
    await tap(giver, "I’ve got one")
    await expect(giver.getByText("Up to one word")).toBeVisible()
    await expect(control(giver, "I’ve guessed")).toHaveCount(0)
    await tap(guesser, "I’ve guessed")
    await tap(giver, "That’s the one!")
    if (giver === host) await tap(host, "Swap clue givers")
  }
}

async function hunt(page: Page, guest: Page) {
  await tap(page, "Found mine")
  await expect(guest.getByText("Your secret brief")).toBeVisible()
  await tap(guest, "Found mine")
  for (const p of [page, guest]) await pick(p, "Lock my guess")
  await expect(page.getByText("The secret briefs")).toBeVisible()
  await expect(guest.locator(".ds-proof")).toHaveCount(2)
}

test("all three acts of the show play through with a callback from the opening", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "The Five-Minute Show")
    await join(page, guest)
    await tap(page, "Start the show")
    const callback = await actOut(page, guest)
    await tap(page, "Next • You Know the One")
    await memories(page, guest)
    await tap(page, "Next • Exhibit A")
    await tap(guest, "Open our briefs")
    await expect(page.getByText("Remember " + callback)).toBeVisible()
    await hunt(page, guest)
    await tap(page, "See the finish")
    await expect(guest.getByText(callback, { exact: true })).toBeVisible()
    await expect(page.locator(".ds-screen-finale h1")).toHaveText(/^[7-9] team stars$/)
    await tap(page, "Swap roles")
    await tap(page, "Start the show")
    await expect(guest.locator(".ds-task-excuse")).toBeVisible()
  } finally { await guest.close() }
})

test("standalone date games play from the same connection with fresh roles and mutual-only bids", async ({
  page, origin, browser, track,
}) => {
  test.setTimeout(75000)
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Bad Alibi")
    await join(page, guest)
    await tap(guest, "Hear the story")
    await actOut(page, guest)
    await tap(page, "See the finish")
    await expect(guest.getByText("Case closed")).toBeVisible()
    await change(page, guest, "You Know the One")
    await memories(page, guest)
    await tap(guest, "See the finish")
    await expect(page.getByText("One for the album")).toBeVisible()
    for (const [title, start] of [["Exhibit A", "Open our briefs"], ["Snack Run Undercover", "Go undercover"]]) {
      await change(page, guest, title)
      await tap(guest, start)
      await hunt(page, guest)
      await tap(page, "See the finish")
      await expect(control(guest, "Play another scene")).toBeVisible()
    }
    await change(page, guest, "Date Draft")
    await tap(guest, "Deal five dates")
    for (const [p, index] of [[guest, 1], [page, 0]] as const) {
      const plus = p.getByRole("button", { name: /^Add a token/ }).nth(index)
      for (let i = 0; i < 5; i++) await plus.tap()
      await tap(p, "Seal my ballot")
    }
    await expect(guest.getByText("Fresh hand?")).toBeVisible()
    await tap(page, "Deal five new dates")
    for (const p of [page, guest]) {
      const plus = p.getByRole("button", { name: /^Add a token/ }).first()
      for (let i = 0; i < 5; i++) await plus.tap()
      await tap(p, "Seal my ballot")
    }
    await tap(page, "Play this date")
    await tap(page, "Your turn")
    await tap(guest, "We did it")
    await expect(page.getByText("1 team star", { exact: true })).toBeVisible()
    await fits(page)
  } finally { await guest.close() }
})

test("Split Shift keeps the two jobs distinct through the midway swap and all six tickets", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Split Shift")
    await join(page, guest)
    await tap(page, "Open the diner")
    for (let order = 1; order <= 6; order++) {
      const [counter, cook] = order <= 3 ? [page, guest] : [guest, page]
      await expect(counter.locator(".ds-task-counter")).toBeVisible()
      await expect(cook.locator(".ds-task-kitchen")).toBeVisible()
      await fits(cook)
      await pick(cook, "Send my dish")
      await pick(counter, "Lock the serving choice")
      await expect(page.locator(".ds-screen-receipt")).toBeVisible()
      if (await control(page, "Try this order again").isVisible()) {
        await tap(page, "Try this order again")
        await pick(counter, "Lock the serving choice", 1)
        await pick(cook, "Send my dish", 1)
      }
      await tap(page, order === 6 ? "See the finish" : order === 3 ? "Change shifts" : "Next order")
      if (order === 3) await tap(guest, "Start the late shift")
    }
    await expect(guest.getByText("Diner closed")).toBeVisible()
  } finally { await guest.close() }
})

test("a shared phone covers private cards, keeps a mis-tap private and hides the game on pause", async ({
  page, origin,
}) => {
  await page.goto(origin)
  await choose(page, "Bad Alibi")
  await tap(page, "Share one phone")
  await tap(page, "Hear the story")
  await tap(page, "I’m Player A")
  await page.locator(".ds-choice").nth(2).tap()
  await tap(page, "Pause and hide")
  await tap(page, "Resume game")
  await expect(page.locator(".ds-choice")).toHaveCount(0)
  await tap(page, "I’m Player A")
  await expect(page.locator(".ds-choice[aria-pressed=true]")).toHaveCount(0)
  await pick(page, "Seal my excuse")
  await expect(page.locator(".ds-choice")).toHaveCount(0)
  await tap(page, "I’m Player B")
  await pick(page, "Seal my excuse")
  await expect(page.locator(".ds-pair")).toHaveCount(0)
  await tap(page, "Flip together")
  await expect(page.getByText("Same story • +1")).toBeVisible()
})
