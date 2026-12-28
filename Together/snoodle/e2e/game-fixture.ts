import { randomUUID } from "node:crypto"
import { test, expect, type APIRequestContext, type Page, type Request, type Route } from "@playwright/test"
import type { GameId } from "../core.ts"
import type { View } from "../games/server.ts"
import { gameTitles, type Status } from "../life/api.ts"

export function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true })
}

export async function tap(page: Page, name: string) {
  await button(page, name).tap()
}

export async function chooseGame(page: Page, id: GameId) {
  await page.getByRole("button", { name: new RegExp("^" + gameTitles[id]) }).tap()
  await expect(button(page, "Back to all games")).toBeVisible()
}

export async function expectResult(phones: Page[], title: string) {
  for (const phone of phones) {
    await expect(phone.getByRole("heading", { name: title, exact: true })).toBeVisible()
    await expect(button(phone, "+5 hearts · 1/4 stamps")).toBeVisible()
  }
}

interface DelayedAction {
  type: "guide" | "draft" | "rotations" | "spot"
  trigger: () => Promise<void>
  whilePending: () => Promise<void>
}

// Hold the actual outgoing move until the other interaction has finished.
// Pass through other traffic and deliver the original request to the sandbox.
export async function delayAction(phone: Page, { type, trigger, whilePending }: DelayedAction) {
  const matches = (request: Request) => request.url().endsWith("/v1/sync") &&
    request.postDataJSON().command?.command?.action?.type === type
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const intercept = async (route: Route) => {
    if (matches(route.request())) await gate
    await route.continue()
  }
  await phone.route("**/v1/sync", intercept)
  let held: Request
  try {
    const [request] = await Promise.all([phone.waitForRequest(matches, { timeout: 8000 }), trigger()])
    held = request
    await whilePending()
  } finally {
    release()
  }
  const response = await held.response()
  await phone.unroute("**/v1/sync", intercept)
  return response?.status()
}

async function post<T>(request: APIRequestContext, path: string, data: object, session?: string): Promise<T> {
  const response = await request.post("/v1/" + path, {
    data,
    headers: session ? { authorization: "Bearer " + session } : {},
  })
  await expect(response).toBeOK()
  return response.json()
}

async function login(request: APIRequestContext) {
  const email = randomUUID() + "@example.test"
  const { key, testCode } = await post<{ key: string; testCode: string }>(request, "begin", { method: "email", email })
  const { session } = await post<{ session: string }>(request, "verify", { key, proof: testCode })
  return session
}

async function pair(request: APIRequestContext) {
  const [owner, guest] = await Promise.all([login(request), login(request)])
  const setup = { name: "Avery", character: 0, zone: "UTC", sofa: "mint", pick: null, surprise: null }
  const invite = await post<Status>(request, "sync", {
    id: randomUUID(), command: { type: "create", access: "instant", setup },
  }, owner)
  const key = invite.invitation?.key
  expect(key).toBeTruthy()
  await post(request, "sync", { id: randomUUID(), command: { type: "request", key, name: "Blair" } }, guest)
  return [owner, guest]
}

async function open(page: Page, session: string, id: GameId) {
  await page.addInitScript(key => localStorage.setItem("snoodle.session", key), session)
  await page.goto("/app")
  await page.getByRole("navigation").getByRole("button", { name: "Play" }).tap()
  await tap(page, "All 13 games")
  await chooseGame(page, id)
}

interface Phones {
  a: Page
  b: Page
  read: (phone: Page) => Promise<View>
}

export const gameTest = test.extend<{ game: (id: GameId) => Promise<Phones> }>({
  game: async ({ page, browser, baseURL, request }, use) => {
    expect(baseURL).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
    const [owner, guest] = await pair(request)
    const partner = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const errors: string[] = []
    for (const phone of [page, partner]) {
      phone.on("pageerror", error => errors.push(error.message))
      phone.on("response", response => {
        if (response.status() >= 500) errors.push(response.status() + " " + response.url())
      })
    }

    // A read without a revision requests the full projection for this seat.
    // This catches leaks even when the receiving UI doesn't render a secret.
    async function read(phone: Page) {
      const status = await post<Status>(request, "sync", {}, phone === page ? owner : guest)
      return status.apartment!.screen!.features.games as View
    }

    try {
      await use(async id => {
        await Promise.all([open(page, owner, id), open(partner, guest, id)])
        return { a: page, b: partner, read }
      })
      expect(errors).toEqual([])
    } finally {
      await partner.close()
    }
  },
})
