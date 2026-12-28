import { expect, type Page } from "@playwright/test"
import { button, delayAction, expectResult, gameTest as test, tap } from "./game-fixture.ts"

test("Spot the swaps shares finds but keeps misses and hints on the requesting phone", async ({ game }) => {
  const { a, b, read } = await game("beach")
  const left = (await read(a)).beach.scene
  const right = (await read(b)).beach.scene
  const unchanged = left.findIndex((value, index) => value === right[index])
  expect(unchanged).toBeGreaterThanOrEqual(0)
  await a.getByRole("button", { name: /^Check / }).nth(unchanged).tap()
  const miss = "That one’s the same. Compare another."
  await expect(a.getByText(miss)).toBeVisible()
  await expect(b.getByText(miss)).toHaveCount(0)
  expect((await read(b)).beach.wrong).toBeNull()

  for (const [count, helper] of [a, b, a].entries()) {
    const partner = helper === a ? b : a
    await tap(helper, "Get a hint")
    const tip = await helper.getByText(/^Look at /).innerText()
    await expect(partner.getByText(tip)).toHaveCount(0)
    expect((await read(partner)).beach.hint).toBeNull()
    const control = "Check " + tip.slice("Look at ".length, -1)
    await tap(partner, control)
    for (const phone of [a, b]) {
      await expect(button(phone, control)).toBeDisabled()
      if (count < 2) await expect(phone.getByText(count + 1 + " of 3")).toBeVisible()
    }
  }
  await expectResult([a, b], "All three found!")
  for (const phone of [a, b]) {
    await expect(phone.getByRole("button", { name: /^Check /, disabled: false })).toHaveCount(0)
  }
})

test("Starry night lets each partner turn only their own stars to complete the path", async ({ game }) => {
  const { a, b } = await game("stars")
  await expect(a.getByRole("button", { name: /^Blair’s tile 2,/ })).toBeDisabled()
  const first = a.getByRole("button", { name: /^Rotate tile 1,/ })
  const partnerTile = b.getByRole("button", { name: /^Avery’s tile 1,/ })
  await expect(partnerTile).toBeDisabled()
  const initial = await partnerTile.getAttribute("aria-label")
  // Turn twice while the first tap is still on its way to the other phone.
  const status = await delayAction(a, {
    type: "rotations",
    trigger: () => first.tap(),
    whilePending: async () => {
      const preview = await first.getAttribute("aria-label")
      await first.tap()
      await expect(first).not.toHaveAttribute("aria-label", preview!)
      await expect(partnerTile).toHaveAttribute("aria-label", initial!)
    },
  })
  expect(status).toBe(200)
  const afterTwoTurns = (await first.getAttribute("aria-label"))!.replace("Rotate", "Avery’s")
  await expect(partnerTile).toHaveAccessibleName(afterTwoTurns)
  for (const phone of [a, b]) {
    const partner = phone === a ? b : a
    const help = button(phone, "Show my next move")
    await expect(help).toBeVisible()
    // A tile needs at most three quarter turns. Read each new hint after the
    // rotation reaches both phones, since the board is shuffled per pair.
    for (let i = 0; i < 15 && (await help.isVisible()); i++) {
      await help.tap()
      const hint = await phone.getByText(/^Turn tile /).innerText()
      const index = Number(hint.match(/\d+/)![0]) - 1
      const tile = phone.locator(".stargrid button").nth(index)
      const peer = partner.locator(".stargrid button").nth(index)
      await expect(tile).toHaveAccessibleName(/^Rotate tile /)
      await expect(peer).toBeDisabled()
      const before = await peer.getAttribute("aria-label")
      await tile.tap()
      await expect(peer).not.toHaveAttribute("aria-label", before!)
      const direction = (await tile.getAttribute("aria-label"))!.split(", ")[1]
      await expect(peer).toHaveAccessibleName(new RegExp(direction + "$"))
    }
    if (phone === a) await expect(a.getByText(/Your stars are aligned/)).toBeVisible()
  }
  await expectResult([a, b], "Every star is shining!")
  for (const phone of [a, b]) await expect(phone.locator(".stargrid button:enabled")).toHaveCount(0)
})

async function flip(phone: Page, index: number) {
  const label = "Card " + (index + 1)
  await tap(phone, label)
  const revealed = phone.getByRole("button", { name: new RegExp("^" + label + ", ") })
  await expect(revealed).toBeDisabled()
  return (await revealed.getAttribute("aria-label"))!.split(", ")[1]
}

test("Perfect Pairs alternates the lead and solves both decks using only previously flipped cards", async ({ game }) => {
  const { a, b, read } = await game("pairs")
  await expect(b.getByRole("button", { name: /^Card /, disabled: true })).toHaveCount(6)
  expect((await read(b)).pairs.cards).toEqual(Array(6).fill(null))
  const decks: string[][] = [[], []]
  let matches = 0
  let turns = 0
  async function turn(left: number, right: number) {
    const [lead, follow] = turns % 2 === 0 ? [a, b] : [b, a]
    const [first, second] = lead === a ? [left, right] : [right, left]
    await expect(lead.getByRole("heading")).toHaveText("Flip one card")
    const face = await flip(lead, first)
    await expect(follow.getByRole("heading")).toHaveText("Find its twin")
    await expect(follow.getByText(new RegExp("flipped the " + face))).toBeVisible()
    const twin = await flip(follow, second)
    decks[0][left] = lead === a ? face : twin
    decks[1][right] = lead === b ? face : twin
    turns++
    if (face === twin) matches++
    if (matches === 6) return
    await expect(lead.getByRole("heading")).toHaveText(face === twin ? "A match!" : "Remember that one")
    await expect(button(follow, "Next turn")).toHaveCount(0)
    await tap(lead, "Next turn")
  }
  for (let i = 0; i < 6; i++) await turn(i, i)
  for (const [left, face] of decks[0].entries()) {
    const right = decks[1].indexOf(face)
    if (left !== right) await turn(left, right)
  }
  await expectResult([a, b], "A perfect set!")
  for (const phone of [a, b]) {
    await expect(phone.getByText(turns + " turns to match all six pairs. Try beating that together.")).toBeVisible()
    await expect(phone.getByRole("button", { name: /^Card \d, /, disabled: true })).toHaveCount(6)
  }
})
