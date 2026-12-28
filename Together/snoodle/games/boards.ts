import { art, daisy, E, G, hut, L, shine, star, svg } from "../art.ts"
import { other } from "../core.ts"
import {
  arena,
  button,
  disabled,
  doneIcon,
  finish,
  heading,
  minor,
  name,
  partner,
  primary,
  prompt,
  result,
  singleIcon,
  waitAction,
  type Screen,
} from "./layout.ts"
import { artFor, beachView, bunny, cabinet, nightSky, plush, spots, token, water } from "./pictures.ts"
import { directions, misaligned, nextHop, openings, owner, prizes, things, traceStars } from "./puzzles.ts"
import { first } from "./rounds.ts"

export function beach(s: Screen) {
  const game = s.view.beach
  const hitAreas = spots
    .map(([x, y, d], index) =>
      button(
        "spot:" + index,
        "",
        "hit",
        `style="left:${(100 * x) / 390}%;top:${(100 * y) / 461}%;width:${(100 * d) / 390}%;height:${(100 * d) / 461}%"
    aria-label="Check ${things[index]}" ${disabled(game.complete || game.found.includes(index))}`,
      ),
    )
    .join("")
  const image = `<div class="beachPicture">${beachView(game)}${hitAreas}</div>`
  const count = game.found.length
  const blurb =
    game.wrong !== null
      ? "That one’s the same. Compare another."
      : s.mode === "local"
        ? "Pass the phone to compare both beaches. Tap anything that changed."
        : "Compare both beaches. Tap what’s different on either phone."
  const score = Array.from({ length: 3 }, (_, k) =>
    art(k < count ? "heart" : "star", k < count ? "" : "unlit"),
  ).join("")
  const hint =
    game.hint === null ? minor("hint", "Get a hint") : `<div class="tip">Look at ${things[game.hint]}.</div>`
  const panel = game.complete
    ? "<h1>All three found!</h1>" + finish(s, "beach", "Another beach")
    : heading("Spot the swaps", blurb) + `<div class="tally">${score}<b>${count} of 3</b></div>` + hint
  return arena(s, "beach", panel, { image, wash: "#98e0ff", style: "puzzle" })
}

export function stars(s: Screen, hint: boolean, turns = s.view.stars.turns) {
  const game = s.view.stars
  const next = misaligned(turns, s.seat)
  const { lit, connected } = traceStars(turns)
  const offsets = [
    [0, -46],
    [46, 0],
    [0, 46],
    [-46, 0],
  ]
  const labels = ["up", "right", "down", "left"]
  const tiles = turns
    .map((turn, index) => {
      const mine = owner(index) === s.seat
      const colour = owner(index) ? "#60d8ff" : "#ff90ae"
      const point = lit.has(index) ? "#ffdb55" : "#a59adb"
      const sides = openings(index, turn)
      const lines = sides.map((side) => L("M0 0L" + offsets[side].join(" "), point, 7)).join("")
      const starArt = G(
        44,
        44,
        lines +
          E(0, 0, 21, lit.has(index) ? "#ffc75a33" : "#a297d531") +
          star(0, 0, 1.05, point) +
          shine(-3, -3, 0.48),
      )
      const label =
        (mine ? "Rotate" : partner(s) + "’s") +
        " tile " +
        (index + 1) +
        ", " +
        sides.map((side) => labels[side]).join(" and ")
      return button(
        "rotate:" + index,
        svg(starArt, "0 0 88 88"),
        "starTile" + (mine ? " mine" : "") + (hint && next === index ? " starHint" : ""),
        `style="--side:${colour}" aria-label="${label}" ${disabled(!mine || game.complete || connected)}`,
      )
    })
    .join("")
  const image = `<div class="night">${svg(nightSky, "0 80 390 460")}<div class="stargrid">${tiles}</div>
    <div class="startStar">${art("heart")}</div><div class="endStar">${art("heart")}</div></div>`
  const instructions = connected
    ? "Checking the path…"
    : next < 0
      ? "Your stars are aligned. It’s " + partner(s) + "’s turn."
      : "Turn your " + (s.seat ? "blue" : "pink") + " tiles to connect the hearts through all 9 stars."
  const help = connected
    ? ""
    : next < 0
      ? waitAction(s)
      : hint
        ? `<div class="tip">Turn tile ${next + 1} until the paths line up.</div>`
        : minor("help", "Show my next move")
  const panel = game.complete
    ? "<h1>Every star is shining!</h1>" + finish(s, "stars", "Remix the stars")
    : heading("Starry night", instructions) +
      `<div class="tally">${art("star")}<b>${lit.size} of 9 lit</b></div>` +
      help
  return arena(s, "stars", panel, { image, wash: "#312c70", style: "puzzle" })
}

export function rescue(s: Screen) {
  const game = s.view.bunny
  const guide = first(game.round)
  const guiding = guide === s.seat
  const cells = Array.from({ length: 25 }, (_, i) => {
    const mark =
      i === game.position
        ? G(0, 6, bunny(game.complete), 0.58)
        : !game.hasKey && i === game.keyAt
          ? token
          : i === 24
            ? G(-30, -30, hut, 0.94)
            : game.puddles.includes(i)
              ? water
              : Math.abs(i - 14) % 3 === 0
                ? daisy(0, 0, 0.88)
                : E(0, 0, 3, "#9cd180")
    const label =
      i === game.position
        ? "Clover"
        : !game.hasKey && i === game.keyAt
          ? "Key"
          : i === 24
            ? "Cottage"
            : game.puddles.includes(i)
              ? "Puddle"
              : "Grass"
    return `<div role="img" aria-label="Row ${Math.floor(i / 5) + 1} column ${(i % 5) + 1}, ${label}">${singleIcon(mark)}</div>`
  }).join("")
  const scene = { image: `<div class="park">${cells}</div>`, style: "puzzle", kind: "done" as const }
  if (game.complete)
    return result(
      s,
      "bunny",
      "Clover made it!",
      game.moves + " hops to unlock the cottage.",
      "",
      "Switch places",
      scene,
    )
  const message =
    game.signal !== null
      ? name(s, guide) + " says " + directions[game.signal].toLowerCase() + "!"
      : game.feedback ||
        (game.hasKey ? "Key found. Hop to the cottage." : "Find the key, then reach the cottage.")
  const arrows = directions
    .map((label, i) =>
      button(
        "dir:" + i,
        svg(G(12, 12, L("M-7 1L0-6L7 1M0-6V7", "currentColor", 3), 1, i * 90), "0 0 24 24"),
        "direction" + (game.signal === i ? " on" : ""),
        `aria-label="${guiding ? "Send " : "Move "}${label}" ${disabled(nextHop(game.position, i) === null)}`,
      ),
    )
    .join("")
  const copy = guiding
    ? heading("Guide " + partner(s), "Only you see puddles. Send a safe direction for each hop.")
    : heading("Hop with Clover", "The puddles are hidden. Wait for a hint or make your own move.")
  return arena(
    s,
    "bunny",
    copy +
      `<b class="signal" role="status">${message}</b><div class="directions">${arrows}</div>` +
      (game.waiting && s.mode === "local" ? waitAction(s) : ""),
    scene,
  )
}

export function pairs(s: Screen) {
  const game = s.view.pairs
  const labels = ["cookie", "coin", "compass", "clapperboard", "ball", "heart"]
  const comparing = !game.flips.includes(null)
  const partnerCard = game.flips[other(s.seat)]
  const match = comparing && game.flips[0] === game.flips[1]
  const cards = game.cards
    .map((card, k) => {
      const artwork = card === null ? svg(star(32, 32, 1.02, "#ffffffc7")) : singleIcon(artFor[card])
      const style = card === null ? "" : game.matches.includes(card) ? " flipped paired" : " flipped"
      return button(
        "flip:" + k,
        artwork,
        "memoryCard" + style,
        `aria-label="Card ${k + 1}${card === null ? "" : ", " + labels[card]}" ${disabled(game.turn !== s.seat || card !== null || comparing)}`,
      )
    })
    .join("")
  const scene = { image: `<div class="memoryGrid">${cards}</div>`, style: "puzzle" }
  if (game.complete)
    return result(
      s,
      "pairs",
      "A perfect set!",
      game.tries + " turns to match all six pairs. Try beating that together.",
      "",
      "Shuffle cards",
      scene,
    )
  const label = comparing
    ? match
      ? "A match!"
      : "Remember that one"
    : game.turn === s.seat
      ? partnerCard !== null
        ? "Find its twin"
        : "Flip one card"
      : partner(s) + " is choosing"
  const help =
    partnerCard === null
      ? "Take turns flipping one card from your own deck."
      : partner(s) + " flipped the " + labels[partnerCard] + "."
  const drawn = partnerCard === null ? "" : `<div class="peerCard">${singleIcon(artFor[partnerCard])}</div>`
  const action = game.waiting ? waitAction(s) : comparing ? primary("next", "Next turn") : ""
  return arena(s, "pairs", prompt(game.matches.length + " of 6 pairs", label, help) + drawn + action, scene)
}

export function claw(s: Screen) {
  const game = s.view.claw
  const count = game.prizes.length
  const scene = { image: cabinet(game) }
  if (game.complete)
    return result(
      s,
      "claw",
      count === 3 ? "Full prize shelf!" : count + " of 3 rescued",
      count
        ? game.prizes.map((n) => prizes[n]).join(" · ") + " made it home."
        : "The claw slipped. Try the slower setting.",
      "",
      "Switch roles",
      scene,
    )
  if (game.phase === "swap")
    return arena(
      s,
      "claw",
      prompt(
        count + " rescued · " + (5 - game.attempts) + " tries left",
        game.caught ? "Got " + prizes[game.column] + "!" : "Slipped away!",
        game.caught ? "Your team rescued a new plush." : "Aim at a new plush and stop the grip in green.",
      ) + primary("next", "Swap controls"),
      scene,
    )
  const aiming = game.phase === "aim"
  const meter = `<div class="gauge"><div class="target"></div><i class="movingGauge"></i></div>`
  const shelf = plush
    .map((item, index) => (game.prizes.includes(index) ? doneIcon : singleIcon(item)))
    .join("")
  const title = game.waiting ? partner(s) + "’s turn" : aiming ? "Line up the claw" : "Hold it steady"
  const hint = aiming
    ? "Stop over a plush. Your partner controls the grip."
    : "Stop the marker inside the green band to catch " + prizes[game.column] + "."
  const actions = game.waiting
    ? waitAction(s)
    : minor("speed", game.slow ? "Normal speed" : "Slow it down") +
      primary("stop", aiming ? "Stop claw" : "Close the grip")
  return arena(
    s,
    "claw",
    prompt(count + " of 3 prizes · Try " + (game.attempts + 1) + " of 5", title, hint) +
      (aiming ? `<div class="prizes">${shelf}</div>` : meter) +
      actions,
    scene,
  )
}
