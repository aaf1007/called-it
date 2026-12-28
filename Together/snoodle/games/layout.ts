import { art, G, L, svg, W } from "../art.ts"
import { other, safe, type GameId, type Seat, type Snapshot } from "../core.ts"
import { catalog } from "./catalog.ts"
import { cover } from "./pictures.ts"
import type { View } from "./server.ts"

export type Screen = Snapshot<View>
export const name = (s: Screen, seat: Seat) => safe(s.names[seat])
export const partner = (s: Screen) => name(s, other(s.seat))
export const icon = (path: string) => svg(L(path, "currentColor", 2.9), "0 0 24 24")
export const arrow = icon("M9 5l7 7-7 7")
export const doneIcon = svg(L("M5 12l5 5L19 7", W, 3.25), "0 0 24 24")
export const singleIcon = (body: string) => svg(G(38, 38, body, 0.92), "0 0 76 76")
export const pressed = (yes: boolean) => `aria-pressed="${yes}"`
export const disabled = (yes: boolean) => (yes ? "disabled" : "")
export const button = (action: string, label: string, style = "", attrs = "") =>
  `<button type="button" class="${style}" data-game-action="${action}" ${attrs}>${label}</button>`
export const primary = (action: string, label: string, enabled = true) =>
  button(action, label, "primary", disabled(!enabled))
export const minor = (action: string, label: string) => button(action, label, "minor")
export const heading = (title: string, description: string) => `<h1>${title}</h1><p>${description}</p>`
export const prompt = (badge: string, title: string, description: string) =>
  `<div class="eyebrow">${badge}</div>` + heading(title, description)
export const balance = (s: Screen) =>
  `<span class="balance" aria-label="${s.hearts} shared hearts">${art("heart")}${s.hearts}</span>`
export const progress = (s: Screen) => Math.min(s.stamps.length, 4)

export function header(s: Screen, id: GameId | "quest") {
  const back = button(
    "all",
    icon("M15 5l-7 7 7 7") + (id === "quest" ? "Daily games" : catalog[id].title),
    "returnBtn",
    'aria-label="Back to all games"',
  )
  const race = s.view.bloom
  const active =
    id === "bloom" &&
    (race.phase === "live" || race.phase === "closing" || race.phase === "count" || s.mode === "local")
  const contact =
    id === "quest" || active
      ? balance(s)
      : s.mode === "paired"
        ? button("invite", art("mail") + "Invite", "contact", `aria-label="Invite ${partner(s)}"`)
        : button(
            "pass",
            icon("M3 8h17m-4-4 4 4-4 4M21 16H4m4 4-4-4 4-4") + "Pass",
            "contact",
            `aria-label="Pass the phone to ${partner(s)}"`,
          )
  return `<header>${back}${contact}</header>`
}

interface Scene {
  image?: string
  style?: string
  kind?: "note" | "game" | "question" | "done"
  wash?: string
}
export function arena(s: Screen, id: GameId, content: string, scene: Scene = {}) {
  const game = catalog[id]
  const kind =
    scene.kind ??
    (s.view[id].complete
      ? "done"
      : game.mood === "Team"
        ? "question"
        : game.mood === "Duel"
          ? "note"
          : "game")
  return `<section class="arena ${id} ${scene.style ?? ""}" style="--wash:${scene.wash ?? game.shade}">
    ${header(s, id)}
    <div class="banner">${scene.image ?? cover(id)}</div>
    <section class="tabletop" data-kind="${kind}">${content}</section>
  </section>`
}

export function waitAction(s: Screen) {
  return s.mode === "local" ? primary("pass", "Pass to " + partner(s)) : minor("all", "Browse games")
}

export function waiting(s: Screen, id: GameId, description: string, extra = "", scene: Scene = {}) {
  return arena(
    s,
    id,
    `<div class="summary">${prompt("Your turn is safe", "Over to " + partner(s) + "!", description)}
    ${extra}${waitAction(s)}</div>`,
    scene,
  )
}

export function finish(s: Screen, id: GameId, again = "Play again") {
  const game = s.view[id]
  const stamps = progress(s)
  const reward = game.creditedWeek === s.week ? "+5 hearts · " : ""
  const prize =
    id === "bloom" && !s.view.bloom.reveal?.some((list) => list.length)
      ? ""
      : button(
          "quest",
          art("heart") + reward + (stamps === 4 ? "Crown unlocked!" : stamps + "/4 stamps") + arrow,
          "prize",
        )
  const offered = game.again[s.seat]
  const replay = offered
    ? `<p>Waiting for ${partner(s)} to join.</p>${s.mode === "local" ? waitAction(s) : ""}${minor("replay", "Withdraw offer")}`
    : primary("replay", game.again[other(s.seat)] ? "Accept rematch" : again)
  return `${prize}<footer>${replay}${minor("all", "Choose another game")}</footer>`
}

export function result(
  s: Screen,
  id: GameId,
  title: string,
  description: string,
  extra = "",
  again?: string,
  scene: Scene = {},
) {
  return arena(
    s,
    id,
    `<div class="roundResult">${prompt("Round complete", title, description)}
    ${extra}${finish(s, id, again)}</div>`,
    scene,
  )
}
