import { art } from "../art.ts"
import type { View as Apartment } from "../apartment/server.ts"
import { gameIds, other, safe } from "../core.ts"
import { ideas } from "../dates/ideas.ts"
import type { View as Dates } from "../dates/server.ts"
import type { View as Doodle } from "../doodle/server.ts"
import { catalog } from "../games/catalog.ts"
import type { View as Games } from "../games/server.ts"
import type { Screen } from "../life/home.ts"
import { button, icon, type UI } from "./design.ts"

interface Response {
  route: "dates" | "doodle" | "apartment" | "games"
  detail?: string
  title: string
  action: string
}

// This is derived from the same seat's visible work. No extra requests, read
// receipts or partner draft flags are needed to badge an activity.
export function waiting(s: Screen): Response[] {
  const partner = other(s.seat)
  const name = s.names[partner]
  const items: Response[] = []
  const games = s.features.games as Games
  const { bloom } = games
  const pendingRace = bloom.phase === "ready" && bloom.ready[partner] && !bloom.ready[s.seat]
  if (pendingRace || (bloom.phase === "live" && !bloom.stopped[s.seat])) {
    items.push({ route:"games", detail:"bloom", title:catalog.bloom.title,
      action:pendingRace ? name+" is ready to race" : "Return to the race" })
  }
  if ((s.features.apartment as Apartment).hop === partner) {
    items.push({ route:"apartment", detail:"clover", title:"High five Clover", action:name+" started a hop" })
  }
  const paper = s.features.doodle as Doodle
  let drawing = ""
  if (paper.waitingPicture !== undefined) drawing = "See your finished picture"
  else if (paper.invite?.from === partner) drawing = name+" wants to draw live"
  else if (paper.phase === "turn" && paper.turn === s.seat && paper.drawing.length && !paper.hasDraft && !paper.invite)
    drawing = name+" passed you the paper"
  if (drawing) items.push({ route:"doodle", title:"Doodle Together", action:drawing })
  for (const plan of (s.features.dates as Dates).jar) {
    if (plan.offer?.by === partner) items.push({
      route:"dates", detail:plan.id, title:ideas[plan.id].title, action:name+" suggested a time",
    })
  }
  for (const id of gameIds) {
    const game = games[id]
    if (game.waiting || !game.started) continue
    const rematch = game.complete && game.again[partner]
    // Free-play boards have no turn. A race has its own time-sensitive prompt.
    if (!rematch && (game.complete || id === "stars" || id === "beach" || id === "bloom")) continue
    items.push({ route:"games", detail:id, title:catalog[id].title,
      action:rematch ? name+" wants a rematch" : "Your turn" })
  }
  return items
}

const pictures = { dates:"heart", apartment:"pet", doodle:"notes", games:"play" }

export function waitingList(items: Response[], limit = items.length): string {
  if (!items.length) return ""
  const rows = items.slice(0,limit).map(({route,detail,title,action}) =>
    button("reply/"+route+"/"+(detail ?? ""),
      "<i>"+art(pictures[route])+"</i><span>"+safe(title)+"<small>"+safe(action)+"</small></span>"+icon("next"),
      "sn-response")).join("")
  const more = items.length>limit ? button("reply/play","See all "+items.length+" in Play","sn-soft") : ""
  return '<section class="sn-replies" aria-label="Waiting for you"><h2>Waiting for you</h2>'+rows+more+"</section>"
}

export function respond(ui: UI, id: string) {
  if (id === "reply/play") return ui.open("play")
  const [,route,detail] = id.split("/")
  const item = waiting(ui.session.screen!).find(r=>r.route===route && (r.detail ?? "")===detail)
  if (item) ui.open(item.route,item.detail)
}
