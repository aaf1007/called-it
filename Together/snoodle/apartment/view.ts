import type { Client, Mounted, Snapshot } from "../core.ts"
import { canPreview, isChoice, isSlot, labels, prices, type Action, type Choice, type Slot } from "./catalog.ts"
import { page, selection, type Panel, type Screen } from "./panels.ts"
import { interior } from "./scene.ts"
import type { View } from "./server.ts"
import "./apartment.css"

export function homeScene(snapshot: Snapshot<View>): string {
  return interior(snapshot, { home: true })
}

function firstScreen({ view }: Snapshot<View>, detail: string): Screen {
  let panel: Panel = view.preview?.slot ?? "sofa"
  if (isSlot(detail) || detail === "clover") panel = detail
  if (detail === "shop") panel = "garland"
  if (detail === "keepsakes") panel = "frame"
  if (detail === "adventures") panel = "find"
  if (detail === "milestones") panel = "milestone"
  return { panel, inspect: null, celebrate: false, learned: false }
}

export function mount(root: HTMLElement, client: Client<View>): Mounted {
  const shell = root.ownerDocument.createElement("div")
  shell.className = "sn-apartment"
  root.replaceChildren(shell)
  let last = client.current
  let ui = firstScreen(last, client.detail)
  let previousHTML = ""
  let destroyed = false
  let sending = false
  let countdown: ReturnType<typeof setTimeout> | undefined
  let celebration: ReturnType<typeof setTimeout> | undefined

  function render(): void {
    if (destroyed) return
    clearTimeout(countdown)
    const ctx = client.current
    const now = client.now()
    const trip = ctx.view.trip
    if (trip && (ui.panel === "find" || ui.panel === "clover") && trip.returnsAt > now) {
      const remaining = trip.returnsAt - now
      countdown = setTimeout(render, Math.min(remaining, remaining % 1000 || 1000) + 10)
    }
    const html = page(ctx, ui, now)
    if (html === previousHTML) return
    previousHTML = html
    const focused = shell.querySelector<HTMLButtonElement>("button:focus")
    shell.innerHTML = html
    if (focused) {
      const buttons = shell.querySelectorAll<HTMLButtonElement>("button[data-apt]")
      Array.from(buttons).find(button => button.className === focused.className &&
        button.dataset.apt === focused.dataset.apt && button.dataset.index === focused.dataset.index
      )?.focus({ preventScroll: true })
    }
  }

  function celebrate(): void {
    ui.celebrate = true
    clearTimeout(celebration)
    celebration = setTimeout(() => {
      ui.celebrate = false
      render()
    }, 1100)
  }

  function update(): void {
    if (destroyed) return
    const ctx = client.current
    if (last.seat !== ctx.seat) {
      clearTimeout(celebration)
      ui = firstScreen(ctx, client.detail)
      sending = false
      root.scrollTop = 0
    } else {
      if (!last.view.trained && ctx.view.trained) {
        ui.learned = true
        celebrate()
      }
      if (last.view.trip && !ctx.view.trip && (ui.panel === "find" || ui.panel === "clover")) {
        ui.panel = "find"
        ui.inspect = last.view.trip.trail
        celebrate()
      }
    }
    last = ctx
    render()
  }

  async function send(action: Action): Promise<boolean> {
    const currentScreen = ui
    const received = await client.send(action)
    if (destroyed || ui !== currentScreen || last.seat !== client.current.seat) return false
    update()
    return received
  }

  async function choose(slot: Slot, index: Choice): Promise<void> {
    const { view } = client.current
    const draft = view.preview
    if (view.room[slot] === index || !canPreview(client.current, view, slot, index)) {
      ui.inspect = view.room[slot] === index ? null : index
      if (draft?.slot === slot) await send({ type: "cancel", id: draft.id })
      return
    }
    if (await send({ type: "preview", slot, index, version: view.versions[slot] })) ui.inspect = null
  }

  async function show(panel: Panel): Promise<void> {
    if (ui.panel === "clover" && panel !== "clover") ui.learned = false
    ui.panel = panel
    ui.inspect = null
    const ctx = client.current
    // Keep a draft in another section until the player actually picks a replacement.
    if (panel === "clover" || ctx.view.preview || (panel === "find" && ctx.view.trip)) return
    const index = selection(ctx, panel, null)
    if (ctx.view.room[panel] !== index && canPreview(ctx, ctx.view, panel, index)) await choose(panel, index)
  }

  async function activate(action: string, index: number): Promise<void> {
    const ctx = client.current
    const { view } = ctx
    const { panel } = ui
    const draft = view.preview
    if (isSlot(action) || action === "clover") return show(action)
    switch (action) {
      case "choose":
        if (!isChoice(index)) return
        if (panel !== "clover") return choose(panel, index)
        ui.learned = false
        if (await send({ type: "care", index })) celebrate()
        return
      case "preview":
        if (panel !== "clover") await choose(panel, selection(ctx, panel, ui.inspect))
        return
      case "cancel":
        if (!draft) return
        if (draft.price !== null && !draft.changed) return choose(draft.slot, draft.index)
        if (await send({ type: "cancel", id: draft.id })) ui.inspect = null
        return
      case "room":
        if (draft?.slot === panel && !view.trip && !await send({ type: "cancel", id: draft.id })) return
        return show("sofa")
      case "apply":
      case "quote":
      case "confirm": {
        if (!draft || draft.slot !== panel) return
        const request: Action = action === "apply" ? { type: action, id: draft.id } :
          { type: action, id: draft.id, price: prices[draft.index] }
        if (!await send(request) || action === "quote") return
        ui.inspect = null
        if (panel === "garland" || panel === "find" || panel === "milestone") ui.panel = "sofa"
        client.haptic("win")
        client.toast("Added " + labels[draft.slot][draft.index] + " to your room.")
        celebrate()
        return
      }
      case "remove":
        if (panel !== "clover" && await send({ type: "remove", slot: panel, version: view.versions[panel] })) {
          ui.inspect = null
          client.toast("Taken down. You can put it back anytime.")
        }
        return
      case "light":
        await send({ type: "light", night: !view.night, version: view.versions.night })
        return
      case "hop":
      case "stop":
      case "highFive":
        if (await send({ type: action, id: view.hopId }) && action === "highFive") {
          client.haptic("win")
          celebrate()
        }
        return
      case "reward":
        ui.learned = false
        ui.panel = "frame"
        await choose("frame", 2)
        return
      case "explore":
        await send({ type: "explore", trail: selection(ctx, "find", ui.inspect) })
        return
      case "unpack":
        if (view.trip && await send({ type: "unpack", trail: view.trip.trail })) {
          client.haptic("win")
          if (!client.current.view.preview) await choose("find", view.trip.trail)
        }
        return
      case "hug":
        if (await client.hug() && !destroyed && ctx.seat === client.current.seat) celebrate()
        return
      case "handoff":
        if (ctx.mode === "local") client.handoff()
        return
      case "dates":
      case "doodle":
      case "games":
        client.open(action)
        return
    }
  }

  async function click(event: MouseEvent): Promise<void> {
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button[data-apt]") : null
    if (destroyed || sending || !target?.dataset.apt || !shell.contains(target)) return
    const currentScreen = ui
    sending = true
    try {
      await activate(target.dataset.apt, Number(target.dataset.index))
    } finally {
      if (ui === currentScreen) {
        sending = false
        render()
      }
    }
  }

  shell.addEventListener("click", click)
  render()
  return {
    update,
    destroy() {
      destroyed = true
      clearTimeout(celebration)
      clearTimeout(countdown)
      shell.removeEventListener("click", click)
      shell.remove()
    },
  }
}
