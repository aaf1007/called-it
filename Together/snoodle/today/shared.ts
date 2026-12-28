import {art} from "../art.ts"
import type {View} from "../apartment/server.ts"
import {homeScene} from "../apartment/view.ts"
import {other, safe, type Mounted, type Pair} from "../core.ts"
import type {Screen} from "../life/home.ts"
import {button, icon, mounted, type UI} from "../ui/design.ts"

// The drawings take dog, then cat. The apartment stores outfits by partner.
export function animalLooks({characters, looks}: Screen): Pair<number> {
  return characters[0] === 0 ? looks : [looks[1], looks[0]]
}

export function top(s: Screen, heading = "", tools = ""): string {
  const {streak} = s.plan
  const brand = heading ? '<h1>' + safe(heading) + '</h1>' : '<span class="sn-brand">snoodle</span>'
  return '<header class="today-top">' + brand + '<div class="today-wallet">' +
    button("streak", '<span>' + art("flame") + streak + '</span>', "today-fire",
      "View our " + streak + " day streak") +
    button("closet", '<span>' + art("heart") + s.hearts + '</span>', "today-hearts",
      s.hearts + " shared hearts · Closet") + '</div>' + tools + '</header>'
}

export const back = () => button("back", icon("close"), "sn-circle today-back", "Back")
export const checkmark = () => '<i class="today-check">' + icon("yes") + '</i>'

export function room(s: Screen): string {
  const view = s.features.apartment as View
  return homeScene({...s, view})
}

export function sheet(s: Screen, step: string, image: string, content: string): string {
  return '<div class="today-overlay" data-step="' + step + '">' +
    '<div class="today-background" aria-hidden="true" inert>' + top(s) + room(s) + '</div>' +
    '<section class="today-sheet">' + back() + art(image, "today-stamp") + content + '</section></div>'
}

export interface Page {
  render(screen: Screen): string
  activate?(id: string, screen: Screen): void | Promise<unknown>
}

// Keep local choices through a partner's updates. A different player or day
// always starts a fresh turn, even if the shell reuses the same mount.
export function show(root: HTMLElement, ui: UI, page: (initial: Screen) => Page): Mounted {
  const shell = root.ownerDocument.createElement("div")
  shell.className = "sn-today"
  root.replaceChildren(shell)
  let current: Page | undefined
  let identity = ""
  let previous = ""
  let disposed = false

  function draw() {
    if (disposed) return
    const s = ui.session.screen
    if (!s) {
      shell.replaceChildren()
      previous = ""
      current = undefined
      return
    }
    const key = [ui.session.home, s.seat, s.day].join("/")
    if (!current || key !== identity) {
      current = page(s)
      identity = key
      root.scrollTop = 0
    }
    const html = current.render(s)
    if (html === previous) return
    previous = html
    const focused = shell.querySelector<HTMLButtonElement>("button:focus")?.dataset.sn
    const step = shell.firstElementChild?.getAttribute("data-step")
    shell.innerHTML = html
    if (step !== shell.firstElementChild?.getAttribute("data-step")) {
      root.scrollTop = 0
      const heading = shell.querySelector("h1")
      if (focused && heading) {
        heading.tabIndex = -1
        heading.focus({preventScroll:true})
      }
    } else if (focused) {
      const target = focused.startsWith("prefer/") ? "personalize" : focused
      Array.from(shell.querySelectorAll<HTMLButtonElement>("button[data-sn]"))
        .find(b => b.dataset.sn === target)?.focus({preventScroll:true})
    }
  }

  async function activate(id: string) {
    const s = ui.session.screen
    if (!s || !current) return
    const active = current
    switch (id) {
      case "apartment": case "settings": case "inbox": case "journey": case "closet": case "streak":
        return ui.open(id)
      case "quick": case "question": case "chest": case "overnight":
        return ui.open("daily", id)
      case "note": return ui.open("notes", "today")
      case "back": return ui.back()
      case "handoff": if (s.mode === "local") ui.handoff(); return
      case "hug":
        if (await ui.session.send("mail", {type:"hug"}) && !disposed && current === active) {
          ui.device.haptic("win")
          ui.toast("Hug sent to " + s.names[other(s.seat)] + "!")
        }
        return
      default:
        await active.activate?.(id, s)
        draw()
    }
  }

  return mounted(shell, draw, activate, ui.warning, () => {
    disposed = true
    shell.remove()
  })
}
