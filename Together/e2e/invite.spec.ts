import jsQR from "jsqr"
import sharp from "sharp"
import type { Page } from "@playwright/test"
import { choose, expect, fits, tap, test } from "./fixture.ts"

async function scan(page: Page) {
  const qr = page.locator(".qr")
  await expect(qr).toHaveJSProperty("width", 480)
  await expect(qr).toBeInViewport({ ratio: 1 })
  const screenshot = await page.screenshot({ animations: "disabled" })
  const image = await sharp(screenshot).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return jsQR(new Uint8ClampedArray(image.data), image.info.width, image.info.height)?.data
}

test("the Wi-Fi launcher guides the first phone to a separate partner QR and warns both players", async ({
  page, browser, room, track,
}, info) => {
  const { origin } = room
  const mac = await browser.newPage({ isMobile: false, hasTouch: false })
  const guest = await browser.newPage()
  track(mac)
  track(guest)
  try {
    await mac.goto(origin + "/#wifi")
    let lobby: string | undefined
    for (const [width, height] of [[814, 560], [1024, 650], [1280, 780]]) {
      await mac.setViewportSize({ width, height })
      await fits(mac)
      lobby = await scan(mac)
      expect(lobby).toBe(origin + "/")
      if (process.env.CAPTURE_LAYOUT) await mac.screenshot({ path: info.outputPath("wifi-" + width + ".png") })
    }
    await page.goto(lobby!)
    await expect(page.getByText(/invite your partner from this phone/)).toBeVisible()
    await choose(page, "Our Place")
    await tap(page, "Use our own phones")
    await expect(page.getByRole("heading", { name: "Same Wi-Fi" })).toBeVisible()
    await expect(page.getByText(/including private picks/)).toBeVisible()
    await expect(page.getByText(/Keep the computer running/)).toBeVisible()
    await expect(page.getByText(/longer Auto-Lock/)).toBeVisible()
    await tap(page, "Create invite")
    const invitation = await page.getByLabel("Invite link").inputValue()
    const url = new URL(invitation)
    expect(url.origin).toBe(origin)
    expect(url.hash.startsWith("#room=")).toBe(true)
    const scanned = await scan(page)
    expect(scanned === invitation, "The second code must open the host’s room").toBe(true)
    await guest.goto(scanned!)
    await expect(guest.getByText(/Local traffic is unencrypted/)).toBeVisible()
    await tap(guest, "Join game")
    await expect(page.locator(".pairing-code")).toHaveText(await guest.locator(".pairing-code").innerText())
    await tap(page, "Let them in")
    await tap(guest, "Hug")
    await expect(page.getByRole("button", { name: "Hug" })).toHaveAttribute("aria-pressed", "true")
    await mac.getByRole("button", { name: "Play on this Mac" }).click()
    await expect(mac.locator(".game-cover")).toHaveCount(13)
    await room.stop()
    for (const p of [page, guest]) await expect(p.getByText(/The room server stopped/)).toBeVisible()
  } finally { await Promise.all([mac.close(), guest.close()]) }
})

test("the invitation can be decoded from the actual screen at small and large phone sizes", async ({ page, origin }) => {
  await page.goto(origin)
  await choose(page, "Our Place")
  await tap(page, "Use our own phones")
  await tap(page, "Create invite")
  const link = await page.getByLabel("Invite link").inputValue()
  for (const [width, height] of [[320, 568], [375, 667], [390, 765], [402, 814], [440, 856]]) {
    await page.setViewportSize({ width, height })
    await fits(page)
    expect(await scan(page) === link, "Readable QR at " + width + "px").toBe(true)
  }
})

test("rescan a pending invite, then replace an approved lost phone without restarting the round", async ({
  page, browser, origin, track,
}) => {
  const first = await browser.newPage()
  const second = await browser.newPage()
  for (const guest of [first, second]) track(guest)
  try {
    await page.goto(origin)
    await choose(page, "Silly Five")
    await tap(page, "Use our own phones")
    await tap(page, "Create invite")
    const original = await page.getByLabel("Invite link").inputValue()
    await first.goto(original)
    await tap(first, "Join game")
    await expect(page.locator(".pairing-code")).toBeVisible()
    await first.close()
    await expect(page.getByLabel("Invite link")).toHaveValue(original)
    await second.goto(original)
    await tap(second, "Join game")
    await expect(page.locator(".pairing-code")).toHaveText(await second.locator(".pairing-code").innerText())
    await tap(page, "Let them in")
    for (const [p, other] of [[page, "Player B"], [second, "Player A"]] as const) {
      await p.locator(".quiz-option").first().tap()
      await tap(p, "Next, guess " + other)
      await p.locator(".quiz-option").first().tap()
      await tap(p, "Lock in")
    }
    await tap(page, "Continue")
    const card = await page.locator(".quiz-question").innerText()
    await page.locator(".quiz-option").first().tap()
    await tap(page, "Lock in")
    await tap(second, "Leave game")
    await tap(second, "Leave room")
    await tap(page, "Invite again")
    await tap(page, "Create invite")
    const replacement = await page.getByLabel("Invite link").inputValue()
    expect(replacement !== original).toBe(true)
    await second.reload()
    await tap(second, "Join game")
    await expect(second.getByText(/invitation has ended/)).toBeVisible()
    await second.goto(replacement)
    await tap(second, "Join game")
    await expect(second.locator(".quiz-question")).toHaveCount(0)
    await tap(page, "Let them in")
    await tap(page, "Resume game")
    await expect(page.getByText("Locked in")).toBeVisible()
    await expect(second.locator(".quiz-question")).toHaveText(card)
    await expect(second.locator(".quiz-option[aria-pressed=true],.quiz-pair")).toHaveCount(0)
    await second.locator(".quiz-option").first().tap()
    await tap(second, "Lock in")
    await expect(second.locator(".quiz-scores")).toContainText("Player A 2")
    await expect(page.locator(".quiz-scores")).toContainText("Player B 2")
  } finally {
    for (const guest of [first, second]) if (!guest.isClosed()) await guest.close()
  }
})

test("a file-based host reconnects through the room server while the guest retries from the same tab", async ({
  page, browser, room, track,
}) => {
  const guest = await browser.newPage()
  track(guest)
  try {
    // Mirror a native WKWebView local launch. Record only the host socket so we can
    // simulate a connection drop without running a second, mocked WebSocket server.
    let unplug: (() => void) | undefined
    let disconnected = false
    room.server.prependListener("upgrade", (request, socket) => {
      if (request.headers.origin === room.origin) return
      if (disconnected) socket.destroy()
      else unplug = () => socket.destroy()
    })
    await page.addInitScript(relay => {
      Object.assign(window, { calledItLaunch: { selected: "room", progress: {}, relay } })
    }, room.origin)
    await page.goto(new URL("../dist/Together.html", import.meta.url).href)
    await tap(page, "Use our own phones")
    await tap(page, "Online")
    await tap(page, "Create invite")
    await guest.goto(await page.getByLabel("Invite link").inputValue())
    await tap(guest, "Join game")
    await tap(page, "Let them in")
    await tap(guest, "Switch to moonlight")
    await expect(page.getByRole("button", { name: "Switch to sunset" })).toBeVisible()
    expect(unplug).toBeDefined()
    disconnected = true
    unplug!()
    await tap(guest, "Try again")
    await tap(guest, "Join game")
    await expect(guest.getByText("Waiting for the host")).toBeVisible()
    disconnected = false
    await expect(guest.getByRole("button", { name: "Switch to sunset" })).toBeVisible()
    await expect(page.locator(".connection-note")).toHaveCount(0)
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await tap(guest, "Hug")
    await expect(page.getByRole("button", { name: "Hug" })).toHaveAttribute("aria-pressed", "true")
  } finally { await guest.close() }
})
