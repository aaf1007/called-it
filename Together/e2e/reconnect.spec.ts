import { choose, control, expect, fits, join, tap, test, visibility } from "./fixture.ts"

for (const [game, overlap] of [["Exhibit A", true], ["Skyward Tails", false]] as const) {
  test(game + " keeps the guest’s own pause across a same-tab reconnect", async ({
    page, room, browser, track,
  }) => {
    const guest = await browser.newPage()
    track(guest)
    let connections = 0
    let disconnect: () => void
    room.server.on("upgrade", (_, socket) => {
      if (++connections === 2) disconnect = () => socket.destroy()
    })
    try {
      if (overlap) {
        // The phone knows it lost its network before the server notices. The old
        // TCP connection survives until a replacement takes over the same seat.
        await guest.addInitScript(() => {
          window.WebSocket = class extends WebSocket {
            constructor(url: string | URL, protocols?: string | string[]) {
              super(url, protocols)
              window.addEventListener("network-changed", () => {
                this.dispatchEvent(new CloseEvent("close", { code: 1006 }))
                this.onclose = this.onmessage = null
              }, { once: true })
            }
          }
        })
      }
      await page.goto(room.origin)
      await choose(page, game)
      await join(page, guest)
      if (game === "Exhibit A") await tap(page, "Open our briefs")
      else await tap(page, "Player A · Jump left")
      await tap(guest, "Pause and hide")
      await expect(page.getByText("Partner paused")).toBeVisible()
      if (overlap) await guest.evaluate(() => { window.dispatchEvent(new Event("network-changed")) })
      else disconnect!()
      await expect.poll(() => connections).toBe(3)
      await expect(guest.getByText("Game paused")).toBeVisible()
      await expect(guest.locator("#app")).toHaveAttribute("inert", "")
      await tap(page, "Resume game")
      await expect(page.getByText("Partner paused")).toBeVisible()
      await expect(guest.getByText("Game paused")).toBeVisible()
      await tap(guest, "Resume game")
      for (const p of [page, guest]) {
        await expect(p.getByRole("dialog")).toHaveCount(0)
        if (game === "Exhibit A") await expect(p.getByText("Your secret brief")).toBeVisible()
        else await expect(p.locator(".arcade-clock")).not.toHaveText("0:00")
      }
    } finally { await guest.close() }
  })
}

test("backing out of Invite again preserves the original seat and unfinished choices", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Date Draft")
    await join(page, guest)
    await tap(page, "Deal five dates")
    await page.getByRole("button", { name: /^Add a token/ }).first().tap()
    await guest.reload()
    await tap(page, "Invite again")
    await tap(page, "Back")
    await expect(page.locator(".ds-amount")).toHaveText(["1", "0", "0", "0", "0"])
    await tap(page, "Invite again")
    await tap(guest, "Join game")
    await expect(guest.locator(".ds-amount")).toHaveText(["0", "0", "0", "0", "0"])
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(page.locator(".ds-amount")).toHaveText(["1", "0", "0", "0", "0"])
  } finally { await guest.close() }
})

test("a socket outage preserves both partners’ unfinished ballots and the host can still play", async ({
  page, room, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  let connections = 0
  let offline = false
  let disconnect: (() => void) | undefined
  room.server.on("upgrade", (_, socket) => {
    if (++connections === 1) return // The host stays online.
    if (offline) socket.destroy()
    else disconnect = () => socket.destroy()
  })
  try {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(room.origin)
    await choose(page, "Date Draft")
    await join(page, guest)
    await tap(guest, "Deal five dates")
    const hostPlus = page.getByRole("button", { name: /^Add a token/ }).first()
    const guestPlus = guest.getByRole("button", { name: /^Add a token/ }).last()
    await hostPlus.tap()
    await guestPlus.tap()
    await guestPlus.tap()
    offline = true
    disconnect!()
    await expect(guest.getByRole("dialog", { name: "Reconnecting…" })).toBeVisible()
    await expect(page.locator(".connection-note")).toBeVisible()
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await fits(page)
    await expect(page.locator(".ds-amount")).toHaveText(["1", "0", "0", "0", "0"])
    await hostPlus.tap()
    await tap(page, "Pause and hide")
    await tap(page, "Resume game")
    await expect(page.locator(".ds-amount")).toHaveText(["2", "0", "0", "0", "0"])
    offline = false
    await expect(page.locator(".connection-note")).toHaveCount(0, { timeout: 10000 })
    await expect(guest.getByRole("dialog")).toHaveCount(0)
    await expect(guest.locator(".ds-amount")).toHaveText(["0", "0", "0", "0", "2"])
    for (let i = 0; i < 3; i++) {
      await hostPlus.tap()
      await guestPlus.tap()
    }
    for (const p of [page, guest]) await tap(p, "Seal my ballot")
    await expect(page.getByText("Fresh hand?")).toBeVisible()
    await expect(guest.getByText("Fresh hand?")).toBeVisible()
  } finally { await guest.close() }
})

test("a sleeping phone leaves the host’s brief visible and a new invite also works between games", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Exhibit A")
    await join(page, guest)
    await tap(page, "Open our briefs")
    const brief = await page.locator(".ds-panel").innerText()
    await guest.reload()
    await expect(page.locator(".connection-note")).toBeVisible()
    await expect(page.getByText("Your secret brief")).toBeVisible()
    expect(await page.locator(".ds-panel").innerText()).toEqual(brief)
    await tap(page, "Leave game")
    await tap(page, "Pick another game")
    await expect(page.locator(".library")).toBeVisible()
    await tap(page, "Invite again")
    await tap(page, "Create invite")
    await guest.goto(await page.getByLabel("Invite link").inputValue())
    await tap(guest, "Join game")
    await expect(page.locator(".pairing-code")).toHaveText(await guest.locator(".pairing-code").innerText())
    await tap(page, "Let them in")
    await expect(guest.getByText("Picking a game…")).toBeVisible()
    await choose(page, "Our Place")
    await tap(guest, "Hug")
    await expect(control(page, "Hug")).toHaveAttribute("aria-pressed", "true")
    await tap(page, "Leave game")
    await tap(page, "Pick another game")
    await tap(guest, "Leave room")
    await expect(control(page, "Invite again")).toBeVisible()
    await tap(page, "Continue on one phone")
    await choose(page, "Silly Five")
    await tap(page, "Share one phone")
    await expect(page.getByText("Pass to Player A")).toBeVisible()
  } finally { await guest.close() }
})

test("the TV clock stays controllable during an outage and waits for a fresh cue after a new invite", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Movie Night")
    await join(page, guest)
    await tap(guest, "I’m ready")
    await tap(page, "I’m ready")
    await visibility(page, true)
    await visibility(page, false, 65)
    await expect(control(guest, "Pause for both")).toBeVisible()
    await guest.reload()
    await expect(page.locator(".connection-note")).toBeVisible()
    await tap(page, "Pause for both")
    await tap(page, "+10s")
    await tap(page, "Resume with countdown")
    await visibility(page, true)
    await visibility(page, false, 12)
    await expect(control(page, "Pause for both")).toBeVisible()
    const before = await page.locator(".movie-clock").innerText()
    await tap(page, "Invite again")
    await expect(page.getByText(/Pause your other screens now/)).toBeVisible()
    await visibility(page, true)
    await visibility(page, false, 90)
    await tap(page, "Create invite")
    await guest.goto(await page.getByLabel("Invite link").inputValue())
    await tap(guest, "Join game")
    await tap(page, "Let them in")
    for (const p of [guest, page]) {
      await expect(control(p, "Resume with countdown")).toBeVisible()
      const after = await p.locator(".movie-clock").innerText()
      const seconds = (s: string) => s.split(":").reduce((t, n) => t * 60 + Number(n), 0)
      expect(Math.abs(seconds(after) - seconds(before))).toBeLessThanOrEqual(1)
    }
    await tap(guest, "Resume with countdown")
    await expect(control(page, "Cancel countdown")).toBeVisible()
  } finally { await guest.close() }
})

test("the arcade waits for a disconnected partner and requires a deliberate resume", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Skyward Tails")
    await join(page, guest)
    await tap(page, "Player A · Jump left")
    await expect(page.locator(".arcade-clock")).not.toHaveText("0:00")
    await guest.reload()
    await expect(page.getByRole("dialog", { name: "Reconnecting…" })).toBeVisible()
    const time = await page.locator(".arcade-clock").innerText()
    await visibility(page, true)
    await visibility(page, false, 60)
    await tap(guest, "Join game")
    await expect(guest.getByText("Partner paused")).toBeVisible()
    await expect(page.locator(".arcade-clock")).toHaveText(time)
    await tap(page, "Resume game")
    await expect(guest.getByRole("dialog")).toHaveCount(0)
    await expect(guest.locator(".arcade-clock")).not.toHaveText(time)
  } finally { await guest.close() }
})

test("wake lock starts on Join, retries after power saving, and releases on leaving", async ({
  page, origin, browser, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    await guest.addInitScript(() => {
      let count = 0
      let onJoin = false
      document.addEventListener("click", event => {
        onJoin = (event.target as HTMLElement)?.textContent === "Join game"
        setTimeout(() => { onJoin = false }, 0)
      }, true)
      Object.defineProperty(navigator, "wakeLock", { value: {
        async request() {
          const html = document.documentElement
          if (++count === 1) {
            html.dataset.atJoin = String(onJoin)
            throw new Error("Power saving")
          }
          html.dataset.lock = "held"
          return { released: false, async release() { html.dataset.lock = "released" } }
        },
      } })
    })
    await page.goto(origin)
    await choose(page, "Our Place")
    await tap(page, "Use our own phones")
    await tap(page, "Create invite")
    await guest.goto(await page.getByLabel("Invite link").inputValue())
    await tap(guest, "Join game")
    await expect(guest.locator("html")).toHaveAttribute("data-at-join", "true")
    await tap(page, "Let them in")
    await tap(guest, "Hug")
    await expect(guest.locator("html")).toHaveAttribute("data-lock", "held")
    await tap(page, "Leave game")
    await tap(page, "Pick another game")
    await expect(guest.getByText("Picking a game…")).toBeVisible()
    await expect(guest.locator("html")).toHaveAttribute("data-lock", "held")
    await tap(guest, "Leave room")
    await expect(guest.locator("html")).toHaveAttribute("data-lock", "released")
  } finally { await guest.close() }
})
