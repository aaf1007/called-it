import {art, duoSVG, faceSVG, festiveBg, G, many, R, shine, svg} from "../art.ts"
import {other, safe} from "../core.ts"
import {questions, quick, type SavedTurn} from "../life/daily.ts"
import type {Screen} from "../life/home.ts"
import {title} from "../ui/design.ts"
import {animalLooks, back} from "./shared.ts"

const confetti = svg(many(16, (i: number) => G(i % 2 ? 25 + i * 3 : 286 - i * 3, 20 + (i * 43) % 125,
  i % 3 ? R(-3, -6, 6, 12, 2, ["#ff7c7b", "#aa8ef7", "#39ce9a", "#ffce43"][i % 4]) :
    shine(0, 0, .85, "#ffbc37"), 1, i * 37)), "0 0 330 158")

export function reveal(s: Screen, turn: Omit<SavedTurn,"seen">, actions: string, date = ""): string {
  const {seat, names} = s
  const {kind,index,mine,theirs,guess} = turn
  const game = kind === "quick"
  const partner = names[other(seat)]
  const same = mine === theirs
  const right = guess === theirs
  const heading = game ? (same ? "You agree!" : "Split decision!") :
    right ? "You called it!" : same ? "Same pick!" : "A surprise!"
  const prompt = game ? quick[index] : questions[index][0]
  const options = game ? [] : questions[index].slice(1)
  const prediction = game ? "" : right ? "You guessed " + partner + "’s pick." :
    "You guessed “" + options[guess!][0] + "” for " + partner + "."
  const picks = names.map((name, i) => {
    const choice = i === seat ? mine : theirs
    const label = game ? names[choice] : options[choice][0]
    const picture = game ? faceSVG(s.characters[choice], "wink", s.looks[choice]) : art(options[choice][1])
    return '<div class="turn-answer">' + picture + '<div><small>' + safe(name) + ' picked</small><b>' +
      safe(label) + '</b></div></div>'
  }).join("")
  const stamp = date ? '<div class="turn-tag">' + safe(date) + '</div>' : ""
  const note = date && prediction ? '<p>' + safe(prediction) + '</p>' : ""
  const reward = !date && !s.plan.repeated?.includes(kind) ?
    '<div class="turn-reward">' + art("heart") + '+5 shared hearts</div>' : ""
  const step = date ? kind + "/" + turn.day : "reveal"
  return '<section class="today-turn turn-reveal' + (date ? ' past-turn' : '') +
    '" data-step="' + safe(step) + '" data-kind="done">' +
    '<div class="turn-sky">' + festiveBg + back() + '<div>' + confetti + duoSVG(animalLooks(s), "happy") +
    '</div></div>' + stamp + title(heading, date || game ? prompt : prediction) +
    '<div class="turn-grid">' + picks + '</div>' + note + reward + '<footer>' + actions + '</footer></section>'
}
