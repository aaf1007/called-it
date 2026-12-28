// A guide's arrow may turn green while the mover is pressing it. All other
// button attributes must still match, including action, orientation (the
// accessible label on a star) and disabled state.
function sameControlPath(current: HTMLElement, incoming: HTMLElement) {
  if (!(current instanceof HTMLButtonElement) && !current.querySelector("button")) return false
  const shell = current.cloneNode()
  if (shell instanceof HTMLButtonElement) shell.className = incoming.className
  return shell.isEqualNode(incoming.cloneNode())
}

// Keep the browser's original button through a board update. That preserves
// native click, focus, Space, drag-off and pointer cancellation. Only walk
// matching containers on the path to a control. Replace artwork as a unit.
function refresh(parent: HTMLElement, next: HTMLElement) {
  const children = Array.from(next.childNodes)
  while (parent.childNodes.length > children.length) parent.lastChild!.remove()
  for (const [index, incoming] of children.entries()) {
    const current = parent.childNodes[index]
    if (!current) {
      parent.append(incoming)
      continue
    }
    if (current.isEqualNode(incoming)) continue
    // WebKit can track the text under the pointer during a rematch vote.
    if (current instanceof Text && incoming instanceof Text) {
      current.data = incoming.data
      continue
    }
    if (
      current instanceof HTMLElement &&
      incoming instanceof HTMLElement &&
      sameControlPath(current, incoming)
    ) {
      if (current instanceof HTMLButtonElement) current.className = incoming.className
      refresh(current, incoming)
    } else current.replaceWith(incoming)
  }
}

export function refreshControls(pane: HTMLElement, html: string) {
  const next = document.createElement("div")
  next.innerHTML = html
  refresh(pane, next)
}
