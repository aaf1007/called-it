import { expect, type Page } from "@playwright/test"
import { button, expectResult, gameTest as test, tap } from "./game-fixture.ts"

test("Tiny Signals sends ordered pictures, keeping the memory secret until the writer judges", async ({ game }) => {
  const { a, b, read } = await game("signals")
  const phrase = "The rainy night we saw a comet"
  const guess = "Our meteor shower date"
  await a.getByRole("textbox").fill(phrase)
  await tap(a, "Star")
  await tap(a, "Movie")
  await expect(button(a, "Send three clues")).toBeDisabled()
  await tap(a, "Cat")
  await expect(button(a, "Ball")).toBeDisabled()
  await expect.poll(async () => (await read(a)).signals.clues.length).toBe(3)
  expect((await read(b)).signals).toMatchObject({ phase: "compose", clues: [], phrase: "" })
  await tap(a, "Send three clues")
  await expect(b.getByRole("textbox", { name: "My guess" })).toBeVisible()
  await expect(b.getByText(phrase)).toHaveCount(0)
  const clues = b.locator(".pictos").getByRole("img")
  await expect(clues).toHaveCount(3)
  for (const [index, label] of ["Star", "Movie", "Cat"].entries()) {
    await expect(clues.nth(index)).toHaveAccessibleName(label)
  }
  await b.getByRole("textbox").fill(guess)
  await expect.poll(async () => (await read(b)).signals.guess).toBe(guess)
  expect((await read(a)).signals.guess).toBe("")
  await tap(b, "Send guess")
  await expect(a.getByText("“" + guess + "”")).toBeVisible()
  expect((await read(b)).signals).toMatchObject({ phase: "judge", phrase: "", correct: null })
  await tap(a, "That’s the one")
  await expectResult([a, b], "You got it!")
  for (const phone of [a, b]) {
    await expect(phone.locator(".roundResult")).toContainText(phrase)
    await expect(phone.locator(".roundResult")).toContainText(guess)
  }
})

test("Sketch Dash limits ink to three strokes and withholds the answer until a guess", async ({ game }) => {
  const { a, b, read } = await game("sketch")
  const word = await a.getByRole("heading").innerText()
  const paper = a.getByRole("img", { name: "Three-stroke drawing" })
  await expect(button(a, "Send sketch")).toBeDisabled()
  await tap(a, "Pink pen")
  await paper.tap({ position: { x: 50, y: 50 } })
  await tap(a, "Undo")
  await expect(button(a, "Undo")).toBeDisabled()
  await tap(a, "Blue pen")
  await paper.dragTo(paper, { sourcePosition: { x: 40, y: 60 }, targetPosition: { x: 85, y: 130 } })
  for (const x of [100, 150]) await paper.tap({ position: { x, y: 70 } })
  await expect(a.getByText("0 strokes left. No letters!")).toBeVisible()
  await paper.tap({ position: { x: 170, y: 100 } })
  const strokes = paper.locator('path[stroke-width="6"]')
  await expect(strokes).toHaveCount(3)
  const ink = await strokes.evaluateAll(paths => paths.map(path => path.getAttribute("d")))
  expect(new Set(ink).size).toBe(3)
  await expect.poll(async () => (await read(a)).sketch.drawing.length).toBe(3)
  expect((await read(a)).sketch.drawing[0].points.length).toBeGreaterThan(1)
  expect((await read(b)).sketch).toMatchObject({ drawing: [], options: [], word: null })
  await expect(b.getByLabel("Three-stroke drawing")).toHaveCount(0)
  await tap(a, "Send sketch")
  await expect(b.getByRole("heading", { name: "What did they draw?" })).toBeVisible()
  await expect(b.locator(".wordgrid button")).toHaveCount(4)
  const received = b.getByLabel("Three-stroke drawing").locator('path[stroke-width="6"]')
  expect(await received.evaluateAll(paths => paths.map(path => path.getAttribute("d")))).toEqual(ink)
  expect((await read(b)).sketch.word).toBeNull()
  await tap(b, word)
  await expectResult([a, b], "You got it!")
  await expect(b.locator(".roundResult")).toContainText("The word was " + word.toLowerCase() + ".")
  await tap(a, "Trade pencils")
  await tap(b, "Accept rematch")
  await expect(button(b, "Send sketch")).toBeDisabled()
  await expect(a.getByLabel("Three-stroke drawing")).toHaveCount(0)
  expect((await read(a)).sketch).toMatchObject({ drawing: [], options: [], word: null })
})

async function pickCup(phone: Page, cup: string, action: string) {
  await expect(button(phone, action)).toBeDisabled()
  await tap(phone, cup)
  await tap(phone, action)
}

test("Cookie Heist resolves bluffs and double-down bets over three mutually acknowledged heists", async ({ game }) => {
  const { a, b, read } = await game("cookies")
  for (let heist = 1; heist <= 3; heist++) {
    await expect(a.getByText("Heist " + heist + " of 3")).toBeVisible()
    await pickCup(a, "Cherry", "Hide here")
    await pickCup(a, "Grape", "Send my claim")
    await expect(a.getByText("Both claims stay hidden until you’ve each made one.")).toBeVisible()
    expect((await read(b)).cookies).toMatchObject({ hidden: null, claim: null, reveal: null })
    await pickCup(b, "Sky", "Hide here")
    await pickCup(b, "Sky", "Send my claim")
    await expect(a.getByRole("heading")).toHaveText("Blair says “Sky.”")
    await expect(b.getByRole("heading")).toHaveText("Avery says “Grape.”")
    // Avery doubles a correct guess and Blair doubles a miss in the first heist.
    // Both earn one in the second. Only Blair finds a cookie in the third.
    if (heist === 1) {
      await tap(a, "Double down")
      await tap(b, "Double down")
    }
    await pickCup(a, heist === 3 ? "Grape" : "Sky", "Call it")
    await expect(a.getByText("Both cookies stay hidden until the guesses are in.")).toBeVisible()
    expect((await read(b)).cookies.reveal).toBeNull()
    await pickCup(b, heist === 1 ? "Grape" : "Cherry", "Call it")
    const scores = [["Avery · 3", "Blair · 0"], ["Avery · 4", "Blair · 1"], ["Avery · 4", "Blair · 2"]]
    for (const phone of [a, b]) {
      await expect(phone.locator(".scoreBox b")).toHaveText(scores[heist - 1])
      await expect(phone.getByText("Avery hid it under Cherry")).toBeVisible()
    }
    if (heist < 3) {
      await tap(a, "Next heist")
      await expect(a.getByText("Waiting for Blair.")).toBeVisible()
      await expect(button(b, "Next heist")).toBeVisible()
      await tap(b, "Next heist")
    }
  }
  await expectResult([a, b], "Avery wins!")
})
