import { at, cream, flower, gold, group, heart, ink, line, oval, star, svg } from "./draw.ts"
import { bunny, toy } from "./friends.ts"
import { keepsakeArt } from "./keepsakes.ts"
import type { Keepsake, Move, Pet, Point, Routine } from "./state.ts"

const bounce = line("M-29 -9l-7 -4M-24 -4l-4 3M25 -6l7 -6M29 -2l6 1", ink, 3.2)
const swirl = "M-30 -29C-56 -4 47 -6 35 -26L27 -32M30 -22L27 -32L38 -33"
const ribbon = line(swirl, ink, 6) + line(swirl, gold, 2.8) + star(-35, -27, .92, cream)
const kisses = heart(26, -49, 1.05) + heart(12, -65, .57, "#ff9fa3")

export function trickIcon(pet: Pet, move: Move): string {
  const pose = bunny(pet.coat, pet.hearts, move === "Kiss" ? "kiss" : "pet")
  const art = move === "Hop" ? bounce + at(0, -12, pose, "rotate(-9)") :
    move === "Twirl" ? pose + ribbon : at(-8, 0, pose, "rotate(7)") + kisses
  return svg("-42 -88 84 94", art)
}

function perform(pet: Pet, move: Move): string {
  const smile = bunny(pet.coat, pet.hearts, "pet")
  switch (move) {
    case "Hop":
      return group("op-leap", smile) + group("op-landing", bounce)
    case "Twirl":
      return group("op-turn", group("op-turn-face", smile) +
        group("op-turn-tail", bunny(pet.coat, pet.hearts, "back"))) + group("op-ribbon", ribbon)
    case "Kiss":
      return group("op-peck", bunny(pet.coat, pet.hearts, "kiss")) + group("op-kisses", kisses)
  }
}

// The two hearts fly from the players' actual positions, even when they're hugging.
function finale(pet: Pet, players: [Point, Point], displayed: Keepsake | null, duet: boolean): string {
  const pair = duet ? players.map(({ x, y }, i) => {
    const side = i ? 28 : -28
    const path = `--from-x:${x - 200 - side}px;--from-y:${y - 40 - 331}px;--meet:${-side}px`
    return at(side, 0, `<g class="op-duet-heart" style="${path}">` +
      heart(0, 0, .95, i ? "#ff8391" : "#ffd063") + "</g>")
  }).join("") : ""
  const treat = pet.last ? toy(pet.last.task) : flower(0, 0, 1.35)
  const prize = duet ? (displayed ? keepsakeArt(displayed) : heart(0, 0, 1.8)) : treat
  const accent = group("op-accent-" + (pet.last?.task ?? "pet"), treat)
  const confetti = star(-53, -7, .8, cream) + star(46, -9, 1) +
    at(-39, 16, accent, "rotate(-21) scale(.84)") + at(40, 14, accent, "rotate(17) scale(-.84 .84)")
  return at(0, -120, pair + group("op-trick-prize", oval(0, 0, 42, 42, "url(#op-light)") + prize + confetti))
}

export function trickScene(pet: Pet, routine: Routine, players: [Point, Point], displayed: Keepsake | null): string {
  const move = routine.moves.at(-1)
  if (!move) return ""
  const done = routine.moves.length === routine.size
  return oval(1, 1, 23, 5, "#843c3033") + perform(pet, move) +
    (done ? group("op-finale", finale(pet, players, displayed, routine.duet)) : "")
}
