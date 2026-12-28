import { expect, type Page } from "@playwright/test"
import { button, chooseGame, delayAction, expectResult, gameTest as test, tap } from "./game-fixture.ts"

test("Sundae shop keeps the order sealed through edits and swaps roles for a rematch", async ({ game }) => {
  const { a, b, read } = await game("shop")
  await tap(b, "Chocolate")
  await tap(b, "Fudge")
  await tap(b, "Lock in my order")
  await expect(b.getByText("Chocolate · Fudge")).toBeVisible()
  await expect(a.getByText("Chocolate · Fudge")).toHaveCount(0)
  expect((await read(a)).shop).toMatchObject({ mine: null, reveal: null })
  await tap(b, "Change my picks")
  await expect(button(b, "Chocolate")).toHaveAttribute("aria-pressed", "true")
  await tap(b, "Cherries")
  await tap(b, "Lock in my order")
  await expect(b.getByText("Chocolate · Cherries")).toBeVisible()
  await tap(a, "Chocolate")
  await tap(a, "Sprinkles")
  await tap(a, "Lock in my guess")
  await expectResult([a, b], "One sweet match!")
  for (const phone of [a, b]) {
    await expect(phone.getByText("1 of 2 matched")).toBeVisible()
    await expect(phone.getByText("Chocolate · Cherries")).toBeVisible()
    await expect(phone.getByText("Chocolate · Sprinkles")).toBeVisible()
  }
  await tap(a, "Swap roles")
  await expect(button(b, "Accept rematch")).toBeVisible()
  await tap(a, "Withdraw offer")
  await expect(button(b, "Swap roles")).toBeVisible()
  await tap(b, "Swap roles")
  await tap(a, "Accept rematch")
  await expect(button(a, "Lock in my order")).toBeVisible()
  await expect(button(b, "Lock in my guess")).toBeVisible()
  expect((await read(a)).shop).toMatchObject({ round: 1, locked: false, mine: null, reveal: null })
})

test("Date Auction requires exactly five coins and shows a win for each partner and a tie", async ({ game }) => {
  const { a, b, read } = await game("auction")
  const movie = "Spend more on Pick the movie"
  const rub = "Spend more on Get a shoulder rub"
  const dessert = "Spend more on Choose dessert"
  await expect(button(a, "Seal my bids")).toBeDisabled()
  for (const item of [movie, movie, movie, movie, dessert]) await tap(a, item)
  await expect(button(a, rub)).toBeDisabled()
  await tap(a, "Spend less on Pick the movie")
  await expect(button(a, "Seal my bids")).toBeDisabled()
  await tap(a, rub)
  await tap(a, "Seal my bids")
  await expect(button(a, "Change bids")).toBeVisible()
  expect((await read(b)).auction).toMatchObject({ mine: null, reveal: null })
  for (const item of [rub, rub, rub, movie, dessert]) await tap(b, item)
  await tap(b, "Seal my bids")
  await expectResult([a, b], "Going, going, gone!")
  for (const phone of [a, b]) {
    await expect(phone.locator(".auctionRow small")).toHaveText(["Avery 3 · Blair 1", "Avery 1 · Blair 3", "Avery 1 · Blair 1"])
    await expect(phone.locator(".auctionRow b")).toHaveText(["Avery", "Blair", "Share"])
  }
})

async function rate(phone: Page, value: number, action: string) {
  await phone.getByRole("slider").fill(String(value))
  await expect(phone.getByText(value + "%", { exact: true })).toBeVisible()
  await tap(phone, action)
}

test("Love Radar treats five points as a match and credits the shared reward only once", async ({ game }) => {
  const { a, b, read } = await game("radar")
  await rate(a, 81, "Seal my rating")
  await expect(button(a, "Change my number")).toBeVisible()
  await expect(b.getByText("81%")).toHaveCount(0)
  expect((await read(b)).radar).toMatchObject({ mine: null, reveal: null })
  await rate(b, 76, "Lock in my guess")
  await expectResult([a, b], "In sync!")
  await tap(a, "Next question")
  await tap(b, "Accept rematch")
  await rate(b, 26, "Seal my rating")
  await rate(a, 32, "Lock in my guess")
  for (const phone of [a, b]) {
    await expect(phone.getByRole("heading", { name: "6 points apart" })).toBeVisible()
    await expect(phone.locator(".dialRead b")).toHaveText(["Blair’s answer", "26%", "Avery’s prediction", "32%"])
    await tap(phone, "1/4 stamps")
    await expect(phone.getByLabel("25 shared hearts")).toBeVisible()
    await expect(phone.getByText("This week · 1 of 4 stamps")).toBeVisible()
  }
})

async function reopenDuringSave(phone: Page, line: string, replacement?: string) {
  const status = await delayAction(phone, {
    type: "draft",
    trigger: async () => {
      await phone.getByRole("textbox").fill(line)
      await tap(phone, "Back to all games")
    },
    whilePending: async () => {
      await chooseGame(phone, "plot")
      if (replacement) await phone.getByRole("textbox").fill(replacement)
    },
  })
  expect(status).toBe(200)
}

test("Plot Twist restores a late private draft and combines the two halves only after both seals", async ({ game }) => {
  const { a, b, read } = await game("plot")
  const line = "the <cake> & the band vanished"
  await expect(button(a, "Seal my half")).toBeDisabled()
  await reopenDuringSave(a, line)
  await expect(a.getByRole("textbox")).toHaveValue(line)
  expect((await read(b)).plot).toMatchObject({ mine: null, reveal: null, started: false })
  await tap(a, "Seal my half")
  await expect(button(a, "Change my line")).toBeVisible()
  await expect(b.getByText(line)).toHaveCount(0)
  expect((await read(b)).plot.reveal).toBeNull()
  await tap(b, "the DJ followed us home")
  await expect(b.getByRole("textbox")).toHaveValue("the DJ followed us home")
  await tap(b, "Seal my half")
  await expectResult([a, b], "That’s our story!")
  for (const phone of [a, b]) {
    await expect(phone.locator(".quote")).toHaveText(
      "We ran out of the wedding because " + line + ", and then the DJ followed us home.",
    )
  }
})

for (const choice of ["Load saved", "Keep my edit"]) {
  test("Plot Twist protects new typing from a delayed draft until “" + choice + "”", async ({ game }) => {
    const { a, b, read } = await game("plot")
    const first = "the bride went skydiving"
    const second = "a horse stole our cab"
    await reopenDuringSave(a, first, second)
    await expect(button(a, choice)).toBeVisible()
    await expect(a.getByRole("textbox")).toHaveValue(second)
    expect((await read(a)).plot.mine).toBe(first)
    await tap(a, choice)
    const kept = choice === "Load saved" ? first : second
    await expect(a.getByRole("textbox")).toHaveValue(kept)
    await tap(a, "Seal my half")
    await expect(button(a, "Change my line")).toBeVisible()
    expect((await read(a)).plot.mine).toBe(kept)
    expect((await read(b)).plot).toMatchObject({ mine: null, reveal: null })
  })
}
