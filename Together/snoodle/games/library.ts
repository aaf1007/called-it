import { art, G, star, svg } from "../art.ts"
import { other, type GameId } from "../core.ts"
import { catalog, moods, order, type Mood, type Time } from "./catalog.ts"
import {
  arrow,
  balance,
  button,
  disabled,
  doneIcon,
  header,
  heading,
  icon,
  partner,
  pressed,
  primary,
  progress,
  type Screen,
} from "./layout.ts"
import { bunny, carnival, cover, crown, sticker } from "./pictures.ts"

export interface Filters {
  page: "today" | "all" | "quest"
  mood: Mood
  time: Time
  offset: number
}

const story: [string, string][] = [
  [
    "Find the tickets",
    "Help Clover get to the carnival. Finish four different games this week to earn the crown.",
  ],
  ["Pack the treats", "Two tickets! Clover needs a midnight snack before the big ride."],
  ["Light the path", "The picnic is packed. Light the path to the Ferris wheel."],
  ["Ride the wheel", "One more game and Clover gets the best view in town."],
  ["Clover’s crown", "Clover rode all the way to the top and earned a carnival crown!"],
]

function quest(s: Screen) {
  const n = progress(s)
  const nearby = s.nearby === "playing"
  const scene = nearby && !n ? ["Find the tickets", "Finish four different games in this room to earn Clover’s crown."] as const : story[n]
  return `<section class="journey">${header(s, "quest")}${carnival(n)}
    <section class="questPanel" data-kind="game">
      <div class="eyebrow">${nearby ? "This room" : "This week"} · ${n} of 4 stamps</div>${heading(scene[0], scene[1])}
      <div class="trophy">${svg(G(32, 35, crown, 1.35))}
        <span>Carnival crown<small>${n === 4 ? "Unlocked for Clover" : "Finish 4 different games"}</small></span>
      </div>
      <p>Each game earns 5 shared hearts the first time you finish it ${nearby ? "in this room." : "this week. Stamps reset on Monday."}</p>
      ${n === 4 && !nearby ? primary("visit", "Visit Clover") : primary("all", "Choose a game")}
    </section>
  </section>`
}

function questButton(s: Screen) {
  const n = progress(s)
  const clover = svg(
    G(45, 56, bunny(n > 0), 0.69) + G(62, 16, n === 4 ? crown : star(0, 0, 0.71), 0.79, 8),
    "0 0 90 90",
  )
  const stamps = Array.from({ length: 4 }, (_, k) => `<i class="${k < n ? "filled" : ""}"></i>`).join("")
  return button(
    "quest",
    `${clover}<span><b>Clover’s carnival</b><span class="trail">${stamps}</span></span><b>${n}/4</b>${arrow}`,
    "trailButton",
  )
}

export function suggestions(s: Screen, filters: Filters): GameId[] {
  const games = order.filter(
    (id) =>
      (filters.page === "all" || id !== "bloom" || s.mode === "paired") &&
      (filters.mood === "All" || catalog[id].mood === filters.mood) &&
      (filters.time === "All times" || catalog[id].time === filters.time),
  )
  if (filters.page === "all" || games.length === 0) return games
  // Stable across polls. Bring an outstanding turn to the front, then try
  // something new this week before returning to a replay or a waiting room.
  const day = Math.floor(Date.parse(s.day + "T00:00:00Z") / 86_400_000)
  const offset = (day + Math.floor(s.startedAt / 86_400_000) + s.seat) % games.length
  const priority = (id: GameId) => {
    const game = s.view[id]
    if (id === "bloom" && !game.complete && s.view.bloom.ready[other(s.seat)]) return -1
    if (game.again[other(s.seat)]) return 0
    if (game.waiting) return 4
    if (game.started && !game.complete) return 1
    if (!s.stamps.includes(id)) return 2
    return 3
  }
  return games
    .slice(offset)
    .concat(games.slice(0, offset))
    .sort((a, b) => priority(a) - priority(b))
}

function status(s: Screen, id: GameId) {
  const game = s.view[id]
  if (id === "bloom") {
    if (s.mode === "local") return "2 phones"
    if (s.view.bloom.phase === "ready" && s.view.bloom.ready[other(s.seat)]) return "Join"
  }
  if (game.again[other(s.seat)]) return "Rematch"
  if (game.started && game.waiting) return "Waiting"
  if (game.complete) return "Results"
  if (game.started) return "Resume"
  if (game.waiting && id !== "bunny") return "Partner first"
  return "Play"
}

function pick(s: Screen, id: GameId, count: number) {
  const game = catalog[id]
  const entry = status(s, id)
  const label =
    entry === "Play"
      ? "Play with " + partner(s)
      : entry === "Waiting"
        ? "See my turn"
        : entry === "Partner first"
          ? "See roles"
          : entry === "Results"
            ? "See results"
            : entry
  return `<div class="feature" data-kind="game">
    ${cover(id)}
    <div class="copy">
      <div class="eyebrow">${game.mood} · ${game.time}</div>${heading(game.title, game.description)}
      <div class="ctas">${primary("open:" + id, label)}
        ${button("swap", "Swap", "swap", 'aria-label="Swap daily pick" ' + disabled(count === 1))}
      </div>
    </div>
  </div>`
}

function grid(s: Screen, games: GameId[]) {
  const spotlight = games.includes("bloom") && games.length > 3
  const top = spotlight
    ? button(
        "open:bloom",
        sticker("bloom") + `<b>Word Bloom</b><span>${status(s, "bloom")}</span>` + arrow,
        "spotlight",
      )
    : ""
  const tiles = games
    .filter((id) => !spotlight || id !== "bloom")
    .map((id) => {
      const game = catalog[id]
      const entry = status(s, id)
      const mark =
        entry !== "Play" && entry !== "Results"
          ? `<span class="resume">${entry}</span>`
          : s.stamps.includes(id)
            ? `<i>${doneIcon}</i>`
            : ""
      return button(
        "open:" + id,
        `<div style="background:${game.shade}">${sticker(id)}${mark}</div><b>${game.title}</b>`,
        "mini",
        `aria-label="${game.title}, ${entry}"`,
      )
    })
    .join("")
  return top + `<div class="shelf">${tiles}</div>`
}

export function library(s: Screen, filters: Filters) {
  if (filters.page === "quest") return quest(s)
  const games = suggestions(s, filters)
  const today = filters.page === "today"
  const time = button(
    "time",
    icon("M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0") + filters.time,
    "timeButton",
    pressed(filters.time !== "All times"),
  )
  const empty = `<div class="noChoices">${sticker("bunny")}${heading("Try another mood", "Switch to All times to see every game.")}${primary("reset", "All times")}</div>`
  return `<section class="lobby">
    <header><h1 class="dailyMenu">${art("play")}Daily games</h1>${time}${balance(s)}</header>
    <div class="hubTabs">${button("today", "Your pick", "tab", pressed(today))}
      ${button("all", "All games · " + order.length, "tab", pressed(!today))}</div>
    <div class="moods">${moods.map((m, i) => button("mood:" + i, m, "mode", pressed(filters.mood === m))).join("")}</div>
    ${!games.length ? empty : today ? pick(s, games[filters.offset % games.length], games.length) : grid(s, games)}
    ${questButton(s)}
  </section>`
}
