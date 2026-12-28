import "./show.css"
import type { GameDefinition, GameScreen, ScreenContext } from "../game.ts"
import { element } from "../ui.ts"
import { canSkip, other, titles, type GameId, type ShowView } from "./model.ts"
import { renderCover, renderPrivate, renderTogether, renderWaiting } from "./private.ts"
import { renderPublic } from "./public.ts"
import { createShow } from "./session.ts"
import { actButton, box, label, stars, type Stage } from "./stage.ts"

function progress(view: ShowView): string {
  if (view.game === "show") {
    if (view.round === "alibi") return "1 / 3 · Bad Alibi"
    if (view.round === "memory") return "2 / 3 · Memory " + view.number
    return "3 / 3 · Exhibit A"
  }
  if (view.round === "memory") return "Turn " + view.number + " of 2"
  if (view.round === "shift") return "Order " + view.number + " of 6"
  if (view.round === "draft") return "Date night"
  return "Team stars"
}

function mount(root: HTMLElement, context: ScreenContext): GameScreen<ShowView> {
  const page = element("section", "date-show")
  root.replaceChildren(page)
  let last: ShowView | undefined

  function status(view: ShowView): void {
    const node = page.querySelector(".ds-status")
    if (node && view.screen.kind === "private") {
      const name = context.names[other(view.screen.player)]
      node.textContent = name + (view.screen.partnerReady ? " is ready" : " is choosing")
    }
  }

  function paint(view: ShowView): void {
    const { screen } = view
    const prior = last
    last = view
    // A partner locking in must not wipe an unsubmitted ballot or selection.
    if (prior?.turn === view.turn && prior.screen.kind === "private" && screen.kind === "private"
      && prior.screen.locked === screen.locked && prior.screen.player === screen.player && prior.screen.task.kind === screen.task.kind) {
      status(view)
      return
    }
    if (prior && view.stars > prior.stars) context.haptic("success")
    const body = box("ds-body")
    const foot = box("ds-actions")
    const stage: Stage = {
      body, foot, context, view,
      send(action) {
        if (last?.turn !== view.turn) return
        context.haptic("tap")
        context.send({ ...action, turn: view.turn })
      },
    }
    const panel = box("ds-panel ds-screen-" + screen.kind, body, foot)
    if (screen.kind !== "finale" && screen.kind !== "closed" &&
        (screen.kind !== "intro" || view.game === "show" && view.round !== "alibi")) {
      const bar = box("ds-bar", box("ds-score", stars(view.stars), label(progress(view))))
      if (canSkip(screen)) {
        bar.append(actButton("Skip", () => stage.send({ type: "skip" }), "link"))
      }
      panel.prepend(bar)
    }
    switch (screen.kind) {
      case "private":
        panel.classList.add("ds-task-" + screen.task.kind)
        renderPrivate(stage, screen)
        break
      case "cover":
        renderCover(stage, screen, () => stage.send({ type: "open" }))
        break
      case "waiting": renderWaiting(stage, screen); break
      case "together": renderTogether(stage, screen.found); break
      case "closed": body.append(label("Game is on the other phone")); break
      default: renderPublic(stage, screen)
    }
    page.replaceChildren(panel)
    root.scrollTop = 0
    status(view)
    const heading = page.querySelector("h1")
    if (prior && heading) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
  }

  // The shell protects inactive screens with an opaque, inert cover. A guest
  // may not receive another update until they finish their own turn.
  return {
    update: paint,
    destroy() {
      last = undefined
      page.remove()
    },
  }
}

export const showGames: GameDefinition<ShowView>[] = (Object.keys(titles) as GameId[]).map(id => ({
  id, title: titles[id], create: options => createShow(id, options), mount,
}))
