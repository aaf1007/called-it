import { other, type Client, type Mounted } from "../core.ts"
import { drawingTip, lines } from "./artwork.ts"
import type { Point } from "./ink.ts"
import { penQueue } from "./pen.ts"
import { controls, desk, fridge, invitation, previousPicture, prompt } from "./screens.ts"
import type { View } from "./server.ts"
import "./doodle.css"

function point(event: PointerEvent, pad: SVGSVGElement): Point {
  const box = pad.getBoundingClientRect()
  const unit = (value: number) => Math.min(1, Math.max(0, Math.round(value * 1000) / 1000))
  return [unit((event.clientX - box.left) / box.width), unit((event.clientY - box.top) / box.height)]
}

export function mount(root: HTMLElement, client: Client<View>): Mounted {
  const container = document.createElement("div")
  container.className = "sn-doodle"
  root.replaceChildren(container)
  let seat = client.current.seat
  let session = client.current.view.session
  let pen = seat ? 0 : 2
  let confirmation: number | null = null
  let hint: string | null = null
  let busy = false
  let destroyed = false
  let pad: SVGSVGElement | null = null
  let layoutKey = ""
  let panelKey = ""
  let inkKey = ""
  let queue = penQueue(client, update)

  const button = (name: string) => container.querySelector<HTMLButtonElement>(`[data-doodle-action="${name}"]`)
  const disable = (name: string, value: boolean) => {
    const element = button(name)
    if (element) element.disabled = value
  }
  const lift = () => queue.lift()
  const pause = () => {
    if (document.hidden) lift()
  }

  function showPreview(): void {
    if (!pad) return
    const mine = client.current.view.active[seat]
    pad.querySelector(".preview")!.innerHTML = lines(queue.busy() ? queue.preview() : mine ? [mine] : [])
  }

  function tools(): void {
    const v = client.current.view
    const writing = queue.busy() || !!v.active[seat]
    const pending = busy || writing
    disable("invite", pending || confirmation !== null || !!v.invite)
    disable("stamp", pending || !v.room)
    disable("undo", pending || !v.canUndo)
    disable("redo", pending || !v.canRedo)
    disable("pass", pending || !v.canPass)
    disable("frame", pending || !v.canFrame)
    disable("leave", pending)
    disable("handoff", pending)
    disable("join", pending)
    disable("confirm", pending)
    disable("decline", pending)
    for (const chip of container.querySelectorAll<HTMLButtonElement>("[data-pen]")) {
      chip.setAttribute("aria-pressed", String(Number(chip.dataset.pen) === pen))
    }
  }

  function update(): void {
    if (destroyed) return
    const s = client.current
    const v = s.view
    if (seat !== s.seat || session !== v.session) {
      queue.destroy()
      if (seat !== s.seat) pen = s.seat ? 0 : 2
      seat = s.seat
      session = v.session
      queue = penQueue(client, update)
      confirmation = null
      hint = null
      pad = null
      layoutKey = panelKey = inkKey = ""
      root.scrollTop = 0
    }
    if (v.invite || confirmation !== v.revision) confirmation = null
    if (v.waitingPicture !== undefined && v.waitingPicture < v.paper) {
      const key = "reveal-" + v.waitingPicture
      if (key !== layoutKey) {
        layoutKey = key
        container.innerHTML = previousPicture(s)
      }
      return
    }
    const studio = v.phase === "live" || (v.phase === "turn" && v.turn === seat)
    const signature = [s.names, s.characters, s.looks, session, seat]
    if (!studio) {
      const key = JSON.stringify([...signature, v.invite, hint !== null, v.hint, v.sent, v.onFridge, v.waitingPicture])
      if (key !== layoutKey) {
        layoutKey = key
        container.innerHTML = fridge(s, hint)
      }
      return
    }
    // Recover when opening this paper. A poll alone must never interrupt a
    // pen still in use on another device signed in as the same artist.
    if (!pad) queue.recover()

    // A remote stroke, hint, or invitation must not replace the SVG that holds pointer capture.
    const key = JSON.stringify(signature)
    if (!pad || (layoutKey !== key && !queue.busy())) {
      layoutKey = key
      panelKey = inkKey = ""
      container.innerHTML = desk(s)
      pad = container.querySelector<SVGSVGElement>(".pad")!
      bindPad(pad)
    }
    const ink = JSON.stringify(v.drawing)
    if (ink !== inkKey) {
      inkKey = ink
      pad.querySelector(".ink")!.innerHTML = lines(v.drawing)
    }
    const theirs = v.active[other(seat)]
    pad.querySelector(".peer")!.innerHTML = theirs ? lines([theirs]) + drawingTip(theirs) : ""
    showPreview()
    const label = container.querySelector<HTMLElement>(".prompt span")!
    const text = prompt(s)
    if (label.textContent !== text) label.textContent = text
    const invite = confirmation !== null || !!v.invite
    const nextPanel = JSON.stringify([
      invite,
      v.invite,
      v.stamp,
      v.canFrame,
      v.canPass,
      v.room === 0,
      v.onFridge,
      v.hasDraft,
      invite && v.revision,
    ])
    if (panelKey !== nextPanel) {
      panelKey = nextPanel
      const panel = container.querySelector<HTMLElement>(".panel")!
      panel.innerHTML = invite ? invitation(s, confirmation !== null) : controls(s)
    }
    tools()
  }

  function bindPad(surface: SVGSVGElement): void {
    surface.onpointerdown = (event) => {
      const v = client.current.view
      if (busy || v.invite || confirmation !== null || event.button !== 0 || !event.isPrimary) return
      event.preventDefault()
      if (!queue.start(event.pointerId, pen, point(event, surface))) {
        if (!v.room) client.toast(prompt(client.current))
        return
      }
      surface.setPointerCapture(event.pointerId)
      showPreview()
      tools()
    }
    surface.onpointermove = (event) => {
      if (!queue.held(event.pointerId)) return
      if (queue.move(event.pointerId, point(event, surface))) showPreview()
    }
    const end = (event: PointerEvent) => {
      if (!queue.held(event.pointerId)) return
      if (event.type === "pointerup") queue.move(event.pointerId, point(event, surface))
      queue.end(event.pointerId)
      showPreview()
    }
    surface.onpointerup = end
    surface.onpointercancel = end
    surface.onlostpointercapture = end
  }

  async function send(type: string, extra = {}): Promise<void> {
    if (busy || destroyed || queue.busy()) return
    const { mode, view, seat: from } = client.current
    busy = true
    if (pad) tools()
    try {
      const ok = await client.send({ type, session: view.session, revision: view.revision, ...extra })
      if (!ok || destroyed || client.current.seat !== from) return
      confirmation = null
      if (type === "hint") hint = null
      if (type === "frame") client.haptic("win")
      if (type === "review") root.scrollTop = 0
      if (type === "send") client.toast("Sent in a sealed envelope.")
      if (mode === "local" && ["pass", "leave", "invite"].includes(type)) client.handoff()
    } finally {
      busy = false
      update()
    }
  }

  function click(event: MouseEvent): void {
    if (busy || !(event.target instanceof Element)) return
    const target = event.target.closest<HTMLButtonElement>("[data-doodle-action]")
    if (!target || target.disabled) return
    const action = target.dataset.doodleAction
    const v = client.current.view
    switch (action) {
      case "pen":
        pen = Number(target.dataset.pen)
        tools()
        return
      case "hint":
        hint = v.hint
        update()
        container.querySelector("input")?.focus()
        return
      case "cancel":
        confirmation = null
        hint = null
        update()
        return
      case "handoff":
        if (client.current.mode === "local") client.handoff()
        return
      case "invite":
        if (v.hasDraft || client.current.mode === "local") {
          confirmation = v.revision
          update()
          return
        }
        void send("invite", { share: false })
        return
      case "confirm":
        if (confirmation === v.revision) void send("invite", { share: v.hasDraft })
        return
      case "join":
      case "decline": {
        if (Number(target.dataset.revision) !== v.revision) return
        const id = Number(target.dataset.id)
        void send(action, action === "join" ? { id, share: v.hasDraft } : { id })
        return
      }
      case "stamp":
        void send("stamp", { stamp: v.stamp })
        return
      case "review":
      case "seen":
        void send("review", { paper: v.waitingPicture }).then(() => {
          if (action === "seen" && !destroyed && !client.current.view.waitingPicture) client.back()
        })
        return
      case "take":
      case "undo":
      case "redo":
      case "pass":
      case "frame":
      case "send":
      case "leave":
      case "another":
        void send(action)
        return
    }
  }

  container.addEventListener("click", click)
  document.addEventListener("visibilitychange", pause)
  window.addEventListener("blur", lift)
  window.addEventListener("pagehide", lift)
  container.addEventListener("input", (event) => {
    if (event.target instanceof HTMLInputElement) hint = event.target.value
  })
  container.addEventListener("submit", (event) => {
    event.preventDefault()
    if (hint !== null) void send("hint", { text: hint })
  })
  update()
  return {
    update,
    destroy() {
      destroyed = true
      document.removeEventListener("visibilitychange", pause)
      window.removeEventListener("blur", lift)
      window.removeEventListener("pagehide", lift)
      queue.lift()
      queue.destroy()
      container.remove()
    },
  }
}
