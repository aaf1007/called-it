import type { GameDefinition, GameOptions, GameSession, Player } from "../game.ts"
import { mountLights } from "./lights-screen.ts"
import "./lights.css"

// A and B start at opposite ends of the route. Each garden has two different
// plantings. A dot is a leaf, * a wild bud, s a sun bud and m a moon bud.
const gardens = [
  ["First Light",   "A*-/.../-*B",                 "A.-/*.*/-.B"],
  ["Honey Pool",    "A.*/.*./..B",                 ".*./A.B/.*."],
  ["Clover Bend",   "A.*./.*.*/..-B",              "A*../.-.*/..*B"],
  ["Rosy Banks",    ".A*./..-*/.*../B..-",         "A*.-/..*./-..*/B*.."],
  ["Ripple Run",    "A..*./.*-.*/*...B",           ".A*./..-*/.*../B.*-"],
  ["Sun & Moon",    "A.s./..*./-m.B",              "A.s./-.*./.m.B"],
  ["Iris Isle",     ".s../A..B/..m./-*.-",         "A.s./...*/.m.B"],
  ["Moth Meadow",   "-.s.-/.*..B/A..*./-.m.-",     "-.s.-/*...B/A..../-.*m-"],
  ["Briar Knot",    "A.*./..*m/.s../.*.B",         "A.*./..-m/*s../-.*B"],
  ["Starfall",      "A..s./.*-.*/*...m/..*.B",     "-A..-/..-.m/*.s.*/.*-../-.B.-"],
  ["Wishing Well",  "*.s../.A-../...m./..-B./..*.*", "A..s./.*..*/...-m/.*.../..B*."],
  ["Midnight Kiss", "A.s.*/.*-../..m*./*...m/..*.B", "A.m.*/s..../..*s./*..m./..*.B"],
] as const

interface Position {
  flies: [number, number]
  turn: Player
  // One bit per pad on a 5 × 5 pond. A pad closes when its visitor departs.
  closed: number
}

export interface LightsView extends Position {
  level: number
  count: number
  name: string
  pond: string
  hops: number
  token: number
  phase: "playing" | "blocked" | "won"
  moves: number[]
  hint: number | "undo" | null
}

function plant(level: number, seed: number, replay: number) {
  const [name, first, second] = gardens[level - 1]
  const variant = ((seed >>> (level - 1)) ^ replay) & 1
  const planting = variant ? second : first
  const rows = (replay & 2 ? [...planting].reverse().join("") : planting).split("/")
  // The first hop alternates between partners. Exchange the special buds too,
  // preserving exactly the same routes when Lavender leads.
  const turn: Player = level % 2 ? 0 : 1
  let pond = rows.map(row => row.padEnd(5, "-")).join("").padEnd(25, "-")
  if (turn) pond = pond.replace(/[sm]/g, bud => bud === "s" ? "m" : "s")
  const a = pond.indexOf("A")
  const b = pond.indexOf("B")
  const start: Position = { turn, flies: turn ? [b, a] : [a, b], closed: 0 }
  pond = pond.replace(/[AB]/g, ".")
  const buds = [...pond].reduce((mask, tile, i) => tile === "." || tile === "-" ? mask : mask | (1 << i), 0)
  return { name, pond, start, buds }
}

type Garden = ReturnType<typeof plant>

function moves({ pond, buds }: Garden, { flies, turn, closed }: Position): number[] {
  const from = flies[turn]
  const partner = flies[1 - turn]
  const visited = closed | (1 << from) | (1 << partner)
  const canMeet = (visited & buds) === buds
  const targets: number[] = []
  for (const to of [from - 5, from + 5, from - 1, from + 1]) {
    if (to < 0 || to >= 25 || Math.abs(to % 5 - from % 5) > 1) continue
    if (pond[to] === "-" || (closed & (1 << to))) continue
    // Meeting on a freshly opened sun or moon is legal for either partner.
    if (to === partner ? !canMeet : pond[to] === (turn ? "s" : "m")) continue
    targets.push(to)
  }
  return targets
}

function hop({ flies, turn, closed }: Position, to: number): Position {
  return {
    flies: turn ? [flies[0], to] : [to, flies[1]],
    turn: turn ? 0 : 1,
    closed: closed | (1 << flies[turn]),
  }
}

// Search from the actual pair of positions. Every hop consumes a pad, so this
// breadth-first search terminates and its first reunion uses the fewest hops.
function hintFor(garden: Garden, current: Position): LightsView["hint"] {
  const queue = [{ position: current, first: -1 }]
  for (const { position, first } of queue) {
    for (const to of moves(garden, position)) {
      const choice = first < 0 ? to : first
      if (to === position.flies[1 - position.turn]) return choice
      queue.push({ position: hop(position, to), first: choice })
    }
  }
  return "undo"
}

function resume(saved: unknown): number {
  if (!saved || typeof saved !== "object" || !("nextGarden" in saved)) return 1
  const level = saved.nextGarden
  return typeof level === "number" && Number.isInteger(level) && level >= 1 && level <= gardens.length ? level : 1
}

function create(options: GameOptions): GameSession<LightsView> {
  let mode = options.mode
  let token = 0
  let replay = 0
  let level = resume(options.saved)
  let garden = plant(level, options.seed, replay)
  let route = [garden.start]
  let hint: LightsView["hint"] = null

  function view(): LightsView {
    const current = route[route.length - 1]
    const [gold, lavender] = current.flies
    const won = gold === lavender
    const targets = won ? [] : moves(garden, current)
    return {
      level, name: garden.name, pond: garden.pond, count: gardens.length, token, hint,
      ...current, flies: [gold, lavender], hops: route.length - 1, moves: targets,
      phase: won ? "won" : targets.length ? "playing" : "blocked",
    }
  }

  return {
    view,
    share() {
      mode = "shared"
      ++token
    },
    act(seat, action) {
      if (mode === "shared" ? seat !== "shared" : seat !== 0 && seat !== 1) return false
      if (!action || action.token !== token) return false
      const state = view()
      if (state.phase === "won") {
        const last = level === gardens.length
        if (action.type !== (last ? "again" : "next")) return false
        if (last) replay++
        level = last ? 1 : level + 1
        garden = plant(level, options.seed, replay)
        route = [garden.start]
      } else {
        if (seat !== "shared" && seat !== state.turn) return false
        switch (action.type) {
          case "move": {
            if (typeof action.to !== "number" || !state.moves.includes(action.to)) return false
            route.push(hop(state, action.to))
            if (action.to === state.flies[1 - state.turn]) {
              options.save({ nextGarden: level === gardens.length ? 1 : level + 1 })
              options.earn?.("lantern")
            }
            break
          }
          case "hint":
            if (hint !== null || !state.moves.length) return false
            hint = hintFor(garden, state)
            ++token
            return true
          case "undo":
            if (!state.hops) return false
            route.pop()
            break
          case "retry":
            if (!state.hops) return false
            route = [garden.start]
            break
          default: return false
        }
      }
      hint = null
      ++token
      return true
    },
  }
}

export const lights: GameDefinition<LightsView> = {
  id: "lights", title: "Glow Patrol", create, mount: mountLights,
}
