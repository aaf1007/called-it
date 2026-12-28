import { test, expect, control, tap, fits, visibility } from "./fixture.ts"
import quick from "../../Sources/DateGame/Decks/quick.json" with { type: "json" }
import snack from "../../Sources/DateGame/Decks/snack.json" with { type: "json" }
import order from "../../Sources/DateGame/Decks/order.json" with { type: "json" }
import style from "../../Sources/DateGame/Decks/style.json" with { type: "json" }
import remix from "../../Sources/DateGame/Decks/remix.json" with { type: "json" }

for (const date of [quick, snack, order, style, remix]) {
  test(date.title + " serves only the active card to the browser and resolves a full two-phone date", async ({
    page, origin, browser, track,
  }) => {
    test.setTimeout(65000)
    const guest = await browser.newPage()
    track(guest)
    const actions: unknown[] = []
    const received: string[] = []
    guest.on("websocket", socket => {
      socket.on("framesent", ({payload}) => {
        const packet = JSON.parse(payload.toString())
        if (packet?.data?.kind === "action") actions.push(packet.data.action)
      })
      socket.on("framereceived", ({payload}) => received.push(payload.toString()))
    })
    try {
      // Mirrors the WKUserScript injected for an authorized classic date. No deck is bundled in the guest.
      const data = { selected: "classic", progress: {}, date, relay: origin, players: ["Pat", "Max"] }
      await page.addInitScript(value => { Object.assign(window, { calledItLaunch: value }) }, data)
      await page.goto(origin)
      await tap(page, "Online")
      await tap(page, "Create invite")
      await guest.goto(await page.getByLabel("Invite link").inputValue())
      await tap(guest, "Join game")
      await tap(page, "Let them in")
      await expect(guest.locator(".bar-title")).toHaveText(date.title)
      const first = await guest.locator(".quiz-question").innerText()
      const all = received.join("")
      for (const card of date.prompts) if (card.question !== first) expect(all).not.toContain(card.question)
      await guest.locator(".quiz-option").nth(1).tap()
      await tap(guest, "Double this guess · 2 or 0")
      await tap(guest, "Skip card")
      await expect(page.locator(".quiz-question")).not.toHaveText(first)
      expect(actions).toEqual([{ type: "skip", token: 0 }])
      const seen = new Set<string>()
      for (let i = 0; i < 6; i++) {
        const question = await page.locator(".quiz-question").innerText()
        expect(seen.has(question)).toBe(false)
        seen.add(question)
        await expect(guest.locator(".quiz-question")).toHaveText(question)
        const [picker, guesser] = i % 2 === 0 ? [page, guest] : [guest, page]
        if (i < 2) await tap(guesser, "Double this guess · 2 or 0")
        await picker.locator(".quiz-option").first().tap()
        await tap(picker, "Lock in")
        await expect(picker.getByText("Locked in")).toBeVisible()
        await expect(guesser.locator(".quiz-option[aria-pressed=true]")).toHaveCount(0)
        await guesser.locator(".quiz-option").first().tap()
        await tap(guesser, "Lock in")
        await expect(guest.locator(".quiz-pair")).toBeVisible()
        await tap(page, i === 5 ? "See scores" : "Continue")
        if (i !== 2 || !("mission" in date) || !date.mission) continue
        await expect(guest.getByText(date.mission.title, { exact: true })).toBeVisible()
        await expect(page.getByText(/One person keeps the phone/)).toHaveCount(0)
        await tap(page, "Start mission")
        await tap(guest, "Start 5-minute timer")
        await expect(page.locator(".quiz-timer")).toHaveText(/5:00|4:59/)
        await visibility(page, true)
        await visibility(page, false, 30)
        await expect(guest.locator(".quiz-timer")).toHaveText(/4:(30|2[0-9])/)
        await tap(page, "Resume game")
        await tap(guest, "I’m ready to vote")
        await expect(guest.getByText(/Waiting for Pat/)).toBeVisible()
        await tap(page, "I’m ready to vote")
        await tap(page, "A hit!")
        await tap(page, "Lock in")
        await expect(control(page, "Skip mission")).toBeVisible()
        await tap(guest, "A hit!")
        await tap(guest, "Lock in")
        await expect(page.getByText(date.mission.badge, { exact: true })).toBeVisible()
        await tap(page, "Continue")
      }
      await expect(page.getByText("You both win!")).toBeVisible()
      await expect(guest.locator(".quiz-scores")).toContainText("Pat 4")
      await expect(guest.locator(".quiz-scores")).toContainText("Max 4")
      await fits(guest)
      await tap(guest, "Rematch")
      await expect(page.getByText("Predict Max’s answer")).toBeVisible()
      expect(seen.has(await page.locator(".quiz-question").innerText())).toBe(false)
    } finally { await guest.close() }
  })
}
