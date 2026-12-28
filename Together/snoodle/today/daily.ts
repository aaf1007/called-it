import {art, duoSVG, faceSVG, festiveBg, G, many, R, shine, svg, tutorArt} from "../art.ts"
import {other, safe} from "../core.ts"
import {questions, quick} from "../life/daily.ts"
import type {Screen} from "../life/home.ts"
import {button, pressed, primary, secondary, title, type Mount} from "../ui/design.ts"
import {labels, moments} from "./mix.ts"
import {animalLooks, back, checkmark, sheet, show} from "./shared.ts"

function reward(s: Screen, first: boolean | undefined): string {
  const {plan} = s
  if (plan.opened) {
    const message = first === undefined ? "Today’s reward is yours to share." :
      first ? "You unlocked Daisy for both of you." : "You earned 5 extra hearts to share."
    return sheet(s, "opened", "open", title("Chest opened!", message) +
      primary(first ? "daisy" : "closet", "Visit closet") + secondary("back", "Done"))
  }
  const prize = plan.wardrobe.includes(1) ? "5 bonus hearts" : "Daisy for both of you"
  if (plan.done.length === moments.length) {
    return sheet(s, "ready", "chest", title("You did it!", "Open today’s chest for " + prize + ".") +
      '<div data-kind="note">' + primary("claim", "Open chest") + '</div>')
  }
  const tasks = moments.map(id => {
    const {title, image, kind} = labels[id]
    const done = plan.done.includes(id)
    return button(id, art(image) + '<small>' + title + '</small>' + (done ? checkmark() : ""),
      "", title + (done ? ", complete" : ""), 'data-kind="' + kind + '"')
  }).join("")
  return sheet(s, "locked", "chest",
    title("Daily chest", "Finish all three moments together to unlock " + prize + ".") +
    '<div class="today-summary chest-tasks">' + tasks + '</div>' + primary("journey", "See journey"))
}

function waiting(s: Screen): string {
  const partner = s.names[other(s.seat)]
  const done = s.mode === "local" ? primary("handoff", "Pass to " + partner) + secondary("back", "Done") :
    primary("back", "Done")
  return sheet(s, "waiting", "mail", title("Waiting for " + partner,
    "Your pick stays private until you both finish.") + done)
}

const confetti = svg(many(16, (i: number) => G(i % 2 ? 25 + i * 3 : 286 - i * 3, 20 + (i * 43) % 125,
  i % 3 ? R(-3, -6, 6, 12, 2, ["#ff7c7b", "#aa8ef7", "#39ce9a", "#ffce43"][i % 4]) :
    shine(0, 0, .85, "#ffbc37"), 1, i * 37)), "0 0 330 158")

function reveal(s: Screen, game: boolean, mine: number, theirs: number): string {
  const {plan, seat, names} = s
  const partner = names[other(seat)]
  const [, ...options] = questions[plan.index]
  const same = mine === theirs
  const right = plan.answer?.[1] === theirs
  const heading = game ? (same ? "You agree!" : "Split decision!") :
    right ? "You called it!" : same ? "Same pick!" : "A surprise!"
  const text = game ? quick[plan.game] : right ? "You guessed " + partner + "’s pick." :
    "You guessed “" + options[plan.answer![1]][0] + "” for " + partner + "."
  const picks = names.map((name, i) => {
    const choice = i === seat ? mine : theirs
    const label = game ? names[choice] : options[choice][0]
    const picture = game ? faceSVG(s.characters[choice], "wink", s.looks[choice]) : art(options[choice][1])
    return '<div class="turn-answer">' + picture + '<div><small>' + safe(name) + ' picked</small><b>' +
      safe(label) + '</b></div></div>'
  }).join("")
  const next = plan.done.length === moments.length && !plan.opened ?
    primary("chest", "Open the chest") : primary("back", "Done")
  return '<section class="today-turn turn-reveal" data-step="reveal" data-kind="done">' +
    '<div class="turn-sky">' + festiveBg + back() + '<div>' + confetti + duoSVG(animalLooks(s), "happy") +
    '</div></div>' + title(heading, text) + '<div class="turn-grid">' + picks + '</div>' +
    '<div class="turn-reward">' + art("heart") + '+5 shared hearts</div>' +
    '<footer>' + next + '</footer></section>'
}

function prompt(s: Screen, game: boolean, first: number | null, choice: number | null): string {
  const {plan, seat, names} = s
  const partner = other(seat)
  const [question, ...options] = questions[plan.index]
  const guessing = first !== null
  const who = guessing ? partner : seat
  const step = guessing ? 2 : 1
  const steps = game ? 1 : 2
  const local = s.mode === "local"
  const tag = guessing ? "Predict " + names[partner] + "’s pick" :
    local ? "Make your pick, " + names[seat] : "Make your pick"
  const hint = guessing ? '<p>You picked “' + safe(options[first][0]) + '”.</p>' : ""
  const option = (i: number, label: string, picture: string) =>
    button("pick/" + i, picture + '<span>' + safe(label) + '</span>' + (i === choice ? checkmark() : ""),
      "turn-option", "", pressed(choice === i))
  const choices = game ? names.map((name, i) => option(i, i === seat ? "Me" : name,
    faceSVG(s.characters[i], "open", s.looks[i]))).join("") :
    options.map(([label, picture], i) => option(i, label, art(picture))).join("")
  const ready = game ? plan.voted : plan.answered
  const next = step < steps ? primary("next", "Next", choice === null) :
    primary("seal", ready ? "Reveal" : "Lock in", choice === null)
  return '<section class="today-turn turn-pick" data-step="' + step + '" data-kind="' + (game ? "game" : "question") + '">' +
    '<header>' + back() + '<div class="turn-progress"><i style="width:' + step / steps * 100 + '%"></i></div>' +
    '<b>' + step + '/' + steps + '</b></header>' + tutorArt(s.characters[who], guessing, animalLooks(s)) +
    '<div class="turn-tag">' + safe(tag) + '</div><h1>' + safe(game ? quick[plan.game] : question) +
    '</h1>' + hint + '<div class="turn-grid">' + choices + '</div>' +
    (guessing ? secondary("change", "Change my pick") : "") + '<footer>' + next + '</footer></section>'
}

export const daily: Mount = (root, ui, detail) => show(root, ui, initial => {
  const game = detail === "quick"
  const chest = detail === "chest"
  // Once opened, the projection only records ownership, not which chest gave it.
  const firstChest = initial.plan.opened ? undefined : !initial.plan.wardrobe.includes(1)
  let first: number | null = null
  let choice: number | null = null
  return {
    render(s) {
      if (chest) return reward(s, firstChest)
      const mine = game ? s.plan.pick : s.plan.answer?.[0] ?? null
      if (mine === null) return prompt(s, game, first, choice)
      first = choice = null
      const theirs = game ? s.plan.theirPick : s.plan.theirAnswer
      return theirs === null ? waiting(s) : reveal(s, game, mine, theirs)
    },
    async activate(id, s) {
      const {day, plan} = s
      if (id === "daisy") return ui.open("closet", "daisy")
      if (id === "claim" && !plan.opened && plan.done.length === moments.length) {
        if (await ui.session.send("daily", {type:"chest", day})) ui.device.haptic("win")
        return
      }
      if (chest || (game ? plan.pick !== null : !!plan.answer)) return
      if (id.startsWith("pick/")) {
        const index = Number(id.slice(5))
        if (Number.isInteger(index) && index >= 0 && index < (game ? 2 : 4)) choice = index
        return
      }
      if (id === "next" && choice !== null && !game) {
        first = choice
        choice = null
        return
      }
      if (id === "change") {
        choice = first
        first = null
        return
      }
      if (id !== "seal" || choice === null || (!game && first === null)) return
      const action = game ? {type:"vote", day, index:plan.game, pick:choice} :
        {type:"answer", day, index:plan.index, pick:first, guess:choice}
      if (await ui.session.send("daily", action)) ui.device.haptic("win")
    },
  }
})
