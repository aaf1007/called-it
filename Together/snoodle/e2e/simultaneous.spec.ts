import { expect, type Locator, type Page, type Request } from "@playwright/test"
import { readyMs } from "../games/bloom.ts"
import { button, chooseGame, delayAction, expectResult, gameTest as test, tap } from "./game-fixture.ts"
import { fill, openApp, tap as navigate } from "./phones.ts"

function action(request: Request) {
  if (request.url().endsWith("/v1/sync")) return request.postDataJSON().command?.command?.action
}

async function poll(page: Page) {
  const request = await page.waitForRequest(r => r.url().endsWith("/v1/sync") && !r.postDataJSON().command)
  await request.response()
}

async function hold(control: Locator, during: () => Promise<void>) {
  await control.scrollIntoViewIfNeeded()
  await expect(control).toBeInViewport({ ratio: 1 })
  const box = await control.boundingBox()
  if (!box) throw new Error("The control disappeared before the press")
  const mouse = control.page().mouse
  await mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await mouse.down()
  try {
    await during()
  } finally {
    await mouse.up()
  }
}

const tile = (phone: Page, index: number) => phone.locator(".stargrid button").nth(index)

test("Starry night keeps a held tile through a partner's rotation and turns it once on release", async ({ game }) => {
  const { a, b, read } = await game("stars")
  const before = (await read(a)).stars.turns
  const partnerLabel = await tile(a, 1).getAttribute("aria-label")
  await hold(tile(a, 0), async () => {
    await tile(b, 1).tap()
    await expect(tile(a, 1)).not.toHaveAttribute("aria-label", partnerLabel!)
    expect((await read(b)).stars.turns[0]).toBe(before[0])
  })
  const expected = before.map((turn, index) => index < 2 ? (turn + 1) % 4 : turn)
  await expect.poll(async () => (await read(b)).stars.turns).toEqual(expected)
})

test("dragging off cancels a held star and Space still works across a board update", async ({ game }) => {
  const { a, b, read } = await game("stars")
  const mine = tile(a, 0)
  const before = (await read(a)).stars.turns[0]
  async function partnerTurns() {
    const label = await tile(a, 1).getAttribute("aria-label")
    await tile(b, 1).tap()
    await expect(tile(a, 1)).not.toHaveAttribute("aria-label", label!)
  }
  await hold(mine, async () => {
    await partnerTurns()
    await a.mouse.move(1, 1)
  })
  await poll(a)
  expect((await read(b)).stars.turns[0]).toBe(before)
  await mine.focus()
  await a.keyboard.down("Space")
  await partnerTurns()
  await expect(mine).toBeFocused()
  await a.keyboard.up("Space")
  await expect.poll(async () => (await read(b)).stars.turns[0]).toBe((before + 1) % 4)
})

test("Spot the swaps keeps a held find when the other phone finds a different swap", async ({ game }) => {
  const { a, b, read } = await game("beach")
  const left = (await read(a)).beach.scene
  const right = (await read(b)).beach.scene
  const [one, two] = left.map((_, i) => i).filter(i => left[i] !== right[i])
  await hold(a.locator(".hit").nth(one), async () => {
    await b.locator(".hit").nth(two).tap()
    await expect(a.locator(".hit").nth(two)).toBeDisabled()
  })
  await expect.poll(async () => (await read(b)).beach.found).toEqual([two, one])
})

test("Spot the swaps acknowledges simultaneous finds through the last swap with one reward", async ({ game }) => {
  const { a, b, read } = await game("beach")
  const left = (await read(a)).beach.scene
  const right = (await read(b)).beach.scene
  const changes = left.map((_, i) => i).filter(i => left[i] !== right[i])
  for (const index of changes) {
    const status = await delayAction(a, {
      type: "spot",
      trigger: () => a.locator(".hit").nth(index).tap(),
      whilePending: async () => {
        const target = b.locator(".hit").nth(index)
        await target.tap()
        await expect(target).toBeDisabled()
      },
    })
    expect(status).toBe(200)
    await expect(a.locator(".hit").nth(index)).toBeDisabled()
  }
  await expectResult([a, b], "All three found!")
  expect((await read(b)).beach.found).toEqual(changes)
  await expect(a.locator("#toast")).toBeHidden()
  // This changes the label while both partners are still casting the
  // same vote. It should start one fresh round on release.
  await hold(button(a, "Another beach"), async () => {
    await tap(b, "Another beach")
    await expect(button(a, "Accept rematch")).toBeVisible()
  })
  await expect.poll(async () => (await read(b)).beach.round).toBe(1)
})

test("Bunny Rescue keeps the mover's press across a guide signal", async ({ game }) => {
  const { a, b, read } = await game("bunny")
  await hold(button(b, "Move Right"), async () => {
    await tap(a, "Send Right")
    await expect(b.getByRole("status")).toHaveText("Avery says right!")
  })
  await expect.poll(async () => (await read(a)).bunny.moves).toBe(1)
  expect((await read(b)).bunny.signal).toBeNull()
})

test("a held guide arrow cannot transfer to the next square", async ({ game }) => {
  const { a, b, read } = await game("bunny")
  const right = !(await read(a)).bunny.puddles.includes(1)
  const signals: number[] = []
  a.on("request", request => {
    const move = action(request)
    if (move?.type === "guide") signals.push(move.moves)
  })
  await hold(button(a, "Send Right"), async () => {
    await tap(b, right ? "Move Right" : "Move Down")
    const square = right ? "Row 1 column 2" : "Row 2 column 1"
    await expect(a.getByRole("img", { name: square + ", Clover" })).toBeVisible()
    await expect(button(a, "Send Right")).toBeEnabled()
  })
  await poll(a)
  expect(signals).toEqual([])
  expect((await read(b)).bunny.signal).toBeNull()
})

test("Perfect Pairs does not use a later turn's tries for a held card", async ({ game }) => {
  const { a, b, read } = await game("pairs")
  const second = button(a, "Card 2")
  await hold(second, async () => {
    await button(a, "Card 1").press("Enter")
    await tap(b, "Card 1")
    await button(a, "Next turn").press("Enter")
    await tap(b, "Card 2")
    await expect(a.getByRole("heading")).toHaveText("Find its twin")
    await expect(second).toBeEnabled()
  })
  await poll(a)
  expect((await read(b)).pairs).toMatchObject({ tries: 1, turn: 0 })
})

test("Cookie Heist keeps a simultaneous hide and never carries the cup into a claim", async ({ game }) => {
  const { a, b, read } = await game("cookies")
  await tap(a, "Cherry")
  await hold(button(a, "Hide here"), async () => {
    await tap(b, "Sky")
    await tap(b, "Hide here")
    await expect(button(b, "Send my claim")).toBeDisabled()
    await poll(a)
  })
  await expect(button(a, "Send my claim")).toBeDisabled()
  expect((await read(a)).cookies).toMatchObject({ heist: 1, hidden: 0, claimed: null })
  expect((await read(b)).cookies).toMatchObject({ heist: 1, hidden: 1, claimed: null })
})

test("passing a shared phone while a cup is held cannot choose for the next player", async ({ page }) => {
  await openApp(page)
  await navigate(page, "local")
  await fill(page, "name", "Avery")
  await fill(page, "partner", "Blair")
  await navigate(page, "next", "skip", "skip", "play", "all")
  await chooseGame(page, "cookies")
  await hold(button(page, "Cherry"), async () => {
    await button(page, "Pass the phone to Blair").press("Enter")
    await expect(page.locator("#app")).toHaveAttribute("inert", "")
    await page.locator('[data-sn="take"]').press("Enter")
    await expect(button(page, "Pass the phone to Avery")).toBeVisible()
  })
  await expect(button(page, "Cherry")).toHaveAttribute("aria-pressed", "false")
  await expect(button(page, "Hide here")).toBeDisabled()
})

test("Word Bloom keeps a delayed ready tap's deadline and cancels on departure", async ({ game }) => {
  const { a, b, read } = await game("bloom")
  await a.route("**/v1/sync", async route => {
    if (action(route.request())?.type === "ready") await new Promise(resolve => setTimeout(resolve, 1200))
    await route.continue()
  })
  const ready = a.waitForResponse(response => action(response.request())?.type === "ready")
  await tap(a, "I’m ready")
  const response = await ready
  expect(response.status()).toBe(200)
  const at = action(response.request()).at
  expect((await response.json()).now - at).toBeGreaterThan(1000)
  expect((await read(b)).bloom.readyUntil).toBe(at + readyMs)
  await expect(b.getByRole("heading")).toHaveText("Avery is ready!")
  await tap(a, "Back to all games")
  await expect(b.getByRole("heading")).toHaveText("Blair vs Avery")

  await chooseGame(a, "bloom")
  const pending = a.waitForRequest(request => action(request)?.type === "ready")
  const released = a.waitForResponse(response => action(response.request())?.type === "leave")
  await tap(a, "I’m ready")
  const original = action(await pending)
  await tap(a, "Back to all games")
  const leave = await released
  expect(leave.status()).toBe(200)
  expect(action(leave.request()).until).toBe(original.at + readyMs)
  expect((await read(b)).bloom.ready).toEqual([false, false])

  await chooseGame(a, "bloom")
  await hold(button(a, "I’m ready"), async () => {
    await tap(b, "I’m ready")
    await expect(a.getByRole("heading")).toHaveText("Blair is ready!")
  })
  await expect(a.getByRole("heading")).toHaveText("Here we go!")
  await expect(button(a, "Finish early")).toBeEnabled({ timeout: 8000 })
  await hold(button(a, "Finish early"), async () => {
    await tap(b, "Finish early")
    await expect(button(a, "End round")).toBeVisible()
  })
  await expect(a.getByRole("heading")).toHaveText("No words this time")
})
