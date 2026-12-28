import { expect, type Locator, type Page } from "@playwright/test"
import { directions, nextHop } from "../games/puzzles.ts"
import { button, delayAction, expectResult, gameTest as test, tap } from "./game-fixture.ts"

interface Hop {
  position: number
  direction: string
}

function pathTo(cells: string[], start: number, target: number) {
  const paths = new Map<number, Hop[]>([[start, []]])
  for (const [position, path] of paths) {
    if (position === target) return path
    for (const [index, direction] of directions.entries()) {
      const next = nextHop(position, index)
      if (next === null || paths.has(next) || cells[next] === "Puddle") continue
      if (next !== target && cells[next] === "Cottage") continue
      paths.set(next, [...path, { position: next, direction }])
    }
  }
  throw new Error("Clover has no safe path to " + target + " on " + cells.join(", "))
}

async function expectClover(phone: Page, position: number) {
  const row = Math.floor(position / 5) + 1
  const column = position % 5 + 1
  await expect(phone.getByRole("img", { name: "Row " + row + " column " + column + ", Clover" })).toBeVisible()
}

// Let a real guide tap reach the service only after the other player has
// already hopped. The old arrow must never appear on the new square.
async function lateHint(guide: Page, mover: Page, hop: Hop) {
  const status = await delayAction(guide, {
    type: "guide",
    trigger: () => tap(guide, "Send " + hop.direction),
    whilePending: async () => {
      await tap(mover, "Move " + hop.direction)
      await expectClover(mover, hop.position)
    },
  })
  expect(status).toBe(200)
  await expectClover(guide, hop.position)
  await expect(guide.getByText("That action is no longer available.")).toHaveCount(0)
}

test("Bunny Rescue ignores an overtaken hint, hides puddles from the mover and guides Clover home", async ({ game }) => {
  const { a, b, read } = await game("bunny")
  const cells = await a.getByRole("img", { name: /^Row / }).evaluateAll(nodes =>
    nodes.map(node => node.getAttribute("aria-label")!.split(", ")[1]),
  )
  expect(cells).toHaveLength(25)
  expect(cells).toContain("Puddle")
  await expect(b.getByRole("img", { name: /Puddle/ })).toHaveCount(0)
  expect((await read(b)).bunny.puddles).toEqual([])
  await expect(button(a, "Send Left")).toBeDisabled()
  await expect(button(b, "Move Up")).toBeDisabled()
  const key = cells.indexOf("Key")
  const cottage = cells.indexOf("Cottage")
  const path = [...pathTo(cells, 0, key), ...pathTo(cells, key, cottage)]
  await lateHint(a, b, path[0])
  expect((await read(b)).bunny).toMatchObject({ moves: 1, signal: null })
  for (const { position, direction } of path.slice(1)) {
    await tap(a, "Send " + direction)
    await expect(b.getByRole("status")).toHaveText("Avery says " + direction.toLowerCase() + "!")
    await tap(b, "Move " + direction)
    await Promise.all([expectClover(a, position), expectClover(b, position)])
    if (position === key) await expect(b.getByRole("status")).toHaveText("Key found. Hop to the cottage.")
  }
  await expectResult([a, b], "Clover made it!")
  await expect(b.getByText(path.length + " hops to unlock the cottage.")).toBeVisible()
})

// Locate the control before tracking the moving target. Waiting for button
// stability in the middle of a catch can cost several animation frames.
async function tapPoint(control: Locator): Promise<[number, number]> {
  await control.scrollIntoViewIfNeeded()
  await expect(control).toBeInViewport({ ratio: 1 })
  const box = await control.boundingBox()
  if (!box) throw new Error("The claw control is hidden")
  return [box.x + box.width / 2, box.y + box.height / 2]
}

test("Double Claw swaps aim and grip across three catches on the live cabinet", async ({ game }) => {
  const { a, b } = await game("claw")
  await tap(a, "Slow it down")
  await expect(button(a, "Normal speed")).toBeVisible()
  // Watch the rendered claw and grip on each player's screen. The simulation
  // and server clocks run normally throughout the round.
  const targets = ["Pup", "Kitten", "Star"]
  let rescued = 0
  for (let attempt = 0; attempt < 5 && rescued < 3; attempt++) {
    const prize = targets[rescued]
    const [aim, grip] = attempt % 2 === 0 ? [a, b] : [b, a]
    const stop = button(aim, "Stop claw")
    await expect(stop).toBeVisible()
    await expect(button(grip, "Stop claw")).toHaveCount(0)
    const aimPoint = await tapPoint(stop)
    await aim.waitForFunction(target => {
      const claw = document.querySelector<SVGGElement>(".movingClaw")!
      return Math.abs(claw.transform.baseVal.getItem(0).matrix.e - target) < 10
    }, (rescued - 1) * 128, { timeout: 8500 })
    await aim.touchscreen.tap(...aimPoint)
    await expect(grip.getByText("Stop the marker inside the green band to catch " + prize + ".")).toBeVisible()
    const gripPoint = await tapPoint(button(grip, "Close the grip"))
    await grip.waitForFunction(() => {
      const marker = document.querySelector<HTMLElement>(".movingGauge")!
      return Math.abs(parseFloat(marker.style.left) - 50) < 4
    }, undefined, { timeout: 5000 })
    await grip.touchscreen.tap(...gripPoint)
    const verdict = grip.getByRole("heading")
    await expect(verdict).toHaveText(/^(Got |Slipped away!|Full prize shelf!|\d of 3 rescued)/)
    const title = await verdict.innerText()
    if (title === "Full prize shelf!" || attempt === 4) break
    if (title !== "Slipped away!") {
      expect(title).toBe("Got " + prize + "!")
      rescued++
    }
    for (const phone of [aim, grip]) {
      await expect(phone.getByRole("heading")).toHaveText(title)
      await expect(phone.getByText(rescued + " rescued · " + (4 - attempt) + " tries left")).toBeVisible()
    }
    await tap(grip, "Swap controls")
  }
  await expectResult([a, b], "Full prize shelf!")
  for (const phone of [a, b]) await expect(phone.getByText("Pup · Kitten · Star made it home.")).toBeVisible()
})
