import { button, element, picture } from "../ui.ts"
import type { Action, Player, ScreenContext } from "../game.ts"
import type { ShowView } from "./model.ts"

export type Send = (action: Action) => void

export interface Stage {
  context: ScreenContext
  view: ShowView
  send: Send
  body: HTMLElement
  foot: HTMLElement
}

const drawings = {
  star: '<path fill="currentColor" d="m12 2 3 6.7 7 .9-5.1 5 1.3 7L12 18l-6.3 3.5 1.2-7-5-4.9L9 8.7Z"/>',
  heart: '<path fill="currentColor" d="M12 21Q1 13 2 8C3 2 10 2 12 7c2-5 9-5 10 1q1 5-10 13Z"/>',
  moon: '<path fill="currentColor" d="M18 19C10 24 2 19 2 11A10 10 0 0 1 14 2C6 10 15 18 22 13Q21 17 18 19Z"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="3.2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7c0-6 8-6 8 0v3m-4 4v3"/>',
  swap: '<path d="M4 8h15l-4-4m5 12H5l4 4"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  plate: '<ellipse cx="12" cy="12" rx="10" ry="8" fill="#FFFDF7"/><ellipse cx="12" cy="12" rx="6" ry="4.5" fill="#FFECA9"/>',
  box: '<path d="m2 9 5-5h10l5 5-2 11H4Z" fill="#FFD38B"/><path d="M2 9h20m-13 0v3h6V9"/>',
  bag: '<path d="M5 7h14l2 14H3Z" fill="#FFECA9"/><path d="M9 9V5a3 3 0 0 1 6 0v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  pencil: '<path d="m3 21 5-1 13-13-4-4L4 16Z" fill="#FFECA9"/><path d="m13 7 4 4M4 16l4 4"/>',
}
export type Icon = keyof typeof drawings

export function icon(name: Icon): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  svg.setAttribute("viewBox", "0 0 24 24")
  svg.setAttribute("aria-hidden", "true")
  svg.setAttribute("class", "ds-icon ds-" + name)
  svg.innerHTML = drawings[name]
  return svg
}

export function box(style: string, ...children: Node[]): HTMLDivElement {
  const node = element("div", style)
  node.append(...children)
  return node
}

export function title(text: string): HTMLHeadingElement {
  return element("h1", "ds-title", text)
}
export function copy(text: string): HTMLParagraphElement {
  return element("p", "ds-copy", text)
}
export function label(text: string): HTMLElement {
  return element("span", "ds-label", text)
}
export function big(text: string): HTMLElement {
  return element("strong", "ds-big", text)
}

export function actButton(text: string, onClick: () => void, style = "primary", symbol?: Icon): HTMLButtonElement {
  const control = button(text, onClick, "ds-btn ds-" + style)
  if (symbol) control.append(icon(symbol))
  return control
}

export function cta(stage: Stage, text: string, type: string, symbol: Icon = "arrow"): void {
  stage.foot.append(actButton(text, () => stage.send({ type }), "primary", symbol))
}

export function portrait(player: Player, text: string): HTMLElement {
  return box("ds-person ds-p" + player, picture(player ? "Cat" : "Dog", "ds-face"), element("span", "", text))
}

export function artStage(name: string, size: "hero" | "spot" | "tiny" = "spot"): HTMLElement {
  const scene = box("ds-art ds-" + size, picture(name, "ds-character"))
  if (size === "tiny") return scene
  const sparks = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  sparks.setAttribute("viewBox", "0 0 320 145")
  sparks.setAttribute("class", "ds-twinkle")
  sparks.setAttribute("aria-hidden", "true")
  sparks.innerHTML = `
    <g stroke="#292323" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3" fill="#FFE477">
      <path d="M39 28q0 12 10 13-10 2-11 13-1-11-10-13 10-2 11-13Z"/>
      <path d="M282 85q2 12 11 12-10 2-11 14-1-11-11-13 10-2 11-13Z"/>
      <path d="m49 104-13 3m15 4-8 7m227-81 6-11m1 16 11-5" fill="none"/>
      <circle cx="262" cy="118" r="3.2" fill="#ff8260"/><circle cx="56" cy="21" r="2.8" fill="#d0caff"/>
    </g>`
  scene.prepend(sparks)
  return scene
}

export function stamp(text: string, muted = false): HTMLElement {
  return element("span", "ds-stamp" + (muted ? " ds-quiet" : ""), text)
}

export function stars(count: number): HTMLElement {
  const node = box("ds-stars", icon("star"), document.createTextNode(String(count)))
  node.setAttribute("aria-label", count + (count === 1 ? " team star" : " team stars"))
  return node
}

export function ticket(...children: Node[]): HTMLDivElement {
  return box("ds-ticket", ...children)
}

export function badge(word: string): HTMLElement {
  const drawing = word === "Heart" ? "heart" : word === "Star" ? "star" : "moon"
  return box("ds-badge", icon(drawing), document.createTextNode(word))
}

export function optionList(stage: Stage, entries: string[], lockText: string, options: {
  values?: number[]
  marks?: Icon[]
  rewards?: number[]
  layout?: "sides" | "grid"
} = {}): void {
  let chosen: number | null = null
  const lock = actButton(lockText, () => {
    if (chosen !== null) stage.send({ type: "pick", value: options.values?.[chosen] ?? chosen })
  }, "primary", "lock")
  lock.disabled = true
  const list = box("ds-choices" + (options.layout ? " ds-" + options.layout : ""))
  list.setAttribute("role", "group")
  const controls = entries.map((entry, i) => {
    const control = button("", () => {
      chosen = i
      stage.context.haptic("tap")
      controls.forEach((item, j) => item.setAttribute("aria-pressed", String(j === i)))
      lock.disabled = false
    }, "ds-choice")
    control.setAttribute("aria-pressed", "false")
    control.append(
      options.marks ? icon(options.marks[i]) : element("span", "ds-letter", "ABCD"[i]),
      element("span", "ds-option", entry),
    )
    if (options.rewards) control.append(stars(options.rewards[i]))
    else control.append(icon("check"))
    return control
  })
  list.append(...controls)
  stage.body.append(list)
  stage.foot.append(lock)
}
