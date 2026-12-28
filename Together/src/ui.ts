import { art } from "./art.ts"

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K, className = "", text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

export function button(label: string, onClick: () => void, className = "cta"): HTMLButtonElement {
  const b = element("button", className, label)
  b.type = "button"
  b.addEventListener("click", onClick)
  return b
}

export function picture(name: string, className = "illustration", alt = ""): HTMLImageElement {
  const picture = element("img", className)
  picture.alt = alt
  picture.draggable = false
  picture.src = art(name)
  return picture
}

export function stack(...children: Node[]): HTMLDivElement {
  const node = element("div", "stack")
  node.append(...children)
  return node
}

export function question(title: string, text: string): HTMLDivElement {
  const node = stack(element("h1", "heading", title), element("p", "detail", text))
  node.classList.add("question-heading")
  return node
}

export function shuffled<T>(entries: readonly T[], seed: number): T[] {
  const result = [...entries]
  let random = seed >>> 0
  for (let i = entries.length - 1; i > 0; i--) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0
    const j = Math.floor((random / 4294967296) * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
