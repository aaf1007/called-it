import type { GameScreen, ScreenContext } from "../game.ts"
import { button, element } from "../ui.ts"
import type { LightsView } from "./lights.ts"
import { bud, firefly, flower, layout, pad, pointer, ring, trails, twilight, type Spot } from "./lights-art.ts"

const symbols = {
  undo: '<path d="M9 4 3 10l6 6M4 10h10c8 0 8 11 .5 11H9"/>',
  hint: '<path d="m13 2 1.8 6.3L21 10l-6.2 2L13 18l-2-6L5 10l6-1.7ZM5 15v6m-3-3h6"/>',
  retry: '<path d="M20 11a8.2 8.2 0 1 1-2-5l2 2m0-6v6h-6"/>',
  next: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
}
const colors = ["Gold", "Lavender"]
const directions: Record<number, string> = { [-5]: "up", 5: "down", [-1]: "left", 1: "right" }
const arrowSteps = new Map([["ArrowUp", -5], ["ArrowDown", 5], ["ArrowLeft", -1], ["ArrowRight", 1]])

function drawing(markup: string, className: string, box = "-35 -35 70 70"): SVGSVGElement {
  const node = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  node.setAttribute("viewBox", box)
  node.setAttribute("aria-hidden", "true")
  node.setAttribute("class", className)
  if (box === "0 0 400 560") node.setAttribute("preserveAspectRatio", "none")
  node.innerHTML = markup
  return node
}

function action(label: string, icon: keyof typeof symbols, send: () => void): HTMLButtonElement {
  const control = button(label, send, "gp-tool")
  control.prepend(drawing(symbols[icon], "gp-icon", "0 0 24 24"))
  return control
}

function place(node: HTMLElement, spot: Spot, size: number): void {
  node.style.left = spot.x / 4 + "%"
  node.style.top = spot.y / 5.6 + "%"
  node.style.width = size / 4 + "%"
}

function target(view: LightsView, i: number): string {
  if (view.flies.includes(i)) return "your partner"
  switch (view.pond[i]) {
    case "*": return "pink bud"
    case "s": return "sun bud"
    case "m": return "moon bud"
    default: return "leaf"
  }
}

function guide(view: LightsView, mine: boolean): string {
  if (!mine && (view.phase === "blocked" || view.hint === "undo")) return "Your partner can undo a hop or retry."
  if (!mine && view.hint === null) return "Plan your next hop while your partner moves."
  if (view.phase === "blocked" || view.hint === "undo") return "No path left. Undo a hop or retry this garden."
  if (view.hint !== null) {
    const direction = directions[view.hint - view.flies[view.turn]]
    return "Fly " + direction + " to " + (view.flies.includes(view.hint) ? "your partner." : "the " + target(view, view.hint) + ".")
  }
  if (view.moves.includes(view.flies[1 - view.turn])) return "Tap your partner’s ring to meet!"
  const left = [...view.pond].filter((tile, i) => "*sm".includes(tile) && !(view.closed & (1 << i)) && !view.flies.includes(i))
  if (!left.length) return "All in bloom! Find a path to each other."
  if (left.some(tile => tile !== "*")) return "Gold opens suns. Lavender opens moons."
  if (view.level === 1 && view.hops === 0) return "Tap a ring. Open both buds, then meet."
  return "Use pads once. Open every bud, then meet."
}

export function mountLights(root: HTMLElement, context: ScreenContext): GameScreen<LightsView> {
  const section = element("section", "gp")
  const game = element("div", "gp-game")
  const board = element("div", "gp-board")
  const sky = drawing("", "gp-sky", "0 0 400 560")
  const lines = drawing("", "gp-paths", "0 0 400 560")
  const cells = element("div", "gp-cells")
  cells.setAttribute("role", "group")
  cells.setAttribute("aria-label", "Garden paths")
  const bugs = [0, 1].map(id => {
    const fly = element("div", "gp-fly gp-fly-" + id)
    fly.append(drawing(firefly(!!id), "gp-pet"))
    return fly
  })
  const heart = drawing('<path d="M0 10C-17-1-10-15 0-6 10-15 17-1 0 10Z" fill="#ff89aa" stroke="#fff6d6" stroke-width="2.2"/>', "gp-heart", "-14 -14 28 28")
  bugs[0].append(heart)
  const header = element("div", "gp-header")
  const level = element("span", "gp-level")
  const name = element("h1", "gp-name")
  const garden = element("div", "gp-garden")
  garden.append(level, name)
  const blooms = element("span", "gp-blooms")
  const score = element("span")
  blooms.append(drawing(flower("*"), "gp-flower", "-24 -24 48 48"), score)
  const help = button("?", () => explain(false), "gp-help")
  help.setAttribute("aria-label", "How to play Glow Patrol")
  header.append(garden, blooms, help)
  board.append(sky, lines, header, cells, ...bugs)

  const controls = element("div", "gp-controls")
  const status = element("div", "gp-status")
  status.tabIndex = -1
  status.setAttribute("role", "status")
  status.setAttribute("aria-atomic", "true")
  const title = element("div", "gp-title")
  const message = element("p", "gp-message")
  const progress = element("span", "gp-reader")
  status.append(title, message, progress)
  const bar = element("div", "gp-bar")
  const undo = action("Undo", "undo", () => send("undo"))
  const hint = action("Hint", "hint", () => send("hint"))
  const retry = action("Retry", "retry", () => current.hops > 2 ? explain(true) : send("retry"))
  const forward = button("", () => send(current.level === current.count ? "again" : "next"), "gp-forward")
  bar.append(undo, hint, retry)
  controls.append(status, bar, forward)
  game.append(board, controls)

  const shade = element("div", "gp-shade")
  shade.hidden = true
  const card = element("div", "gp-card")
  card.setAttribute("role", "dialog")
  card.setAttribute("aria-modal", "true")
  shade.append(card)
  section.append(game, shade)
  root.replaceChildren(section)

  let current: LightsView
  let grid: ReturnType<typeof layout>
  const pads = new Map<number, HTMLButtonElement>()
  let returnTo: HTMLButtonElement

  function send(type: string, to?: number): void {
    context.send({ type, token: current.token, to })
  }

  function closeCard(): void {
    game.inert = false
    shade.hidden = true
    returnTo?.focus({ preventScroll: true })
  }

  function explain(reset: boolean): void {
    returnTo = reset ? retry : help
    const heading = reset ? "Retry this garden?" : "Meet in the flowers"
    card.setAttribute("aria-label", heading)
    const resume = button(reset ? "Keep playing" : "Got it", closeCard, "gp-forward")
    card.replaceChildren(element("h2", "", heading))
    if (reset) {
      card.append(element("p", "", "You’ll both go back to the start of " + current.name + "."),
        button("Retry garden", () => { closeCard(); send("retry") }, "gp-tool"))
    } else {
      const rules = [
        [firefly(false), "Gold has round wings. Lavender wears a star. Take turns tapping a ring to move one step."],
        [bud("*"), "Land on buds to open them. Pink buds open for either of you. Pads close when you leave."],
        [bud("s"), "Only Gold can open sun buds. Only Lavender can open moon buds."],
        [firefly(true), "When every bud is open, land on your partner’s pad. Use Undo if you get stuck."],
      ]
      for (const [art, rule] of rules) {
        const row = element("p", "gp-rule", rule)
        row.prepend(drawing(art, "gp-sample"))
        card.append(row)
      }
    }
    card.append(resume)
    game.inert = true
    shade.hidden = false
    resume.focus({ preventScroll: true })
  }

  function plant(view: LightsView): void {
    grid = layout(view.pond)
    sky.innerHTML = twilight(view.level)
    level.textContent = "Garden " + view.level + " of " + view.count
    name.textContent = view.name
    cells.replaceChildren()
    pads.clear()
    for (const [i, spot] of grid.spots) {
      const cell = button("", () => send("move", i), "gp-pad")
      place(cell, spot, grid.size)
      cell.append(drawing(ring, "gp-ring"), drawing("", "gp-leaf"), drawing(pointer, "gp-pointer"))
      pads.set(i, cell)
      cells.append(cell)
    }
  }

  function paint(view: LightsView, mine: boolean): number {
    const { flies, turn, moves, closed } = view
    const from = flies[turn]
    let opened = 0
    lines.innerHTML = trails(grid.spots, closed, from, moves)
    for (const [i, cell] of pads) {
      const spent = !!(closed & (1 << i))
      const occupied = flies.includes(i)
      const legal = moves.includes(i)
      const tile = view.pond[i]
      const blooming = (spent || occupied) && tile !== "."
      if (blooming) opened++
      const state = spent ? "spent" : occupied ? "occupied" : "ready"
      if (cell.dataset.state !== state) {
        cell.dataset.state = state
        cell.children[1].innerHTML = pad(tile, spent, occupied)
      }
      cell.disabled = !mine || !legal
      cell.classList.toggle("gp-open", legal)
      cell.classList.toggle("gp-suggest", view.hint === i)
      const label = occupied ? colors[flies.indexOf(i)] : blooming ? "Open flower" : spent ? "Used pad" : target(view, i)
      const move = legal ? "Fly " + colors[turn] + " " + directions[i - from] + " to " + target(view, i) : label
      cell.setAttribute("aria-label", (view.hint === i ? "Hint. " : "") + move +
        ", row " + (Math.floor(i / 5) + 1) + ", column " + (i % 5 + 1))
    }
    bugs.forEach((bug, i) => {
      const spot = grid.spots.get(flies[i])!
      place(bug, spot, grid.size)
      bug.classList.toggle("gp-active", i === turn && view.phase !== "won")
    })
    return opened
  }

  section.addEventListener("keydown", event => {
    if (!shade.hidden) {
      if (event.key === "Escape") closeCard()
      if (event.key === "Tab") {
        const buttons = [...card.querySelectorAll("button")]
        const index = buttons.findIndex(b => b === document.activeElement)
        buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus()
        event.preventDefault()
      }
      return
    }
    if (event.altKey || event.metaKey || event.ctrlKey || event.repeat) return
    const step = arrowSteps.get(event.key)
    if (!step) return
    event.preventDefault()
    const cell = pads.get(current.flies[current.turn] + step)
    if (cell && !cell.disabled) cell.focus()
  })

  return {
    update(view) {
      if (current?.token === view.token) return
      const last = current
      current = view
      const changed = !last || last.level !== view.level
      const mine = context.seat === "shared" || context.seat === view.turn
      const won = view.phase === "won"
      const final = view.level === view.count
      if (!shade.hidden && (changed || returnTo === retry)) closeCard()
      const focused = document.activeElement
      const focusedButton = focused instanceof HTMLButtonElement && game.contains(focused) ? focused : null
      if (changed) plant(view)
      game.dataset.turn = String(view.turn)
      game.classList.toggle("gp-won", won)
      const opened = paint(view, mine)
      const total = [...view.pond].filter(tile => "*sm".includes(tile)).length
      score.textContent = opened + " / " + total
      progress.textContent = " " + opened + " of " + total + " flowers open."
      title.replaceChildren()
      if (won) {
        title.textContent = final ? view.count + " gardens in bloom!" : "Together again!"
        message.textContent = total + " flowers · " + view.hops + " hops"
        forward.replaceChildren(document.createTextNode(final ? "Play again" : "Next garden"), drawing(symbols.next, "gp-icon", "0 0 24 24"))
      } else {
        const whose = context.seat === view.turn ? "Your" : context.names[view.turn] + "’s"
        title.append(element("span", "gp-person", whose), " move ", element("span", "gp-color", colors[view.turn]))
        message.textContent = guide(view, mine)
      }
      bar.hidden = won
      forward.hidden = !won
      undo.disabled = retry.disabled = !mine || !view.hops
      hint.disabled = !mine || view.hint !== null || view.phase !== "playing"
      undo.classList.toggle("gp-needed", view.phase === "blocked" || view.hint === "undo")
      if (focused === status || focusedButton && (focusedButton.disabled || !focusedButton.isConnected || focusedButton === forward || won)) {
        const next = won ? forward : view.phase === "blocked" || view.hint === "undo" ? undo : pads.get(view.hint ?? view.moves[0])
        const destination = next && !next.disabled ? next : status
        destination.focus({ preventScroll: true })
      }
      if (last && !changed && view.hops > last.hops) {
        const tile = view.pond[view.flies[last.turn]]
        context.haptic(won || tile !== "." ? "success" : view.phase === "blocked" ? "miss" : "tap")
      } else if (last) context.haptic("tap")
    },
    destroy() { section.remove() },
  }
}
