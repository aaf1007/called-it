import { test as base, expect, type Page } from "@playwright/test"
import { readFile } from "node:fs/promises"
import { once } from "node:events"
import { createRelay } from "../server/relay.mjs"

export const test = base.extend<{
  room: { origin: string; server: ReturnType<typeof createRelay>["server"]; stop: () => Promise<void> }
  origin: string
  track: (page: Page) => void
}>({
  room: async ({}, use) => {
    const page = await readFile(new URL("../dist/Together.html", import.meta.url))
    const relay = createRelay({ page })
    relay.server.listen(0, "127.0.0.1")
    await once(relay.server, "listening")
    const address = relay.server.address()
    if (!address || typeof address === "string") throw new Error("Expected a TCP address")
    let shutdown: Promise<void> | undefined
    const stop = () => shutdown ??= relay.close()
    try { await use({ origin: "http://127.0.0.1:" + address.port, server: relay.server, stop }) }
    finally { await stop() }
  },
  origin: async ({ room }, use) => { await use(room.origin) },
  track: [async ({ page }, use) => {
    const issues: string[] = []
    const track = (p: Page) => {
      p.on("pageerror", error => issues.push(error.message))
      p.on("console", message => {
        if (message.type() === "error" && /Content Security Policy|Refused to execute|Uncaught/i.test(message.text())) {
          issues.push(message.text().slice(0, 200))
        }
      })
    }
    track(page)
    await use(track)
    expect(issues, "No rendering errors or CSP violations").toEqual([])
  }, { auto: true }],
})

export function control(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true })
}
export function tap(page: Page, name: string) {
  return control(page, name).tap()
}
export function choose(page: Page, title: string) {
  return page.locator(".game-cover").filter({ hasText: title }).tap()
}

export async function join(host: Page, guest: Page) {
  await tap(host, "Use our own phones")
  await tap(host, "Create invite")
  const url = await host.getByLabel("Invite link").inputValue()
  await expect(host.locator(".qr")).toHaveJSProperty("width", 480)
  await fits(host)
  const inside = await host.locator(".qr").evaluate(element => {
    const rect = element.getBoundingClientRect()
    return rect.left >= 0 && rect.right <= window.innerWidth && Math.abs(rect.width - rect.height) < 1
  })
  expect(inside, "The whole QR code must fit inside the host screen").toBe(true)
  await guest.goto(url)
  await tap(guest, "Join game")
  const pairing = await guest.locator(".pairing-code").innerText()
  expect(pairing).toMatch(/^[A-F0-9]{4}$/)
  await expect(host.locator(".pairing-code")).toHaveText(pairing)
  await expect(guest.locator(".game-stage")).toHaveCount(0)
  await tap(host, "Let them in")
  await expect(guest.locator(".game-stage")).toBeVisible()
  return url
}

export async function fits(page: Page) {
  const extra = await page.evaluate(() => Array.from(document.querySelectorAll("#app,.game-stage,.sheet,.mode-picker"))
    .map(n => [n.className, n.scrollWidth - n.clientWidth]).filter(([,gap]) => Number(gap) > 1))
  expect(extra, "Content fits screen width").toEqual([])
}

export async function change(host: Page, guest: Page, game: string) {
  await tap(host, "Leave game")
  await tap(host, "Pick another game")
  await expect(guest.getByText("Picking a game…")).toBeVisible()
  await choose(host, game)
  await expect(guest.locator(".bar-title")).toHaveText(game)
}
export { expect }

// Model a visibility change plus a period when the OS would suspend animation frames.
export async function visibility(page: Page, hidden: boolean, elapsedSeconds = 0) {
  await page.evaluate(({ hidden, elapsedSeconds }) => {
    if (elapsedSeconds) {
      const clock = Date.now
      Date.now = () => clock() + elapsedSeconds * 1000
    }
    Object.defineProperty(document, "hidden", { configurable: true, value: hidden })
    document.dispatchEvent(new Event("visibilitychange"))
  }, { hidden, elapsedSeconds })
}
