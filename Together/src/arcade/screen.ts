import type { GameScreen, Player, ScreenContext } from "../game.ts"
import { button, element } from "../ui.ts"
import { confetti, face, heart, mascot } from "./paint.ts"
import type { Brush } from "./paint.ts"
import { fps, players } from "./session.ts"
import type { Clock, Command, Pair } from "./session.ts"

interface Guide<View extends Clock> {
  kind: "climb" | "crossing"
  destination: string
  rules: string[]
  routes?: {
    choices: readonly { name: string; detail: string }[]
    current: (v: View) => number
  }
  title: (v: View) => string
  counter: (v: View) => string
  hint: (v: View) => string
  help: (v: View, id: Player) => string | undefined
  result: (v: View) => string
  feedback: (v: View, previous: View) => "success" | "miss" | undefined
  interpolate: (from: View, to: View, t: number) => View
  draw: (c: Brush, height: number, v: View, time: number, dt: number) => void
}

function elapsed(frame: number): string {
  const seconds = Math.floor(frame / fps)
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
}

function portrait(id: Player) {
  const icon = element("canvas", "arcade-pet")
  icon.setAttribute("aria-hidden", "true")
  icon.width = 96
  icon.height = 80
  const c = icon.getContext("2d")!
  c.lineCap = c.lineJoin = "round"
  c.translate(48, 45)
  c.scale(2, 2)
  face(c, id, "focus", 1)
  return icon
}

function medal() {
  const icon = element("canvas", "arcade-medal")
  icon.setAttribute("aria-hidden", "true")
  icon.width = 288
  icon.height = 122
  const c = icon.getContext("2d")!
  c.lineCap = c.lineJoin = "round"
  c.scale(2, 2)
  mascot(c, { x: 39, y: 56, player: 0, mood: "happy", time: 3, scale: 1.2, jump: 0.8 })
  mascot(c, { x: 105, y: 56, player: 1, mood: "happy", time: 3, scale: 1.2, facing: -1, jump: 0.8 })
  heart(c, 72, 13, 1.2)
  return icon
}

function arrow(degrees: number) {
  const icon = element("span", "arcade-arrow")
  icon.setAttribute("aria-hidden", "true")
  icon.style.transform = "rotate(" + degrees + "deg)"
  return icon
}

function label(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text
}

function control(className: string, send: () => void) {
  const b = element("button", className)
  b.type = "button"
  // Fire on contact. Independent pointers can land on both pads in the same
  // frame. Keep keyboard and assistive-technology clicks working as well.
  b.addEventListener("pointerdown", event => {
    if (event.button !== 0 || b.disabled) return
    event.preventDefault()
    if (event.isTrusted) b.setPointerCapture(event.pointerId)
    b.classList.add("arcade-pressed")
    send()
  })
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    b.addEventListener(event, () => b.classList.remove("arcade-pressed"))
  }
  b.addEventListener("click", event => {
    if (event.detail === 0) send()
  })
  return b
}

export function mountArcade<View extends Clock>(
  root: HTMLElement, context: ScreenContext, guide: Guide<View>,
): GameScreen<View> {
  const { kind, routes } = guide
  const section = element("section", "arcade arcade-" + kind)
  const play = element("div", "arcade-play")
  const hud = element("div", "arcade-hud")
  const title = element("strong", "arcade-location")
  const score = element("span", "arcade-score")
  const timer = element("span", "arcade-clock")
  const pause = () => context.send({ type: "pause" })
  const help = button("?", pause, "arcade-how")
  help.setAttribute("aria-label", "How to play and restart")
  const routeName = element("span", "arcade-route-name")
  const picker = routes && button("", pause, "arcade-picker")
  if (picker) {
    picker.setAttribute("aria-haspopup", "dialog")
    title.id = "arcade-zone"
    picker.setAttribute("aria-describedby", title.id)
    picker.append(routeName, title)
    hud.append(picker)
  } else {
    hud.append(title)
  }
  hud.append(score, timer, help)

  const board = element("div", "arcade-board")
  const canvas = element("canvas", "arcade-scene")
  canvas.setAttribute("role", "img")
  canvas.setAttribute("aria-label", guide.destination)
  const brush = canvas.getContext("2d", { alpha: false })
  if (!brush) {
    section.append(element("p", "", "This browser couldn’t draw the game."), button("Leave game", context.leave))
    root.replaceChildren(section)
    return { update() {}, destroy() { section.remove() } }
  }
  const hint = element("div", "arcade-hint")
  hint.setAttribute("aria-live", "polite")
  const pads = element("div", "arcade-pads")
  const dialog = element("div", "arcade-overlay")
  dialog.hidden = true
  const panel = element("div", "arcade-card")
  panel.setAttribute("role", "dialog")
  dialog.append(panel)
  board.append(canvas)
  play.append(hud, board, hint, pads)
  section.append(play, dialog)
  root.replaceChildren(section)

  let state: View | undefined
  let from: View | undefined
  let received = 0
  let wonAt = 0
  let ended = false
  let job = 0
  let blurCheck = 0
  let lastTime = 0
  let ambient = 1
  let height = 0
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
  const side: readonly Player[] = context.seat === "shared" ? players : [context.seat]

  function send(id: Player, command: Command) {
    if (!state || ended || play.inert) return
    context.haptic("tap")
    if (command === "assist") context.send({ type: "assist", player: id })
    else context.send({ type: "move", player: id, dir: command })
  }

  const keys: Pair<Record<string, Command>> = [
    { KeyA: -1, KeyW: 0, KeyD: 1, KeyS: "assist" },
    { ArrowLeft: -1, ArrowUp: 0, ArrowDown: 0, ArrowRight: 1, Space: "assist" },
  ]
  const controls = side.map(id => {
    const name = context.names[id]
    const pad = element("div", "arcade-pad arcade-p" + id)
    const assist = control("arcade-assist", () => send(id, "assist"))
    const badge = element("span", "arcade-name", name)
    const shortcuts = (command: Command) => Object.entries(keys[id])
      .filter(([, value]) => value === command).map(([code]) => code.replace(/^Key/, "")).join(" ")
    const directions = [-1, 0, 1] as const
    const moves = id === 0 ? directions.map(shortcuts).join(" ") : "Arrow keys"
    const helpKey = shortcuts("assist")
    const shortcut = element("kbd", "arcade-keys", moves)
    shortcut.setAttribute("aria-hidden", "true")
    assist.setAttribute("aria-keyshortcuts", helpKey)
    assist.append(portrait(id), badge, shortcut)
    pad.append(assist)
    for (const dir of directions) {
      const b = control("arcade-move", () => send(id, dir))
      const way = dir ? (dir < 0 ? "left" : "right") : "forward"
      const degrees = kind === "climb" ? dir * 45 : dir === 0 && id === 1 ? 180 : dir * 90
      const verb = kind === "climb" ? "Jump " : "Hop "
      b.setAttribute("aria-label", name + " · " + verb + (kind === "climb" && !dir ? "straight up" : way))
      b.setAttribute("aria-keyshortcuts", shortcuts(dir))
      b.append(arrow(degrees))
      pad.append(b)
    }
    pads.append(pad)
    return (view: View) => {
      const action = guide.help(view, id)
      if (assist.disabled !== !action) {
        assist.disabled = !action
        assist.classList.remove("arcade-pressed")
      }
      label(badge, action ?? name)
      label(shortcut, action ? helpKey : moves)
      const text = action ? name + " · " + action : name
      if (assist.getAttribute("aria-label") !== text) assist.setAttribute("aria-label", text)
    }
  })

  function showPanel(v: View) {
    const won = v.status === "won"
    dialog.hidden = !won && v.status !== "paused"
    play.inert = !dialog.hidden
    if (dialog.hidden) {
      panel.replaceChildren()
      return
    }
    function restart(route?: number) {
      const start = () => context.send({ type: "restart", route })
      if (won || v.frame === 0) return start()
      const title = route !== undefined && routes
        ? "Start " + routes.choices[route].name + "?" : "Restart this run?"
      const keep = button("Keep playing", () => context.send({ type: "resume" }), "arcade-primary")
      panel.setAttribute("aria-label", title)
      panel.replaceChildren(element("h2", "", title),
        element("p", "", "Both players will lose their progress in this run."),
        keep, button("Restart for both", start, "arcade-secondary"))
      keep.focus({ preventScroll: true })
    }
    const headline = won ? guide.destination : "How to play"
    panel.setAttribute("aria-label", headline)
    const heading = element("div")
    heading.append(element("h2", "", headline))
    if (routes) heading.append(element("strong", "arcade-current", routes.choices[routes.current(v)].name))
    const again = button(won ? "Play again" : "Resume", () => {
      context.send({ type: won ? "restart" : "resume" })
    }, "arcade-primary")
    const secondary = button(won ? "Leave game" : "Start over", () => {
      if (won) context.leave()
      else restart()
    }, "arcade-secondary")
    if (won) {
      panel.replaceChildren(medal(), heading, element("p", "", guide.result(v)),
        element("strong", "arcade-total", elapsed(v.frame)), again, secondary)
    } else {
      const rules = guide.rules.map(text => element("p", "", text))
      panel.replaceChildren(heading, ...rules, again, secondary)
    }
    if (routes) {
      const paths = element("div", "arcade-paths")
      paths.append(element("strong", "", "Start a different route"))
      routes.choices.forEach(({ name, detail }, route) => {
        if (route === routes.current(v)) return
        const start = button(name, () => restart(route), "arcade-path")
        start.setAttribute("aria-label", "Start " + name)
        start.setAttribute("aria-description", detail)
        start.append(element("small", "", detail))
        paths.append(start)
      })
      panel.append(paths)
    }
    again.focus({ preventScroll: true })
  }

  function draw(dt: number) {
    if (!state || !height || !brush || ended) return
    brush.setTransform(canvas.width / 360, 0, 0, canvas.height / height, 0, 0)
    brush.lineCap = brush.lineJoin = "round"
    const now = performance.now()
    const fraction = (now - received) / 30
    const frame = from && fraction < 1 ? guide.interpolate(from, state, fraction) : state
    guide.draw(brush, height, frame, ambient, dt)
    if (wonAt) {
      const age = (now - wonAt) / 950
      confetti(brush, 101, height / 2, age, 111)
      confetti(brush, 259, height / 2, age - 0.14, 111)
    }
  }

  function resize() {
    const w = board.clientWidth
    const h = board.clientHeight
    if (!w || !h) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2.5)
    height = Math.max(kind === "climb" ? 315 : 410, h / w * 360)
    const width = h / height * 360
    canvas.style.width = width + "px"
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(h * ratio)
    draw(0)
  }

  function animate(now: number) {
    job = requestAnimationFrame(animate)
    if (!state || !dialog.hidden || document.hidden || section.closest("[inert]")) return
    if (wonAt && now - wonAt >= 1100) {
      wonAt = 0
      showPanel(state)
      return
    }
    if (now - lastTime < 14) return
    if (state.status === "ready" && (reduce.matches || now - lastTime < 32)) return
    const dt = Math.min(0.07, (now - lastTime) / 1000)
    lastTime = now
    if (!reduce.matches) ambient += dt
    draw(dt)
  }

  function keyboard(event: KeyboardEvent) {
    if (ended || event.altKey || event.metaKey || event.ctrlKey || section.closest("[inert]") || !dialog.hidden) return
    if (event.code === "Space" && event.target instanceof HTMLButtonElement) return
    for (const id of players) {
      const command = keys[id][event.code]
      if (command === undefined) continue
      event.preventDefault()
      if (!event.repeat) send(side.length === 1 ? side[0] : id, command)
      return
    }
  }

  function onBlur() {
    section.querySelectorAll(".arcade-pressed").forEach(b => b.classList.remove("arcade-pressed"))
    // Blur can precede visibilitychange. Give the shell's native cover
    // priority so returning from the background only requires one resume.
    window.clearTimeout(blurCheck)
    blurCheck = window.setTimeout(() => {
      if (state?.status === "playing" && !document.hasFocus() && !document.hidden && !section.closest("[inert]")) {
        context.send({ type: "pause" })
      }
    }, 100)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(board)
  resize()
  window.addEventListener("keydown", keyboard)
  window.addEventListener("blur", onBlur)
  job = requestAnimationFrame(animate)

  return {
    update(v) {
      if (ended) return
      const previous = state
      state = v
      // Smooth normal 24–30 Hz guest snapshots. A reconnect, reset, or direct
      // input acknowledgement should appear immediately without prediction.
      received = performance.now()
      const gap = previous ? v.frame - previous.frame : 0
      from = context.seat === 1 && previous?.status === "playing" && v.status === "playing"
        && gap >= 2 && gap <= 5 ? previous : undefined
      if (previous && v.frame >= previous.frame && v.status !== "ready") {
        const style = v.status === "won" && previous.status !== "won" ? "success" : guide.feedback(v, previous)
        if (style) context.haptic(style)
      }
      label(title, guide.title(v))
      if (routes && picker && (!previous || routes.current(previous) !== routes.current(v))) {
        const name = routes.choices[routes.current(v)].name
        label(routeName, name)
        picker.setAttribute("aria-label", "Choose route · " + name)
      }
      label(score, guide.counter(v))
      label(timer, elapsed(v.frame))
      label(hint, guide.hint(v))
      for (const update of controls) update(v)
      if (v.status !== previous?.status) {
        if (v.status === "won" && previous && !reduce.matches) {
          wonAt = received
          play.inert = true
        } else {
          wonAt = 0
          showPanel(v)
        }
        draw(0)
      }
    },
    destroy() {
      ended = true
      cancelAnimationFrame(job)
      window.clearTimeout(blurCheck)
      observer.disconnect()
      window.removeEventListener("keydown", keyboard)
      window.removeEventListener("blur", onBlur)
      section.remove()
    },
  }
}
