import "./arcade.css"
import type { GameDefinition } from "../game.ts"
import { canPull, createClimb } from "./climb.ts"
import type { ClimbView } from "./climb.ts"
import { createCrossing, helpFor, streets } from "./crossing.ts"
import type { CrossingView } from "./crossing.ts"
import { routes, zones } from "./routes.ts"
import { mountArcade } from "./screen.ts"
import { players } from "./session.ts"
import { interpolateClimb, skyPainter, zoneOf } from "./sky.ts"
import { drawStreet, interpolateCrossing } from "./street.ts"

function heartScore(v: ClimbView): string {
  const { hearts } = routes[v.route]
  return hearts.filter(i => v.collected & (1 << i)).length + "/" + hearts.length
}

const animal = ["Dog", "Cat"]
const count = (n: number, word: string) => n + " " + word + (n === 1 ? "" : "s")

function climbHint(v: ClimbView): string {
  const { summit, ledges } = routes[v.route]
  if (v.reset) return "Back to your last flag. You keep the hearts!"
  if (v.team.every(p => p.on === 0)) {
    if (ledges[1].kind === "spring") return "Jump right together onto the pink flower."
    if (ledges[1].kind === "cloud") return "Jump straight up when the cloud is overhead."
    return "Jump left together toward the first heart."
  }
  if (v.team.some(p => p.pull)) return "Hold tight!"
  const anchor = players.find(id => canPull(v.team, id))
  if (anchor !== undefined) return animal[anchor] + " can tap Pull up to help."
  if (v.team.some(p => p.on === summit)) return "One aboard! Bring your partner to the basket."
  if (v.team.some(p => ledges[p.on]?.kind === "spring")) return "Pink flowers launch you higher. Jump together!"
  if (v.team.some(p => ledges[p.on]?.kind === "cloud")) return "Ride the cloud closer, then jump together."
  if (v.team.some(p => ledges[p.on]?.kind === "flag")) return "Land together at a flag to save your spot."
  if (v.flag > 0) return "Time your jumps around the moving thorns."
  return "Tap again in midair to steer. Jump together for extra reach."
}

function crossingHint(v: CrossingView): string {
  if (v.cheer) return "You made it! Next stop, " + streets[v.wave + 1].name + "."
  if (v.pair.every(p => p.hit)) return "Both bubbled! Back to safe ground in a moment."
  const helper = players.find(id => helpFor(v.pair, id) === "Rescue")
  if (helper !== undefined) return animal[helper] + " can tap Rescue to pop the bubble!"
  if (v.pair.some(p => p.shield)) return "Shield up! Hop straight through traffic."
  if (v.pair.some(p => !p.home && p.row === 0)) return "Scoot along the grass to the picnic blanket."
  if (v.pair.some(p => p.home && p.gift)) return "First one there can send a Shield!"
  if (v.status === "ready") return "Tap arrows to hop. Meet on the picnic blanket!"
  return "Slip through a gap. Catch your breath on the grass."
}

const climb: GameDefinition<ClimbView> = {
  id: "climb", title: "Skyward Tails", create: createClimb,
  mount(root, context) {
    return mountArcade<ClimbView>(root, context, {
      kind: "climb", destination: "Up, up and away!",
      routes: { choices: routes, current: v => v.route },
      title(v) {
        const zone = zoneOf(v)
        return (zone + 1) + "/" + zones.length + " · " + zones[zone]
      },
      counter: v => "♥ " + heartScore(v),
      hint: climbHint,
      rules: [
        "Tap an arrow to jump. Tap again to steer in midair or use the middle arrow to brake.",
        "The rope stretches. Jump together from pink flowers or tap Pull up to lift your partner.",
        "Ride clouds, collect hearts and dodge thorns. Meet at flags to save. Board the balloon together.",
      ],
      help: (v, id) => !v.reset && canPull(v.team, id) ? "Pull up" : undefined,
      result: v => [heartScore(v) + " hearts", count(v.pulls, "pull"), count(v.falls, "fall")].join(" · "),
      feedback(v, previous) {
        if (v.falls > previous.falls) return "miss"
        if (v.collected !== previous.collected || v.flag > previous.flag || v.pulls > previous.pulls) return "success"
      },
      draw: skyPainter(), interpolate: interpolateClimb,
    })
  },
}

const crossing: GameDefinition<CrossingView> = {
  id: "crossing", title: "Picnic Crossing", create: createCrossing,
  mount(root, context) {
    return mountArcade<CrossingView>(root, context, {
      kind: "crossing", destination: "A picnic for two!",
      title: v => (v.wave + 1) + "/4 · " + streets[v.wave].name,
      counter: v => count(v.saves, "save"),
      hint: crossingHint,
      rules: [
        "Dog heads up, Cat heads down. Tap the middle arrow for one hop toward the picnic, or move sideways to find a gap.",
        "A bump puts you in a bubble. Your partner can tap Rescue to pull you ahead. Otherwise you float back to safety.",
        "The first to reach the blanket can send one Shield. Meet at all four picnics to win.",
      ],
      help: (v, id) => helpFor(v.pair, id),
      result: v => ["4 picnics", count(v.saves, "rescue"), count(v.bumps, "bump")].join(" · "),
      feedback(v, previous) {
        if (v.bumps > previous.bumps) return "miss"
        if (v.saves > previous.saves || players.some(id => v.pair[id].home && !previous.pair[id].home)) return "success"
      },
      draw: drawStreet, interpolate: interpolateCrossing,
    })
  },
}

export const arcadeGames = [climb, crossing] as const
